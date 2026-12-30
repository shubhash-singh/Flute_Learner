import { PitchDetector } from 'pitchy';
import { median } from '../music/pitchScoring';

export interface MicSample {
  hz: number;
  clarity: number;
  rms: number;
  timestampMs: number;
}

export type MicErrorKind = 'denied' | 'missing' | 'unsupported' | 'unknown';

export interface MicStartResult {
  ok: boolean;
  errorKind?: MicErrorKind;
  message?: string;
}

export interface RecordedTake {
  blob: Blob;
  mimeType: string;
  durationMs: number;
}

const MIN_RMS = 0.015;
const MIN_CLARITY = 0.86;
const SMOOTH_WINDOW = 5;

/**
 * On-device microphone pitch detector using pitchy (McLeod method) on
 * AnalyserNode.getFloatTimeDomainData. Never records or uploads audio.
 */
export class MicEngine {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private detector: PitchDetector<Float32Array> | null = null;
  private buffer: Float32Array<ArrayBuffer> = new Float32Array(2048);
  private rafId: number | null = null;
  private recentHz: number[] = [];
  private active = false;
  private onSample?: (sample: MicSample | null) => void;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private recordStartMs = 0;

  isActive(): boolean {
    return this.active;
  }

  isRecording(): boolean {
    return this.recorder !== null && this.recorder.state === 'recording';
  }

  startRecording(): boolean {
    if (!this.active || !this.stream || typeof MediaRecorder === 'undefined') return false;
    if (this.recorder && this.recorder.state === 'recording') return true;

    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/ogg;codecs=opus',
    ];
    const mimeType = candidates.find((t) => MediaRecorder.isTypeSupported(t));
    try {
      const rec = mimeType
        ? new MediaRecorder(this.stream, { mimeType })
        : new MediaRecorder(this.stream);
      this.chunks = [];
      this.recordStartMs = performance.now();
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) this.chunks.push(e.data);
      };
      rec.start(250);
      this.recorder = rec;
      return true;
    } catch {
      this.recorder = null;
      this.chunks = [];
      return false;
    }
  }

  stopRecording(): Promise<RecordedTake | null> {
    const rec = this.recorder;
    if (!rec || rec.state === 'inactive') {
      this.recorder = null;
      return Promise.resolve(null);
    }
    const durationMs = Math.max(0, Math.round(performance.now() - this.recordStartMs));
    return new Promise((resolve) => {
      rec.onstop = () => {
        const mimeType = rec.mimeType || this.chunks[0]?.type || 'audio/webm';
        const blob = new Blob(this.chunks, { type: mimeType });
        this.chunks = [];
        this.recorder = null;
        resolve(blob.size > 0 ? { blob, mimeType, durationMs } : null);
      };
      try {
        rec.stop();
      } catch {
        this.recorder = null;
        this.chunks = [];
        resolve(null);
      }
    });
  }

  async start(onSample: (sample: MicSample | null) => void): Promise<MicStartResult> {
    this.stop();
    this.onSample = onSample;

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return {
        ok: false,
        errorKind: 'unsupported',
        message: 'Microphone access is not available in this browser or context (HTTPS or localhost is required).',
      };
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
        video: false,
      });

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0;
      source.connect(analyser);

      this.stream = stream;
      this.ctx = ctx;
      this.source = source;
      this.analyser = analyser;
      this.buffer = new Float32Array(analyser.fftSize);
      this.detector = PitchDetector.forFloat32Array(analyser.fftSize);
      this.recentHz = [];
      this.active = true;

      this.loop();
      return { ok: true };
    } catch (err) {
      this.stop();
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        return {
          ok: false,
          errorKind: 'denied',
          message:
            'Microphone permission was denied. Enable microphone access in your browser site settings and tap Start again.',
        };
      }
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        return {
          ok: false,
          errorKind: 'missing',
          message: 'No microphone was detected on this device. Connect a mic to use Practice mode.',
        };
      }
      return {
        ok: false,
        errorKind: 'unknown',
        message: `Could not start microphone: ${err instanceof Error ? err.message : 'unknown error'}`,
      };
    }
  }

  private loop = (): void => {
    if (!this.active || !this.analyser || !this.ctx || !this.detector) return;
    this.analyser.getFloatTimeDomainData(this.buffer);

    let sumSq = 0;
    for (let i = 0; i < this.buffer.length; i++) {
      sumSq += this.buffer[i] * this.buffer[i];
    }
    const rms = Math.sqrt(sumSq / this.buffer.length);

    if (rms < MIN_RMS) {
      this.recentHz = [];
      this.onSample?.(null);
    } else {
      const [rawHz, clarity] = this.detector.findPitch(this.buffer, this.ctx.sampleRate);
      if (clarity >= MIN_CLARITY && rawHz >= 120 && rawHz <= 2400) {
        this.recentHz.push(rawHz);
        if (this.recentHz.length > SMOOTH_WINDOW) this.recentHz.shift();
        const smoothedHz = median(this.recentHz) ?? rawHz;
        this.onSample?.({
          hz: smoothedHz,
          clarity,
          rms,
          timestampMs: performance.now(),
        });
      } else {
        this.onSample?.(null);
      }
    }

    this.rafId = window.requestAnimationFrame(this.loop);
  };

  stop(): void {
    this.active = false;
    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.onstop = null;
        this.recorder.stop();
      } catch {
        // Ignore stopped recorder.
      }
    }
    this.recorder = null;
    this.chunks = [];
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.onSample = undefined;
    this.recentHz = [];

    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    try {
      this.source?.disconnect();
      this.analyser?.disconnect();
    } catch {
      // Already disconnected.
    }
    this.source = null;
    this.analyser = null;
    this.detector = null;

    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
