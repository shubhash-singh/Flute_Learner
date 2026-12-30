import { AlertCircle, AlertTriangle } from 'lucide-react';
import type { TimelineData } from '../music/types';
import { SwaraLabel } from './SwaraLabel';

export function EditorPreview({
  timeline,
  devanagari,
}: {
  timeline: TimelineData;
  devanagari: boolean;
}) {
  return (
    <>
      {timeline.parsed.errors.length > 0 && (
        <div className="mt-2.5 space-y-1 rounded-xl border border-rose-300 bg-rose-50 p-2.5 text-xs text-rose-800">
          {timeline.parsed.errors.slice(0, 8).map((err, idx) => (
            <div key={idx} className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
              <span>
                <strong className="font-mono">
                  L{err.line}:C{err.col}
                </strong>{' '}
                {err.message}
              </span>
            </div>
          ))}
          {timeline.parsed.errors.length > 8 && (
            <div className="pl-5 text-[11px] text-rose-700">
              …and {timeline.parsed.errors.length - 8} more error(s).
            </div>
          )}
        </div>
      )}

      {timeline.parsed.outOfRangeCount > 0 && (
        <div className="mt-2 flex items-center gap-2 rounded-xl border border-[#fdba74] bg-[#fff7ed] px-3 py-2 text-xs text-[#9a3412]">
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#ea580c]" />
          <span>
            {timeline.parsed.outOfRangeCount} note(s) fall outside the typical 6-hole bansuri range (.P to P&apos;).
          </span>
        </div>
      )}

      <div className="mt-3 rounded-xl border border-[#f1d8c2] bg-[#fffaf5] p-2.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#84654f] tabular-nums">
          <span>
            Live Preview: <strong className="text-[#2b1d12]">{timeline.parsed.notes.length}</strong> notes ·{' '}
            <strong className="text-[#2b1d12]">{timeline.parsed.totalBeats}</strong> beats ·{' '}
            <strong className="text-[#2b1d12]">{timeline.lanes.length}</strong> lanes ·{' '}
            <strong className="text-[#2b1d12]">{timeline.parsed.barCount}</strong> bars
          </span>
          {timeline.parsed.errors.length === 0 && (
            <span className="font-semibold text-emerald-700">Valid</span>
          )}
        </div>
        <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
          {timeline.parsed.events.slice(0, 120).map((ev) => (
            <span
              key={ev.id}
              className={`inline-flex h-8 min-w-[30px] items-center justify-center rounded-md border px-1.5 text-xs ${
                ev.kind === 'rest'
                  ? 'border-[#f1d8c2] bg-white font-mono text-[#a68a74]'
                  : ev.isOutOfRange
                    ? 'border-dashed border-rose-500 bg-rose-50 text-rose-700'
                    : 'border-[#efc8a6] bg-[#fff3e8] text-[#2b1d12]'
              }`}
            >
              {ev.kind === 'rest' ? (
                '_'
              ) : (
                <>
                  <SwaraLabel
                    swara={ev.swara!}
                    octave={ev.octave ?? 0}
                    devanagari={devanagari}
                    size="xs"
                  />
                  {ev.durationBeats > 1.05 && (
                    <span className="ml-0.5 font-mono text-[10px] opacity-70">
                      +{Math.round(ev.durationBeats - 1)}
                    </span>
                  )}
                </>
              )}
            </span>
          ))}
          {timeline.parsed.events.length > 120 && (
            <span className="self-center px-2 text-xs text-[#84654f]">
              +{timeline.parsed.events.length - 120} more
            </span>
          )}
        </div>
      </div>
    </>
  );
}
