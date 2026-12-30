import { beatsToSeconds } from '../music/timeline';
import type { NoteEvent, ParsedPiece } from '../music/types';
import type { MetronomeClick } from './droneAndClick';
import type { FluteSynth } from './fluteSynth';

export interface PlaybackSnapshot {
  isPlaying: boolean;
  beat: number;
  countInBeat: number | null;
  waitPaused: boolean;
  audioUnlocked: boolean;
  ended: boolean;
}

export interface MixerOptions {
  melodyVolume: number;
  melodyMuted: boolean;
  droneVolume: number;
  droneMuted: boolean;
  clickVolume: number;
  clickMuted: boolean;
}

export function wrapLoopBeat(
  rawBeat: number,
  loop: { startBeat: number; endBeat: number } | null
): number {
  if (loop && rawBeat >= loop.startBeat && loop.endBeat > loop.startBeat && rawBeat >= loop.endBeat) {
    return loop.startBeat + ((rawBeat - loop.startBeat) % (loop.endBeat - loop.startBeat));
  }
  return rawBeat;
}

export interface ScheduleWindowArgs {
  parsed: ParsedPiece;
  synth: FluteSynth;
  click: MetronomeClick;
  saHz: number;
  bpm: number;
  beatsPerBar: number;
  now: number;
  anchorTime: number;
  anchorBeat: number;
  horizonBeat: number;
  loop: { startBeat: number; endBeat: number } | null;
  nextNoteIdx: number;
  nextClickBeat: number;
}

export function scheduleLookaheadWindow(args: ScheduleWindowArgs): {
  nextNoteIdx: number;
  nextClickBeat: number;
} {
  const {
    parsed,
    synth,
    click,
    saHz,
    bpm,
    beatsPerBar,
    now,
    anchorTime,
    anchorBeat,
    horizonBeat,
    loop,
  } = args;

  let nextNoteIdx = args.nextNoteIdx;
  let nextClickBeat = args.nextClickBeat;
  const total = parsed.totalBeats;
  const notes = parsed.notes;

  while (nextNoteIdx < notes.length) {
    const n = notes[nextNoteIdx];
    if (loop && n.startBeat >= loop.endBeat) {
      nextNoteIdx = notes.length;
      break;
    }
    if (n.startBeat > horizonBeat) break;
    const startTime = anchorTime + beatsToSeconds(n.startBeat - anchorBeat, bpm);
    if (startTime >= now - 0.03) {
      const durSec = beatsToSeconds(n.durationBeats, bpm) * 0.94;
      synth.scheduleNote(saHz, n.semitoneOffset ?? 0, Math.max(now, startTime), durSec);
    }
    nextNoteIdx++;
  }

  while (nextClickBeat <= horizonBeat) {
    if (loop && nextClickBeat >= loop.endBeat) break;
    if (!loop && nextClickBeat >= total) break;
    const clickTime = anchorTime + beatsToSeconds(nextClickBeat - anchorBeat, bpm);
    if (clickTime >= now - 0.02) {
      if (nextClickBeat < 0) {
        click.scheduleClick(Math.max(now, clickTime), nextClickBeat === -4, true);
      } else {
        const isBeatOne =
          ((nextClickBeat % beatsPerBar) + beatsPerBar) % beatsPerBar === 0;
        click.scheduleClick(Math.max(now, clickTime), isBeatOne, false);
      }
    }
    nextClickBeat += 1;
  }

  return { nextNoteIdx, nextClickBeat };
}

export function resolveNextWaitNote(
  notes: NoteEvent[],
  pausedBeat: number,
  loop: { startBeat: number; endBeat: number } | null
): NoteEvent | null {
  if (notes.length === 0) return null;
  const cur = notes.findIndex((n) => Math.abs(n.startBeat - pausedBeat) < 1e-3);
  const nextIdx =
    cur >= 0 ? cur + 1 : notes.findIndex((n) => n.startBeat > pausedBeat + 1e-4);

  if (nextIdx >= 0 && nextIdx < notes.length) {
    const candidate = notes[nextIdx];
    if (loop && candidate.startBeat >= loop.endBeat - 1e-4) {
      return notes.find((n) => n.startBeat >= loop.startBeat - 1e-4) ?? null;
    }
    return candidate;
  }
  if (loop) {
    return notes.find((n) => n.startBeat >= loop.startBeat - 1e-4) ?? null;
  }
  return null;
}
