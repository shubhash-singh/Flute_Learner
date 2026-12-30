import type { SwaraId, SwaraMeta, SwaraRef, SwaraSymbol } from './types';

export const SWARA_ORDER: readonly SwaraSymbol[] = [
  'S',
  'r',
  'R',
  'g',
  'G',
  'm',
  'M',
  'P',
  'd',
  'D',
  'n',
  'N',
];

export const SWARA_TABLE: Record<SwaraSymbol, SwaraMeta> = {
  S: {
    symbol: 'S',
    semitone: 0,
    quality: 'shuddh',
    baseName: 'S',
    devanagari: 'सा',
    color: '#e8b85c',
    colorDark: '#8c6b2a',
    degreeIndex: 0,
  },
  r: {
    symbol: 'r',
    semitone: 1,
    quality: 'komal',
    baseName: 'R',
    devanagari: 'रे॒',
    color: '#d96b52',
    colorDark: '#7d3728',
    degreeIndex: 1,
  },
  R: {
    symbol: 'R',
    semitone: 2,
    quality: 'shuddh',
    baseName: 'R',
    devanagari: 'रे',
    color: '#e68867',
    colorDark: '#854935',
    degreeIndex: 1,
  },
  g: {
    symbol: 'g',
    semitone: 3,
    quality: 'komal',
    baseName: 'G',
    devanagari: 'ग॒',
    color: '#3ea377',
    colorDark: '#235e45',
    degreeIndex: 2,
  },
  G: {
    symbol: 'G',
    semitone: 4,
    quality: 'shuddh',
    baseName: 'G',
    devanagari: 'ग',
    color: '#59c795',
    colorDark: '#2e6e52',
    degreeIndex: 2,
  },
  m: {
    symbol: 'm',
    semitone: 5,
    quality: 'shuddh',
    baseName: 'M',
    devanagari: 'म',
    color: '#46a0d9',
    colorDark: '#255a7c',
    degreeIndex: 3,
  },
  M: {
    symbol: 'M',
    semitone: 6,
    quality: 'tivra',
    baseName: 'M',
    devanagari: 'म॑',
    color: '#6ec8f5',
    colorDark: '#2f6d8c',
    degreeIndex: 3,
  },
  P: {
    symbol: 'P',
    semitone: 7,
    quality: 'shuddh',
    baseName: 'P',
    devanagari: 'प',
    color: '#9d8df1',
    colorDark: '#52468f',
    degreeIndex: 4,
  },
  d: {
    symbol: 'd',
    semitone: 8,
    quality: 'komal',
    baseName: 'D',
    devanagari: 'ध॒',
    color: '#d46194',
    colorDark: '#7a3151',
    degreeIndex: 5,
  },
  D: {
    symbol: 'D',
    semitone: 9,
    quality: 'shuddh',
    baseName: 'D',
    devanagari: 'ध',
    color: '#e882b0',
    colorDark: '#874361',
    degreeIndex: 5,
  },
  n: {
    symbol: 'n',
    semitone: 10,
    quality: 'komal',
    baseName: 'N',
    devanagari: 'नि॒',
    color: '#5e8fd9',
    colorDark: '#304e7d',
    degreeIndex: 6,
  },
  N: {
    symbol: 'N',
    semitone: 11,
    quality: 'shuddh',
    baseName: 'N',
    devanagari: 'नि',
    color: '#82b0f2',
    colorDark: '#415f8a',
    degreeIndex: 6,
  },
};

export const MIN_PLAYABLE_OFFSET = -5; // .P (lower Pa)
export const MAX_PLAYABLE_OFFSET = 19; // P' (upper Pa)

export function isSwaraSymbol(ch: string): ch is SwaraSymbol {
  return Object.prototype.hasOwnProperty.call(SWARA_TABLE, ch);
}

export function getSwaraMeta(swara: SwaraSymbol): SwaraMeta {
  return SWARA_TABLE[swara];
}

export function formatSwaraId(swara: SwaraSymbol, octave: number): SwaraId {
  if (octave < 0) return '.'.repeat(Math.abs(octave)) + swara;
  if (octave > 0) return swara + "'".repeat(octave);
  return swara;
}

export function semitoneOffsetFromSwara(swara: SwaraSymbol, octave: number): number {
  return SWARA_TABLE[swara].semitone + octave * 12;
}

export function swaraRefFromOffset(offset: number): SwaraRef {
  const octave = Math.floor(offset / 12);
  const semitone = ((offset % 12) + 12) % 12;
  const swara = SWARA_ORDER[semitone];
  return {
    swara,
    octave,
    swaraId: formatSwaraId(swara, octave),
    semitoneOffset: offset,
  };
}

export function isPlayableOffset(semitoneOffset: number): boolean {
  return semitoneOffset >= MIN_PLAYABLE_OFFSET && semitoneOffset <= MAX_PLAYABLE_OFFSET;
}

export function getDisplayBase(swara: SwaraSymbol, devanagari: boolean): string {
  const meta = SWARA_TABLE[swara];
  if (devanagari) return meta.devanagari;
  return meta.baseName;
}

export function formatSwaraPlain(
  swara: SwaraSymbol,
  octave: number,
  devanagari: boolean
): string {
  const core = getDisplayBase(swara, devanagari);
  const prefix = octave < 0 ? '.'.repeat(Math.abs(octave)) : '';
  const suffix = octave > 0 ? "'".repeat(octave) : '';
  return `${prefix}${core}${suffix}`;
}

export function getSwaraAccessibleName(swara: SwaraSymbol, octave: number): string {
  const meta = SWARA_TABLE[swara];
  const octaveLabel =
    octave < 0 ? 'mandra ' : octave > 0 ? 'taar ' : '';
  const qualityLabel =
    meta.quality === 'komal'
      ? 'komal '
      : meta.quality === 'tivra'
        ? 'tivra '
        : '';
  const names: Record<string, string> = {
    S: 'Sa',
    R: 'Re',
    G: 'Ga',
    M: 'Ma',
    P: 'Pa',
    D: 'Dha',
    N: 'Ni',
  };
  return `${octaveLabel}${qualityLabel}${names[meta.baseName] ?? meta.baseName}`;
}
