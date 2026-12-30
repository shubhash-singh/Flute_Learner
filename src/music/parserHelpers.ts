import {
  formatSwaraId,
  isSwaraSymbol,
  semitoneOffsetFromSwara,
} from './swaras';
import type { BarRange, NoteEvent, ParsedHeaders, SwaraSymbol } from './types';

export interface ParsedToken {
  swara: SwaraSymbol;
  octave: number;
  semitoneOffset: number;
  swaraId: string;
}

export interface RawSlot {
  text: string;
  col: number;
}

export function parseSwaraToken(token: string): ParsedToken | string {
  if (!token) return 'Empty token';

  const match = token.match(/^(\.)?([A-Za-z])(')?$/);
  if (!match) {
    if (token.includes("''") || token.includes('..')) {
      return `Only one octave mark ("." or "'") is supported: "${token}"`;
    }
    if (token.startsWith('.') && token.endsWith("'")) {
      return `Cannot combine lower "." and upper "'" octave marks: "${token}"`;
    }
    return `Unknown notation token "${token}". Expected a swara (S r R g G m M P d D n N), "-", "_", "|", or "[...]"`;
  }

  const [, dot, letter, quote] = match;
  if (dot && quote) {
    return `Cannot combine lower "." and upper "'" octave marks: "${token}"`;
  }
  if (!isSwaraSymbol(letter)) {
    const hint =
      letter.toLowerCase() === 's' || letter.toLowerCase() === 'p'
        ? ' (S and P are always uppercase)'
        : '';
    return `Invalid swara "${letter}" in "${token}"${hint}`;
  }

  const octave = dot ? -1 : quote ? 1 : 0;
  return {
    swara: letter,
    octave,
    semitoneOffset: semitoneOffsetFromSwara(letter, octave),
    swaraId: formatSwaraId(letter, octave),
  };
}

export function parseHeaderLine(trimmed: string, headers: ParsedHeaders): void {
  const m = trimmed.match(/^#\s*(title|bpm|sa|beatsPerBar)\s*:\s*(.*)$/i);
  if (!m) return;
  const key = m[1].toLowerCase();
  const value = m[2].trim();
  if (!value) return;
  if (key === 'title') headers.title = value;
  else if (key === 'sa') headers.sa = value;
  else if (key === 'bpm') {
    const n = Number(value);
    if (Number.isFinite(n) && n >= 30 && n <= 200) headers.bpm = Math.round(n);
  } else if (key === 'beatsperbar') {
    const n = Number(value);
    if (Number.isFinite(n) && n >= 1 && n <= 16) headers.beatsPerBar = Math.round(n);
  }
}

export function tokenizeSlice(slice: string, baseCol: number): RawSlot[] {
  const tokens: RawSlot[] = [];
  let i = 0;
  while (i < slice.length) {
    while (i < slice.length && /\s/.test(slice[i])) i++;
    if (i >= slice.length) break;
    const start = i;
    while (i < slice.length && !/\s/.test(slice[i])) i++;
    tokens.push({ text: slice.slice(start, i), col: baseCol + start });
  }
  return tokens;
}

export function computeBarRanges(
  events: NoteEvent[],
  totalBeats: number,
  hasExplicitBars: boolean,
  beatsPerBar: number
): BarRange[] {
  if (totalBeats <= 0) return [];
  if (!hasExplicitBars) {
    const size = Math.max(1, beatsPerBar);
    const count = Math.ceil(totalBeats / size);
    return Array.from({ length: count }, (_, idx) => ({
      barIndex: idx,
      startBeat: idx * size,
      endBeat: Math.min(totalBeats, (idx + 1) * size),
    }));
  }

  const maxBar = events.reduce((m, e) => Math.max(m, e.barIndex), 0);
  const ranges: BarRange[] = [];
  for (let b = 0; b <= maxBar; b++) {
    const barEvents = events.filter((e) => e.barIndex === b);
    if (barEvents.length === 0) continue;
    const startBeat = barEvents[0].startBeat;
    const endBeat = Math.max(...barEvents.map((e) => e.startBeat + e.durationBeats));
    ranges.push({ barIndex: b, startBeat, endBeat });
  }
  return ranges;
}
