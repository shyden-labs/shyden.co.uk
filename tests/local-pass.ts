import { DEV_DOOR_HOST } from '../src/lib/edge/dev-door.ts';
import { mintPass } from '../scripts/dev-pass/pass.ts';
import { TEST_PASS_ENV, TEST_PASS_KEYS_ENV } from './functions/local.mjs';

/**
 * A local run's DEV pass (#1262 AC2): a throwaway Ed25519 key, made once in
 * the first process to load a config and carried in the environment, so the
 * local server (`tests/functions/serve.mjs`, which trusts its public half)
 * and every worker agree on one key. A machine pass lasts an hour. Used by
 * the functions suite and by the dev sanity run on a build (#1419).
 */
export async function localRunPass(): Promise<string> {
  const made = process.env[TEST_PASS_ENV];
  if (made) return made;
  const pair = (await crypto.subtle.generateKey('Ed25519', true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair;
  const { x } = await crypto.subtle.exportKey('jwk', pair.publicKey);
  process.env[TEST_PASS_KEYS_ENV] = JSON.stringify({ 'functions-local': x });
  const pass = await mintPass(
    { aud: DEV_DOOR_HOST, sub: 'functions-suite', kind: 'machine' },
    { kid: 'functions-local', privateKey: pair.privateKey },
    Math.floor(Date.now() / 1000),
  );
  process.env[TEST_PASS_ENV] = pass;
  return pass;
}

/**
 * The environment a browser is launched with: everything but the run's key
 * and pass, which belong to the server and the request headers, never a
 * browser.
 */
export const launchEnvWithoutPass = (): Record<string, string | undefined> =>
  Object.fromEntries(
    Object.entries(process.env).filter(
      ([name]) => name !== TEST_PASS_ENV && name !== TEST_PASS_KEYS_ENV,
    ),
  );
