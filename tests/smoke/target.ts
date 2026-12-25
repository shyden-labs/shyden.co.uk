/**
 * The deployed site a smoke run checks (#1374): its environment and address,
 * both told, never guessed. A run with either missing or unknown is refused
 * here, before any test, so a smoke can never pass against the wrong site.
 */
export const SMOKE_ENVIRONMENTS = ['dev', 'test', 'prod'] as const;
export type SmokeEnvironment = (typeof SMOKE_ENVIRONMENTS)[number];

export interface SmokeTarget {
  environment: SmokeEnvironment;
  baseURL: string;
}

const isEnvironment = (name: string | undefined): name is SmokeEnvironment =>
  SMOKE_ENVIRONMENTS.some((each) => each === name);

export function smokeTarget(
  env: Readonly<Record<string, string | undefined>> = process.env,
): SmokeTarget {
  const { SMOKE_ENVIRONMENT: environment, WEB_BASE_URL: baseURL } = env;
  if (!isEnvironment(environment))
    throw new Error(
      `SMOKE_ENVIRONMENT must be one of ${SMOKE_ENVIRONMENTS.join(', ')}, given ${String(environment)}`,
    );
  if (!baseURL)
    throw new Error('WEB_BASE_URL must name the deployed site to smoke-check');
  return { environment, baseURL };
}

/** Playwright's global setup: refuses the run before any test. */
export default function checkTarget(): void {
  smokeTarget();
}
