type Tone = {
  from: number;
  to: number;
  duration: number;
  volume: number;
  type: OscillatorType;
  /** seconds after the call */
  delay?: number;
};

const effects = {
  word: [{ from: 520, to: 820, duration: 0.07, volume: 0.05, type: "sine" }],
  typo: [{ from: 170, to: 120, duration: 0.07, volume: 0.05, type: "square" }],
  jump: [
    { from: 260, to: 1000, duration: 0.28, volume: 0.07, type: "triangle" },
    { from: 120, to: 480, duration: 0.28, volume: 0.05, type: "sawtooth" },
  ],
  crash: [
    { from: 150, to: 36, duration: 0.4, volume: 0.16, type: "sawtooth" },
    { from: 90, to: 30, duration: 0.5, volume: 0.14, type: "square" },
  ],
  boost: [
    { from: 500, to: 1400, duration: 0.2, volume: 0.06, type: "triangle" },
  ],
  tick: [{ from: 660, to: 660, duration: 0.1, volume: 0.06, type: "sine" }],
  go: [{ from: 990, to: 1320, duration: 0.3, volume: 0.08, type: "triangle" }],
  finish: [
    { from: 523, to: 523, duration: 0.14, volume: 0.07, type: "triangle" },
    {
      from: 659,
      to: 659,
      duration: 0.14,
      volume: 0.07,
      type: "triangle",
      delay: 0.14,
    },
    {
      from: 784,
      to: 784,
      duration: 0.3,
      volume: 0.07,
      type: "triangle",
      delay: 0.28,
    },
  ],
} as const satisfies Record<string, readonly Tone[]>;

export type NitroSound = keyof typeof effects;

/** One context and one engine for the whole page, however many games used it. */
let shared: AudioContext | undefined;
let engine: { oscillator: OscillatorNode; gain: GainNode } | undefined;

/** Small synthesised sounds, nothing to download. */
export class NitroAudio {
  /** Call from a key press or click: browsers only allow sound after one. */
  enable(): void {
    try {
      shared ??= new AudioContext();
      if (shared.state === "suspended") {
        void shared.resume().catch(() => undefined);
      }
    } catch {
      // Audio is optional on browsers without Web Audio.
    }
  }

  private get context(): AudioContext | undefined {
    return shared;
  }

  play(sound: NitroSound): void {
    const ctx = this.context;
    if (ctx === undefined) return;
    if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
    if (ctx.state !== "running") return;
    for (const tone of effects[sound] as readonly Tone[]) this.tone(ctx, tone);
    if (sound === "crash") this.noise(ctx, 0.35, 0.2, 900);
    if (sound === "jump") this.noise(ctx, 0.25, 0.05, 3000);
  }

  private tone(ctx: AudioContext, tone: Tone): void {
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    const start = ctx.currentTime + (tone.delay ?? 0);
    const end = start + tone.duration;
    oscillator.type = tone.type;
    oscillator.frequency.setValueAtTime(tone.from, start);
    oscillator.frequency.exponentialRampToValueAtTime(tone.to, end);
    envelope.gain.setValueAtTime(0.001, start);
    envelope.gain.exponentialRampToValueAtTime(tone.volume, start + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.001, end);
    oscillator.connect(envelope).connect(ctx.destination);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start(start);
    oscillator.stop(end);
  }

  /** A burst of noise: the crunch of a crash, the rush of a jump. */
  private noise(
    ctx: AudioContext,
    duration: number,
    volume: number,
    cutoff: number,
  ): void {
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const envelope = ctx.createGain();
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    envelope.gain.value = volume;
    source.buffer = buffer;
    source.connect(filter).connect(envelope).connect(ctx.destination);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      envelope.disconnect();
    };
    source.start();
  }

  /** An engine hum that climbs with the speed (0 to 1) and fades out at a standstill. */
  setEngine(speed: number): void {
    const ctx = this.context;
    if (ctx === undefined) return;
    if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
    if (ctx.state !== "running") return;
    if (engine === undefined) {
      const oscillator = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      oscillator.type = "sawtooth";
      filter.type = "lowpass";
      filter.frequency.value = 500;
      gain.gain.value = 0;
      oscillator.connect(filter).connect(gain).connect(ctx.destination);
      oscillator.start();
      engine = { oscillator, gain };
    }
    const now = ctx.currentTime;
    engine.oscillator.frequency.setTargetAtTime(55 + speed * 150, now, 0.08);
    engine.gain.gain.setTargetAtTime(0.025 * Math.min(1, speed * 4), now, 0.1);
  }

  stopEngine(): void {
    const current = engine;
    const ctx = this.context;
    engine = undefined;
    if (current === undefined || ctx === undefined) return;
    // fade out first, a sudden stop clicks
    current.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
    try {
      current.oscillator.stop(ctx.currentTime + 0.3);
    } catch {
      // already stopped
    }
    current.oscillator.onended = () => {
      current.oscillator.disconnect();
      current.gain.disconnect();
    };
  }

  /** Leaving a game: the engine stops, the context stays for the next one. */
  close(): void {
    this.stopEngine();
  }
}
