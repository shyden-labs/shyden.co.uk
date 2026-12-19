import { test, expect } from '@playwright/test';
import { LEGACY_REDIRECTS } from '../legacy-redirect';
import { robotsDirectives } from '../robots-directives';
import { SIGNIN_ORIGIN } from '../../scripts/dev-pass/door.ts';
import { mintPass } from '../../scripts/dev-pass/pass.ts';
import { BASE_URL } from './local.mjs';

// The non-prod gate, `functions/_middleware.js`, proven before the merge
// (#394). `wrangler pages dev` serves dist/ with the real Functions on
// 127.0.0.1, which is not the prod host, so the gate runs here exactly as it
// does on dev.shyden.co.uk. dev-sanity checks the deployed site's own gate.

const NO_INDEX = 'noindex, nofollow, noarchive';

test('a visitor without a DEV pass meets the gate', async () => {
  // Raw fetch, NOT the `request` fixture: that carries the config's pass, so
  // a missing gate would pass.
  const anonymous = await fetch(`${BASE_URL}/`, {
    redirect: 'manual',
    headers: { Accept: 'text/html' },
  });
  expect.soft(anonymous.status).toBe(302);
  const signin = new URL(anonymous.headers.get('location') ?? '', BASE_URL);
  expect.soft(signin.origin + signin.pathname).toBe(`${SIGNIN_ORIGIN}/pass`);
  expect.soft(signin.searchParams.get('for')).toBe('dev.shyden.co.uk');
  expect.soft(anonymous.headers.get('www-authenticate')).toBeNull();
  expect.soft(anonymous.headers.get('x-robots-tag')).toBe(NO_INDEX);

  // Not a page: refused outright, never redirected.
  const api = await fetch(`${BASE_URL}/`, { redirect: 'manual' });
  expect.soft(api.status).toBe(401);

  // The old shared password opens nothing any more (#1262 AC2).
  const basic = await fetch(`${BASE_URL}/`, {
    redirect: 'manual',
    headers: { Authorization: `Basic ${btoa('dev:functions-local')}` },
  });
  expect.soft(basic.status).toBe(401);

  // A well-formed pass signed by a key the server does not trust.
  const pair = (await crypto.subtle.generateKey('Ed25519', true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair;
  const forged = await mintPass(
    { aud: 'dev.shyden.co.uk', sub: 'forger', kind: 'machine' },
    { kid: 'functions-local', privateKey: pair.privateKey },
    Math.floor(Date.now() / 1000),
  );
  const refused = await fetch(`${BASE_URL}/`, {
    redirect: 'manual',
    headers: { 'X-Dev-Pass': forged },
  });
  expect.soft(refused.status).toBe(401);

  // robots.txt answers before the gate, so a crawler is told to stay away
  // rather than handed a 401.
  const robots = await fetch(`${BASE_URL}/robots.txt`, { redirect: 'manual' });
  expect.soft(robots.status).toBe(200);
  expect.soft(robots.headers.get('x-robots-tag')).toBe(NO_INDEX);
  // Every directive, whole: `Disallow: /private` contains `Disallow: /`.
  expect
    .soft(robotsDirectives(await robots.text()))
    .toEqual(['User-agent: *', 'Disallow: /']);

  // The moved page (#635) answers before the gate too, in every locale.
  for (const [from, to] of LEGACY_REDIRECTS) {
    const moved = await fetch(`${BASE_URL}${from}`, { redirect: 'manual' });
    expect.soft(moved.status, from).toBe(301);
    const target = new URL(moved.headers.get('location') ?? '', BASE_URL);
    expect.soft(target.pathname + target.hash, from).toBe(to);
  }
});
  expect.soft(pass.status).toBe(401);
  expect.soft(pass.headers.get('location')).toBeNull();
});

test('a visitor with a DEV pass is let through, marked noindex', async ({
  request,
}) => {
  const page = await request.get('/', { maxRedirects: 0 });
  expect.soft(page.status()).toBe(200);
  expect.soft(page.headers()['x-robots-tag']).toBe(NO_INDEX);
  expect.soft(page.headers()['www-authenticate']).toBeUndefined();

  // The old one-use passes into the other projects' dev sites are gone
  // (#1455): each of those sites takes the shared sign-in's pass itself.
  for (const path of ['/go/yawelo', '/go/shytalk']) {
    const old = await request.get(path, { maxRedirects: 0 });
    expect.soft(old.status(), path).toBe(404);
    expect.soft(old.headers()['location'], path).toBeUndefined();
  }
});
  expect.soft(missing.status()).toBe(503);
  expect.soft(missing.headers()['location']).toBeUndefined();
});
