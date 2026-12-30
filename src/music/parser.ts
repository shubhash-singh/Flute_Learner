import { isPlayableOffset } from './swaras';
import {
  computeBarRanges,
  parseHeaderLine,
  parseSwaraToken,
  tokenizeSlice,
  type ParsedToken,
} from './parserHelpers';
import type { NoteEvent, ParsedHeaders, ParsedPiece, ParseError } from './types';

export { parseSwaraToken } from './parserHelpers';

interface GroupItem {
  kind: 'note' | 'rest';
  parsed?: ParsedToken;
  units: number;
  col: number;
  raw: string;
}

export function parseNotation(input: string, beatsPerBar = 4): ParsedPiece {
  const events: NoteEvent[] = [];
  const errors: ParseError[] = [];
  const headers: ParsedHeaders = {};
  const lines = input.split(/\r?\n/);

  let nextId = 1;
  let currentBeat = 0;
  let barIndex = 0;
  let barHasEvents = false;
  let hasExplicitBars = false;
  let lastNote: NoteEvent | null = null;
  let lastWasRest = false;

  const pushEvent = (ev: NoteEvent) => {
    events.push(ev);
    barHasEvents = true;
  };

  const makeNoteEvent = (
    p: ParsedToken,
    startBeat: number,
    durationBeats: number,
    line: number,
    col: number,
    raw: string
  ): NoteEvent => ({
    id: nextId++,
    kind: 'note',
    swara: p.swara,
    octave: p.octave,
    swaraId: p.swaraId,
    semitoneOffset: p.semitoneOffset,
    startBeat,
    durationBeats,
    barIndex,
    isOutOfRange: !isPlayableOffset(p.semitoneOffset),
    line,
    col,
    raw,
  });

  const makeRestEvent = (
    startBeat: number,
    durationBeats: number,
    line: number,
    col: number
  ): NoteEvent => ({
    id: nextId++,
    kind: 'rest',
    startBeat,
    durationBeats,
    barIndex,
    isOutOfRange: false,
    line,
    col,
    raw: '_',
  });

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const lineNum = lineIdx + 1;
    const line = lines[lineIdx];
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('#')) {
      parseHeaderLine(trimmed, headers);
      continue;
    }

    let i = 0;
    while (i < line.length) {
      while (i < line.length && /\s/.test(line[i])) i++;
      if (i >= line.length) break;
      const ch = line[i];
      const col = i + 1;

      if (ch === '|') {
        hasExplicitBars = true;
        if (barHasEvents) {
          barIndex++;
          barHasEvents = false;
        }
        i++;
        continue;
      }

      if (ch === ']') {
        errors.push({ message: 'Unexpected closing bracket "]"', line: lineNum, col, token: ']' });
        i++;
        continue;
      }

      if (ch === '[') {
        const closeIdx = line.indexOf(']', i + 1);
        const nestedIdx = line.indexOf('[', i + 1);
        if (closeIdx === -1 || (nestedIdx !== -1 && nestedIdx < closeIdx)) {
          errors.push({
            message:
              nestedIdx !== -1 && (closeIdx === -1 || nestedIdx < closeIdx)
                ? 'Nested "[" is not allowed inside a beat group'
                : 'Unclosed "[" bracket',
            line: lineNum,
            col,
            token: '[',
          });
          i = closeIdx !== -1 ? closeIdx + 1 : line.length;
          continue;
        }

        const slots = tokenizeSlice(line.slice(i + 1, closeIdx), i + 2);
        if (slots.length === 0) {
          errors.push({ message: 'Empty bracket group "[]" has no notes', line: lineNum, col, token: '[]' });
          i = closeIdx + 1;
          continue;
        }

        const items: GroupItem[] = [];
        let groupValid = true;
        for (const slot of slots) {
          if (slot.text === '|') {
            errors.push({ message: 'Bar line "|" is not allowed inside "[...]"', line: lineNum, col: slot.col, token: '|' });
            groupValid = false;
          } else if (slot.text === '-') {
            const prev = items[items.length - 1];
            if (!prev || prev.kind !== 'note') {
              errors.push({
                message:
                  prev?.kind === 'rest'
                    ? 'Hold "-" cannot extend a rest inside "[...]"'
                    : 'Hold "-" has no previous note inside "[...]"',
                line: lineNum,
                col: slot.col,
                token: '-',
              });
              groupValid = false;
            } else {
              prev.units += 1;
            }
          } else if (slot.text === '_') {
            items.push({ kind: 'rest', units: 1, col: slot.col, raw: '_' });
          } else {
            const res = parseSwaraToken(slot.text);
            if (typeof res === 'string') {
              errors.push({ message: res, line: lineNum, col: slot.col, token: slot.text });
              groupValid = false;
            } else {
              items.push({ kind: 'note', parsed: res, units: 1, col: slot.col, raw: slot.text });
            }
          }
        }

        if (groupValid && items.length > 0) {
          const totalUnits = items.reduce((s, it) => s + it.units, 0);
          let cursor = 0;
          lastNote = null;
          lastWasRest = false;
          for (const item of items) {
            const dur = item.units / totalUnits;
            const startBeat = currentBeat + cursor;
            cursor += dur;
            if (item.kind === 'rest') {
              pushEvent(makeRestEvent(startBeat, dur, lineNum, item.col));
              lastNote = null;
              lastWasRest = true;
            } else if (item.parsed) {
              const ev = makeNoteEvent(item.parsed, startBeat, dur, lineNum, item.col, item.raw);
              pushEvent(ev);
              lastNote = ev;
              lastWasRest = false;
            }
          }
          currentBeat += 1;
        }
        i = closeIdx + 1;
        continue;
      }

      let end = i;
      while (end < line.length && !/[\s|\[\]]/.test(line[end])) end++;
      const token = line.slice(i, end);
      i = end;

      if (token === '-') {
        if (!lastNote) {
          errors.push({
            message: lastWasRest
              ? 'Hold "-" cannot extend a rest'
              : 'Hold "-" has no previous note to extend',
            line: lineNum,
            col,
            token: '-',
          });
          continue;
        }
        lastNote.durationBeats += 1;
        currentBeat += 1;
        continue;
      }

      if (token === '_') {
        pushEvent(makeRestEvent(currentBeat, 1, lineNum, col));
        lastNote = null;
        lastWasRest = true;
        currentBeat += 1;
        continue;
      }

      const parsed = parseSwaraToken(token);
      if (typeof parsed === 'string') {
        errors.push({ message: parsed, line: lineNum, col, token });
        continue;
      }

      const ev = makeNoteEvent(parsed, currentBeat, 1, lineNum, col, token);
      pushEvent(ev);
      lastNote = ev;
      lastWasRest = false;
      currentBeat += 1;
    }
  }

  const effectiveBeatsPerBar = headers.beatsPerBar ?? beatsPerBar;
  if (!hasExplicitBars) {
    const size = Math.max(1, effectiveBeatsPerBar);
    for (const ev of events) ev.barIndex = Math.floor(ev.startBeat / size);
  }

  const notes = events.filter((e) => e.kind === 'note');
  const barRanges = computeBarRanges(events, currentBeat, hasExplicitBars, effectiveBeatsPerBar);
  return {
    events,
    notes,
    errors,
    headers,
    totalBeats: currentBeat,
    barCount: barRanges.length,
    hasExplicitBars,
    barRanges,
    outOfRangeCount: notes.filter((n) => n.isOutOfRange).length,
  };
}
