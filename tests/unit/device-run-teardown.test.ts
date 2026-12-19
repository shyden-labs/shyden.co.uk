import { present } from '../../src/lib/present';
import { describe, expect, it } from 'vitest';
import {
  cleanUpOnSignal,
  launchAndClean,
} from '../../scripts/test-devices.mjs';

/**
 * #1326 AC3: the run's cleanup (tunnels, phone files, the run's Chrome tabs,
 * WebDriverAgent, the preview server) runs whether the groups pass, fail,
 * throw, or the run is stopped by a signal. Every dependency is stood in, so
 * no process starts and no device is touched.
 */

type Group = { name: string; status: 'passed' | 'failed' };

const recorder = () => {
  const events: string[] = [];
  const cleanup = () => {
    events.push('cleanup');
    return Promise.resolve();
  };
  return { events, cleanup };
};

describe('a device run cleans up however its groups end (#1326)', () => {
  it('cleans up once, after every group, when the groups pass', async () => {
    const { events, cleanup } = recorder();
    const groups = await launchAndClean(
      ['desktop', 'android'],
      (name: string): Promise<Group> => {
        events.push(`ran ${name}`);
        return Promise.resolve({ name, status: 'passed' });
      },
      cleanup,
    );
    expect(groups.map((g: Group) => g.status)).toEqual(['passed', 'passed']);
    expect(events).toEqual(['ran desktop', 'ran android', 'cleanup']);
  });

  it('cleans up once, after every group, when a group fails', async () => {
    const { events, cleanup } = recorder();
    const groups = await launchAndClean(
      ['desktop', 'android'],
      (name: string): Promise<Group> => {
        events.push(`ran ${name}`);
        return Promise.resolve({
          name,
          status: name === 'android' ? 'failed' : 'passed',
        });
      },
      cleanup,
    );
    expect(groups.map((g: Group) => g.status)).toEqual(['passed', 'failed']);
    expect(events).toEqual(['ran desktop', 'ran android', 'cleanup']);
  });

  it('cleans up, then hands the error on, when a group throws', async () => {
    const { events, cleanup } = recorder();
    const broken = new Error('the android group could not start');
    const outcome = await launchAndClean(
      ['android'],
      () => {
        events.push('ran android');
        return Promise.reject(broken);
      },
      cleanup,
    ).catch((error: unknown) => error);
    expect(outcome).toBe(broken);
    expect(events).toEqual(['ran android', 'cleanup']);
  });
});

describe('a signal stops the run only after its cleanup (#1326)', () => {
  const signalled = (signal: 'SIGINT' | 'SIGTERM') => {
    const { events, cleanup } = recorder();
    const handlers = new Map<string, () => Promise<void>>();
    cleanUpOnSignal(cleanup, {
      once: (name: string, handler: () => Promise<void>) =>
        handlers.set(name, handler),
      write: (line: string) => events.push(`said ${line.trim()}`),
      exit: (code: number) => events.push(`exit ${code}`),
    });
    return {
      events,
      handlers,
      run: () => present(handlers.get(signal), 'handlers.get(signal)')(),
    };
  };

  it('listens for both Ctrl-C and a stop request', () => {
    expect([...signalled('SIGINT').handlers.keys()]).toEqual([
      'SIGINT',
      'SIGTERM',
    ]);
  });

  it('on Ctrl-C, cleans up before it exits with 130', async () => {
    const { events, run } = signalled('SIGINT');
    await run();
    expect(events).toEqual([
      'said ==> Received SIGINT, cleaning up before exit...',
      'cleanup',
      'exit 130',
    ]);
  });

  it('on a stop request, cleans up before it exits with 143', async () => {
    const { events, run } = signalled('SIGTERM');
    await run();
    expect(events).toEqual([
      'said ==> Received SIGTERM, cleaning up before exit...',
      'cleanup',
      'exit 143',
    ]);
  });
});
