import { frequencyForSemitoneOffset, hzToMidi } from './pitch';
import { swaraRefFromOffset } from './swaras';
import type {
  MatchedPitch,
  MicRating,
  NoteEvent,
  PracticeSummary,
  SwaraStat,
  TileFeedback,
  TransitionStat,
} from './types';

export const SKIP_ATTACK_MS = 100;

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Computes calibration cents offset relative to a target Sa Hz using the median
 * of stable microphone readings (resistant to octave blips and breath spikes).
 */
export function calibrateSaFromReadings(
  hzSamples: number[],
  targetSaHz: number
): { medianHz: number; centsOffset: number } | null {
  const valid = hzSamples.filter((hz) => Number.isFinite(hz) && hz >= 80 && hz <= 2200);
  if (valid.length < 3) return null;
  const med = median(valid);
  if (med === null) return null;

  // Reject outliers far from the median (e.g. accidental octave jumps).
  const tight = valid.filter((hz) => Math.abs(1200 * Math.log2(hz / med)) < 80);
  const finalHz = median(tight.length >= 3 ? tight : valid) ?? med;
  const centsOffset = Math.round(1200 * Math.log2(finalHz / targetSaHz));
  return { medianHz: finalHz, centsOffset };
}

export function matchPitchToSwara(hz: number, saHz: number): MatchedPitch | null {
  if (!Number.isFinite(hz) || hz <= 0 || !Number.isFinite(saHz) || saHz <= 0) {
    return null;
  }
  const saMidiFloat = hzToMidi(saHz);
  const pitchMidiFloat = hzToMidi(hz);
  const exactOffset = pitchMidiFloat - saMidiFloat;
  const nearestOffset = Math.round(exactOffset);
  const centsError = (exactOffset - nearestOffset) * 100;
  const ref = swaraRefFromOffset(nearestOffset);

  return {
    hz,
    swara: ref.swara,
    octave: ref.octave,
    swaraId: ref.swaraId,
    semitoneOffset: nearestOffset,
    centsError,
    expectedHz: frequencyForSemitoneOffset(saHz, nearestOffset),
  };
}

export function evaluateNoteReading(
  hz: number,
  saHz: number,
  targetOffset: number,
  toleranceCents: number
): { rating: MicRating; centsError: number; isOctaveError: boolean } {
  const expectedHz = frequencyForSemitoneOffset(saHz, targetOffset);
  const totalCents = 1200 * Math.log2(hz / expectedHz);
  const absCents = Math.abs(totalCents);

  if (absCents <= toleranceCents) {
    return { rating: 'hit', centsError: totalCents, isOctaveError: false };
  }

  // Check if the player nailed the right swara pitch class in the wrong octave.
  const octaveDiff = Math.round(totalCents / 1200);
  if (octaveDiff !== 0) {
    const foldedCents = totalCents - octaveDiff * 1200;
    if (Math.abs(foldedCents) <= Math.max(toleranceCents * 1.4, 45)) {
      return { rating: 'octave', centsError: foldedCents, isOctaveError: true };
    }
  }

  if (absCents <= toleranceCents * 2) {
    return { rating: 'close', centsError: totalCents, isOctaveError: false };
  }
  return { rating: 'missed', centsError: totalCents, isOctaveError: false };
}

export function classifyNoteSamples(
  noteId: number,
  samples: Array<{ rating: MicRating; centsError: number }>
): TileFeedback | null {
  if (samples.length === 0) return null;
  let hits = 0;
  let closes = 0;
  let octaves = 0;
  let misses = 0;
  let sumCents = 0;

  for (const s of samples) {
    sumCents += s.centsError;
    if (s.rating === 'hit') hits++;
    else if (s.rating === 'close') closes++;
    else if (s.rating === 'octave') octaves++;
    else misses++;
  }

  const total = samples.length;
  let rating: MicRating = 'missed';
  if (hits / total >= 0.45) rating = 'hit';
  else if (octaves / total >= 0.45) rating = 'octave';
  else if ((hits + closes) / total >= 0.45) rating = 'close';

  return {
    noteId,
    rating,
    avgCentsError: sumCents / total,
    samples: total,
  };
}

function scoreWeight(rating: MicRating): number {
  if (rating === 'hit') return 1;
  if (rating === 'close') return 0.6;
  return 0;
}

export function summarizePracticeSession(
  notes: NoteEvent[],
  feedbackByNoteId: Map<number, TileFeedback>
): PracticeSummary {
  const swaraMap = new Map<string, SwaraStat>();
  const transMap = new Map<string, TransitionStat>();

  let totalNotes = 0;
  let hits = 0;
  let closes = 0;
  let misses = 0;
  let octaves = 0;

  const ensureSwara = (swaraId: string): SwaraStat => {
    let s = swaraMap.get(swaraId);
    if (!s) {
      s = { swaraId, attempts: 0, hits: 0, closes: 0, misses: 0, octaves: 0, accuracy: 0 };
      swaraMap.set(swaraId, s);
    }
    return s;
  };

  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    if (!n.swaraId) continue;
    const fb = feedbackByNoteId.get(n.id);
    if (!fb) continue;

    totalNotes++;
    if (fb.rating === 'hit') hits++;
    else if (fb.rating === 'close') closes++;
    else if (fb.rating === 'octave') octaves++;
    else misses++;

    const sw = ensureSwara(n.swaraId);
    sw.attempts++;
    if (fb.rating === 'hit') sw.hits++;
    else if (fb.rating === 'close') sw.closes++;
    else if (fb.rating === 'octave') sw.octaves++;
    else sw.misses++;

    const prev = notes[i - 1];
    if (prev?.swaraId && prev.swaraId !== n.swaraId) {
      const key = `${prev.swaraId}->${n.swaraId}`;
      let tr = transMap.get(key);
      if (!tr) {
        tr = {
          key,
          fromSwaraId: prev.swaraId,
          toSwaraId: n.swaraId,
          attempts: 0,
          hits: 0,
          closes: 0,
          misses: 0,
          octaves: 0,
          accuracy: 0,
        };
        transMap.set(key, tr);
      }
      tr.attempts++;
      if (fb.rating === 'hit') tr.hits++;
      else if (fb.rating === 'close') tr.closes++;
      else if (fb.rating === 'octave') tr.octaves++;
      else tr.misses++;
    }
  }

  const bySwara = Array.from(swaraMap.values()).map((s) => ({
    ...s,
    accuracy: Math.round(
      ((s.hits * scoreWeight('hit') + s.closes * scoreWeight('close')) / Math.max(1, s.attempts)) * 100
    ),
  }));
  bySwara.sort((a, b) => a.accuracy - b.accuracy);

  const byTransition = Array.from(transMap.values()).map((t) => ({
    ...t,
    accuracy: Math.round(
      ((t.hits * scoreWeight('hit') + t.closes * scoreWeight('close')) / Math.max(1, t.attempts)) * 100
    ),
  }));
  byTransition.sort((a, b) => a.accuracy - b.accuracy);

  const overallAccuracy =
    totalNotes > 0
      ? Math.round(((hits * 1 + closes * 0.6) / totalNotes) * 100)
      : 0;

  return {
    overallAccuracy,
    totalNotes,
    hits,
    closes,
    misses,
    octaves,
    bySwara,
    byTransition,
    weakestTransition: byTransition.length > 0 ? byTransition[0] : null,
  };
}
