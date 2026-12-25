import { PASS_COOKIE } from '../scripts/dev-pass/door.ts';

/**
 * The DEV pass as the cookie dev's door sets, for a run against deployed dev
 * (#1262 AC2): sent to `baseURL`'s host alone, never to another site.
 */
export const devPassState = (pass: string, baseURL: string) => ({
  cookies: [
    {
      name: PASS_COOKIE,
      value: pass,
      domain: new URL(baseURL).hostname,
      path: '/',
      expires: -1,
      httpOnly: true,
      secure: true,
      sameSite: 'Lax' as const,
    },
  ],
  origins: [],
});
