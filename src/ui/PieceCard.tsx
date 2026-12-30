import { useState } from 'react';
import { Check, Copy, Edit3, Play, Star, Trash2 } from 'lucide-react';
import type { Piece } from '../music/types';

interface PieceCardProps {
  piece: Piece;
  isActive: boolean;
  isFav: boolean;
  onPlay: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onRename: (title: string) => void;
  onDelete: () => void;
  onToggleFav: () => void;
}

export function PieceCard({
  piece,
  isActive,
  isFav,
  onPlay,
  onEdit,
  onDuplicate,
  onRename,
  onDelete,
  onToggleFav,
}: PieceCardProps) {
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(piece.title);

  const commit = () => {
    const t = draft.trim();
    if (t) onRename(t);
    setRenaming(false);
  };

  return (
    <div
      className={`flex flex-col justify-between rounded-2xl border p-3 transition-colors ${
        isActive
          ? 'border-[#e6b86a]/60 bg-[#1a2230]'
          : 'border-[#263142] bg-[#131923] hover:border-[#34435c]'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          {renaming ? (
            <div className="flex flex-1 items-center gap-1.5">
              <input
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commit();
                  if (e.key === 'Escape') setRenaming(false);
                }}
                className="h-8 flex-1 rounded-lg border border-[#e6b86a] bg-[#0f1520] px-2 text-sm text-[#f0ede6] focus:outline-none"
              />
              <button
                type="button"
                onClick={commit}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#e6b86a] text-[#0c1017]"
                aria-label="Confirm rename"
              >
                <Check className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (!piece.builtIn) {
                  setDraft(piece.title);
                  setRenaming(true);
                }
              }}
              className={`text-left text-sm font-semibold text-[#f0ede6] ${
                !piece.builtIn ? 'hover:underline' : ''
              }`}
              title={!piece.builtIn ? 'Tap to rename' : 'Built-in piece (read-only)'}
            >
              {piece.title}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleFav}
            className={`rounded-lg p-1.5 ${
              isFav ? 'text-[#e6b86a]' : 'text-[#6b778a] hover:text-[#cbd3df]'
            }`}
            aria-label={isFav ? 'Remove favourite' : 'Add favourite'}
          >
            <Star className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
          </button>
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#9aa4b2]">
          <span className="rounded bg-[#0f1520] px-1.5 py-0.5 capitalize text-[#cbd3df]">
            {piece.type}
          </span>
          <span>{piece.raag}</span>
          <span>· {piece.difficulty}</span>
          <span className="tabular-nums">· {piece.bpm} BPM</span>
          {piece.builtIn && <span className="text-[#7c889b]">· Built-in</span>}
        </div>

        <div className="mt-2 truncate rounded-lg bg-[#0c1017] px-2.5 py-1.5 font-mono text-xs text-[#b5bfce]">
          {piece.notation.replace(/\s+/g, ' ')}
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-1.5">
        <button
          type="button"
          onClick={onPlay}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#e6b86a] px-3 text-xs font-bold text-[#0c1017] hover:bg-[#f0c87d]"
        >
          <Play className="h-3.5 w-3.5" />
          Play
        </button>
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#2b374b] px-2.5 text-xs text-[#d6dce6] hover:border-[#e6b86a]/40"
        >
          <Edit3 className="h-3.5 w-3.5" />
          {piece.builtIn ? 'Copy & Edit' : 'Edit'}
        </button>
        <button
          type="button"
          onClick={onDuplicate}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#2b374b] text-[#9aa4b2] hover:text-[#f0ede6]"
          aria-label="Duplicate piece"
        >
          <Copy className="h-3.5 w-3.5" />
        </button>
        {!piece.builtIn && (
          <button
            type="button"
            onClick={onDelete}
            className="ml-auto inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rose-500/30 text-rose-300 hover:bg-rose-500/15"
            aria-label="Delete piece"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
