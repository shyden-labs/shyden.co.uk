/**
 * #1272 AC3: one stuck settings walk must fail its own test only, or stop the
 * run at once naming the cause. Playwright ends a worker after any failed test
 * and hands the rest to a new worker, whose first test walks Chrome's settings
 * again (the walk lives in the worker-scoped `browser` fixture). On a phone
 * still stuck on the same screen, every later test then failed in
 * milliseconds: 102 of them on 2026-11-28. So a failed walk stops the run.
 */

/** The variable `scripts/test-devices.mjs` names the stop file in. */
export const STOP_FILE_ENV = 'DEVICE_RUN_STOP_FILE';

export interface WalkStopDeps {
  /** Where the runner reads the reason; undefined when no runner named one. */
  stopFile: string | undefined;
  writeFile: (file: string, text: string) => void;
  kill: (pid: number, signal: NodeJS.Signals) => void;
  /** The Playwright runner this worker belongs to: its parent process. */
  runnerPid: number;
}

/**
 * Leaves the walk's error for the runner, interrupts the Playwright run
 * (SIGINT: the run stops, reports what it ran and runs nothing more), and
 * rethrows the error so the test that met it fails with it.
 */
export function stopRunOnWalkFailure(
  error: unknown,
  deps: WalkStopDeps,
): never {
  const message = error instanceof Error ? error.message : String(error);
  if (deps.stopFile !== undefined) {
    deps.writeFile(
      deps.stopFile,
      `Chrome's settings walk failed, so the run stopped: ${message}`,
    );
  }
  deps.kill(deps.runnerPid, 'SIGINT');
  throw error;
}
