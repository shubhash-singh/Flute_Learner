import { Repeat } from 'lucide-react';
import type { PracticeSummary } from '../music/types';

export function PracticeSummaryView({
  summary,
  onLoopWeakestTransition,
}: {
  summary: PracticeSummary;
  onLoopWeakestTransition: (fromSwaraId: string, toSwaraId: string) => void;
}) {
  if (summary.totalNotes === 0) return null;

  return (
    <div className="mt-3 rounded-xl border border-[#243432] bg-[#0b1110] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-[#f0ede6]">
          Session Summary ·{' '}
          <span className="text-emerald-300 tabular-nums">{summary.overallAccuracy}%</span>
        </span>
        <span className="text-[11px] text-[#9aa4b2] tabular-nums">
          {summary.hits} hit · {summary.closes} close · {summary.octaves} octave · {summary.misses} miss
        </span>
      </div>

      {summary.bySwara.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {summary.bySwara.map((s) => (
            <span
              key={s.swaraId}
              className="rounded-md border border-[#283835] bg-[#131d1b] px-2 py-1 font-mono text-[11px] tabular-nums"
            >
              {s.swaraId}: <strong>{s.accuracy}%</strong>
            </span>
          ))}
        </div>
      )}

      {summary.byTransition.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {summary.byTransition.slice(0, 6).map((t) => (
            <span
              key={t.key}
              className="rounded-md bg-[#182220] px-2 py-1 font-mono text-[11px] text-[#cbd3df] tabular-nums"
            >
              {t.fromSwaraId}→{t.toSwaraId}: {t.accuracy}%
            </span>
          ))}
        </div>
      )}

      {summary.weakestTransition && (
        <button
          type="button"
          onClick={() =>
            onLoopWeakestTransition(
              summary.weakestTransition!.fromSwaraId,
              summary.weakestTransition!.toSwaraId
            )
          }
          className="mt-2.5 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#e6b86a] px-3 text-xs font-bold text-[#0c1017] hover:bg-[#f0c87d]"
        >
          <Repeat className="h-3.5 w-3.5" />
          Loop weakest ({summary.weakestTransition.fromSwaraId} →{' '}
          {summary.weakestTransition.toSwaraId}) slowly
        </button>
      )}
    </div>
  );
}
