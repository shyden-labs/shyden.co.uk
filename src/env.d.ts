/// <reference types="astro/client" />

interface ImportMetaEnv {
  /** Another host's address, when a build names one (`deploy-dev.yml`). */
  readonly PUBLIC_SHYTALK_URL?: string;
  readonly PUBLIC_YAWELO_IDLE_URL?: string;
  readonly PUBLIC_YAWELO_MEDIA_URL?: string;
  readonly PUBLIC_SHYDESK_URL?: string;
}

/** The Worker's settings and bindings, under the name Cloudflare's own types read. */
interface Env {
  readonly [name: string]: unknown;
}

/** What Cloudflare hands each request beside its settings. */
interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

/** What a piece of markup is to a typed linter, which Astro leaves unnamed. */
declare namespace JSX {
  type Element = HTMLElement;
}
