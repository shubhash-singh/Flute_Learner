import { DEFAULT_FLUTE_SCALE } from '../music/pitch';
import type { Piece, UserPreferences } from '../music/types';

const DB_NAME = 'sargam-rain-db';
const DB_VERSION = 1;
const STORE_PIECES = 'pieces';
const PREFS_KEY = 'sargam-rain-prefs-v1';

export const DEFAULT_PREFS: UserPreferences = {
  fluteScale: DEFAULT_FLUTE_SCALE,
  overridePieceSa: true,
  devanagari: false,
  melodyVolume: 0.72,
  droneVolume: 0.28,
  clickVolume: 0.35,
  melodyMuted: false,
  droneMuted: true,
  clickMuted: true,
  countIn: false,
  staticViewOverride: 'auto',
  toleranceCents: 30,
  latencyOffsetMs: 0,
  favouriteIds: ['drill-ma-pa'],
};

export interface StorageResult<T> {
  ok: boolean;
  data: T;
  error?: string;
}

export function loadPreferences(): StorageResult<UserPreferences> {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { ok: true, data: { ...DEFAULT_PREFS } };
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      ok: true,
      data: {
        ...DEFAULT_PREFS,
        ...parsed,
        fluteScale: {
          ...DEFAULT_FLUTE_SCALE,
          ...(parsed.fluteScale ?? {}),
        },
        favouriteIds: Array.isArray(parsed.favouriteIds)
          ? parsed.favouriteIds.filter((id): id is string => typeof id === 'string')
          : [...DEFAULT_PREFS.favouriteIds],
      },
    };
  } catch (err) {
    return {
      ok: false,
      data: { ...DEFAULT_PREFS },
      error: `Could not read saved settings: ${err instanceof Error ? err.message : 'storage blocked'}`,
    };
  }
}

export function savePreferences(prefs: UserPreferences): StorageResult<null> {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    return { ok: true, data: null };
  } catch (err) {
    return {
      ok: false,
      data: null,
      error: `Storage full or blocked — settings may not persist. Export your library to back it up. (${
        err instanceof Error ? err.message : 'unknown error'
      })`,
    };
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PIECES)) {
        db.createObjectStore(STORE_PIECES, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function loadUserPieces(): Promise<StorageResult<Piece[]>> {
  try {
    const db = await openDb();
    return await new Promise<StorageResult<Piece[]>>((resolve) => {
      const tx = db.transaction(STORE_PIECES, 'readonly');
      const store = tx.objectStore(STORE_PIECES);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = (Array.isArray(req.result) ? req.result : []) as Piece[];
        list.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
        db.close();
        resolve({ ok: true, data: list });
      };
      req.onerror = () => {
        db.close();
        resolve({
          ok: false,
          data: [],
          error: 'Could not read saved pieces from IndexedDB.',
        });
      };
    });
  } catch (err) {
    return {
      ok: false,
      data: [],
      error: `Local database unavailable — changes will stay in memory until exported. (${
        err instanceof Error ? err.message : 'blocked'
      })`,
    };
  }
}

export async function putUserPiece(piece: Piece): Promise<StorageResult<null>> {
  try {
    const db = await openDb();
    return await new Promise<StorageResult<null>>((resolve) => {
      const tx = db.transaction(STORE_PIECES, 'readwrite');
      const clean: Piece = { ...piece, builtIn: false };
      tx.objectStore(STORE_PIECES).put(clean);
      tx.oncomplete = () => {
        db.close();
        resolve({ ok: true, data: null });
      };
      tx.onerror = () => {
        db.close();
        resolve({
          ok: false,
          data: null,
          error:
            'Storage full or blocked — could not save piece. Export your library to avoid losing edits.',
        });
      };
      tx.onabort = () => {
        db.close();
        resolve({
          ok: false,
          data: null,
          error:
            'Storage quota exceeded or blocked — export your library to back up your work.',
        });
      };
    });
  } catch (err) {
    return {
      ok: false,
      data: null,
      error: `Could not save piece locally — export to back it up. (${
        err instanceof Error ? err.message : 'blocked'
      })`,
    };
  }
}

export async function deleteUserPiece(id: string): Promise<StorageResult<null>> {
  try {
    const db = await openDb();
    return await new Promise<StorageResult<null>>((resolve) => {
      const tx = db.transaction(STORE_PIECES, 'readwrite');
      tx.objectStore(STORE_PIECES).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve({ ok: true, data: null });
      };
      tx.onerror = () => {
        db.close();
        resolve({
          ok: false,
          data: null,
          error: 'Could not delete piece from local storage.',
        });
      };
    });
  } catch (err) {
    return {
      ok: false,
      data: null,
      error: `Could not delete piece locally: ${
        err instanceof Error ? err.message : 'blocked'
      }`,
    };
  }
}
