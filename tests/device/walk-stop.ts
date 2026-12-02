// Stub for #1272's tests to compile against; the code comes after they run red on CI.
export const STOP_FILE_ENV = '';

export interface WalkStopDeps {
  stopFile: string | undefined;
  writeFile: (file: string, text: string) => void;
  kill: (pid: number, signal: NodeJS.Signals) => void;
  runnerPid: number;
}

export function processWalkStopDeps(): WalkStopDeps {
  return {
    stopFile: undefined,
    writeFile: () => {},
    kill: () => {},
    runnerPid: -1,
  };
}

export function stopRunOnWalkFailure(
  error: unknown,
  _deps: WalkStopDeps,
): never {
  throw error;
}
