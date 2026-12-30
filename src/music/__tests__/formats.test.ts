import { describe, expect, it } from 'vitest';
import {
  decodeShareHash,
  encodeShareHash,
  exportPieceAsTxt,
  exportPiecesAsJson,
  findDuplicatePiece,
  importPieceFromTxt,
  importPiecesFromJson,
} from '../formats';
import type { Piece } from '../types';

const samplePiece: Piece = {
  id: 'test-ma-pa',
  title: 'Ma-Pa Test',
  type: 'drill',
  raag: 'Bilawal',
  difficulty: 'beginner',
  bpm: 72,
  sa: 'Medium G',
  beatsPerBar: 4,
  notation: 'm P m P | m - P -',
  tags: ['drill', 'test'],
};

describe('import / export formats', () => {
  it('round-trips JSON export and re-import identically', () => {
    const exported = exportPiecesAsJson([samplePiece]);
    const imported = importPiecesFromJson(exported);
    expect(imported.error).toBeUndefined();
    expect(imported.pieces).toHaveLength(1);
    const p = imported.pieces[0];
    expect(p.id).toBe(samplePiece.id);
    expect(p.title).toBe(samplePiece.title);
    expect(p.type).toBe(samplePiece.type);
    expect(p.raag).toBe(samplePiece.raag);
    expect(p.bpm).toBe(samplePiece.bpm);
    expect(p.sa).toBe(samplePiece.sa);
    expect(p.beatsPerBar).toBe(samplePiece.beatsPerBar);
    expect(p.notation).toBe(samplePiece.notation);
    expect(p.tags).toEqual(samplePiece.tags);
  });

  it('round-trips .txt format with metadata headers', () => {
    const txt = exportPieceAsTxt(samplePiece);
    expect(txt).toContain('# title: Ma-Pa Test');
    expect(txt).toContain('# bpm: 72');
    expect(txt).toContain('# sa: Medium G');
    const back = importPieceFromTxt(txt);
    expect(back.error).toBeUndefined();
    expect(back.piece?.title).toBe(samplePiece.title);
    expect(back.piece?.bpm).toBe(samplePiece.bpm);
    expect(back.piece?.sa).toBe(samplePiece.sa);
    expect(back.piece?.notation).toBe(samplePiece.notation);
  });

  it('rejects broken JSON, wrong schemaVersion, and missing fields safely', () => {
    expect(importPiecesFromJson('{bad json').error).toBeTruthy();
    expect(importPiecesFromJson('{"schemaVersion":2,"pieces":[]}').error).toBeTruthy();
    expect(
      importPiecesFromJson(JSON.stringify({ schemaVersion: 1, pieces: [{ id: 'a' }] })).error
    ).toBeTruthy();
    expect(
      importPiecesFromJson(
        JSON.stringify({
          schemaVersion: 1,
          pieces: [{ ...samplePiece, bpm: 999 }],
        })
      ).error
    ).toBeTruthy();
  });

  it('detects duplicates by id or title case-insensitively', () => {
    expect(findDuplicatePiece(samplePiece, [samplePiece])).toBe(samplePiece);
    expect(
      findDuplicatePiece({ ...samplePiece, id: 'other', title: 'ma-pa test' }, [samplePiece])
    ).toBe(samplePiece);
    expect(
      findDuplicatePiece({ ...samplePiece, id: 'other', title: 'Brand New' }, [samplePiece])
    ).toBeNull();
  });

  it('round-trips share URL hash encoding', async () => {
    const enc = await encodeShareHash(samplePiece);
    expect(enc.tooLong).toBe(false);
    expect(enc.hash).toBeTruthy();
    const dec = await decodeShareHash(enc.hash!);
    expect(dec.error).toBeUndefined();
    expect(dec.piece?.title).toBe(samplePiece.title);
    expect(dec.piece?.notation).toBe(samplePiece.notation);
  });
});
