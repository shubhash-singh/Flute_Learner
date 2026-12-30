import { Midi } from '@tonejs/midi';
import { parseNotation } from './parser';
import { isPlayableOffset, swaraRefFromOffset } from './swaras';
import { beatsToSeconds } from './timeline';
import type { Piece } from './types';

export interface MidiTrackSummary {
  index: number;
  name: string;
  noteCount: number;
  isPercussion: boolean;
  instrument: string;
}

export interface MidiImportStats {
  totalOriginalNotes: number;
  chordsReduced: number;
  roundedToBeat: number;
  outOfRange: number;
}

export interface MidiPreviewResult {
  notation: string;
  bpm: number;
  beatsPerBar: number;
  stats: MidiImportStats;
  error?: string;
}

export function inspectMidiBuffer(buffer: ArrayBuffer): {
  midi: Midi | null;
  tracks: MidiTrackSummary[];
  bpm: number;
  error?: string;
} {
  try {
    const midi = new Midi(buffer);
    const tracks: MidiTrackSummary[] = midi.tracks.map((t, index) => ({
      index,
      name: t.name?.trim() || `Track ${index + 1}`,
      noteCount: t.notes.length,
      isPercussion: t.instrument.percussion || t.channel === 9,
      instrument: t.instrument.name || 'unknown',
    }));

    const hasNotes = tracks.some((t) => t.noteCount > 0);
    if (!hasNotes) {
      return { midi: null, tracks, bpm: 80, error: 'This MIDI file contains no notes.' };
    }
    const melodic = tracks.some((t) => t.noteCount > 0 && !t.isPercussion);
    if (!melodic) {
      return {
        midi: null,
        tracks,
        bpm: 80,
        error: 'This MIDI file only contains percussion/drum tracks.',
      };
    }

    const bpm = Math.max(30, Math.min(200, Math.round(midi.header.tempos[0]?.bpm ?? 80)));
    return { midi, tracks, bpm };
  } catch {
    return {
      midi: null,
      tracks: [],
      bpm: 80,
      error: 'Could not read MIDI file — it may be corrupted or not a valid .mid file.',
    };
  }
}

export function convertMidiTrackToNotation(
  midi: Midi,
  trackIndex: number,
  saMidi: number,
  octaveShift = 0
): MidiPreviewResult {
  const track = midi.tracks[trackIndex];
  if (!track) {
    return {
      notation: '',
      bpm: 80,
      beatsPerBar: 4,
      stats: { totalOriginalNotes: 0, chordsReduced: 0, roundedToBeat: 0, outOfRange: 0 },
      error: 'Selected MIDI track does not exist.',
    };
  }
  if (track.instrument.percussion || track.channel === 9) {
    return {
      notation: '',
      bpm: 80,
      beatsPerBar: 4,
      stats: { totalOriginalNotes: track.notes.length, chordsReduced: 0, roundedToBeat: 0, outOfRange: 0 },
      error: 'Selected track is a drum/percussion track. Choose a melodic track.',
    };
  }
  if (track.notes.length === 0) {
    return {
      notation: '',
      bpm: 80,
      beatsPerBar: 4,
      stats: { totalOriginalNotes: 0, chordsReduced: 0, roundedToBeat: 0, outOfRange: 0 },
      error: 'Selected MIDI track has no notes.',
    };
  }

  const bpm = Math.max(30, Math.min(200, Math.round(midi.header.tempos[0]?.bpm ?? 80)));
  const beatsPerBar = midi.header.timeSignatures[0]?.timeSignature?.[0] || 4;
  const ppq = midi.header.ppq || 480;

  // Group notes starting within ~1/16 beat and reduce chords to the highest pitch.
  const sorted = [...track.notes].sort((a, b) => a.ticks - b.ticks || b.midi - a.midi);
  const grouped: Array<{ beat: number; durBeats: number; midi: number; rawBeat: number }> = [];
  let chordsReduced = 0;

  for (const n of sorted) {
    const rawBeat = n.ticks / ppq;
    const rawDurBeats = Math.max(0.25, n.durationTicks / ppq);
    const prev = grouped[grouped.length - 1];
    if (prev && Math.abs(rawBeat - prev.rawBeat) < 0.08) {
      chordsReduced++;
      if (n.midi > prev.midi) {
        prev.midi = n.midi;
        prev.durBeats = Math.max(prev.durBeats, rawDurBeats);
      }
    } else {
      grouped.push({ beat: Math.round(rawBeat), durBeats: rawDurBeats, midi: n.midi, rawBeat });
    }
  }

  let roundedToBeat = 0;
  let outOfRange = 0;
  const tokens: string[] = [];
  let cursorBeat = 0;

  for (let i = 0; i < grouped.length; i++) {
    const g = grouped[i];
    const startQ = Math.round(g.rawBeat);
    if (Math.abs(startQ - g.rawBeat) > 0.05) roundedToBeat++;
    const nextStartQ = i + 1 < grouped.length ? Math.round(grouped[i + 1].rawBeat) : Math.ceil(g.rawBeat + g.durBeats);
    const durQ = Math.max(1, Math.min(Math.round(g.durBeats), Math.max(1, nextStartQ - startQ)));
    if (Math.abs(durQ - g.durBeats) > 0.15) roundedToBeat++;

    while (cursorBeat < startQ) {
      tokens.push('_');
      cursorBeat++;
    }

    const offset = g.midi - saMidi + octaveShift * 12;
    if (!isPlayableOffset(offset)) outOfRange++;

    // Clamp display notation octave mark to one dot/quote for parser compatibility
    // while keeping accurate out-of-range stats above.
    const clampedOffset = Math.max(-12, Math.min(23, offset));
    const ref = swaraRefFromOffset(clampedOffset);
    tokens.push(ref.swaraId);
    for (let h = 1; h < durQ; h++) tokens.push('-');
    cursorBeat = startQ + durQ;
  }

  const barLines: string[] = [];
  for (let i = 0; i < tokens.length; i += beatsPerBar) {
    barLines.push(tokens.slice(i, i + beatsPerBar).join(' '));
  }

  return {
    notation: barLines.join(' | '),
    bpm,
    beatsPerBar,
    stats: {
      totalOriginalNotes: track.notes.length,
      chordsReduced,
      roundedToBeat,
      outOfRange,
    },
  };
}

export function exportPieceToMidiBytes(piece: Piece, saMidi: number): Uint8Array {
  const parsed = parseNotation(piece.notation, piece.beatsPerBar);
  const midi = new Midi();
  midi.header.setTempo(piece.bpm);
  midi.header.timeSignatures.push({
    ticks: 0,
    timeSignature: [piece.beatsPerBar, 4],
  });

  const track = midi.addTrack();
  track.name = piece.title;
  track.instrument.number = 73; // General MIDI Flute

  for (const note of parsed.notes) {
    if (note.semitoneOffset === undefined) continue;
    const midiNote = Math.max(0, Math.min(127, saMidi + note.semitoneOffset));
    track.addNote({
      midi: midiNote,
      time: beatsToSeconds(note.startBeat, piece.bpm),
      duration: beatsToSeconds(note.durationBeats, piece.bpm) * 0.96,
      velocity: 0.78,
    });
  }

  return midi.toArray();
}
