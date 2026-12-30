import { useRef, useState } from 'react';
import { Midi } from '@tonejs/midi';
import { AlertCircle, FileUp } from 'lucide-react';
import {
  findDuplicatePiece,
  importPieceFromTxt,
  importPiecesFromJson,
  makeCopyId,
  MAX_IMPORT_BYTES,
} from '../music/formats';
import { inspectMidiBuffer, type MidiTrackSummary } from '../music/midi';
import type { Piece, ResolvedSa } from '../music/types';
import { ExportToolbar } from './ExportToolbar';
import { MidiImportWizard } from './MidiImportWizard';

export type DuplicateChoice = 'keep-both' | 'replace' | 'skip';

interface ImportExportPanelProps {
  activePiece: Piece;
  allPieces: Piece[];
  userPieces: Piece[];
  resolvedSa: ResolvedSa;
  onSavePieces: (incoming: Array<{ piece: Piece; replaceId?: string }>) => void;
}

export function ImportExportPanel({
  activePiece,
  allPieces,
  userPieces,
  resolvedSa,
  onSavePieces,
}: ImportExportPanelProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pending, setPending] = useState<Piece[] | null>(null);
  const [dupChoices, setDupChoices] = useState<Record<string, DuplicateChoice>>({});
  const [midiState, setMidiState] = useState<{
    filename: string;
    midi: Midi;
    tracks: MidiTrackSummary[];
  } | null>(null);

  const queueIncoming = (incoming: Piece[]) => {
    const initialChoices: Record<string, DuplicateChoice> = {};
    for (const p of incoming) {
      if (findDuplicatePiece(p, allPieces)) initialChoices[p.id] = 'keep-both';
    }
    setPending(incoming);
    setDupChoices(initialChoices);
  };

  const handleFile = async (file: File) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setMidiState(null);
    setPending(null);
    if (file.size > MAX_IMPORT_BYTES) {
      setErrorMsg('File exceeds the 1 MB safety limit.');
      return;
    }
    const lower = file.name.toLowerCase();
    try {
      if (lower.endsWith('.txt')) {
        const res = importPieceFromTxt(await file.text(), file.name.replace(/\.txt$/i, ''));
        if (!res.piece || res.error) {
          setErrorMsg(res.error ?? 'Could not import .txt file.');
          return;
        }
        queueIncoming([res.piece]);
        if (res.warnings.length > 0) setStatusMsg(res.warnings.join(' '));
      } else if (lower.endsWith('.json')) {
        const res = importPiecesFromJson(await file.text());
        if (res.error || res.pieces.length === 0) {
          setErrorMsg(res.error ?? 'Invalid JSON file.');
          return;
        }
        queueIncoming(res.pieces);
      } else if (lower.endsWith('.mid') || lower.endsWith('.midi')) {
        const res = inspectMidiBuffer(await file.arrayBuffer());
        if (!res.midi || res.error) {
          setErrorMsg(res.error ?? 'Could not read MIDI file.');
          return;
        }
        setMidiState({ filename: file.name, midi: res.midi, tracks: res.tracks });
      } else {
        setErrorMsg('Unsupported file type. Choose a .txt, .json, or .mid file.');
      }
    } catch {
      setErrorMsg('Failed to read the selected file.');
    }
  };

  const commitPending = () => {
    if (!pending) return;
    const toApply: Array<{ piece: Piece; replaceId?: string }> = [];
    for (const p of pending) {
      const dup = findDuplicatePiece(p, allPieces);
      if (!dup) {
        toApply.push({ piece: p });
        continue;
      }
      const choice = dupChoices[p.id] ?? 'keep-both';
      if (choice === 'skip') continue;
      if (choice === 'replace' && !dup.builtIn) {
        toApply.push({ piece: { ...p, id: dup.id, builtIn: false }, replaceId: dup.id });
      } else {
        toApply.push({
          piece: { ...p, id: makeCopyId(p.id), title: `${p.title} (Imported)`, builtIn: false },
        });
      }
    }
    onSavePieces(toApply);
    setStatusMsg(`Imported ${toApply.length} piece(s) into your Library.`);
    setPending(null);
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-3">
      <ExportToolbar
        activePiece={activePiece}
        allPieces={allPieces}
        userPieces={userPieces}
        resolvedSa={resolvedSa}
        onError={setErrorMsg}
        onStatus={setStatusMsg}
      />

      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files[0];
          if (file) void handleFile(file);
        }}
        className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
          dragging ? 'border-[#e6b86a] bg-[#e6b86a]/10' : 'border-[#2f3d54] bg-[#131923] hover:border-[#4b5f80]'
        }`}
      >
        <FileUp className="h-7 w-7 text-[#e6b86a]" />
        <p className="mt-2 text-sm font-semibold text-[#f0ede6]">
          Drop a .txt, .json, or .mid file here
        </p>
        <p className="mt-1 text-xs text-[#9aa4b2]">
          Max 1 MB · Validated locally before touching your Library
        </p>
        <input
          ref={fileRef}
          type="file"
          accept=".txt,.json,.mid,.midi"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="mt-3 inline-flex h-10 items-center rounded-xl bg-[#e6b86a] px-4 text-xs font-bold text-[#0c1017] hover:bg-[#f0c87d]"
        >
          Choose File
        </button>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-950/35 px-3 py-2.5 text-xs text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}
      {statusMsg && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-200">
          {statusMsg}
        </div>
      )}

      {midiState && (
        <MidiImportWizard
          filename={midiState.filename}
          midi={midiState.midi}
          tracks={midiState.tracks}
          resolvedSa={resolvedSa}
          onConfirm={(piece) => { queueIncoming([piece]); setMidiState(null); }}
          onCancel={() => setMidiState(null)}
        />
      )}

      {pending && (
        <div className="rounded-2xl border border-[#e6b86a]/45 bg-[#131923] p-4">
          <h3 className="text-sm font-semibold text-[#f0ede6]">
            Confirm Import ({pending.length} piece{pending.length > 1 ? 's' : ''})
          </h3>
          <div className="mt-2.5 space-y-2">
            {pending.map((p) => {
              const dup = findDuplicatePiece(p, allPieces);
              return (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#232e40] bg-[#0f1520] px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#f0ede6]">{p.title}</div>
                    <div className="text-[11px] text-[#9aa4b2]">
                      {p.bpm} BPM · {p.raag} {dup ? '· Duplicate found' : '· New'}
                    </div>
                  </div>
                  {dup && (
                    <select
                      value={dupChoices[p.id] ?? 'keep-both'}
                      onChange={(e) =>
                        setDupChoices((prev) => ({
                          ...prev,
                          [p.id]: e.target.value as DuplicateChoice,
                        }))
                      }
                      className="h-8 rounded-lg border border-[#2b374b] bg-[#131923] px-2 text-xs text-[#f0ede6]"
                    >
                      <option value="keep-both">Keep both</option>
                      {!dup.builtIn && <option value="replace">Replace existing</option>}
                      <option value="skip">Skip</option>
                    </select>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={commitPending}
              className="inline-flex h-10 items-center rounded-xl bg-[#e6b86a] px-4 text-xs font-bold text-[#0c1017]"
            >
              Confirm Import
            </button>
            <button
              type="button"
              onClick={() => setPending(null)}
              className="inline-flex h-10 items-center rounded-xl border border-[#2b374b] px-3 text-xs text-[#9aa4b2]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
