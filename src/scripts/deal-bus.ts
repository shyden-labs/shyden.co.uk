/**
 * The deal's audio wiring (#1339), out of the page script so it is tested:
 * which built URL each recording is served at, the one AudioContext and the
 * bus every voice is sent to, and the recordings decoded on first use.
 */
import {
  DEAL_LIMITER,
  DEAL_OUT_GAIN,
  ROOM_S,
  ROOM_WET,
  roomImpulse,
} from '../lib/dealSound';

/** Each recording's name (SFX_MANIFEST) to the URL Vite built its file at;
 *  a name whose file was not built is left out, and plays its tone. */
export function sfxUrlsByName(
  manifest: Readonly<Record<string, string>>,
  builtUrls: Readonly<Record<string, string>>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(manifest).flatMap(([name, file]) => {
      const url = builtUrls[`../assets/sfx/${file}`];
      return url ? [[name, url]] : [];
    }),
  );
}

export interface DealBus {
  /** The AudioContext and the bus, made on the first call, once. */
  ensure(): { ctx: AudioContext; bus: AudioNode };
  /** Whether a context exists yet, so a stop never makes one. */
  started(): boolean;
}

/**
 * The approved preview's chain, made lazily so a page that plays nothing
 * makes no AudioContext:
 *
 *   voice → dry ─────────────────────→ out (0.8) → limiter → destination
 *         └ room (convolver, 0.28) ─┘
 */
export function createDealBus(
  makeContext: () => AudioContext,
  rng: () => number,
): DealBus {
  let made: { ctx: AudioContext; bus: AudioNode } | null = null;
  return {
    started: () => made !== null,
    ensure() {
      if (made) return made;
      const ctx = makeContext();
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = DEAL_LIMITER.thresholdDb;
      limiter.ratio.value = DEAL_LIMITER.ratio;
      limiter.attack.value = DEAL_LIMITER.attackS;
      limiter.release.value = DEAL_LIMITER.releaseS;
      limiter.connect(ctx.destination);
      const out = ctx.createGain();
      out.gain.value = DEAL_OUT_GAIN;
      out.connect(limiter);
      const dry = ctx.createGain();
      dry.connect(out);
      const room = ctx.createConvolver();
      const impulse = ctx.createBuffer(
        2,
        Math.round(ctx.sampleRate * ROOM_S),
        ctx.sampleRate,
      );
      impulse.getChannelData(0).set(roomImpulse(ctx.sampleRate, rng));
      impulse.getChannelData(1).set(roomImpulse(ctx.sampleRate, rng));
      room.buffer = impulse;
      const wet = ctx.createGain();
      wet.gain.value = ROOM_WET;
      dry.connect(room).connect(wet).connect(out);
      made = { ctx, bus: dry };
      return made;
    },
  };
}

/** A recording by name, and `warm()` to decode them all ahead of use. */
export type SampleCache = ((name: string) => AudioBuffer | null) & {
  warm: () => void;
};

/**
 * A recording by name, if it is decoded RIGHT NOW, else null, so a call
 * never waits. `warm()` starts every recording's decode as soon as sound is
 * wanted, so the first deal of a visit finds them ready (#1502: decoding on
 * first use landed too late for that note, and the first deal played its
 * stand-in tones). A miss before then starts that recording's decode too.
 * Each recording is decoded once, however often it is warmed or asked for.
 * A failed fetch or a browser that cannot decode AAC leaves it null for
 * good: deal-audio then plays its tone. Never throws.
 */
export function createSampleCache(deps: {
  urls: Readonly<Record<string, string>>;
  bytes: (url: string) => Promise<ArrayBuffer | null>;
  decode: (bytes: ArrayBuffer) => Promise<AudioBuffer>;
}): SampleCache {
  const decoded = new Map<string, AudioBuffer>();
  const attempted = new Set<string>();
  const startDecode = (name: string): void => {
    const url = deps.urls[name];
    if (!url || attempted.has(name)) return;
    attempted.add(name);
    void (async () => {
      try {
        const bytes = await deps.bytes(url);
        if (!bytes) return;
        // decodeAudioData detaches what it is given: hand it a copy.
        decoded.set(name, await deps.decode(bytes.slice(0)));
      } catch {
        // No AAC, or a broken file: this name stays on its tone.
      }
    })();
  };
  const sample = (name: string): AudioBuffer | null => {
    const ready = decoded.get(name);
    if (ready) return ready;
    startDecode(name);
    return null;
  };
  const warm = (): void => {
    for (const name of Object.keys(deps.urls)) startDecode(name);
  };
  return Object.assign(sample, { warm });
}
