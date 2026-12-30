import type { FluteNoteName, FluteScaleConfig, FluteSize, ResolvedSa } from './types';

export const FLUTE_NOTE_NAMES: readonly FluteNoteName[] = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
];

export const DEFAULT_FLUTE_SCALE: FluteScaleConfig = {
  note: 'G',
  size: 'Medium',
  labelledByPa: false,
  fineTuneCents: 0,
};

export const A4_HZ = 440;

export function noteNameToPitchClass(note: FluteNoteName): number {
  return FLUTE_NOTE_NAMES.indexOf(note);
}

/**
 * Sa octave rule (when labelled by Sa):
 * - Medium G to B = octave 4
 * - Medium C to F# = octave 5
 * - Bass is one octave lower
 */
export function getLabelOctave(note: FluteNoteName, size: FluteSize): number {
  const pc = noteNameToPitchClass(note);
  const mediumOctave = pc >= 7 ? 4 : 5;
  return size === 'Bass' ? mediumOctave - 1 : mediumOctave;
}

export function midiFromNoteAndOctave(note: FluteNoteName, octave: number): number {
  return (octave + 1) * 12 + noteNameToPitchClass(note);
}

export function noteAndOctaveFromMidi(midi: number): { noteName: FluteNoteName; octave: number } {
  const rounded = Math.round(midi);
  const pc = ((rounded % 12) + 12) % 12;
  const octave = Math.floor(rounded / 12) - 1;
  return { noteName: FLUTE_NOTE_NAMES[pc], octave };
}

export function midiToHz(midi: number, fineTuneCents = 0): number {
  return A4_HZ * Math.pow(2, (midi - 69 + fineTuneCents / 100) / 12);
}

export function hzToMidi(hz: number): number {
  return 69 + 12 * Math.log2(hz / A4_HZ);
}

export function clampFineTuneCents(cents: number): number {
  if (!Number.isFinite(cents)) return 0;
  return Math.max(-50, Math.min(50, Math.round(cents)));
}

export function resolveFluteSa(config: FluteScaleConfig): ResolvedSa {
  const labelOctave = getLabelOctave(config.note, config.size);
  const labelMidi = midiFromNoteAndOctave(config.note, labelOctave);
  // If flute is labelled by its all-closed note (Pa), Sa is 5 semitones above the label.
  const saMidi = config.labelledByPa ? labelMidi + 5 : labelMidi;
  const { noteName, octave } = noteAndOctaveFromMidi(saMidi);
  const fineTune = clampFineTuneCents(config.fineTuneCents);
  return {
    midi: saMidi,
    noteName,
    octave,
    label: `${noteName}${octave}`,
    hz: midiToHz(saMidi, fineTune),
    concertHz: midiToHz(saMidi, 0),
  };
}

export function frequencyForSemitoneOffset(saHz: number, semitoneOffset: number): number {
  return saHz * Math.pow(2, semitoneOffset / 12);
}

export function frequencyForSwara(
  saHz: number,
  semitone: number,
  octave: number
): number {
  return saHz * Math.pow(2, (semitone + 12 * octave) / 12);
}

export function formatSaTag(config: FluteScaleConfig): string {
  return `${config.size} ${config.note}`;
}

export function parseSaTag(raw: string): Partial<FluteScaleConfig> | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const sizeNote = trimmed.match(/^(bass|medium)\s+([A-G]#?)$/i);
  if (sizeNote) {
    const size: FluteSize = sizeNote[1].toLowerCase() === 'bass' ? 'Bass' : 'Medium';
    const noteUpper = sizeNote[2].toUpperCase() as FluteNoteName;
    if (FLUTE_NOTE_NAMES.includes(noteUpper)) {
      return { size, note: noteUpper };
    }
  }

  const noteWithOctave = trimmed.match(/^([A-G]#?)([2-6])$/i);
  if (noteWithOctave) {
    const noteUpper = noteWithOctave[1].toUpperCase() as FluteNoteName;
    const octave = Number(noteWithOctave[2]);
    if (FLUTE_NOTE_NAMES.includes(noteUpper)) {
      const pc = noteNameToPitchClass(noteUpper);
      const mediumOctave = pc >= 7 ? 4 : 5;
      const size: FluteSize = octave < mediumOctave ? 'Bass' : 'Medium';
      return { note: noteUpper, size };
    }
  }

  const bareNote = trimmed.toUpperCase() as FluteNoteName;
  if (FLUTE_NOTE_NAMES.includes(bareNote)) {
    return { note: bareNote };
  }

  return null;
}

export function resolveEffectiveSa(
  userConfig: FluteScaleConfig,
  overridePieceSa: boolean,
  pieceSaTag?: string
): ResolvedSa {
  if (!overridePieceSa && pieceSaTag) {
    const parsed = parseSaTag(pieceSaTag);
    if (parsed?.note) {
      return resolveFluteSa({
        note: parsed.note,
        size: parsed.size ?? userConfig.size,
        labelledByPa: false,
        fineTuneCents: userConfig.fineTuneCents,
      });
    }
  }
  return resolveFluteSa(userConfig);
}

export function formatHz(hz: number): string {
  return `${hz.toFixed(1)} Hz`;
}
