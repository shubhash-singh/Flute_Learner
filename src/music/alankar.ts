import { parseNotation } from './parser';

export type AlankarPresetId =
  | 'single'
  | 'doubled'
  | 'pairs'
  | 'threes'
  | 'fours'
  | 'skip-one'
  | 'custom';

export interface AlankarPreset {
  id: AlankarPresetId;
  label: string;
  description: string;
  pattern: string;
}

export const ALANKAR_PRESETS: readonly AlankarPreset[] = [
  { id: 'single', label: 'Single', description: 'S R G m P D N S\'', pattern: '1' },
  { id: 'doubled', label: 'Doubled', description: 'S S R R G G ...', pattern: '11' },
  { id: 'pairs', label: 'Pairs (SR RG)', description: 'SR RG Gm mP ...', pattern: '12' },
  { id: 'threes', label: 'Threes (SRG RGm)', description: 'SRG RGm GmP ...', pattern: '123' },
  { id: 'fours', label: 'Fours (SRGm RGmP)', description: 'SRGm RGmP ...', pattern: '1234' },
  { id: 'skip-one', label: 'Skip-One (SG Rm)', description: 'SG Rm GP mD ...', pattern: '13' },
];

export interface AlankarResult {
  notation: string;
  error?: string;
}

function extractDegreeTokens(line: string): string[] {
  const parsed = parseNotation(line);
  return parsed.notes.map((n) => n.raw);
}

/**
 * Parses a custom degree pattern such as "123", "1 3 2", "1213", or "1-2-3".
 * Returns 0-based relative degree offsets (e.g. "132" -> [0, 2, 1]).
 */
export function parseDegreePattern(raw: string): number[] | string {
  const cleaned = raw.trim();
  if (!cleaned) return 'Enter a degree pattern (for example "123" or "13").';
  const digits = cleaned.match(/[1-8]/g);
  if (!digits || digits.length === 0) {
    return 'Use digits 1 to 8 to describe scale degrees (e.g. "123", "13", "121").';
  }
  const invalid = cleaned.replace(/[\s,\-1-8]/g, '');
  if (invalid.length > 0) {
    return `Unexpected character "${invalid[0]}" in degree pattern. Use digits 1–8.`;
  }
  return digits.map((d) => Number(d) - 1);
}

function buildDirectionPhrases(tokens: string[], offsets: number[]): string[] {
  if (tokens.length === 0 || offsets.length === 0) return [];
  const maxOffset = Math.max(...offsets);
  const phraseCount = tokens.length - maxOffset;
  if (phraseCount <= 0) {
    // Pattern spans more degrees than the scale has: clamp to available tokens.
    return [offsets.map((off) => tokens[Math.min(tokens.length - 1, off)]).join(' ')];
  }
  const groups: string[] = [];
  for (let start = 0; start < phraseCount; start++) {
    const phrase = offsets.map((off) => tokens[start + off]).join(' ');
    groups.push(phrase);
  }
  return groups;
}

/**
 * Generates ascending (aroha) then descending (avaroha) alankar notation
 * using the degrees of a chosen scale or raag.
 */
export function generateAlankar(
  aroha: string,
  avaroha: string,
  patternStr: string
): AlankarResult {
  const ascTokens = extractDegreeTokens(aroha);
  const descTokens = extractDegreeTokens(avaroha);
  if (ascTokens.length < 2 || descTokens.length < 2) {
    return { notation: '', error: 'Aroha and avaroha must each contain at least 2 notes.' };
  }

  const offsets = parseDegreePattern(patternStr);
  if (typeof offsets === 'string') {
    return { notation: '', error: offsets };
  }

  const ascGroups = buildDirectionPhrases(ascTokens, offsets);
  const descGroups = buildDirectionPhrases(descTokens, offsets);

  const joinGroups = (groups: string[]) => groups.join(' | ');
  if (ascGroups.length === 1 && descGroups.length === 1) {
    return { notation: `${ascGroups[0]} | ${descGroups[0]}` };
  }

  return {
    notation: `${joinGroups(ascGroups)}\n${joinGroups(descGroups)}`,
  };
}
