import { Midi } from '@tonejs/midi';
import { describe, expect, it } from 'vitest';
import {
  convertMidiTrackToNotation,
  exportPieceToMidiBytes,
  inspectMidiBuffer,
} from '../midi';
import type { Piece } from '../types';

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buf = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buf).set(bytes);
  return buf;
}

describe('midi import and export', () => {
  it('round-trips a piece via MIDI using the chosen Sa', () => {
    const piece: Piece = {
      id: 'm1',
      title: 'Ma Pa Roundtrip',
      type: 'drill',
      raag: 'Bilawal',
      difficulty: 'beginner',
      bpm: 80,
      sa: 'Medium G',
      beatsPerBar: 4,
      notation: 'S R G m | P D N S\'',
      tags: [],
    };
    const bytes = exportPieceToMidiBytes(piece, 67); // G4 = 67
    const inspected = inspectMidiBuffer(toArrayBuffer(bytes));
    expect(inspected.error).toBeUndefined();
    expect(inspected.midi).not.toBeNull();

    const converted = convertMidiTrackToNotation(inspected.midi!, 0, 67, 0);
    expect(converted.error).toBeUndefined();
    expect(converted.notation).toBe("S R G m | P D N S'");
    expect(converted.stats.outOfRange).toBe(0);
  });

  it('reduces chords to the highest note and counts out-of-range notes', () => {
    const midi = new Midi();
    const track = midi.addTrack();
    track.addNote({ midi: 67, time: 0, duration: 0.5 }); // Sa
    track.addNote({ midi: 71, time: 0, duration: 0.5 }); // Ga (higher)
    track.addNote({ midi: 96, time: 0.5, duration: 0.5 }); // way above P'
    const res = convertMidiTrackToNotation(midi, 0, 67, 0);
    expect(res.stats.chordsReduced).toBe(1);
    expect(res.stats.outOfRange).toBe(1);
    expect(res.notation.startsWith('G')).toBe(true);
  });

  it('rejects empty MIDI and drum-only MIDI gracefully', () => {
    const empty = new Midi();
    expect(inspectMidiBuffer(toArrayBuffer(empty.toArray())).error).toContain('no notes');

    const drums = new Midi();
    const t = drums.addTrack();
    t.channel = 9;
    t.addNote({ midi: 36, time: 0, duration: 0.25 });
    expect(inspectMidiBuffer(toArrayBuffer(drums.toArray())).error).toContain('percussion');
  });
});
