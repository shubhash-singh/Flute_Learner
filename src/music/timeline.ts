import { parseNotation } from './parser';
import { isPlayableOffset } from './swaras';
import type { LaneDef, LoopRange, NoteEvent, ParsedPiece, SwaraSymbol, TimelineData } from './types';

/**
 * Bansuri-natural lane order (from 0 holes closed to 6 holes closed):
 * Ma -> Ga -> Re -> Sa -> Ni -> Dha -> Pa
 */
const BANSURI_LANE_ORDER: readonly SwaraSymbol[] = [
  'M',
  'm',
  'G',
  'g',
  'R',
  'r',
  'S',
  'N',
  'n',
  'D',
  'd',
  'P',
];

export function buildLanes(parsed: ParsedPiece): LaneDef[] {
  const unique = new Map<string, LaneDef>();
  for (const note of parsed.notes) {
    if (!note.swara || note.octave === undefined || !note.swaraId || note.semitoneOffset === undefined) {
      continue;
    }
    if (!unique.has(note.swaraId)) {
      unique.set(note.swaraId, {
        laneIndex: 0,
        swaraId: note.swaraId,
        swara: note.swara,
        octave: note.octave,
        semitoneOffset: note.semitoneOffset,
        isOutOfRange: !isPlayableOffset(note.semitoneOffset),
      });
    }
  }

  const sorted = Array.from(unique.values()).sort((a, b) => {
    const rankA = BANSURI_LANE_ORDER.indexOf(a.swara);
    const rankB = BANSURI_LANE_ORDER.indexOf(b.swara);
    if (rankA !== rankB) return rankA - rankB;
    return b.octave - a.octave;
  });
  sorted.forEach((lane, idx) => {
    lane.laneIndex = idx;
  });
  return sorted;
}

export function buildTimeline(notation: string, beatsPerBar = 4): TimelineData {
  const parsed = parseNotation(notation, beatsPerBar);
  const lanes = buildLanes(parsed);
  const laneBySwaraId = new Map<string, number>();
  for (const lane of lanes) {
    laneBySwaraId.set(lane.swaraId, lane.laneIndex);
  }
  const noteIndexById = new Map<number, number>();
  parsed.notes.forEach((n, idx) => noteIndexById.set(n.id, idx));

  return { parsed, lanes, laneBySwaraId, noteIndexById };
}

export function findActiveNoteIndex(notes: NoteEvent[], beat: number): number {
  if (notes.length === 0) return -1;
  let lo = 0;
  let hi = notes.length - 1;
  let candidate = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (notes[mid].startBeat <= beat + 1e-6) {
      candidate = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (candidate === -1) return -1;
  const note = notes[candidate];
  if (beat < note.startBeat + note.durationBeats - 1e-6) return candidate;
  return -1;
}

export function findCurrentAndNextNotes(
  notes: NoteEvent[],
  beat: number
): { current: NoteEvent | null; next: NoteEvent | null; currentIndex: number } {
  if (notes.length === 0) {
    return { current: null, next: null, currentIndex: -1 };
  }

  const activeIdx = findActiveNoteIndex(notes, beat);
  if (activeIdx >= 0) {
    return {
      current: notes[activeIdx],
      next: notes[activeIdx + 1] ?? null,
      currentIndex: activeIdx,
    };
  }

  // Find the first note starting after the current beat.
  let lo = 0;
  let hi = notes.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (notes[mid].startBeat <= beat + 1e-6) lo = mid + 1;
    else hi = mid;
  }

  return {
    current: null,
    next: notes[lo] ?? null,
    currentIndex: -1,
  };
}

export function getStepTargetBeat(
  notes: NoteEvent[],
  currentBeat: number,
  direction: -1 | 1
): number {
  if (notes.length === 0) return 0;
  const eps = 1e-4;
  if (direction === 1) {
    const next = notes.find((n) => n.startBeat > currentBeat + eps);
    return next ? next.startBeat : notes[notes.length - 1].startBeat;
  }
  for (let i = notes.length - 1; i >= 0; i--) {
    if (notes[i].startBeat < currentBeat - eps) {
      return notes[i].startBeat;
    }
  }
  return notes[0].startBeat;
}

export function getLoopBeatBounds(
  parsed: ParsedPiece,
  loop: LoopRange
): { startBeat: number; endBeat: number } | null {
  if (!loop.enabled || parsed.barRanges.length === 0) return null;
  const maxBar = parsed.barRanges.length - 1;
  const sIdx = Math.max(0, Math.min(maxBar, Math.min(loop.startBar, loop.endBar)));
  const eIdx = Math.max(0, Math.min(maxBar, Math.max(loop.startBar, loop.endBar)));
  const startBar = parsed.barRanges[sIdx];
  const endBar = parsed.barRanges[eIdx];
  if (!startBar || !endBar || endBar.endBeat <= startBar.startBeat) return null;
  return { startBeat: startBar.startBeat, endBeat: endBar.endBeat };
}

export function beatsToSeconds(beats: number, bpm: number): number {
  return (beats * 60) / Math.max(1, bpm);
}

export function secondsToBeats(seconds: number, bpm: number): number {
  return (seconds * Math.max(1, bpm)) / 60;
}

/**
 * Find the earliest contiguous two-note transition occurrence in beats
 * for looping a weakest transition from Practice mode.
 */
export function findTransitionBeatRange(
  notes: NoteEvent[],
  fromSwaraId: string,
  toSwaraId: string
): { startBeat: number; endBeat: number; startBar: number; endBar: number } | null {
  for (let i = 0; i < notes.length - 1; i++) {
    const a = notes[i];
    const b = notes[i + 1];
    if (a.swaraId === fromSwaraId && b.swaraId === toSwaraId) {
      return {
        startBeat: a.startBeat,
        endBeat: b.startBeat + b.durationBeats,
        startBar: a.barIndex,
        endBar: b.barIndex,
      };
    }
  }
  return null;
}

/**
 * Return visible notes within [minBeat, maxBeat] using binary search for
 * O(log n + visible) rendering performance on 2,000+ note pieces.
 */
export function getVisibleNotes(
  notes: NoteEvent[],
  minBeat: number,
  maxBeat: number
): NoteEvent[] {
  if (notes.length === 0) return [];
  // Find rightmost note whose startBeat <= maxBeat.
  let lo = 0;
  let hi = notes.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (notes[mid].startBeat <= maxBeat) lo = mid + 1;
    else hi = mid;
  }
  const endIdx = lo;
  const result: NoteEvent[] = [];
  // Walk backwards only as far as notes could still overlap minBeat.
  // Because held notes can be arbitrarily long, check startBeat + durationBeats.
  for (let i = endIdx - 1; i >= 0; i--) {
    const n = notes[i];
    if (n.startBeat + n.durationBeats >= minBeat) {
      result.push(n);
    } else if (minBeat - n.startBeat > 32) {
      break;
    }
  }
  result.reverse();
  return result;
}
