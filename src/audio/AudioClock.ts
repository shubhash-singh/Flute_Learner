export class AudioClock {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  getContext(): AudioContext | null {
    return this.ctx;
  }

  ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) {
        throw new Error('Web Audio API is not supported in this browser.');
      }
      this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  isUnlocked(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  async unlock(): Promise<AudioContext> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    // Warm up a tiny silent buffer on iOS Safari to guarantee audio unlocks.
    try {
      const buf = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(ctx.currentTime);
    } catch {
      // Ignore if browser rejects redundant warm-up.
    }
    return ctx;
  }

  currentTime(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  getBreathNoiseBuffer(): AudioBuffer {
    const ctx = this.ensureContext();
    if (!this.noiseBuffer || this.noiseBuffer.sampleRate !== ctx.sampleRate) {
      const length = Math.floor(ctx.sampleRate * 2);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      // Soft pink-ish filtered noise for natural bamboo breath texture.
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.04 * white) / 1.04;
        data[i] = last * 2.5;
      }
      this.noiseBuffer = buffer;
    }
    return this.noiseBuffer;
  }

  dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.noiseBuffer = null;
    }
  }
}
