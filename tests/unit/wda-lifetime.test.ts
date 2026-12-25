import type { ChildProcess } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GIT, XCODEBUILD, XCRUN } from '../../scripts/programs.mjs';
import {
  parseReadyLine,
  startWda,
  WDA_PIN,
  WDA_READY_CEILING_MS,
  WDA_RUNNER_BUNDLE,
} from '../../scripts/wda.mjs';

/**
 * The device run owns WebDriverAgent's lifetime (#838): it builds WDA when
 * this pin has no build yet, starts it on the iPhone, hands on the address it
 * answers on over USB, and always stops it. Every process and command here is
 * a stand-in: a unit test starts nothing.
 */

const UDID = '00008150-000954D90A20401C';
const CACHE = '/cache/shyden-wda';
const XCTESTRUN = `${CACHE}/${WDA_PIN}/dd/Build/Products/WebDriverAgentRunner_iphoneos27.1-arm64.xctestrun`;
const READY =
  '2026-10-31 20:04:52.870906+0700 WebDriverAgentRunner-Runner[1:2] ServerURLHere->http://192.168.1.3:8100<-ServerURLHere';
const DETAILS =
  '    • Tunnel IP Address: fd97:eff2:bed2::1\n    • Tunnel Transport Protocol: tcp\n';

class FakeChild extends EventEmitter {
  stdout = new EventEmitter();
  stderr = new EventEmitter();
  signals: string[] = [];
  exitOnKill = true;
  kill(signal = 'SIGTERM'): boolean {
    this.signals.push(signal);
    if (this.exitOnKill) queueMicrotask(() => this.emit('exit', null, signal));
    return true;
  }
  print(text: string): void {
    this.stdout.emit('data', Buffer.from(`${text}\n`));
  }
}

function harness({
  built = true,
  alive = null as string | null,
}: { built?: boolean; alive?: string | null } = {}) {
  const child = new FakeChild();
  const runs: string[][] = [];
  const spawns: string[][] = [];
  let aliveNow = alive;
  const deps = {
    run: vi.fn((file: string, args: string[]): Promise<string> => {
      runs.push([file, ...args]);
      if (file === XCRUN) return Promise.resolve(DETAILS);
      return Promise.resolve('');
    }),
    spawn: vi.fn((file: string, args: string[]) => {
      spawns.push([file, ...args]);
      return child as unknown as ChildProcess;
    }),
    findXctestrun: vi.fn(() => (built ? XCTESTRUN : null)),
    hasSource: vi.fn(() => true),
    alive: vi.fn(() => aliveNow),
    answers: vi.fn<(url: string) => Promise<void>>(() => Promise.resolve()),
    announce: vi.fn<(text: string) => void>(),
  };
  return {
    child,
    runs,
    spawns,
    deps,
    setAlive: (v: string | null) => (aliveNow = v),
  };
}

const flush = () => new Promise((r) => setImmediate(r));

describe('parseReadyLine', () => {
  it("reads the URL from xcodebuild's ready line", () => {
    expect(parseReadyLine(READY)).toBe('http://192.168.1.3:8100');
  });
  it('returns null for any other line', () => {
    expect(parseReadyLine('Test Suite started')).toBeNull();
  });
});

describe('startWda', () => {
  beforeEach(() => vi.useRealTimers());
  afterEach(() => vi.useRealTimers());

  it('resolves with the USB tunnel URL once the ready line prints', async () => {
    const h = harness();
    const started = startWda({ udid: UDID, cacheDir: CACHE, ...h.deps });
    await flush();
    h.child.print(READY);
    const wda = await started;
    expect(wda.url).toBe('http://[fd97:eff2:bed2::1]:8100');
    expect(h.runs).toContainEqual([
      XCRUN,
      'devicectl',
      'device',
      'info',
      'details',
      '--device',
      UDID,
    ]);
  });

  it('runs the existing build without building again', async () => {
    const h = harness({ built: true });
    const started = startWda({ udid: UDID, cacheDir: CACHE, ...h.deps });
    await flush();
    h.child.print(READY);
    await started;
    expect(h.runs.some((r) => r.includes('build-for-testing'))).toBe(false);
    expect(h.spawns).toEqual([
      [
        XCODEBUILD,
        'test-without-building',
        '-xctestrun',
        XCTESTRUN,
        '-destination',
        `id=${UDID}`,
      ],
    ]);
  });

  it('builds for this pin, signed as the operator, when no build exists', async () => {
    const h = harness({ built: false });
    h.deps.findXctestrun.mockReturnValueOnce(null).mockReturnValue(XCTESTRUN);
    const started = startWda({ udid: UDID, cacheDir: CACHE, ...h.deps });
    await flush();
    h.child.print(READY);
    await started;
    const build = h.runs.find((r) => r.includes('build-for-testing'));
    expect(build).toEqual([
      XCODEBUILD,
      'build-for-testing',
      '-project',
      `${CACHE}/${WDA_PIN}/src/WebDriverAgent.xcodeproj`,
      '-scheme',
      'WebDriverAgentRunner',
      '-destination',
      `id=${UDID}`,
      '-derivedDataPath',
      `${CACHE}/${WDA_PIN}/dd`,
      '-allowProvisioningUpdates',
      'DEVELOPMENT_TEAM=F3XX4PM3MF',
      'CODE_SIGN_STYLE=Automatic',
      'PRODUCT_BUNDLE_IDENTIFIER=uk.co.shyden.wda',
    ]);
  });

  it('clones the pinned source when it is missing', async () => {
    const h = harness();
    h.deps.hasSource.mockReturnValue(false);
    const started = startWda({ udid: UDID, cacheDir: CACHE, ...h.deps });
    await flush();
    h.child.print(READY);
    await started;
    expect(h.runs).toContainEqual([
      GIT,
      'clone',
      '--filter=blob:none',
      'https://github.com/appium/WebDriverAgent.git',
      `${CACHE}/${WDA_PIN}/src`,
    ]);
    expect(h.runs).toContainEqual([
      GIT,
      '-C',
      `${CACHE}/${WDA_PIN}/src`,
      'checkout',
      WDA_PIN,
    ]);
  });

  it('rejects at the ceiling, naming the last lines, and kills the child', async () => {
    vi.useFakeTimers();
    const h = harness();
    const started = startWda({ udid: UDID, cacheDir: CACHE, ...h.deps });
    const verdict = expect(started).rejects.toThrow(
      /WebDriverAgent printed no ready line within 180 s[\s\S]*signing failed/,
    );
    await vi.advanceTimersByTimeAsync(0);
    h.child.print('signing failed');
    await vi.advanceTimersByTimeAsync(WDA_READY_CEILING_MS);
    await verdict;
    expect(h.child.signals).toContain('SIGTERM');
  });

  it('rejects when xcodebuild exits before the ready line', async () => {
    const h = harness();
    const started = startWda({ udid: UDID, cacheDir: CACHE, ...h.deps });
    await flush();
    h.child.print('** TEST EXECUTE FAILED **');
    h.child.emit('exit', 65, null);
    await expect(started).rejects.toThrow(
      /exited \(code 65, signal null\) before its ready line[\s\S]*TEST EXECUTE FAILED/,
    );
  });

  it('names the passcode prompt when iOS times out enabling automation mode', async () => {
    const h = harness();
    const started = startWda({ udid: UDID, cacheDir: CACHE, ...h.deps });
    await flush();
    h.child.print(
      'The test runner failed to initialize for UI testing. (Underlying Error: Timed out while enabling automation mode.)',
    );
    h.child.emit('exit', 65, null);
    const error = await started.then(
      () => null,
      (e: unknown) => e as Error,
    );
    expect(error?.message).toMatch(
      /the iPhone asked for its passcode to allow UI automation, and nobody entered it/,
    );
    expect(error?.message).not.toMatch(/unlocked/);
  });

  it('tells the operator to enter the passcode before it starts WDA', async () => {
    const h = harness();
    const order: string[] = [];
    const announce = vi.fn((text: string) => order.push(`announce ${text}`));
    h.deps.spawn.mockImplementation((file: string) => {
      order.push(`spawn ${file}`);
      return h.child as unknown as ChildProcess;
    });
    const started = startWda({
      udid: UDID,
      cacheDir: CACHE,
      ...h.deps,
      announce,
    });
    await flush();
    h.child.print(READY);
    await started;
    expect(order).toEqual([
      expect.stringMatching(
        /^announce .*if the iPhone asks for its passcode to allow UI automation, enter it now/,
      ),
      `spawn ${XCODEBUILD}`,
    ]);
  });

  it('refuses when a runner is already alive for this iPhone', async () => {
    const h = harness({ alive: '4242' });
    await expect(
      startWda({ udid: UDID, cacheDir: CACHE, ...h.deps }),
    ).rejects.toThrow(/already running .*pid 4242/);
    expect(h.spawns).toEqual([]);
  });

  it('stop kills the child and resolves only after it exits', async () => {
    const h = harness();
    const started = startWda({ udid: UDID, cacheDir: CACHE, ...h.deps });
    await flush();
    h.child.print(READY);
    const wda = await started;
    h.child.exitOnKill = false;
    let stopped = false;
    const stopping = wda.stop().then(() => (stopped = true));
    await flush();
    expect(h.child.signals).toEqual(['SIGTERM']);
    expect(stopped).toBe(false);
    h.child.emit('exit', null, 'SIGTERM');
    await stopping;
    expect(stopped).toBe(true);
  });

  it('stop fails naming the pid when a runner outlives it', async () => {
    const h = harness();
    const started = startWda({ udid: UDID, cacheDir: CACHE, ...h.deps });
    await flush();
    h.child.print(READY);
    const wda = await started;
    h.setAlive('5151');
    await expect(wda.stop()).rejects.toThrow(/still running .*pid 5151/);
  });

  const UNINSTALL = [
    XCRUN,
    'devicectl',
    'device',
    'uninstall',
    'app',
    '--device',
    UDID,
    WDA_RUNNER_BUNDLE,
  ];

  it('names the runner app it installs on the iPhone (#1326)', () => {
    expect(WDA_RUNNER_BUNDLE).toBe('uk.co.shyden.wda.xctrunner');
  });

  it('stop removes the runner app from the iPhone once the runner has exited (#1326)', async () => {
    const h = harness();
    const started = startWda({ udid: UDID, cacheDir: CACHE, ...h.deps });
    await flush();
    h.child.print(READY);
    const wda = await started;
    await wda.stop();
    expect(h.runs.at(-1)).toEqual(UNINSTALL);
  });

  it('stop still removes the runner app when a runner outlives it, then says so (#1326)', async () => {
    const h = harness();
    const started = startWda({ udid: UDID, cacheDir: CACHE, ...h.deps });
    await flush();
    h.child.print(READY);
    const wda = await started;
    h.setAlive('5151');
    await expect(wda.stop()).rejects.toThrow(/still running .*pid 5151/);
    expect(h.runs).toContainEqual(UNINSTALL);
  });

  it('removes the runner app when WDA exits before it is ready, keeping the start error (#1326)', async () => {
    const h = harness();
    const started = startWda({ udid: UDID, cacheDir: CACHE, ...h.deps });
    await flush();
    h.child.emit('exit', 65, null);
    await expect(started).rejects.toThrow(/exited \(code 65/);
    expect(h.runs).toContainEqual(UNINSTALL);
  });

  it('stop fails naming the app when it cannot be removed (#1326)', async () => {
    const h = harness();
    const started = startWda({ udid: UDID, cacheDir: CACHE, ...h.deps });
    await flush();
    h.child.print(READY);
    const wda = await started;
    h.deps.run.mockImplementationOnce(() => {
      return Promise.reject(new Error('devicectl: the device is locked'));
    });
    await expect(wda.stop()).rejects.toThrow(
      /could not remove uk\.co\.shyden\.wda\.xctrunner from the iPhone.*the device is locked/,
    );
  });

  // Measured 2026-11-02 on the iPhone Air: the tunnel address read before
  // xcodebuild starts answered EHOSTUNREACH once WDA was up (the device run
  // and a hand probe alike), while one read after the ready line brought the
  // tunnel back and it answered every call, busy and idle, for 220 s.
  it('reads the tunnel address only after the ready line', async () => {
    const h = harness();
    const started = startWda({ udid: UDID, cacheDir: CACHE, ...h.deps });
    await flush();
    expect(h.runs.some((r) => r[0] === XCRUN)).toBe(false);
    h.child.print(READY);
    await started;
    expect(h.runs.filter((r) => r[0] === XCRUN)).toHaveLength(1);
  });

  it('hands WDA on only once its tunnel URL answers', async () => {
    const h = harness();
    const started = startWda({ udid: UDID, cacheDir: CACHE, ...h.deps });
    await flush();
    h.child.print(READY);
    await started;
    expect(h.deps.answers).toHaveBeenCalledWith(
      'http://[fd97:eff2:bed2::1]:8100',
    );
  });

  it('fails naming the tunnel, and stops WDA, when the URL does not answer', async () => {
    const h = harness();
    h.deps.answers.mockRejectedValue(new Error('fetch failed EHOSTUNREACH'));
    const started = startWda({ udid: UDID, cacheDir: CACHE, ...h.deps });
    await flush();
    h.child.print(READY);
    await expect(started).rejects.toThrow(
      /WebDriverAgent is up but its tunnel http:\/\/\[fd97:eff2:bed2::1\]:8100 did not answer: fetch failed EHOSTUNREACH/,
    );
    expect(h.child.signals).toContain('SIGTERM');
  });

  it('stops WDA when the tunnel cannot be read after the ready line', async () => {
    const h = harness();
    h.deps.run.mockImplementation((file: string) => {
      if (file === XCRUN)
        return Promise.reject(new Error('devicectl: device not found'));
      return Promise.resolve('');
    });
    const started = startWda({ udid: UDID, cacheDir: CACHE, ...h.deps });
    await flush();
    h.child.print(READY);
    await expect(started).rejects.toThrow(/device not found/);
    expect(h.child.signals).toContain('SIGTERM');
  });

  describe('the default answer check, GET /status', () => {
    afterEach(() => vi.unstubAllGlobals());
    const withoutAnswers = (h: ReturnType<typeof harness>) => {
      const { answers: _unused, ...rest } = h.deps;
      return rest;
    };

    it('asks the tunnel URL for /status and hands WDA on at 200', async () => {
      const fetch = vi.fn<(url: string) => Promise<Response>>(() =>
        Promise.resolve(new Response('{}', { status: 200 })),
      );
      vi.stubGlobal('fetch', fetch);
      const h = harness();
      const started = startWda({
        udid: UDID,
        cacheDir: CACHE,
        ...withoutAnswers(h),
      });
      await flush();
      h.child.print(READY);
      await started;
      expect(fetch.mock.calls[0]?.[0]).toBe(
        'http://[fd97:eff2:bed2::1]:8100/status',
      );
    });

    it('names the network error code and the ceiling', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(() => {
          return Promise.reject(
            new TypeError('fetch failed', {
              cause: { code: 'EHOSTUNREACH' },
            }),
          );
        }),
      );
      const h = harness();
      const started = startWda({
        udid: UDID,
        cacheDir: CACHE,
        ...withoutAnswers(h),
      });
      await flush();
      h.child.print(READY);
      await expect(started).rejects.toThrow(
        /did not answer: GET \/status: fetch failed EHOSTUNREACH \(ceiling 10 s\)/,
      );
    });

    it('refuses an answer that is not 200', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(() => Promise.resolve(new Response('', { status: 503 }))),
      );
      const h = harness();
      const started = startWda({
        udid: UDID,
        cacheDir: CACHE,
        ...withoutAnswers(h),
      });
      await flush();
      h.child.print(READY);
      await expect(started).rejects.toThrow(/GET \/status answered 503/);
    });
  });
});
