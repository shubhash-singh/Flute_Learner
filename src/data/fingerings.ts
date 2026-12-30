import type { BreathHint, FingeringEntry, HoleState, SwaraSymbol } from '../music/types';

/**
 * Single editable 6-hole bansuri fingering chart.
 * Holes are numbered 1 to 6 from the blowing end.
 * X = closed, H = half-covered, O = open.
 * Verify half-hole patterns with your teacher for your specific flute.
 */
export const FINGERING_SOURCE: Record<SwaraSymbol, string> = {
  S: 'XXXOOO',
  r: 'XXHOOO',
  R: 'XXOOOO',
  g: 'XHOOOO',
  G: 'XOOOOO',
  m: 'HOOOOO',
  M: 'OOOOOO',
  P: 'XXXXXX',
  d: 'XXXXXH',
  D: 'XXXXXO',
  n: 'XXXXHO',
  N: 'XXXXOO',
};

export const PLAYABLE_RANGE_LABEL = ".P to P'";

function parsePattern(
  pattern: string
): [HoleState, HoleState, HoleState, HoleState, HoleState, HoleState] {
  const chars = pattern.split('') as HoleState[];
  return [chars[0], chars[1], chars[2], chars[3], chars[4], chars[5]];
}

export const FINGERINGS: Record<SwaraSymbol, FingeringEntry> = (
  Object.keys(FINGERING_SOURCE) as SwaraSymbol[]
).reduce(
  (acc, swara) => {
    const pattern = FINGERING_SOURCE[swara];
    acc[swara] = {
      swara,
      pattern,
      holes: parsePattern(pattern),
    };
    return acc;
  },
  {} as Record<SwaraSymbol, FingeringEntry>
);

export function getFingering(swara: SwaraSymbol): FingeringEntry {
  return FINGERINGS[swara];
}

export function getBreathHint(octave: number): BreathHint {
  if (octave < 0) return 'gentle';
  if (octave > 0) return 'strong';
  return 'medium';
}

export function getBreathDescription(hint: BreathHint): string {
  switch (hint) {
    case 'gentle':
      return 'Gentle breath (mandra / lower octave)';
    case 'medium':
      return 'Medium steady breath (madhya / middle octave)';
    case 'strong':
      return 'Strong focused breath (taar / upper octave)';
  }
}
