import { writeFileSync } from 'node:fs';

/**
 * #1272 AC3: a stuck Chrome settings walk stops the Android run at once and
 * says why. The walk runs in the worker-scoped `browser` fixture; Playwright
 * replaces a worker after any failed test, and the replacement walks again. On
 * a phone still showing the same screen, that failed 102 tests in milliseconds
 * on 2026-11-28 (tests/integration/walk-stop.test.ts runs the real sequence).
 */

/** Names the file `scripts/test-devices.mjs` reads the stop reason from. */
export const STOP_FILE_ENV = 'DEVICE_RUN_STOP_FILE';

/** What stopping the run touches, passed in so the unit tests can stand in. */
export interface WalkStopDeps {
  /** Where the reason goes; undefined when nothing asked for one. */
  stopFile: string | undefined;
  writeFile: (file: string, text: string) => void;
  kill: (pid: number, signal: NodeJS.Signals) => void;
  /** The Playwright runner process, which is this worker's parent. */
  runnerPid: number;
}

/** The real wiring, for a Playwright worker process. */
export function processWalkStopDeps(): WalkStopDeps {
  return {
    stopFile: process.env[STOP_FILE_ENV],
    writeFile: (file, text) => {
      writeFileSync(file, text);
    },
    kill: (pid, signal) => process.kill(pid, signal),
    runnerPid: process.ppid,
  };
}

/**
 * Records why the run stopped, interrupts the Playwright runner (SIGINT: it
 * finishes the test in hand and starts no other), then rethrows, so the test
 * that met the stuck walk fails with the walk's own error.
 */
export function stopRunOnWalkFailure(
  error: unknown,
  deps: WalkStopDeps,
): never {
  const cause = error instanceof Error ? error.message : String(error);
  if (deps.stopFile !== undefined) {
    deps.writeFile(
      deps.stopFile,
      `Chrome's settings walk failed, so the run stopped: ${cause}`,
    );
  }
  deps.kill(deps.runnerPid, 'SIGINT');
  throw error;
}
