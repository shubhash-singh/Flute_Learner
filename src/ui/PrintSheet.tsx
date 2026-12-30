import { FINGERING_SOURCE } from '../data/fingerings';
import { formatHz } from '../music/pitch';
import { parseNotation } from '../music/parser';
import { formatSwaraPlain, SWARA_ORDER } from '../music/swaras';
import type { NoteEvent, Piece, ResolvedSa } from '../music/types';

interface PrintSheetProps {
  piece: Piece;
  resolvedSa: ResolvedSa;
  devanagari: boolean;
}

/**
 * Clean printable sargam sheet rendered only during window.print() PDF export.
 */
export function PrintSheet({ piece, resolvedSa, devanagari }: PrintSheetProps) {
  const parsed = parseNotation(piece.notation, piece.beatsPerBar);
  const barMap = new Map<number, NoteEvent[]>();
  for (const ev of parsed.events) {
    const arr = barMap.get(ev.barIndex) ?? [];
    arr.push(ev);
    barMap.set(ev.barIndex, arr);
  }
  const bars = Array.from(barMap.entries()).sort((a, b) => a[0] - b[0]);

  return (
    <div className="print-only p-4 text-black">
      <div className="border-b-2 border-black pb-3">
        <h1 className="text-2xl font-bold">{piece.title}</h1>
        <div className="mt-1 flex flex-wrap gap-4 text-sm">
          <span><strong>Raag:</strong> {piece.raag}</span>
          <span><strong>Tempo:</strong> {piece.bpm} BPM</span>
          <span><strong>Beats/Bar:</strong> {piece.beatsPerBar}</span>
          <span><strong>Sa:</strong> {resolvedSa.label} ({formatHz(resolvedSa.hz)})</span>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-y-4">
        {bars.map(([barIdx, events]) => (
          <div
            key={barIdx}
            className="flex min-w-[140px] flex-wrap items-center gap-2 border-r-2 border-black px-3 py-1 first:border-l-2"
          >
            {events.map((ev) => {
              if (ev.kind === 'rest') {
                return (
                  <span key={ev.id} className="font-mono text-lg text-neutral-500">
                    _
                  </span>
                );
              }
              const holds = ev.durationBeats > 1.05 ? Math.round(ev.durationBeats - 1) : 0;
              return (
                <span key={ev.id} className="inline-flex items-baseline gap-0.5 text-lg font-semibold">
                  <span>{formatSwaraPlain(ev.swara!, ev.octave ?? 0, devanagari)}</span>
                  {holds > 0 && <span className="font-mono text-base">{'-'.repeat(holds)}</span>}
                </span>
              );
            })}
          </div>
        ))}
      </div>

      <div className="mt-8 border-t border-neutral-400 pt-3">
        <div className="mb-2 text-xs font-bold uppercase tracking-wider text-neutral-700">
          6-Hole Bansuri Fingering Reference (X closed · H half · O open, holes 1–6)
        </div>
        <div className="grid grid-cols-4 gap-1.5 text-xs sm:grid-cols-6">
          {SWARA_ORDER.map((sw) => (
            <div key={sw} className="rounded border border-neutral-300 px-2 py-1 font-mono">
              <strong>{sw}</strong>: {FINGERING_SOURCE[sw]}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
