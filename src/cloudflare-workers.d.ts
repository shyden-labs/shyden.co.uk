/**
 * The one export of `cloudflare:workers` the site uses: the Worker's
 * bindings, read by the on-demand endpoints (#1419). Declared here rather than
 * through `cf workers types`, whose Workers runtime types replace the DOM's
 * (`Element`, `HTMLRewriter`'s `append`) for every browser script in `src/`.
 */
declare module 'cloudflare:workers' {
  export const env: Readonly<Record<string, unknown>>;
}
