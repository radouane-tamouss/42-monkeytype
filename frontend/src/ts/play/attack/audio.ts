const effects = {
  shot: { from: 950, to: 350, duration: 0.11, volume: 0.055, type: "triangle" },
  impact: {
    from: 240,
    to: 110,
    duration: 0.08,
    volume: 0.045,
    type: "triangle",
  },
  destroy: {
    from: 165,
    to: 38,
    duration: 0.28,
    volume: 0.13,
    type: "sawtooth",
  },
  miss: { from: 155, to: 130, duration: 0.08, volume: 0.045, type: "sine" },
  breach: { from: 95, to: 42, duration: 0.3, volume: 0.14, type: "triangle" },
} as const;

export class AttackAudio {
  private context?: AudioContext;

  enable(): void {
    try {
      this.context ??= new AudioContext();
      if (this.context.state === "suspended") {
        void this.context.resume().catch(() => undefined);
      }
    } catch {
      // Audio is optional on browsers without Web Audio.
    }
  }

  play(effect: keyof typeof effects): void {
    const ctx = this.context;
    if (ctx?.state !== "running") return;
    const { from, to, duration, volume, type } = effects[effect];
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    const start = ctx.currentTime;
    const end = start + duration;

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, end);
    envelope.gain.setValueAtTime(0.001, start);
    envelope.gain.exponentialRampToValueAtTime(volume, start + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.001, end);
    oscillator.connect(envelope).connect(ctx.destination);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start(start);
    oscillator.stop(end);
  }

  close(): void {
    void this.context?.close().catch(() => undefined);
  }
}
