import type { AudioClock } from './AudioClock';

/**
 * Tanpura-style drone on low Pa, Sa, and gentle upper Sa overtones.
 * Live-retunes smoothly whenever the user changes Flute Scale.
 */
export class TanpuraDrone {
  private clock: AudioClock;
  private busGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private oscs: Array<{ osc: OscillatorNode; ratio: number }> = [];
  private lfo: OscillatorNode | null = null;
  private running = false;
  private volume = 0.28;
  private muted = true;
  private saHz = 392;

  constructor(clock: AudioClock) {
    this.clock = clock;
  }

  setVolume(volume: number, muted: boolean, saHz?: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    if (saHz !== undefined) this.saHz = saHz;

    if (!this.muted && this.volume > 0 && this.clock.getContext()) {
      this.ensureRunning();
      this.updateGain();
      this.retune(this.saHz);
    } else {
      this.updateGain();
    }
  }

  ensureRunning(): void {
    if (this.running) return;
    const ctx = this.clock.ensureContext();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = Math.max(520, this.saHz * 3.2);
    filter.Q.value = 1.6;

    const busGain = ctx.createGain();
    busGain.gain.value = 0.0001;

    // Classic Pa (.P) - Sa (.S) - Sa (.S) - low Sa (.S/2) warm bed.
    const strings: Array<{ ratio: number; type: OscillatorType; gain: number; detune: number }> = [
      { ratio: 0.3745767, type: 'sawtooth', gain: 0.14, detune: -2 }, // lower Pa (-17 semitones)
      { ratio: 0.5, type: 'sawtooth', gain: 0.24, detune: 0 }, // lower Sa
      { ratio: 0.5, type: 'triangle', gain: 0.16, detune: 2.5 }, // shimmering Sa double
      { ratio: 1.0, type: 'sine', gain: 0.1, detune: -1 }, // subtle middle Sa
    ];

    const oscs: Array<{ osc: OscillatorNode; ratio: number }> = [];
    for (const s of strings) {
      const osc = ctx.createOscillator();
      osc.type = s.type;
      osc.frequency.value = this.saHz * s.ratio;
      osc.detune.value = s.detune;
      const g = ctx.createGain();
      g.gain.value = s.gain;
      osc.connect(g).connect(filter);
      osc.start();
      oscs.push({ osc, ratio: s.ratio });
    }

    // Slow jawari-like filter swell.
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.22;
    lfoGain.gain.value = this.saHz * 0.65;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start();

    filter.connect(busGain).connect(ctx.destination);
    this.filter = filter;
    this.busGain = busGain;
    this.oscs = oscs;
    this.lfo = lfo;
    this.running = true;
    this.updateGain();
  }

  private updateGain(): void {
    const ctx = this.clock.getContext();
    if (!ctx || !this.busGain) return;
    const target = this.muted ? 0.0001 : Math.max(0.0001, this.volume * 0.26);
    this.busGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  }

  retune(saHz: number): void {
    this.saHz = saHz;
    const ctx = this.clock.getContext();
    if (!ctx || !this.running) return;
    const now = ctx.currentTime;
    for (const item of this.oscs) {
      item.osc.frequency.setTargetAtTime(saHz * item.ratio, now, 0.04);
    }
    this.filter?.frequency.setTargetAtTime(Math.max(520, saHz * 3.2), now, 0.05);
  }

  stop(): void {
    if (!this.running) return;
    try {
      for (const item of this.oscs) item.osc.stop();
      this.lfo?.stop();
      this.busGain?.disconnect();
      this.filter?.disconnect();
    } catch {
      // Ignore already-stopped nodes.
    }
    this.oscs = [];
    this.lfo = null;
    this.busGain = null;
    this.filter = null;
    this.running = false;
  }
}

export class MetronomeClick {
  private clock: AudioClock;
  private volume = 0.35;
  private muted = true;

  constructor(clock: AudioClock) {
    this.clock = clock;
  }

  setVolume(volume: number, muted: boolean): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
  }

  scheduleClick(time: number, accent: boolean, force = false): void {
    if ((!force && this.muted) || this.volume <= 0) return;
    const ctx = this.clock.ensureContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1240 : 880, time);
    osc.frequency.exponentialRampToValueAtTime(accent ? 520 : 380, time + 0.04);

    const amp = (force ? Math.max(0.25, this.volume) : this.volume) * (accent ? 0.38 : 0.22);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(amp, time + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);

    osc.connect(gain).connect(ctx.destination);
    osc.start(time);
    osc.stop(time + 0.065);
  }
}
