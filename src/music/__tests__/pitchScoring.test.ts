import { describe, expect, it } from 'vitest';
import {
  calibrateSaFromReadings,
  classifyNoteSamples,
  evaluateNoteReading,
  matchPitchToSwara,
  summarizePracticeSession,
} from '../pitchScoring';
import { parseNotation } from '../parser';
import type { TileFeedback } from '../types';

describe('pitch scoring & calibration', () => {
  it('computes calibration offset from median while ignoring octave spikes', () => {
    const saHz = 392; // G4
    const slightlySharp = saHz * Math.pow(2, 12 / 1200);
    const cal = calibrateSaFromReadings(
      [slightlySharp, slightlySharp * 1.001, slightlySharp * 0.999, slightlySharp * 2, slightlySharp],
      saHz
    );
    expect(cal).not.toBeNull();
    expect(cal!.centsOffset).toBeGreaterThanOrEqual(11);
    expect(cal!.centsOffset).toBeLessThanOrEqual(13);
  });

  it('matches pitch to nearest swara and flags octave errors separately', () => {
    const saHz = 440;
    const match = matchPitchToSwara(440 * Math.pow(2, 7 / 12), saHz);
    expect(match?.swaraId).toBe('P');
    expect(match?.centsError).toBeCloseTo(0, 1);

    const hit = evaluateNoteReading(440 * Math.pow(2, 10 / 1200), saHz, 0, 30);
    expect(hit.rating).toBe('hit');

    const octErr = evaluateNoteReading(880, saHz, 0, 30);
    expect(octErr.rating).toBe('octave');
    expect(octErr.isOctaveError).toBe(true);
  });

  it('classifies note samples and summarizes weakest transition', () => {
    const parsed = parseNotation('m P m P');
    const fb = new Map<number, TileFeedback>();
    fb.set(parsed.notes[0].id, classifyNoteSamples(parsed.notes[0].id, [{ rating: 'hit', centsError: 4 }])!);
    fb.set(parsed.notes[1].id, classifyNoteSamples(parsed.notes[1].id, [{ rating: 'missed', centsError: 180 }])!);
    fb.set(parsed.notes[2].id, classifyNoteSamples(parsed.notes[2].id, [{ rating: 'hit', centsError: -5 }])!);
    fb.set(parsed.notes[3].id, classifyNoteSamples(parsed.notes[3].id, [{ rating: 'close', centsError: 42 }])!);

    const summary = summarizePracticeSession(parsed.notes, fb);
    expect(summary.totalNotes).toBe(4);
    expect(summary.hits).toBe(2);
    expect(summary.weakestTransition?.key).toBe('m->P');
    expect(summary.weakestTransition?.accuracy).toBe(30); // (0 + 0.6) / 2
  });
});
