import { useState } from 'react';
import { Check, Copy, Download, Link2, Printer } from 'lucide-react';
import { encodeShareHash, exportPieceAsTxt, exportPiecesAsJson } from '../music/formats';
import { exportPieceToMidiBytes } from '../music/midi';
import type { Piece, ResolvedSa } from '../music/types';

function downloadBlob(content: BlobPart, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function slug(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'piece';
}

export function ExportToolbar({
  activePiece,
  allPieces,
  userPieces,
  resolvedSa,
  onError,
  onStatus,
}: {
  activePiece: Piece;
  allPieces: Piece[];
  userPieces: Piece[];
  resolvedSa: ResolvedSa;
  onError: (msg: string | null) => void;
  onStatus: (msg: string | null) => void;
}) {
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleShareLink = async () => {
    onError(null);
    const res = await encodeShareHash(activePiece);
    if (res.tooLong || !res.hash) {
      onError('This piece is too long for a URL share link. Export it as a .json or .txt file instead.');
      setShareUrl(null);
      return;
    }
    setShareUrl(`${window.location.origin}${window.location.pathname}${res.hash}`);
    setCopied(false);
  };

  const copyShareUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      onStatus('Copy the link manually from the box below.');
    }
  };

  return (
    <div className="rounded-2xl border border-[#263142] bg-[#131923] p-4">
      <h2 className="text-sm font-semibold text-[#f0ede6]">
        Export “{activePiece.title}” &amp; Library
      </h2>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => downloadBlob(exportPieceAsTxt(activePiece), `${slug(activePiece.title)}.txt`, 'text/plain')}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#2b374b] bg-[#1a2232] px-3 text-xs font-semibold text-[#f0ede6] hover:border-[#e6b86a]/50"
        >
          <Download className="h-3.5 w-3.5" />
          Piece .txt
        </button>
        <button
          type="button"
          onClick={() => downloadBlob(exportPiecesAsJson([activePiece]), `${slug(activePiece.title)}.json`, 'application/json')}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#2b374b] bg-[#1a2232] px-3 text-xs font-semibold text-[#f0ede6] hover:border-[#e6b86a]/50"
        >
          <Download className="h-3.5 w-3.5" />
          Piece .json
        </button>
        <button
          type="button"
          onClick={() => {
            const bytes = exportPieceToMidiBytes(activePiece, resolvedSa.midi);
            const ab = new ArrayBuffer(bytes.byteLength);
            new Uint8Array(ab).set(bytes);
            downloadBlob(ab, `${slug(activePiece.title)}.mid`, 'audio/midi');
          }}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#2b374b] bg-[#1a2232] px-3 text-xs font-semibold text-[#f0ede6] hover:border-[#e6b86a]/50"
        >
          <Download className="h-3.5 w-3.5" />
          Piece .mid ({resolvedSa.label})
        </button>
        <button
          type="button"
          onClick={() =>
            downloadBlob(
              exportPiecesAsJson(userPieces.length ? userPieces : allPieces),
              'sargam-rain-library.json',
              'application/json'
            )
          }
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#e6b86a]/40 bg-[#e6b86a]/15 px-3 text-xs font-semibold text-[#f3cf8e] hover:bg-[#e6b86a]/25"
        >
          <Download className="h-3.5 w-3.5" />
          Full Library .json
        </button>
        <button
          type="button"
          onClick={() => void handleShareLink()}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#2b374b] bg-[#1a2232] px-3 text-xs font-semibold text-[#f0ede6] hover:border-sky-400/50"
        >
          <Link2 className="h-3.5 w-3.5" />
          Share Link
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#2b374b] bg-[#1a2232] px-3 text-xs font-semibold text-[#f0ede6] hover:border-[#e6b86a]/50"
        >
          <Printer className="h-3.5 w-3.5" />
          Print / PDF
        </button>
      </div>

      {shareUrl && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#2b374b] bg-[#0f1520] p-2">
          <input
            readOnly
            value={shareUrl}
            className="min-w-0 flex-1 bg-transparent font-mono text-xs text-[#cbd3df] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void copyShareUrl()}
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#e6b86a] px-2.5 text-xs font-bold text-[#0c1017]"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      )}
    </div>
  );
}
