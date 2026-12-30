import { useCallback, useEffect, useMemo, useState } from 'react';
import { makeCopyId } from '../music/formats';
import { resolveEffectiveSa } from '../music/pitch';
import { buildTimeline } from '../music/timeline';
import type { Piece, TileFeedback } from '../music/types';
import { EditorPanel } from './EditorPanel';
import { HeaderBar, type AppTab } from './HeaderBar';
import { ImportExportPanel } from './ImportExportModal';
import { LibraryPanel } from './LibraryPanel';
import { PracticeView } from './PracticeView';
import { PrintSheet } from './PrintSheet';
import { ToastBar } from './ToastBar';
import { useLibrary } from './useLibrary';
import { usePlayback } from './usePlayback';

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('practice');
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [feedbackByNoteId, setFeedbackByNoteId] = useState<Map<number, TileFeedback>>(
    () => new Map()
  );

  const [activePiece, setActivePiece] = useState<Piece | null>(null);
  const [editingPiece, setEditingPiece] = useState<Piece | null>(null);

  const lib = useLibrary((shared) => {
    setActivePiece(shared);
    setEditingPiece(shared);
  });

  const currentPiece = activePiece ?? lib.builtIns[0];
  const currentEditorPiece = editingPiece ?? currentPiece;

  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedSa = useMemo(
    () => resolveEffectiveSa(lib.prefs.fluteScale, lib.prefs.overridePieceSa, currentPiece.sa),
    [lib.prefs.fluteScale, lib.prefs.overridePieceSa, currentPiece.sa]
  );
  const timeline = useMemo(
    () => buildTimeline(currentPiece.notation, currentPiece.beatsPerBar),
    [currentPiece.notation, currentPiece.beatsPerBar]
  );

  const playback = usePlayback({
    parsed: timeline.parsed,
    beatsPerBar: currentPiece.beatsPerBar,
    initialBpm: currentPiece.bpm,
    saHz: resolvedSa.hz,
    prefs: lib.prefs,
    micActive,
  });

  useEffect(() => {
    if (activeTab !== 'practice' && practiceOpen) {
      setPracticeOpen(false);
      setMicActive(false);
    }
  }, [activeTab, practiceOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable)) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        void playback.playPause();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        if (playback.waitMode && playback.waitPaused) playback.advanceWait();
        else playback.step(1);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        playback.step(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playback]);

  const loadPieceForPlay = useCallback(
    (piece: Piece) => {
      if (playback.isPlaying) playback.scheduler.pause();
      setActivePiece(piece);
      playback.setBpm(piece.bpm);
      playback.seek(0);
      setFeedbackByNoteId(new Map());
      setActiveTab('practice');
    },
    [playback]
  );

  const handleSaveEditorPiece = useCallback(
    async (draft: Piece, asCopy: boolean) => {
      const target: Piece = asCopy
        ? { ...draft, id: makeCopyId(draft.id), title: draft.builtIn ? `${draft.title} (Copy)` : draft.title, builtIn: false }
        : draft;
      const saved = await lib.persistPiece(target);
      setEditingPiece(saved);
      if (currentPiece.id === saved.id || asCopy) {
        setActivePiece(saved);
        playback.setBpm(saved.bpm);
      }
    },
    [lib, currentPiece.id, playback]
  );

  const handleDeletePiece = useCallback(
    async (piece: Piece) => {
      if (piece.builtIn) return;
      if (currentPiece.id === piece.id) {
        if (playback.isPlaying) playback.scheduler.pause();
        setActivePiece(lib.builtIns[0]);
        playback.setBpm(lib.builtIns[0].bpm);
        playback.seek(0);
      }
      await lib.deletePiece(piece);
    },
    [currentPiece.id, lib, playback]
  );

  const handleLoopWeakest = useCallback(
    (fromSwaraId: string, toSwaraId: string) => {
      const slowBpm = Math.max(30, Math.round(playback.bpm * 0.65));
      setActivePiece({
        id: `weak-${fromSwaraId}-${toSwaraId}`,
        title: `Focus Drill: ${fromSwaraId} ↔ ${toSwaraId}`,
        type: 'drill',
        raag: currentPiece.raag,
        difficulty: 'beginner',
        bpm: slowBpm,
        sa: currentPiece.sa,
        beatsPerBar: 4,
        notation: `${fromSwaraId} ${toSwaraId} ${fromSwaraId} ${toSwaraId} | ${fromSwaraId} - ${toSwaraId} -`,
        tags: ['focus-drill'],
        builtIn: false,
      });
      playback.setBpm(slowBpm);
      playback.setLoopRange({ enabled: true, startBar: 0, endBar: 1 });
      playback.seek(0);
      setFeedbackByNoteId(new Map());
    },
    [currentPiece.raag, currentPiece.sa, playback]
  );

  const useStaticView =
    lib.prefs.staticViewOverride === 'static' ||
    (lib.prefs.staticViewOverride === 'auto' && prefersReducedMotion);

  return (
    <div className="flex min-h-full flex-col bg-[#0c1017] text-[#f0ede6]">
      <HeaderBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        fluteScale={lib.prefs.fluteScale}
        resolvedSa={resolvedSa}
        overridePieceSa={lib.prefs.overridePieceSa}
        pieceSaTag={currentPiece.sa}
        devanagari={lib.prefs.devanagari}
        onChangeScale={(fluteScale) => lib.updatePrefs({ fluteScale })}
        onChangeOverride={(overridePieceSa) => lib.updatePrefs({ overridePieceSa })}
        onToggleDevanagari={() => lib.updatePrefs({ devanagari: !lib.prefs.devanagari })}
        onPlaySa={playback.playSa}
      />

      <main className="no-print mx-auto flex w-full max-w-6xl flex-1 flex-col gap-2.5 p-3">
        {activeTab === 'practice' && (
          <PracticeView
            currentPiece={currentPiece}
            timeline={timeline}
            resolvedSa={resolvedSa}
            prefs={lib.prefs}
            playback={playback}
            useStaticView={useStaticView}
            practiceOpen={practiceOpen}
            micActive={micActive}
            feedbackByNoteId={feedbackByNoteId}
            onFeedbackUpdate={setFeedbackByNoteId}
            onUpdatePrefs={lib.updatePrefs}
            onMicActiveChange={setMicActive}
            onTogglePractice={() => setPracticeOpen((v) => !v)}
            onClosePractice={() => { setPracticeOpen(false); setMicActive(false); }}
            onLoopWeakest={handleLoopWeakest}
            onFixErrors={() => { setEditingPiece(currentPiece); setActiveTab('editor'); }}
          />
        )}

        {activeTab === 'library' && (
          <LibraryPanel
            pieces={lib.allPieces}
            activePieceId={currentPiece.id}
            favouriteIds={lib.prefs.favouriteIds}
            onPlayPiece={loadPieceForPlay}
            onEditPiece={(piece) => { setEditingPiece(piece); setActiveTab('editor'); }}
            onDuplicatePiece={(piece) =>
              void lib.persistPiece({
                ...piece,
                id: makeCopyId(piece.id),
                title: `${piece.title} (Copy)`,
                builtIn: false,
              })
            }
            onRenamePiece={(pieceId, newTitle) => {
              const target = lib.userPieces.find((p) => p.id === pieceId);
              if (!target) return;
              void lib.persistPiece({ ...target, title: newTitle });
              if (currentPiece.id === pieceId) setActivePiece({ ...target, title: newTitle });
            }}
            onDeletePiece={(piece) => void handleDeletePiece(piece)}
            onToggleFavourite={(id) => {
              const exists = lib.prefs.favouriteIds.includes(id);
              lib.updatePrefs({
                favouriteIds: exists
                  ? lib.prefs.favouriteIds.filter((f) => f !== id)
                  : [...lib.prefs.favouriteIds, id],
              });
            }}
            onCreateNew={() => {
              setEditingPiece({
                id: `custom-${Date.now().toString(36)}`,
                title: 'New Bansuri Piece',
                type: 'custom',
                raag: 'Bilawal',
                difficulty: 'beginner',
                bpm: 72,
                sa: `${lib.prefs.fluteScale.size} ${lib.prefs.fluteScale.note}`,
                beatsPerBar: 4,
                notation: "S R G m | P D N S'",
                tags: ['custom'],
                builtIn: false,
              });
              setActiveTab('editor');
            }}
            onSaveGenerated={(piece) => void lib.persistPiece(piece)}
          />
        )}

        {activeTab === 'editor' && (
          <EditorPanel
            key={currentEditorPiece.id}
            piece={currentEditorPiece}
            devanagari={lib.prefs.devanagari}
            onSavePiece={(draft, asCopy) => void handleSaveEditorPiece(draft, asCopy)}
            onPreviewPlay={loadPieceForPlay}
          />
        )}

        {activeTab === 'io' && (
          <ImportExportPanel
            activePiece={currentPiece}
            allPieces={lib.allPieces}
            userPieces={lib.userPieces}
            resolvedSa={resolvedSa}
            onSavePieces={(items) => items.forEach((item) => void lib.persistPiece(item.piece))}
          />
        )}
      </main>

      <PrintSheet piece={currentPiece} resolvedSa={resolvedSa} devanagari={lib.prefs.devanagari} />
      <ToastBar
        undoMessage={lib.deletedUndo ? `Deleted “${lib.deletedUndo.title}”` : null}
        onUndo={() => void lib.undoDelete()}
        onDismissUndo={() => lib.setDeletedUndo(null)}
        storageWarning={lib.storageWarning}
        onOpenExport={() => setActiveTab('io')}
        onDismissStorage={() => lib.setStorageWarning(null)}
      />
    </div>
  );
}
