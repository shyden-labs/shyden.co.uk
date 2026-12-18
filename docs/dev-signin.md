# The DEV sign-in (#1262)

One sign-in at `dev-signin.shyden.co.uk` gives a DEV pass that every product's `dev.`
door accepts. The design, its limits and how a product adopts it are in
shyden-labs/repo-template's `docs/dev-pass.md` (shyden-labs/repo-template#207). This
repository hosts the two Workers:

| Worker | Folder | Account | Reached at |
| --- | --- | --- | --- |
| `shyden-dev-signin` | `workers/dev-signin/` | TEST+DEV | its `workers.dev` address, only from the door |
| `shyden-dev-signin-door` | `workers/dev-signin-door/` | PROD (holds the shyden.co.uk zone) | `dev-signin.shyden.co.uk`, behind Cloudflare Access |

The host map (`workers/dev-signin/config.ts`) lists every `dev.` host a pass may be
minted for. A product joins by adding its hosts there.

## Live state (set up 2026-11-25, at Shyden's request)

- Sign-in Worker `shyden-dev-signin` on Shyden Labs Dev, at
  `https://shyden-dev-signin.shyden-labs-dev.workers.dev`; KV `shyden-dev-signin-codes`.
- Door `shyden-dev-signin-door` on the PROD account, custom domain `dev-signin.shyden.co.uk`.
- Signing key `kid` `2026-11`, public `x` `OBLprb_S4Kn2C--HFVaeA3_s6gEsApDiRAWPLc6WsK8`.
  The private key went straight from the generator into the Worker secret and was never printed or kept.
- Access (PROD account, team `shyden.cloudflareaccess.com`): application `dev-signin`
  (Allow: Shyden's Cloudflare login email only, through the account's one login method, Cloudflare),
  and `dev-signin app exchange` on `/app/exchange` (Bypass: everyone).
- Not yet: service tokens for machines (added when a door first needs one), and the
  GitHub and one-time PIN login methods (not set up on the account).

## One-time setup (Shyden)

Each step says what it needs. Nothing here puts a private key in the repository.

1. **Key pair** (on the Mac, nothing needed):

   ```sh
   node --input-type=module -e "const k = await crypto.subtle.generateKey('Ed25519', true, ['sign','verify']); console.log(JSON.stringify({ private: await crypto.subtle.exportKey('jwk', k.privateKey), x: (await crypto.subtle.exportKey('jwk', k.publicKey)).x }))"
   ```

   Keep the `private` part for step 2 only. The `x` part is public: send it to the
   session, which gives it to every door as `{ "2026-11": "<x>" }`.

2. **Sign-in Worker** (`cf` logged in; the account comes from
   `workers/dev-signin/cloudflare.config.ts`). Each secret is copied to the
   clipboard first, so its value never reaches the shell history:

   ```sh
   cd workers/dev-signin
   npx cf deploy
   npx cf workers secrets update DEV_PASS_PRIVATE_JWK --worker shyden-dev-signin --type secret_text --text "$(pbpaste)"   # the private JWK on the clipboard
   openssl rand -base64 32 | pbcopy   # the door secret, used here and in step 3
   npx cf workers secrets update DOOR_SECRET --worker shyden-dev-signin --type secret_text --text "$(pbpaste)"
   ```

   The first deploy creates the `CODES` KV namespace. Send the session the
   `workers.dev` address it prints; it goes into the door's `SIGNIN_URL`.

3. **Door** (`cf` logged in, after the session has set `SIGNIN_URL`; the
   account comes from `workers/dev-signin-door/cloudflare.config.ts`):

   ```sh
   cd workers/dev-signin-door
   npx cf deploy
   npx cf workers secrets update DOOR_SECRET --worker shyden-dev-signin-door --type secret_text --text "$(pbpaste)"   # the same value as step 2
   ```

4. **Access** (Cloudflare dashboard, PROD account, Zero Trust → Access → Applications):
   - A self-hosted application on `dev-signin.shyden.co.uk`: an **Allow** policy for
     the allowed emails (one-time PIN and GitHub login), and a **Service Auth** policy
     with one service token per machine (each CI environment and the Mac), named after it.
   - A second self-hosted application on `dev-signin.shyden.co.uk/app/exchange` with a
     single **Bypass** policy for everyone (PKCE guards that path).

5. **Read back** the team domain (`https://<team>.cloudflareaccess.com`, Zero Trust →
   Settings) and the first application's AUD tag (its overview). Send both to the
   session: they go into `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD`, and the sign-in Worker
   is deployed again (step 2's first command).

The session then measures, on the deployed site, that `/app/exchange` with no Access
cookie reaches the Worker and `/pass` with none gets the Access login, before any
door relies on it.

## dev.shyden.co.uk's own door (#1262 AC2)

The Worker's gate (`src/lib/edge/gate.ts`) runs the shared door (`src/lib/edge/dev-door.ts`) on every
non-prod host before anything is served: a page visitor with no pass is sent to sign
in, anything else gets `401`. The shared Basic Auth password is gone. The gate trusts
the live public key in `DEV_PASS_KEYS` (the constant) unless the Pages setting
`DEV_PASS_KEYS` names others as JSON (Shyden's ruling, 2026-11-25); the functions suite
uses that setting for a throwaway key made at each run. A setting that is not a JSON
object of strings trusts nothing.

CI's dev sanity suite (`deploy-dev.yml`, job `verify`) asks the sign-in for a one-hour
machine pass with a Cloudflare Access service token, and sends it as `X-Dev-Pass`.

**Before this lands (Shyden, Cloudflare dashboard and GitHub):**

1. Zero Trust → Access → Service Auth → **Create service token**, named `shyden-site CI`
   (no expiry, or a year). Copy its Client ID and Client Secret: the secret is shown once.
2. Zero Trust → Access → Applications → `dev-signin` → Policies → **Add a policy**:
   action **Service Auth**, include **Service Token** `shyden-site CI`.
3. GitHub → shyden-labs/shyden.co.uk → Settings → Environments → `dev` → add two
   secrets: `DEV_SIGNIN_CLIENT_ID` and `DEV_SIGNIN_CLIENT_SECRET`, the values from step 1.

**After it lands and dev is verified:** delete the `dev` environment's
`DEV_BASIC_AUTH_PASSWORD` secret, and the Pages project's `DEV_PASSWORD` variable
(Workers & Pages → the dev project → Settings → Variables and Secrets). Nothing reads either.
