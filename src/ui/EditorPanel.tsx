import { useMemo, useState } from 'react';
import { Copy, Play, RotateCcw, Save } from 'lucide-react';
import { buildTimeline } from '../music/timeline';
import type { Difficulty, Piece, PieceType } from '../music/types';
import { EditorPreview } from './EditorPreview';

interface EditorPanelProps {
  piece: Piece;
  devanagari: boolean;
  onSavePiece: (piece: Piece, asCopy: boolean) => void;
  onPreviewPlay: (piece: Piece) => void;
}

export function EditorPanel({
  piece,
  devanagari,
  onSavePiece,
  onPreviewPlay,
}: EditorPanelProps) {
  const [title, setTitle] = useState(piece.title);
  const [type, setType] = useState<PieceType>(piece.type);
  const [raag, setRaag] = useState(piece.raag);
  const [difficulty, setDifficulty] = useState<Difficulty>(piece.difficulty);
  const [bpm, setBpm] = useState(piece.bpm);
  const [beatsPerBar, setBeatsPerBar] = useState(piece.beatsPerBar);
  const [sa, setSa] = useState(piece.sa);
  const [tagsText, setTagsText] = useState(piece.tags.join(', '));
  const [notation, setNotation] = useState(piece.notation);

  const timeline = useMemo(() => buildTimeline(notation, beatsPerBar), [notation, beatsPerBar]);

  const draftPiece = (): Piece => ({
    ...piece,
    title: title.trim() || 'Untitled Piece',
    type: piece.builtIn ? 'custom' : type,
    raag: raag.trim() || 'Custom',
    difficulty,
    bpm: Math.max(30, Math.min(200, Math.round(bpm) || 72)),
    beatsPerBar: Math.max(1, Math.min(16, Math.round(beatsPerBar) || 4)),
    sa: sa.trim() || 'Medium G',
    tags: tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean),
    notation,
    updatedAt: Date.now(),
  });

  const handleRevert = () => {
    setTitle(piece.title);
    setType(piece.type);
    setRaag(piece.raag);
    setDifficulty(piece.difficulty);
    setBpm(piece.bpm);
    setBeatsPerBar(piece.beatsPerBar);
    setSa(piece.sa);
    setTagsText(piece.tags.join(', '));
    setNotation(piece.notation);
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-3">
      {piece.builtIn && (
        <div className="rounded-xl border border-[#fdba74] bg-[#fff7ed] px-3 py-2 text-xs font-medium text-[#9a3412]">
          Built-in pieces are read-only. Saving will create an editable copy in your Library.
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#f1d8c2] bg-white p-3 shadow-xs sm:grid-cols-3">
        <label className="sm:col-span-2">
          <span className="text-[11px] font-medium text-[#84654f]">Title</span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 h-10 w-full rounded-xl border border-[#efd0b5] bg-[#fffaf5] px-3 text-sm text-[#2b1d12] focus:border-[#ea580c] focus:outline-none"
          />
        </label>
        <label>
          <span className="text-[11px] font-medium text-[#84654f]">Raag / Scale</span>
          <input
            type="text"
            value={raag}
            onChange={(e) => setRaag(e.target.value)}
            className="mt-1 h-10 w-full rounded-xl border border-[#efd0b5] bg-[#fffaf5] px-3 text-sm text-[#2b1d12] focus:border-[#ea580c] focus:outline-none"
          />
        </label>

        <label>
          <span className="text-[11px] font-medium text-[#84654f]">Type</span>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as PieceType)}
            className="mt-1 h-10 w-full rounded-xl border border-[#efd0b5] bg-[#fffaf5] px-2.5 text-sm text-[#2b1d12] focus:border-[#ea580c] focus:outline-none"
          >
            <option value="custom">Custom</option>
            <option value="drill">Drill</option>
            <option value="alankar">Alankar</option>
            <option value="raag">Raag</option>
            <option value="song">Song</option>
          </select>
        </label>

        <label>
          <span className="text-[11px] font-medium text-[#84654f]">Difficulty</span>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as Difficulty)}
            className="mt-1 h-10 w-full rounded-xl border border-[#efd0b5] bg-[#fffaf5] px-2.5 text-sm text-[#2b1d12] focus:border-[#ea580c] focus:outline-none"
          >
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </label>

        <div className="grid grid-cols-3 gap-2">
          <label>
            <span className="text-[11px] font-medium text-[#84654f]">BPM</span>
            <input
              type="number"
              min={30}
              max={200}
              value={bpm}
              onChange={(e) => setBpm(Number(e.target.value))}
              className="mt-1 h-10 w-full rounded-xl border border-[#efd0b5] bg-[#fffaf5] px-2 text-center font-mono text-sm text-[#2b1d12] focus:border-[#ea580c] focus:outline-none"
            />
          </label>
          <label>
            <span className="text-[11px] font-medium text-[#84654f]">Beats</span>
            <input
              type="number"
              min={1}
              max={16}
              value={beatsPerBar}
              onChange={(e) => setBeatsPerBar(Number(e.target.value))}
              className="mt-1 h-10 w-full rounded-xl border border-[#efd0b5] bg-[#fffaf5] px-2 text-center font-mono text-sm text-[#2b1d12] focus:border-[#ea580c] focus:outline-none"
            />
          </label>
          <label>
            <span className="text-[11px] font-medium text-[#84654f]">Sa</span>
            <input
              type="text"
              value={sa}
              onChange={(e) => setSa(e.target.value)}
              placeholder="Medium G"
              className="mt-1 h-10 w-full rounded-xl border border-[#efd0b5] bg-[#fffaf5] px-2 text-xs text-[#2b1d12] focus:border-[#ea580c] focus:outline-none"
            />
          </label>
        </div>

        <label className="sm:col-span-3">
          <span className="text-[11px] font-medium text-[#84654f]">Tags (comma-separated)</span>
          <input
            type="text"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            className="mt-1 h-9 w-full rounded-xl border border-[#efd0b5] bg-[#fffaf5] px-3 text-xs text-[#2b1d12] focus:border-[#ea580c] focus:outline-none"
          />
        </label>
      </div>

      <div className="rounded-2xl border border-[#f1d8c2] bg-white p-3 shadow-xs">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[#2b1d12]">Sargam Text Notation</span>
          <span className="text-[11px] text-[#84654f]">
            Space = beat · - = hold · _ = rest · [S R] = share beat · | = bar · # = comment
          </span>
        </div>
        <textarea
          value={notation}
          onChange={(e) => setNotation(e.target.value)}
          rows={6}
          spellCheck={false}
          className="w-full rounded-xl border border-[#efd0b5] bg-[#fffaf5] p-3 font-mono text-sm leading-relaxed text-[#2b1d12] focus:border-[#ea580c] focus:outline-none"
          placeholder="S R G m P D N S' | S' N D P m G R S"
          aria-label="Notation text editor"
        />

        <EditorPreview timeline={timeline} devanagari={devanagari} />

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSavePiece(draftPiece(), Boolean(piece.builtIn))}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#ea580c] px-4 text-xs font-bold text-white shadow-xs hover:bg-[#c2410c]"
          >
            <Save className="h-4 w-4" />
            {piece.builtIn ? 'Save as Copy' : 'Save Changes'}
          </button>
          {!piece.builtIn && (
            <button
              type="button"
              onClick={() => onSavePiece(draftPiece(), true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#efc8a6] bg-[#fff5ec] px-3 text-xs font-semibold text-[#9a3412] hover:bg-[#ffedd5]"
            >
              <Copy className="h-3.5 w-3.5" />
              Save Copy
            </button>
          )}
          <button
            type="button"
            onClick={() => onPreviewPlay(draftPiece())}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#fdba74] bg-[#ffedd5] px-3 text-xs font-semibold text-[#9a3412] hover:bg-[#fed7aa]"
          >
            <Play className="h-3.5 w-3.5" />
            Play Now
          </button>
          <button
            type="button"
            onClick={handleRevert}
            className="ml-auto inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#f1d8c2] px-3 text-xs font-medium text-[#6b4d38] hover:bg-[#fff5ec] hover:text-[#2b1d12]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Revert
          </button>
        </div>
      </div>
    </div>
  );
}
