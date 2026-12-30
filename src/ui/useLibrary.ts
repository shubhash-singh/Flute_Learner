import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getAllBuiltInPieces } from '../data/pieces';
import {
  deleteUserPiece,
  loadPreferences,
  loadUserPieces,
  putUserPiece,
  savePreferences,
} from '../data/storage';
import { decodeShareHash, makeCopyId } from '../music/formats';
import type { Piece, UserPreferences } from '../music/types';

export function useLibrary(onSharedPiece?: (piece: Piece) => void) {
  const builtIns = useMemo(() => getAllBuiltInPieces(), []);
  const [userPieces, setUserPieces] = useState<Piece[]>([]);
  const [prefs, setPrefs] = useState<UserPreferences>(() => loadPreferences().data);
  const [storageWarning, setStorageWarning] = useState<string | null>(
    () => loadPreferences().error ?? null
  );
  const [deletedUndo, setDeletedUndo] = useState<Piece | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const onSharedRef = useRef(onSharedPiece);
  onSharedRef.current = onSharedPiece;

  useEffect(() => {
    void loadUserPieces().then((res) => {
      if (!res.ok && res.error) setStorageWarning(res.error);
      setUserPieces(res.data);
    });

    if (window.location.hash.startsWith('#piece=')) {
      void decodeShareHash(window.location.hash).then((res) => {
        if (!res.piece) return;
        const shared: Piece = {
          ...res.piece,
          id: makeCopyId(res.piece.id),
          title: `${res.piece.title} (Shared)`,
          builtIn: false,
          updatedAt: Date.now(),
        };
        setUserPieces((prev) => [shared, ...prev]);
        onSharedRef.current?.(shared);
        void putUserPiece(shared).then((sr) => {
          if (!sr.ok && sr.error) setStorageWarning(sr.error);
        });
        history.replaceState(null, '', window.location.pathname);
      });
    }
  }, []);

  const allPieces = useMemo(() => [...userPieces, ...builtIns], [userPieces, builtIns]);

  const updatePrefs = useCallback((patch: Partial<UserPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      const res = savePreferences(next);
      if (!res.ok && res.error) setStorageWarning(res.error);
      return next;
    });
  }, []);

  const persistPiece = useCallback(async (piece: Piece) => {
    const clean: Piece = { ...piece, builtIn: false, updatedAt: Date.now() };
    setUserPieces((prev) => {
      const idx = prev.findIndex((p) => p.id === clean.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = clean;
        return next;
      }
      return [clean, ...prev];
    });
    const res = await putUserPiece(clean);
    if (!res.ok && res.error) setStorageWarning(res.error);
    return clean;
  }, []);

  const deletePiece = useCallback(async (piece: Piece) => {
    if (piece.builtIn) return;
    setUserPieces((prev) => prev.filter((p) => p.id !== piece.id));
    const res = await deleteUserPiece(piece.id);
    if (!res.ok && res.error) setStorageWarning(res.error);
    if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
    setDeletedUndo(piece);
    undoTimerRef.current = window.setTimeout(() => setDeletedUndo(null), 9000);
  }, []);

  const undoDelete = useCallback(async () => {
    if (!deletedUndo) return;
    const restored = deletedUndo;
    setDeletedUndo(null);
    if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
    await persistPiece(restored);
  }, [deletedUndo, persistPiece]);

  return {
    builtIns,
    userPieces,
    allPieces,
    prefs,
    updatePrefs,
    storageWarning,
    setStorageWarning,
    deletedUndo,
    setDeletedUndo,
    persistPiece,
    deletePiece,
    undoDelete,
  };
}
