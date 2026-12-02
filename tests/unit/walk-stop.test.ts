import { describe, it, expect, vi } from 'vitest';
import {
  STOP_FILE_ENV,
  processWalkStopDeps,
  stopRunOnWalkFailure,
} from '../device/walk-stop';

/**
 * #1272 AC3: one stuck settings walk must not fail every later test in
 * milliseconds. Each failed test ends its worker, and Playwright's next worker
 * walks again on a phone still stuck on the same screen, so the walk's failure
 * stops the whole Android run at once and leaves its reason for the runner.
 */
describe('stopRunOnWalkFailure: a failed settings walk stops the run (#1272)', () => {
  const walkError = new Error(
    'Chrome\'s settings walk: looked for {"text":"Settings"} (the menu entry) through 6 swipes and never found it',
  );

  const deps = (stopFile: string | undefined) => ({
    stopFile,
    writeFile: vi.fn<(file: string, text: string) => void>(),
    kill: vi.fn<(pid: number, signal: NodeJS.Signals) => void>(),
    runnerPid: 4242,
  });

  it('writes the walk error to the stop file and interrupts the Playwright runner, then rethrows it', () => {
    const d = deps('/results/android-stop.txt');
    expect(() => stopRunOnWalkFailure(walkError, d)).toThrow(walkError);
    expect(d.writeFile).toHaveBeenCalledWith(
      '/results/android-stop.txt',
      `Chrome's settings walk failed, so the run stopped: ${walkError.message}`,
    );
    expect(d.kill).toHaveBeenCalledWith(4242, 'SIGINT');
  });

  it('writes the reason before it interrupts, so the runner always finds it', () => {
    const order: string[] = [];
    const d = {
      ...deps('/results/android-stop.txt'),
      writeFile: () => order.push('write'),
      kill: () => order.push('kill'),
    };
    expect(() => stopRunOnWalkFailure(walkError, d)).toThrow(walkError);
    expect(order).toEqual(['write', 'kill']);
  });

  it('still interrupts the run when no stop file was named', () => {
    const d = deps(undefined);
    expect(() => stopRunOnWalkFailure(walkError, d)).toThrow(walkError);
    expect(d.writeFile).not.toHaveBeenCalled();
    expect(d.kill).toHaveBeenCalledWith(4242, 'SIGINT');
  });

  it('names a thrown value that is not an Error by its text', () => {
    const d = deps('/results/android-stop.txt');
    expect(() => stopRunOnWalkFailure('adb: device offline', d)).toThrow(
      'adb: device offline',
    );
    expect(d.writeFile).toHaveBeenCalledWith(
      '/results/android-stop.txt',
      "Chrome's settings walk failed, so the run stopped: adb: device offline",
    );
  });

  it('reads the stop file from DEVICE_RUN_STOP_FILE', () => {
    expect(STOP_FILE_ENV).toBe('DEVICE_RUN_STOP_FILE');
  });
});

describe('processWalkStopDeps: the real wiring a worker uses (#1272)', () => {
  it("names the stop file from DEVICE_RUN_STOP_FILE and the worker's parent as the runner", () => {
    vi.stubEnv('DEVICE_RUN_STOP_FILE', '/results/android-stop.txt');
    try {
      const d = processWalkStopDeps();
      expect(d.stopFile).toBe('/results/android-stop.txt');
      expect(d.runnerPid).toBe(process.ppid);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('names no stop file when the runner set none', () => {
    vi.stubEnv('DEVICE_RUN_STOP_FILE', undefined);
    try {
      expect(processWalkStopDeps().stopFile).toBe(undefined);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
