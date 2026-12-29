import { describe, it, expect } from 'vitest';
import {
  sfxUrlsByName,
  createDealBus,
  createSampleCache,
} from '../../src/scripts/deal-bus';
import {
  DEAL_LIMITER,
  DEAL_OUT_GAIN,
  ROOM_S,
  ROOM_WET,
} from '../../src/lib/dealSound';
import { createPrng } from '../../src/lib/sfx';

describe('sfxUrlsByName', () => {
  it("maps each recording's name to the URL its file was built at", () => {
    expect(
      sfxUrlsByName(
        { bell: 'bell.m4a', drop: 'drop.m4a' },
        {
          '../assets/sfx/bell.m4a': '/_astro/bell.A1.m4a',
          '../assets/sfx/drop.m4a': '/_astro/drop.B2.m4a',
        },
      ),
    ).toEqual({ bell: '/_astro/bell.A1.m4a', drop: '/_astro/drop.B2.m4a' });
  });

  it('leaves out a name whose file was not built, so it plays its tone', () => {
    expect(
      sfxUrlsByName(
        { bell: 'bell.m4a', drop: 'drop.m4a' },
        { '../assets/sfx/bell.m4a': '/_astro/bell.A1.m4a' },
      ),
    ).toEqual({ bell: '/_astro/bell.A1.m4a' });
  });
});

/** A stand-in AudioContext recording the graph the bus builds. */
class Node {
  readonly outputs: Node[] = [];
  constructor(readonly kind: string) {}
  connect<T extends Node>(target: T): T {
    this.outputs.push(target);
    return target;
  }
}
const param = () => ({ value: 0 });
class Context {
  readonly sampleRate = 1000;
  readonly destination = new Node('destination');
  readonly made: Node[] = [];
  private make<T extends Node>(node: T): T {
    this.made.push(node);
    return node;
  }
  createDynamicsCompressor() {
    return this.make(
      Object.assign(new Node('limiter'), {
        threshold: param(),
        ratio: param(),
        attack: param(),
        release: param(),
      }),
    );
  }
  createGain() {
    return this.make(Object.assign(new Node('gain'), { gain: param() }));
  }
  createConvolver() {
    return this.make(
      Object.assign(new Node('room'), { buffer: null as unknown }),
    );
  }
  createBuffer(channels: number, length: number) {
    const data = Array.from(
      { length: channels },
      () => new Float32Array(length),
    );
    return { length, getChannelData: (c: number) => data[c] };
  }
}

const reaches = (from: Node, to: Node): boolean =>
  from === to || from.outputs.some((next) => reaches(next, to));

describe('createDealBus', () => {
  const setUp = () => {
    let made = 0;
    const ctx = new Context();
    const bus = createDealBus(() => {
      made += 1;
      return ctx as unknown as AudioContext;
    }, createPrng(1339));
    return { ctx, bus, made: () => made };
  };

  it('makes no AudioContext until it is first asked for', () => {
    const { bus, made } = setUp();
    expect(bus.started()).toBe(false);
    expect(made()).toBe(0);
  });

  it('makes exactly one AudioContext however often it is asked', () => {
    const { bus, made } = setUp();
    bus.ensure();
    bus.ensure();
    expect(made()).toBe(1);
    expect(bus.started()).toBe(true);
  });

  it('sends the bus through the limiter to the speakers', () => {
    const { ctx, bus } = setUp();
    const { bus: input } = bus.ensure();
    expect(reaches(input as unknown as Node, ctx.destination)).toBe(true);
  });

  it("sets the limiter and output to the approved preview's values", () => {
    const { ctx, bus } = setUp();
    bus.ensure();
    const limiter = ctx.made.find((n) => n.kind === 'limiter') as unknown as {
      threshold: { value: number };
      ratio: { value: number };
      attack: { value: number };
      release: { value: number };
    };
    expect([
      limiter.threshold.value,
      limiter.ratio.value,
      limiter.attack.value,
      limiter.release.value,
    ]).toEqual([
      DEAL_LIMITER.thresholdDb,
      DEAL_LIMITER.ratio,
      DEAL_LIMITER.attackS,
      DEAL_LIMITER.releaseS,
    ]);
    const gains = ctx.made
      .filter((n) => n.kind === 'gain')
      .map((n) => (n as unknown as { gain: { value: number } }).gain.value);
    expect(gains).toContain(DEAL_OUT_GAIN);
    expect(gains).toContain(ROOM_WET);
  });

  it('sends the dry sound through a room of 4.2 s on two channels', () => {
    const { ctx, bus } = setUp();
    const { bus: input } = bus.ensure();
    const room = ctx.made.find((n) => n.kind === 'room') as unknown as Node & {
      buffer: { length: number; getChannelData: (c: number) => Float32Array };
    };
    expect(reaches(input as unknown as Node, room)).toBe(true);
    expect(room.buffer.length).toBe(Math.round(1000 * ROOM_S));
    expect(room.buffer.getChannelData(0).some((v) => v !== 0)).toBe(true);
    expect(room.buffer.getChannelData(1)).not.toEqual(
      room.buffer.getChannelData(0),
    );
  });
});

describe('createSampleCache', () => {
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
  const setUp = (
    options: { bytes?: ArrayBuffer | null; decodeFails?: boolean } = {},
  ) => {
    const fetched: string[] = [];
    let decodes = 0;
    const buffer = { name: 'decoded' } as unknown as AudioBuffer;
    const sample = createSampleCache({
      urls: { bell: '/_astro/bell.m4a' },
      bytes: async (url) => {
        fetched.push(url);
        return options.bytes === undefined ? new ArrayBuffer(8) : options.bytes;
      },
      decode: async () => {
        decodes += 1;
        if (options.decodeFails) throw new Error('no AAC');
        return buffer;
      },
    });
    return { sample, fetched, decodes: () => decodes, buffer };
  };

  it('answers null at once while a recording is not ready, and starts its decode', async () => {
    const { sample, fetched } = setUp();
    expect(sample('bell')).toBeNull();
    await flush();
    expect(fetched).toEqual(['/_astro/bell.m4a']);
  });

  it('answers the decoded recording once it is ready', async () => {
    const { sample, buffer } = setUp();
    sample('bell');
    await flush();
    expect(sample('bell')).toBe(buffer);
  });

  it('decodes each recording once, however often it is asked for', async () => {
    const { sample, decodes } = setUp();
    sample('bell');
    sample('bell');
    await flush();
    sample('bell');
    expect(decodes()).toBe(1);
  });

  it('answers null for good, without throwing, when the fetch failed', async () => {
    const { sample, decodes } = setUp({ bytes: null });
    sample('bell');
    await flush();
    expect(sample('bell')).toBeNull();
    expect(decodes()).toBe(0);
  });

  it('answers null for good, without throwing, when the browser cannot decode it', async () => {
    const { sample } = setUp({ decodeFails: true });
    sample('bell');
    await flush();
    expect(sample('bell')).toBeNull();
  });

  it('answers null for a name with no built file, and fetches nothing', async () => {
    const { sample, fetched } = setUp();
    expect(sample('whoosh')).toBeNull();
    await flush();
    expect(fetched).toEqual([]);
  });

  // #1502: a decode started only when a recording is first asked for lands
  // too late for that note, so the first deal of a visit played sine tones
  // (the bell's 1047 Hz among them) instead of its ending's recordings.
  describe('warm', () => {
    const setUpTwo = () => {
      const decoded: string[] = [];
      const sample = createSampleCache({
        urls: { bell: '/_astro/bell.m4a', sparkle: '/_astro/sparkle.m4a' },
        bytes: async (url) => new TextEncoder().encode(url).buffer,
        decode: async (bytes) => {
          const url = new TextDecoder().decode(bytes);
          decoded.push(url);
          return { url } as unknown as AudioBuffer;
        },
      });
      return { sample, decoded };
    };

    it('decodes every built recording before any is asked for', async () => {
      const { sample, decoded } = setUpTwo();
      sample.warm();
      await flush();
      expect(decoded.toSorted()).toEqual([
        '/_astro/bell.m4a',
        '/_astro/sparkle.m4a',
      ]);
      expect(sample('bell')).toEqual({ url: '/_astro/bell.m4a' });
      expect(sample('sparkle')).toEqual({ url: '/_astro/sparkle.m4a' });
    });

    it('decodes each recording once, however often it is warmed or asked for', async () => {
      const { sample, decoded } = setUpTwo();
      sample.warm();
      sample('bell');
      sample.warm();
      await flush();
      sample('bell');
      expect(decoded).toHaveLength(2);
    });
  });
});
