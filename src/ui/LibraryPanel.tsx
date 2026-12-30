import { useMemo, useState } from 'react';
import { Plus, Search, Sparkles, Star } from 'lucide-react';
import { RAAGS } from '../data/pieces';
import type { Difficulty, Piece, PieceType } from '../music/types';
import { AlankarGenerator } from './AlankarGenerator';
import { PieceCard } from './PieceCard';
import { RaagReferenceGrid } from './RaagReferenceGrid';

interface LibraryPanelProps {
  pieces: Piece[];
  activePieceId: string;
  favouriteIds: string[];
  onPlayPiece: (piece: Piece) => void;
  onEditPiece: (piece: Piece) => void;
  onDuplicatePiece: (piece: Piece) => void;
  onRenamePiece: (pieceId: string, newTitle: string) => void;
  onDeletePiece: (piece: Piece) => void;
  onToggleFavourite: (pieceId: string) => void;
  onCreateNew: () => void;
  onSaveGenerated: (piece: Piece) => void;
}

export function LibraryPanel({
  pieces,
  activePieceId,
  favouriteIds,
  onPlayPiece,
  onEditPiece,
  onDuplicatePiece,
  onRenamePiece,
  onDeletePiece,
  onToggleFavourite,
  onCreateNew,
  onSaveGenerated,
}: LibraryPanelProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | PieceType>('all');
  const [raagFilter, setRaagFilter] = useState('all');
  const [diffFilter, setDiffFilter] = useState<'all' | Difficulty>('all');
  const [favOnly, setFavOnly] = useState(false);
  const [showAlankar, setShowAlankar] = useState(false);
  const [showRaagGuide, setShowRaagGuide] = useState(false);

  const favSet = useMemo(() => new Set(favouriteIds), [favouriteIds]);
  const raagOptions = useMemo(() => Array.from(new Set(pieces.map((p) => p.raag))).sort(), [pieces]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pieces.filter((p) => {
      if (favOnly && !favSet.has(p.id)) return false;
      if (typeFilter !== 'all' && p.type !== typeFilter) return false;
      if (raagFilter !== 'all' && p.raag !== raagFilter) return false;
      if (diffFilter !== 'all' && p.difficulty !== diffFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.raag.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [pieces, query, typeFilter, raagFilter, diffFilter, favOnly, favSet]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#e6b86a] px-3.5 text-xs font-bold text-[#0c1017] hover:bg-[#f0c87d]"
        >
          <Plus className="h-4 w-4" />
          New Piece
        </button>
        <button
          type="button"
          onClick={() => setShowAlankar((v) => !v)}
          className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold ${
            showAlankar
              ? 'border-[#e6b86a]/60 bg-[#e6b86a]/15 text-[#f3cf8e]'
              : 'border-[#263142] bg-[#131923] text-[#cbd3df] hover:text-[#f0ede6]'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Alankar Generator
        </button>
        <button
          type="button"
          onClick={() => setShowRaagGuide((v) => !v)}
          className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold ${
            showRaagGuide
              ? 'border-sky-400/50 bg-sky-400/15 text-sky-300'
              : 'border-[#263142] bg-[#131923] text-[#cbd3df] hover:text-[#f0ede6]'
          }`}
        >
          Raag Reference ({RAAGS.length})
        </button>
      </div>

      {showAlankar && (
        <AlankarGenerator onPlayPiece={onPlayPiece} onSavePiece={onSaveGenerated} />
      )}
      {showRaagGuide && <RaagReferenceGrid />}

      <div className="grid grid-cols-1 gap-2 rounded-2xl border border-[#263142] bg-[#131923] p-3 sm:grid-cols-5">
        <label className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[#7e8a9c]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pieces, raags, tags…"
            className="h-10 w-full rounded-xl border border-[#2b374b] bg-[#0f1520] pr-3 pl-9 text-sm text-[#f0ede6] focus:border-[#e6b86a] focus:outline-none"
          />
        </label>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | PieceType)}
          className="h-10 rounded-xl border border-[#2b374b] bg-[#0f1520] px-2.5 text-xs text-[#f0ede6]"
          aria-label="Filter by type"
        >
          <option value="all">All types</option>
          <option value="starter">Starters</option>
          <option value="drill">Drills</option>
          <option value="alankar">Alankars</option>
          <option value="raag">Raags</option>
          <option value="song">Songs</option>
          <option value="custom">Custom</option>
        </select>
        <select
          value={raagFilter}
          onChange={(e) => setRaagFilter(e.target.value)}
          className="h-10 rounded-xl border border-[#2b374b] bg-[#0f1520] px-2.5 text-xs text-[#f0ede6]"
          aria-label="Filter by raag"
        >
          <option value="all">All raags</option>
          {raagOptions.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
        <div className="flex gap-1.5">
          <select
            value={diffFilter}
            onChange={(e) => setDiffFilter(e.target.value as 'all' | Difficulty)}
            className="h-10 min-w-0 flex-1 rounded-xl border border-[#2b374b] bg-[#0f1520] px-2 text-xs text-[#f0ede6]"
            aria-label="Filter by difficulty"
          >
            <option value="all">All levels</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
          <button
            type="button"
            onClick={() => setFavOnly((v) => !v)}
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
              favOnly
                ? 'border-[#e6b86a]/60 bg-[#e6b86a]/20 text-[#e6b86a]'
                : 'border-[#2b374b] bg-[#0f1520] text-[#9aa4b2]'
            }`}
            aria-label="Filter favourites"
          >
            <Star className={`h-4 w-4 ${favOnly ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#263142] bg-[#131923] p-8 text-center text-sm text-[#9aa4b2]">
          No pieces match your current search or filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {filtered.map((piece) => (
            <PieceCard
              key={piece.id}
              piece={piece}
              isActive={piece.id === activePieceId}
              isFav={favSet.has(piece.id)}
              onPlay={() => onPlayPiece(piece)}
              onEdit={() => onEditPiece(piece)}
              onDuplicate={() => onDuplicatePiece(piece)}
              onRename={(title) => onRenamePiece(piece.id, title)}
              onDelete={() => onDeletePiece(piece)}
              onToggleFav={() => onToggleFavourite(piece.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
