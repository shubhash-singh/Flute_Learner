import { AudioClock } from './AudioClock';
import { FluteSynth } from './fluteSynth';
import { MetronomeClick, TanpuraDrone } from './droneAndClick';
import {
  resolveNextWaitNote,
  scheduleLookaheadWindow,
  wrapLoopBeat,
  type MixerOptions,
  type PlaybackSnapshot,
} from './schedulerTick';
import { beatsToSeconds, getLoopBeatBounds, secondsToBeats } from '../music/timeline';
import type { LoopRange, ParsedPiece } from '../music/types';

export type { PlaybackSnapshot };

const LOOKAHEAD_SEC = 0.14;
const TICK_MS = 25;

export class AudioScheduler {
  readonly clock = new AudioClock();
  readonly synth = new FluteSynth(this.clock);
  readonly drone = new TanpuraDrone(this.clock);
  readonly click = new MetronomeClick(this.clock);

  private parsed: ParsedPiece | null = null;
  private bpm = 72;
  private saHz = 391.995;
  private beatsPerBar = 4;
  private countInEnabled = false;
  private waitMode = false;
  private loopRange: LoopRange = { enabled: false, startBar: 0, endBar: 0 };
  private isPlaying = false;
  private waitPaused = false;
  private ended = false;
  private anchorTime = 0;
  private anchorBeat = 0;
  private pausedBeat = 0;
  private nextNoteIdx = 0;
  private nextClickBeat = 0;
  private timerId: number | null = null;
  private onStateChange?: () => void;

  constructor(onStateChange?: () => void) {
    this.onStateChange = onStateChange;
  }

  private emit(): void { this.onStateChange?.(); }

  setPiece(parsed: ParsedPiece, beatsPerBar: number): void {
    const prevTotal = this.parsed?.totalBeats ?? 0;
    this.parsed = parsed;
    this.beatsPerBar = Math.max(1, beatsPerBar);
    if (this.pausedBeat > parsed.totalBeats || (prevTotal !== parsed.totalBeats && !this.isPlaying)) {
      this.pausedBeat = Math.min(this.pausedBeat, Math.max(0, parsed.totalBeats));
    }
    this.resyncCursors(this.getCurrentBeat());
    this.emit();
  }

  setBpm(bpm: number): void {
    const clamped = Math.max(30, Math.min(200, Math.round(bpm)));
    if (clamped === this.bpm) return;
    if (this.isPlaying && !this.waitPaused && this.clock.getContext()) {
      const now = this.clock.currentTime();
      const beatNow = this.computeLiveBeat(now);
      this.anchorBeat = beatNow;
      this.anchorTime = now;
      this.bpm = clamped;
      this.synth.stopAll(0.02);
      this.resyncCursors(beatNow);
    } else {
      this.bpm = clamped;
    }
    this.emit();
  }

  setSaHz(saHz: number): void { this.saHz = saHz; this.synth.retune(saHz); this.drone.retune(saHz); }
  setCountIn(enabled: boolean): void { this.countInEnabled = enabled; }
  setLoopRange(loop: LoopRange): void { this.loopRange = loop; }
  setPracticeMelodySuppressed(suppressed: boolean): void { this.synth.setSuppressed(suppressed); }

  setWaitMode(enabled: boolean): void {
    this.waitMode = enabled;
    if (!enabled && this.waitPaused && this.isPlaying) {
      this.waitPaused = false;
      this.anchorTime = this.clock.currentTime();
      this.anchorBeat = this.pausedBeat;
      this.resyncCursors(this.anchorBeat);
      this.emit();
    }
  }

  private stopTimer(): void {
    if (this.timerId !== null) { window.clearInterval(this.timerId); this.timerId = null; }
  }

  setMixer(opts: MixerOptions): void {
    this.synth.setVolume(opts.melodyVolume, opts.melodyMuted);
    this.drone.setVolume(opts.droneVolume, opts.droneMuted, this.saHz);
    this.click.setVolume(opts.clickVolume, opts.clickMuted);
  }

  private getLoopBounds() { return this.parsed ? getLoopBeatBounds(this.parsed, this.loopRange) : null; }

  async unlockAndPlaySa(): Promise<void> {
    await this.clock.unlock();
    this.synth.scheduleNote(this.saHz, 0, this.clock.currentTime() + 0.01, 1.1, {
      ignoreSuppress: true,
    });
    this.emit();
  }

  async previewNote(semitoneOffset: number, durationSec = 0.55): Promise<void> {
    await this.clock.unlock();
    this.synth.scheduleNote(this.saHz, semitoneOffset, this.clock.currentTime() + 0.01, durationSec);
  }

  private computeLiveBeat(audioTime: number): number {
    return wrapLoopBeat(
      this.anchorBeat + secondsToBeats(audioTime - this.anchorTime, this.bpm),
      this.getLoopBounds()
    );
  }

  getCurrentBeat(): number {
    if (!this.isPlaying || this.waitPaused || !this.clock.getContext()) return this.pausedBeat;
    return Math.min(this.parsed?.totalBeats ?? 0, this.computeLiveBeat(this.clock.currentTime()));
  }

  getSnapshot(): PlaybackSnapshot {
    const beat = this.getCurrentBeat();
    return {
      isPlaying: this.isPlaying,
      beat: Math.max(0, beat),
      countInBeat: this.isPlaying && beat < 0 ? Math.min(4, Math.floor(beat + 4) + 1) : null,
      waitPaused: this.waitPaused,
      audioUnlocked: this.clock.isUnlocked(),
      ended: this.ended,
    };
  }

  private resyncCursors(beat: number): void {
    const notes = this.parsed?.notes ?? [];
    this.nextNoteIdx = notes.findIndex((n) => n.startBeat >= beat - 1e-4);
    if (this.nextNoteIdx === -1) this.nextNoteIdx = notes.length;
    this.nextClickBeat = beat < 0 ? Math.ceil(beat) : Math.ceil(beat - 1e-4);
  }

  async play(): Promise<void> {
    if (!this.parsed || this.parsed.totalBeats <= 0) return;
    await this.clock.unlock();
    this.drone.ensureRunning();
    this.drone.retune(this.saHz);
    if (this.ended || this.pausedBeat >= this.parsed.totalBeats - 1e-3) {
      const loop = this.getLoopBounds();
      this.pausedBeat = loop ? loop.startBeat : 0;
      this.ended = false;
    }
    const startBeat = this.countInEnabled && this.pausedBeat <= 0.01 ? -4 : this.pausedBeat;
    const now = this.clock.currentTime();
    this.anchorTime = now + 0.02;
    this.anchorBeat = startBeat;
    this.isPlaying = true;
    this.waitPaused = false;
    this.resyncCursors(startBeat);

    if (this.waitMode) {
      const target = this.parsed.notes[this.nextNoteIdx];
      if (target) {
        this.pausedBeat = target.startBeat;
        this.waitPaused = true;
        this.synth.scheduleNote(
          this.saHz,
          target.semitoneOffset ?? 0,
          now + 0.01,
          Math.max(0.35, beatsToSeconds(target.durationBeats, this.bpm))
        );
      }
      this.emit();
      return;
    }
    this.startTimer();
    this.emit();
  }

  pause(): void {
    if (!this.isPlaying) return;
    this.pausedBeat = Math.max(0, this.getCurrentBeat());
    this.isPlaying = false;
    this.waitPaused = false;
    this.stopTimer();
    this.synth.stopAll(0.03);
    this.emit();
  }

  restart(): void {
    const loop = this.getLoopBounds();
    this.ended = false;
    this.seek(loop ? loop.startBeat : 0);
  }

  seek(beat: number): void {
    const clamped = Math.max(0, Math.min(this.parsed?.totalBeats ?? 0, beat));
    this.pausedBeat = clamped;
    this.ended = false;
    this.synth.stopAll(0.02);
    if (this.isPlaying && this.clock.getContext()) {
      this.anchorTime = this.clock.currentTime() + 0.02;
      this.anchorBeat = clamped;
      this.resyncCursors(clamped);
    }
    this.emit();
  }

  advanceWaitNote(): void {
    const notes = this.parsed?.notes ?? [];
    if (notes.length === 0) return;
    const target = resolveNextWaitNote(notes, this.pausedBeat, this.getLoopBounds());
    if (!target) {
      this.pausedBeat = this.parsed?.totalBeats ?? 0;
      this.isPlaying = false;
      this.waitPaused = false;
      this.ended = true;
      this.emit();
      return;
    }
    this.pausedBeat = target.startBeat;
    this.waitPaused = true;
    this.isPlaying = true;
    void this.previewNote(
      target.semitoneOffset ?? 0,
      Math.max(0.32, beatsToSeconds(target.durationBeats, this.bpm))
    );
    this.emit();
  }

  private startTimer(): void {
    this.stopTimer();
    this.timerId = window.setInterval(() => this.tick(), TICK_MS);
    this.tick();
  }

  private tick(): void {
    if (!this.isPlaying || this.waitPaused || !this.parsed) return;
    const ctx = this.clock.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const loop = this.getLoopBounds();
    const rawNow = this.anchorBeat + secondsToBeats(now - this.anchorTime, this.bpm);
    if (loop && rawNow >= loop.endBeat) {
      this.anchorBeat = wrapLoopBeat(rawNow, loop);
      this.anchorTime = now;
      this.resyncCursors(this.anchorBeat);
    } else if (!loop && rawNow >= this.parsed.totalBeats) {
      this.pausedBeat = this.parsed.totalBeats;
      this.isPlaying = false;
      this.ended = true;
      this.stopTimer();
      this.emit();
      return;
    }
    const updated = scheduleLookaheadWindow({
      parsed: this.parsed,
      synth: this.synth,
      click: this.click,
      saHz: this.saHz,
      bpm: this.bpm,
      beatsPerBar: this.beatsPerBar,
      now,
      anchorTime: this.anchorTime,
      anchorBeat: this.anchorBeat,
      horizonBeat: this.anchorBeat + secondsToBeats(now + LOOKAHEAD_SEC - this.anchorTime, this.bpm),
      loop,
      nextNoteIdx: this.nextNoteIdx,
      nextClickBeat: this.nextClickBeat,
    });
    this.nextNoteIdx = updated.nextNoteIdx;
    this.nextClickBeat = updated.nextClickBeat;
  }

  dispose(): void {
    this.stopTimer();
    this.synth.stopAll(0.01);
    this.drone.stop();
    this.clock.dispose();
  }
}
