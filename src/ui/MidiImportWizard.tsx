import { useMemo, useState } from 'react';
import { Midi } from '@tonejs/midi';
import { convertMidiTrackToNotation, type MidiTrackSummary } from '../music/midi';
import { FLUTE_NOTE_NAMES, midiFromNoteAndOctave } from '../music/pitch';
import type { FluteNoteName, Piece, ResolvedSa } from '../music/types';

export function MidiImportWizard({
  filename,
  midi,
  tracks,
  resolvedSa,
  onConfirm,
  onCancel,
}: {
  filename: string;
  midi: Midi;
  tracks: MidiTrackSummary[];
  resolvedSa: ResolvedSa;
  onConfirm: (piece: Piece) => void;
  onCancel: () => void;
}) {
  const firstMelodic = tracks.findIndex((t) => t.noteCount > 0 && !t.isPercussion);
  const [trackIdx, setTrackIdx] = useState(Math.max(0, firstMelodic));
  const [saNote, setSaNote] = useState<FluteNoteName>(resolvedSa.noteName);
  const [saOct, setSaOct] = useState<number>(resolvedSa.octave);
  const [octShift, setOctShift] = useState(0);

  const preview = useMemo(() => {
    const saMidi = midiFromNoteAndOctave(saNote, saOct);
    return convertMidiTrackToNotation(midi, trackIdx, saMidi, octShift);
  }, [midi, trackIdx, saNote, saOct, octShift]);

  return (
    <div className="rounded-2xl border border-[#2b374b] bg-[#131923] p-4">
      <h3 className="text-sm font-semibold text-[#f0ede6]">MIDI Import — {filename}</h3>
      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-4">
        <label className="sm:col-span-2">
          <span className="text-[11px] text-[#9aa4b2]">Track</span>
          <select
            value={trackIdx}
            onChange={(e) => setTrackIdx(Number(e.target.value))}
            className="mt-1 h-9 w-full rounded-lg border border-[#2b374b] bg-[#0f1520] px-2 text-xs text-[#f0ede6]"
          >
            {tracks.map((t) => (
              <option key={t.index} value={t.index}>
                {t.name} ({t.noteCount} notes{t.isPercussion ? ' · drums' : ''})
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="text-[11px] text-[#9aa4b2]">Sa Pitch</span>
          <div className="mt-1 flex gap-1">
            <select
              value={saNote}
              onChange={(e) => setSaNote(e.target.value as FluteNoteName)}
              className="h-9 flex-1 rounded-lg border border-[#2b374b] bg-[#0f1520] px-1.5 text-xs text-[#f0ede6]"
            >
              {FLUTE_NOTE_NAMES.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
            <select
              value={saOct}
              onChange={(e) => setSaOct(Number(e.target.value))}
              className="h-9 w-14 rounded-lg border border-[#2b374b] bg-[#0f1520] px-1 text-xs text-[#f0ede6]"
            >
              {[2, 3, 4, 5, 6].map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
          </div>
        </label>
        <label>
          <span className="text-[11px] text-[#9aa4b2]">Octave Shift</span>
          <select
            value={octShift}
            onChange={(e) => setOctShift(Number(e.target.value))}
            className="mt-1 h-9 w-full rounded-lg border border-[#2b374b] bg-[#0f1520] px-2 text-xs text-[#f0ede6]"
          >
            {[-2, -1, 0, 1, 2].map((s) => (
              <option key={s} value={s}>{s > 0 ? `+${s}` : s} oct</option>
            ))}
          </select>
        </label>
      </div>

      {preview.error ? (
        <p className="mt-3 text-xs text-rose-300">{preview.error}</p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-[#b5bfce] tabular-nums">
            <span>Original notes: <strong>{preview.stats.totalOriginalNotes}</strong></span>
            <span>Chords reduced: <strong>{preview.stats.chordsReduced}</strong></span>
            <span>Rounded: <strong>{preview.stats.roundedToBeat}</strong></span>
            <span className={preview.stats.outOfRange > 0 ? 'text-amber-300' : ''}>
              Out of range: <strong>{preview.stats.outOfRange}</strong>
            </span>
          </div>
          <pre className="mt-2 max-h-28 overflow-y-auto whitespace-pre-wrap rounded-xl bg-[#0a0e15] p-2.5 font-mono text-xs text-[#e6e0d4]">
            {preview.notation}
          </pre>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => {
                const now = Date.now();
                onConfirm({
                  id: `mid-${now}`,
                  title: filename.replace(/\.(mid|midi)$/i, ''),
                  type: 'custom',
                  raag: 'Imported MIDI',
                  difficulty: 'intermediate',
                  bpm: preview.bpm,
                  sa: `${saNote}${saOct}`,
                  beatsPerBar: preview.beatsPerBar,
                  notation: preview.notation,
                  tags: ['midi', 'imported'],
                  builtIn: false,
                  createdAt: now,
                  updatedAt: now,
                });
              }}
              className="inline-flex h-10 items-center rounded-xl bg-[#e6b86a] px-4 text-xs font-bold text-[#0c1017]"
            >
              Preview &amp; Save
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex h-10 items-center rounded-xl border border-[#2b374b] px-3 text-xs text-[#9aa4b2]"
            >
              Cancel
            </button>
          </div>
        </>
      )}
    </div>
  );
}
