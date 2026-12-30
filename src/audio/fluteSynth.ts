import type { AudioClock } from './AudioClock';

interface ActiveVoice {
  semitoneOffset: number;
  endTime: number;
  oscs: OscillatorNode[];
  gains: GainNode[];
  masterGain: GainNode;
  noiseSrc: AudioBufferSourceNode | null;
  filter: BiquadFilterNode;
}

/**
 * Soft bansuri-like synthesizer:
 * fundamental sine + weak 2nd/3rd harmonics + subtle breath noise + gentle ADSR.
 * Supports live retuning when Flute Scale (Sa) changes mid-play.
 */
export class FluteSynth {
  private clock: AudioClock;
  private busGain: GainNode | null = null;
  private voices = new Set<ActiveVoice>();
  private volume = 0.72;
  private muted = false;
  private suppressed = false;

  constructor(clock: AudioClock) {
    this.clock = clock;
  }

  private ensureBus(): GainNode {
    const ctx = this.clock.ensureContext();
    if (!this.busGain) {
      this.busGain = ctx.createGain();
      this.busGain.gain.value = this.effectiveGain();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 3;
      this.busGain.connect(compressor);
      compressor.connect(ctx.destination);
    }
    return this.busGain;
  }

  private effectiveGain(): number {
    if (this.muted || this.suppressed) return 0;
    return this.volume * 0.42;
  }

  setVolume(volume: number, muted: boolean): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    this.syncBusGain();
  }

  setSuppressed(suppressed: boolean): void {
    this.suppressed = suppressed;
    this.syncBusGain();
  }

  private syncBusGain(): void {
    const ctx = this.clock.getContext();
    if (!ctx || !this.busGain) return;
    this.busGain.gain.setTargetAtTime(this.effectiveGain(), ctx.currentTime, 0.02);
  }

  scheduleNote(
    saHz: number,
    semitoneOffset: number,
    startTime: number,
    durationSec: number,
    options?: { ignoreSuppress?: boolean; gainScale?: number }
  ): void {
    const ctx = this.clock.ensureContext();
    const bus = this.ensureBus();
    const targetDest = options?.ignoreSuppress ? ctx.destination : bus;
    const freq = saHz * Math.pow(2, semitoneOffset / 12);
    const dur = Math.max(0.08, durationSec);
    const endTime = startTime + dur;
    const attack = Math.min(0.045, dur * 0.28);
    const release = Math.min(0.09, dur * 0.35);
    const peakGain = (options?.ignoreSuppress ? this.volume * 0.28 : 1.0) * (options?.gainScale ?? 1.0);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, startTime);
    masterGain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
    const sustainStart = Math.max(startTime + attack, endTime - release);
    masterGain.gain.setValueAtTime(peakGain * 0.88, sustainStart);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, endTime + 0.04);

    // Gentle lowpass softens upper partials like bamboo.
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(5200, freq * 4.5), startTime);
    filter.Q.value = 0.8;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, startTime);
    const g1 = ctx.createGain();
    g1.gain.value = 0.82;

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, startTime);
    const g2 = ctx.createGain();
    g2.gain.value = 0.14;

    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, startTime);
    const g3 = ctx.createGain();
    g3.gain.value = 0.05;

    // Subtle vibrato on sustained notes (> 0.5s).
    const lfoOscs: OscillatorNode[] = [];
    if (dur > 0.52) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 4.6;
      lfoGain.gain.setValueAtTime(0, startTime);
      lfoGain.gain.linearRampToValueAtTime(freq * 0.0055, startTime + 0.25);
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);
      lfo.start(startTime);
      lfo.stop(endTime + 0.06);
      lfoOscs.push(lfo);
    }

    osc1.connect(g1).connect(filter);
    osc2.connect(g2).connect(filter);
    osc3.connect(g3).connect(filter);

    // Subtle breath noise puff.
    let noiseSrc: AudioBufferSourceNode | null = null;
    try {
      noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.clock.getBreathNoiseBuffer();
      noiseSrc.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(Math.min(4000, freq * 2.2), startTime);
      bp.Q.value = 2.2;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, startTime);
      ng.gain.linearRampToValueAtTime(0.11, startTime + attack * 0.8);
      ng.gain.exponentialRampToValueAtTime(0.03, Math.min(endTime, startTime + 0.16));
      ng.gain.exponentialRampToValueAtTime(0.0001, endTime + 0.03);
      noiseSrc.connect(bp).connect(ng).connect(masterGain);
      noiseSrc.start(startTime);
      noiseSrc.stop(endTime + 0.06);
    } catch {
      noiseSrc = null;
    }

    filter.connect(masterGain);
    masterGain.connect(targetDest);

    osc1.start(startTime);
    osc2.start(startTime);
    osc3.start(startTime);
    osc1.stop(endTime + 0.06);
    osc2.stop(endTime + 0.06);
    osc3.stop(endTime + 0.06);

    const voice: ActiveVoice = {
      semitoneOffset,
      endTime: endTime + 0.06,
      oscs: [osc1, osc2, osc3, ...lfoOscs],
      gains: [g1, g2, g3],
      masterGain,
      noiseSrc,
      filter,
    };
    this.voices.add(voice);

    osc1.onended = () => {
      this.voices.delete(voice);
      try {
        masterGain.disconnect();
        filter.disconnect();
      } catch {
        // Already disconnected.
      }
    };
  }

  /** Smoothly retunes all currently queued/sounding voices when Sa changes live. */
  retune(saHz: number): void {
    const ctx = this.clock.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const v of this.voices) {
      if (v.endTime <= now) continue;
      const freq = saHz * Math.pow(2, v.semitoneOffset / 12);
      const t = Math.max(now, 0);
      v.oscs[0].frequency.setTargetAtTime(freq, t, 0.025);
      v.oscs[1].frequency.setTargetAtTime(freq * 2, t, 0.025);
      v.oscs[2].frequency.setTargetAtTime(freq * 3, t, 0.025);
      v.filter.frequency.setTargetAtTime(Math.min(5200, freq * 4.5), t, 0.025);
    }
  }

  stopAll(fadeSec = 0.03): void {
    const ctx = this.clock.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const v of this.voices) {
      try {
        v.masterGain.gain.cancelScheduledValues(now);
        v.masterGain.gain.setTargetAtTime(0.0001, now, fadeSec / 3);
        const stopAt = now + fadeSec + 0.02;
        for (const osc of v.oscs) {
          try {
            osc.stop(stopAt);
          } catch {
            // Already stopped.
          }
        }
        v.noiseSrc?.stop(stopAt);
      } catch {
        // Ignore stopped voice.
      }
    }
    this.voices.clear();
  }
}
