import { parseNotation } from './parser';
import type { Difficulty, Piece, PieceType } from './types';

export const MAX_IMPORT_BYTES = 1024 * 1024; // 1 MB safety cap
export const MAX_SHARE_HASH_LENGTH = 3600;
export const SCHEMA_VERSION = 1;

export interface ExportBundle {
  schemaVersion: 1;
  pieces: Array<{
    id: string;
    title: string;
    type: PieceType;
    raag: string;
    difficulty?: Difficulty;
    bpm: number;
    sa: string;
    beatsPerBar: number;
    notation: string;
    tags: string[];
  }>;
}

const VALID_TYPES: ReadonlySet<string> = new Set([
  'starter',
  'drill',
  'alankar',
  'raag',
  'song',
  'custom',
]);
const VALID_DIFFICULTIES: ReadonlySet<string> = new Set([
  'beginner',
  'intermediate',
  'advanced',
]);

function sanitizePlainText(value: unknown, fallback = '', maxLen = 200): string {
  if (typeof value !== 'string') return fallback;
  return value.replace(/\0/g, '').trim().slice(0, maxLen);
}

export function exportPieceAsTxt(piece: Piece): string {
  const lines = [
    `# title: ${piece.title}`,
    `# bpm: ${piece.bpm}`,
    `# sa: ${piece.sa}`,
    `# beatsPerBar: ${piece.beatsPerBar}`,
    piece.notation.trim(),
  ];
  return lines.join('\n') + '\n';
}

export function importPieceFromTxt(
  raw: string,
  fallbackTitle = 'Imported Piece'
): { piece: Piece | null; error?: string; warnings: string[] } {
  if (new TextEncoder().encode(raw).length > MAX_IMPORT_BYTES) {
    return { piece: null, error: 'File exceeds the 1 MB limit.', warnings: [] };
  }
  const parsed = parseNotation(raw);
  const bodyLines = raw
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith('#'))
    .join('\n')
    .trim();

  if (!bodyLines) {
    return { piece: null, error: 'No notation found in .txt file.', warnings: [] };
  }

  const warnings: string[] = [];
  if (parsed.errors.length > 0) {
    warnings.push(
      `Notation has ${parsed.errors.length} error(s); first at line ${parsed.errors[0].line}, col ${parsed.errors[0].col}.`
    );
  }
  if (parsed.outOfRangeCount > 0) {
    warnings.push(`${parsed.outOfRangeCount} note(s) are outside bansuri range (.P to P').`);
  }

  const title = sanitizePlainText(parsed.headers.title, fallbackTitle, 140) || fallbackTitle;
  const now = Date.now();
  return {
    piece: {
      id: `txt-${now}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      type: 'custom',
      raag: 'Custom',
      difficulty: 'beginner',
      bpm: parsed.headers.bpm ?? 72,
      sa: sanitizePlainText(parsed.headers.sa, 'Medium G', 40) || 'Medium G',
      beatsPerBar: parsed.headers.beatsPerBar ?? 4,
      notation: bodyLines,
      tags: ['imported'],
      builtIn: false,
      createdAt: now,
      updatedAt: now,
    },
    warnings,
  };
}

export function exportPiecesAsJson(pieces: Piece[]): string {
  const bundle: ExportBundle = {
    schemaVersion: SCHEMA_VERSION,
    pieces: pieces.map((p) => ({
      id: p.id,
      title: p.title,
      type: p.type,
      raag: p.raag,
      difficulty: p.difficulty,
      bpm: p.bpm,
      sa: p.sa,
      beatsPerBar: p.beatsPerBar,
      notation: p.notation,
      tags: [...p.tags],
    })),
  };
  return JSON.stringify(bundle, null, 2);
}

export function importPiecesFromJson(raw: string): {
  pieces: Piece[];
  error?: string;
} {
  if (new TextEncoder().encode(raw).length > MAX_IMPORT_BYTES) {
    return { pieces: [], error: 'JSON file exceeds the 1 MB limit.' };
  }
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { pieces: [], error: 'Invalid JSON syntax — file could not be parsed.' };
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { pieces: [], error: 'Expected a JSON object with schemaVersion and pieces.' };
  }
  const obj = data as Record<string, unknown>;
  if (obj.schemaVersion !== SCHEMA_VERSION) {
    return {
      pieces: [],
      error: `Unsupported schemaVersion "${String(obj.schemaVersion)}". Expected ${SCHEMA_VERSION}.`,
    };
  }
  if (!Array.isArray(obj.pieces) || obj.pieces.length === 0) {
    return { pieces: [], error: 'JSON "pieces" must be a non-empty array.' };
  }

  const result: Piece[] = [];
  for (let i = 0; i < obj.pieces.length; i++) {
    const entry = obj.pieces[i];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return { pieces: [], error: `Piece #${i + 1} is not a valid object.` };
    }
    const p = entry as Record<string, unknown>;
    const id = sanitizePlainText(p.id, '', 100);
    const title = sanitizePlainText(p.title, '', 160);
    const notation = typeof p.notation === 'string' ? p.notation.replace(/\0/g, '') : '';
    const bpm = Number(p.bpm);
    const beatsPerBar = Number(p.beatsPerBar);

    if (!id || !title || !notation.trim()) {
      return { pieces: [], error: `Piece #${i + 1} is missing required id, title, or notation.` };
    }
    if (!Number.isFinite(bpm) || bpm < 30 || bpm > 200) {
      return { pieces: [], error: `Piece "${title}" has invalid bpm (must be 30–200).` };
    }
    if (!Number.isFinite(beatsPerBar) || beatsPerBar < 1 || beatsPerBar > 16) {
      return { pieces: [], error: `Piece "${title}" has invalid beatsPerBar (must be 1–16).` };
    }

    const type: PieceType =
      typeof p.type === 'string' && VALID_TYPES.has(p.type) ? (p.type as PieceType) : 'custom';
    const difficulty: Difficulty =
      typeof p.difficulty === 'string' && VALID_DIFFICULTIES.has(p.difficulty)
        ? (p.difficulty as Difficulty)
        : 'beginner';
    const tags = Array.isArray(p.tags)
      ? p.tags
          .filter((t): t is string => typeof t === 'string')
          .map((t) => sanitizePlainText(t, '', 40))
          .filter(Boolean)
      : [];

    result.push({
      id,
      title,
      type,
      raag: sanitizePlainText(p.raag, 'Custom', 80) || 'Custom',
      difficulty,
      bpm: Math.round(bpm),
      sa: sanitizePlainText(p.sa, 'Medium G', 40) || 'Medium G',
      beatsPerBar: Math.round(beatsPerBar),
      notation,
      tags,
      builtIn: false,
      updatedAt: Date.now(),
    });
  }

  return { pieces: result };
}

export function findDuplicatePiece(
  incoming: Piece,
  existing: Piece[]
): Piece | null {
  const byId = existing.find((p) => p.id === incoming.id);
  if (byId) return byId;
  const normTitle = incoming.title.trim().toLowerCase();
  return existing.find((p) => p.title.trim().toLowerCase() === normTitle) ?? null;
}

export function makeCopyId(baseId: string): string {
  return `${baseId}-copy-${Date.now().toString(36).slice(-4)}-${Math.random()
    .toString(36)
    .slice(2, 5)}`;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64u: string): Uint8Array {
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function encodeShareHash(piece: Piece): Promise<{
  hash: string | null;
  tooLong: boolean;
}> {
  const payload = exportPiecesAsJson([piece]);
  const bytes = new TextEncoder().encode(payload);
  let encoded: string;

  if (typeof CompressionStream !== 'undefined') {
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    await writer.write(bytes);
    await writer.close();
    const buf = new Uint8Array(await new Response(cs.readable).arrayBuffer());
    encoded = `z:${bytesToBase64Url(buf)}`;
  } else {
    encoded = `u:${bytesToBase64Url(bytes)}`;
  }

  const hash = `#piece=${encoded}`;
  if (hash.length > MAX_SHARE_HASH_LENGTH) {
    return { hash: null, tooLong: true };
  }
  return { hash, tooLong: false };
}

export async function decodeShareHash(hash: string): Promise<{
  piece: Piece | null;
  error?: string;
}> {
  if (!hash.startsWith('#piece=')) return { piece: null };
  const raw = hash.slice('#piece='.length);
  try {
    let jsonStr: string;
    if (raw.startsWith('z:')) {
      if (typeof DecompressionStream === 'undefined') {
        return { piece: null, error: 'Browser cannot decompress this share link.' };
      }
      const compressed = base64UrlToBytes(raw.slice(2));
      const ds = new DecompressionStream('deflate-raw');
      const writer = ds.writable.getWriter();
      await writer.write(compressed as unknown as BufferSource);
      await writer.close();
      const out = await new Response(ds.readable).arrayBuffer();
      jsonStr = new TextDecoder().decode(out);
    } else if (raw.startsWith('u:')) {
      jsonStr = new TextDecoder().decode(base64UrlToBytes(raw.slice(2)));
    } else {
      return { piece: null, error: 'Unrecognized share link format.' };
    }

    const res = importPiecesFromJson(jsonStr);
    if (res.error || res.pieces.length === 0) {
      return { piece: null, error: res.error ?? 'Share link contained no piece.' };
    }
    return { piece: res.pieces[0] };
  } catch {
    return { piece: null, error: 'Share link is corrupted or incomplete.' };
  }
}
