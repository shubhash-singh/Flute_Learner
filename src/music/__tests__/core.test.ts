import { describe, expect, it } from 'vitest';
import {
  frequencyForSemitoneOffset,
  frequencyForSwara,
  parseSaTag,
  resolveEffectiveSa,
  resolveFluteSa,
} from '../pitch';
import { parseNotation } from '../parser';
import {
  formatSwaraId,
  formatSwaraPlain,
  isPlayableOffset,
  semitoneOffsetFromSwara,
  swaraRefFromOffset,
} from '../swaras';
import {
  buildTimeline,
  findActiveNoteIndex,
  findCurrentAndNextNotes,
  getLoopBeatBounds,
  getStepTargetBeat,
  getVisibleNotes,
} from '../timeline';

describe('swaras', () => {
  it('maps semitone offsets accurately with case sensitivity', () => {
    expect(semitoneOffsetFromSwara('S', 0)).toBe(0);
    expect(semitoneOffsetFromSwara('r', 0)).toBe(1);
    expect(semitoneOffsetFromSwara('R', 0)).toBe(2);
    expect(semitoneOffsetFromSwara('m', 0)).toBe(5);
    expect(semitoneOffsetFromSwara('M', 0)).toBe(6);
    expect(semitoneOffsetFromSwara('P', -1)).toBe(-5);
    expect(semitoneOffsetFromSwara('P', 1)).toBe(19);
  });

  it('enforces playable bansuri range .P to P\'', () => {
    expect(isPlayableOffset(-5)).toBe(true); // .P
    expect(isPlayableOffset(-6)).toBe(false); // .M
    expect(isPlayableOffset(19)).toBe(true); // P'
    expect(isPlayableOffset(20)).toBe(false); // d'
  });

  it('round-trips swara refs and formats ids and Devanagari', () => {
    expect(swaraRefFromOffset(-5).swaraId).toBe('.P');
    expect(swaraRefFromOffset(6).swaraId).toBe('M');
    expect(swaraRefFromOffset(12).swaraId).toBe("S'");
    expect(formatSwaraId('N', -1)).toBe('.N');
    expect(formatSwaraPlain('r', -1, true)).toBe('.रे॒');
    expect(formatSwaraPlain('M', 1, true)).toBe("म॑'");
  });
});

describe('pitch / flute scale math', () => {
  it('matches required anchor examples: Medium G = G4, Medium C = C5, Bass E = E4', () => {
    const medG = resolveFluteSa({ note: 'G', size: 'Medium', labelledByPa: false, fineTuneCents: 0 });
    expect(medG.label).toBe('G4');
    expect(medG.hz).toBeCloseTo(391.995, 2);

    const medC = resolveFluteSa({ note: 'C', size: 'Medium', labelledByPa: false, fineTuneCents: 0 });
    expect(medC.label).toBe('C5');
    expect(medC.hz).toBeCloseTo(523.251, 2);

    const bassE = resolveFluteSa({ note: 'E', size: 'Bass', labelledByPa: false, fineTuneCents: 0 });
    expect(bassE.label).toBe('E4');
    expect(bassE.hz).toBeCloseTo(329.628, 2);
  });

  it('applies Medium G-B = 4, C-F# = 5, Bass = -1', () => {
    expect(resolveFluteSa({ note: 'F#', size: 'Medium', labelledByPa: false, fineTuneCents: 0 }).label).toBe('F#5');
    expect(resolveFluteSa({ note: 'B', size: 'Medium', labelledByPa: false, fineTuneCents: 0 }).label).toBe('B4');
    expect(resolveFluteSa({ note: 'G', size: 'Bass', labelledByPa: false, fineTuneCents: 0 }).label).toBe('G3');
  });

  it('offsets Sa by +5 semitones when flute is labelled by all-closed note (Pa)', () => {
    const paG = resolveFluteSa({ note: 'G', size: 'Medium', labelledByPa: true, fineTuneCents: 0 });
    expect(paG.label).toBe('C5');
    const paC = resolveFluteSa({ note: 'C', size: 'Medium', labelledByPa: true, fineTuneCents: 0 });
    expect(paC.label).toBe('F5');
    const paBassE = resolveFluteSa({ note: 'E', size: 'Bass', labelledByPa: true, fineTuneCents: 0 });
    expect(paBassE.label).toBe('A4');
  });

  it('clamps fine-tune to ±50 cents and computes swara frequency formula', () => {
    const tuned = resolveFluteSa({ note: 'A', size: 'Medium', labelledByPa: false, fineTuneCents: 120 });
    expect(tuned.hz).toBeCloseTo(440 * Math.pow(2, 50 / 1200), 3);
    expect(frequencyForSwara(440, 7, 0)).toBeCloseTo(frequencyForSemitoneOffset(440, 7), 4);
    expect(frequencyForSwara(440, 0, 1)).toBeCloseTo(880, 4);
  });

  it('respects overridePieceSa preference', () => {
    const user = { note: 'G' as const, size: 'Medium' as const, labelledByPa: false, fineTuneCents: 0 };
    expect(resolveEffectiveSa(user, true, 'Medium C').label).toBe('G4');
    expect(resolveEffectiveSa(user, false, 'Medium C').label).toBe('C5');
    expect(parseSaTag('Bass E')).toEqual({ size: 'Bass', note: 'E' });
  });
});

describe('notation parser', () => {
  it('parses all four starter pieces with zero errors', () => {
    const starters = [
      "S R G m P D N S' | S' N D P m G R S",
      'm P m P | m - P - | P m P m | P - m -',
      'G P G P | G - P - | P G P G | P - G -',
      'G D G D | G - D - | D G D G | D - G -',
    ];
    for (const s of starters) {
      const p = parseNotation(s);
      expect(p.errors).toHaveLength(0);
      expect(p.totalBeats).toBe(16);
      expect(p.barCount).toBeGreaterThanOrEqual(2);
    }
  });

  it('parses public-domain songs Twinkle and Happy Birthday accurately', () => {
    const twinkle = parseNotation('S S P P D D P - | m m G G R R S -');
    expect(twinkle.errors).toHaveLength(0);
    expect(twinkle.totalBeats).toBe(16);
    expect(twinkle.notes[6].durationBeats).toBe(2); // P -

    const bday = parseNotation(
      '[.P .P] | .D .P S | .N - [.P .P] | .D .P R | S - [.P .P] | P G S | .N .D [m m] | G S R | S - -',
      3
    );
    expect(bday.errors).toHaveLength(0);
    expect(bday.notes[0].swaraId).toBe('.P');
    expect(bday.notes[0].durationBeats).toBeCloseTo(0.5);
    expect(bday.notes[1].startBeat).toBeCloseTo(0.5);
    expect(bday.barCount).toBe(9);
    expect(bday.totalBeats).toBe(25);
  });

  it('supports comments, metadata headers, rests, and bracket holds', () => {
    const piece = parseNotation(`
      # title: Test Piece
      # bpm: 120
      # sa: Bass E
      # beatsPerBar: 4
      S _ [R - G] | [m P] -
    `);
    expect(piece.errors).toHaveLength(0);
    expect(piece.headers).toEqual({ title: 'Test Piece', bpm: 120, sa: 'Bass E', beatsPerBar: 4 });
    expect(piece.notes[1].durationBeats).toBeCloseTo(2 / 3);
    expect(piece.notes[2].durationBeats).toBeCloseTo(1 / 3);
    expect(piece.notes[4].durationBeats).toBeCloseTo(1.5); // [m P] - extends P by 1
  });

  it('handles empty and comments-only pieces safely', () => {
    expect(parseNotation('').errors).toHaveLength(0);
    expect(parseNotation('').totalBeats).toBe(0);
    const commentsOnly = parseNotation('# just a note\n   # another comment');
    expect(commentsOnly.errors).toHaveLength(0);
    expect(commentsOnly.notes).toHaveLength(0);
  });

  it('reports exact line and column errors without silently dropping tokens', () => {
    const bad = parseNotation('- S\nX s\nS\'\' [S R\n] []\n_ -');
    expect(bad.errors.length).toBeGreaterThanOrEqual(7);
    expect(bad.errors[0]).toMatchObject({ line: 1, col: 1, token: '-' });
    expect(bad.errors.some((e) => e.line === 2 && e.col === 1 && e.token === 'X')).toBe(true);
    expect(bad.errors.some((e) => e.line === 2 && e.col === 3 && e.token === 's')).toBe(true);
    expect(bad.errors.some((e) => e.line === 3 && e.col === 1 && e.token === "S''")).toBe(true);
    expect(bad.errors.some((e) => e.line === 3 && e.col === 5 && e.token === '[')).toBe(true);
    expect(bad.errors.some((e) => e.line === 4 && e.col === 1 && e.token === ']')).toBe(true);
    expect(bad.errors.some((e) => e.line === 4 && e.col === 3 && e.token === '[]')).toBe(true);
    expect(bad.errors.some((e) => e.line === 5 && e.col === 3 && e.token === '-')).toBe(true);
  });

  it('flags notes outside playable range .P to P\'', () => {
    const p = parseNotation(".m .P P' d'");
    expect(p.errors).toHaveLength(0);
    expect(p.outOfRangeCount).toBe(2);
    expect(p.notes.map((n) => n.isOutOfRange)).toEqual([true, false, false, true]);
  });
});

describe('timeline', () => {
  it('sorts lanes in bansuri ma-ga-re-sa-ni-dha-pa order', () => {
    const tl = buildTimeline("P' S .P m G");
    expect(tl.lanes.map((l) => l.swaraId)).toEqual(['m', 'G', 'S', "P'", '.P']);

    const full = buildTimeline('S R G m P D N');
    expect(full.lanes.map((l) => l.swaraId)).toEqual(['m', 'G', 'R', 'S', 'N', 'D', 'P']);
  });

  it('finds active/current/next notes, step targets, and loop bounds', () => {
    const tl = buildTimeline('m - P _ | G D');
    expect(findActiveNoteIndex(tl.parsed.notes, 1.5)).toBe(0);
    expect(findActiveNoteIndex(tl.parsed.notes, 3.5)).toBe(-1);
    const atRest = findCurrentAndNextNotes(tl.parsed.notes, 3.5);
    expect(atRest.current).toBeNull();
    expect(atRest.next?.swaraId).toBe('G');
    expect(getStepTargetBeat(tl.parsed.notes, 0, 1)).toBe(2);
    expect(getStepTargetBeat(tl.parsed.notes, 4, -1)).toBe(2);
    expect(getLoopBeatBounds(tl.parsed, { enabled: true, startBar: 1, endBar: 1 })).toEqual({
      startBeat: 4,
      endBeat: 6,
    });
  });

  it('handles viewport culling efficiently on a 2,000-note piece', () => {
    const large = Array.from({ length: 2000 }, (_, i) => (i % 2 === 0 ? 'm' : 'P')).join(' ');
    const tl = buildTimeline(large);
    expect(tl.parsed.notes).toHaveLength(2000);
    const vis = getVisibleNotes(tl.parsed.notes, 1000, 1008);
    expect(vis.length).toBeGreaterThanOrEqual(8);
    expect(vis.length).toBeLessThanOrEqual(12);
  });
});
