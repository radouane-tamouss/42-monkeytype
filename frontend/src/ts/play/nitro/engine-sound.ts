export type EngineSound = {
  /** resolves once the recordings are playing, or could not be loaded */
  ready: Promise<void>;
  set: (speed: number) => void;
  stop: () => void;
};

/**
 * Recordings of one engine from low to high revs, all CC0: "racing car engine
 * sound loops" on opengameart.org, made for banditracer.eu.
 */
const LOOPS = [0, 1, 2, 3, 4, 5].map((i) => `/sounds/engine/loop_${i}.wav`);

const loaded = new WeakMap<BaseAudioContext, Promise<AudioBuffer[]>>();

async function loadLoops(ctx: BaseAudioContext): Promise<AudioBuffer[]> {
  let buffers = loaded.get(ctx);
  if (buffers === undefined) {
    buffers = Promise.all(
      LOOPS.map(async (url) => {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`No engine sound at ${url}`);
        return await ctx.decodeAudioData(await response.arrayBuffer());
      }),
    );
    loaded.set(ctx, buffers);
    // try again next time
    buffers.catch(() => loaded.delete(ctx));
  }
  return await buffers;
}

/**
 * How loud each recording is at some revs, and how fast it plays. Neighbours
 * cross over, and their pitch bends a little so the climb has no steps.
 */
export function engineMix(revs: number): { volume: number; rate: number }[] {
  const position = revs * (LOOPS.length - 1);
  return LOOPS.map((_, i) => {
    const away = Math.abs(position - i);
    return {
      volume: away >= 1 ? 0 : Math.cos((away * Math.PI) / 2),
      rate: 1 + Math.max(-1, Math.min(1, position - i)) * 0.07,
    };
  });
}

/** The engine: the recordings loop together and the revs pick between them. */
export function createEngineSound(
  ctx: BaseAudioContext,
  destination: AudioNode = ctx.destination,
): EngineSound {
  const output = ctx.createGain();
  output.gain.value = 0;
  output.connect(destination);
  let voices: { source: AudioBufferSourceNode; gain: GainNode }[] = [];
  let speed = 0;
  let stopped = false;

  const apply = (): void => {
    const now = ctx.currentTime;
    const mix = engineMix(Math.min(1, Math.max(0, speed)));
    for (const [i, { source, gain }] of voices.entries()) {
      const { volume, rate } = mix[i] as { volume: number; rate: number };
      gain.gain.setTargetAtTime(volume, now, 0.05);
      source.playbackRate.setTargetAtTime(rate, now, 0.05);
    }
    output.gain.setTargetAtTime(0.08 * Math.min(1, speed * 4), now, 0.1);
  };

  const start = async (): Promise<void> => {
    let buffers: AudioBuffer[];
    try {
      buffers = await loadLoops(ctx);
    } catch {
      return; // the game plays on without an engine
    }
    if (stopped) return;
    voices = buffers.map((buffer) => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      source.connect(gain).connect(output);
      source.start();
      return { source, gain };
    });
    apply();
  };
  const ready = start();

  return {
    ready,
    set(next) {
      speed = next;
      apply();
    },
    stop() {
      stopped = true;
      const now = ctx.currentTime;
      // fade out first, a sudden stop clicks
      output.gain.setTargetAtTime(0, now, 0.04);
      for (const { source, gain } of voices) {
        source.stop(now + 0.3);
        source.onended = () => {
          source.disconnect();
          gain.disconnect();
        };
      }
    },
  };
}
