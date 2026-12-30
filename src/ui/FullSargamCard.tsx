import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Music } from 'lucide-react';
import { getSwaraMeta } from '../music/swaras';
import type { LoopRange, NoteEvent, ParsedPiece } from '../music/types';
import { SwaraLabel } from './SwaraLabel';

interface FullSargamCardProps {
  parsed: ParsedPiece;
  currentBeat: number;
  devanagari: boolean;
  loopRange: LoopRange;
  onSeekBeat: (beat: number) => void;
}

export function FullSargamCard({
  parsed,
  currentBeat,
  devanagari,
  loopRange,
  onSeekBeat,
}: FullSargamCardProps) {
  const [collapsed, setCollapsed] = useState(false);

  const bars = useMemo(() => {
    const map = new Map<number, NoteEvent[]>();
    for (const ev of parsed.events) {
      const list = map.get(ev.barIndex) ?? [];
      list.push(ev);
      map.set(ev.barIndex, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [parsed.events]);

  return (
    <section
      className="rounded-2xl border border-[#f1d8c2] bg-white px-3 py-2.5 shadow-xs"
      aria-label="Entire Sargam notation card"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#2b1d12]">
          <Music className="h-3.5 w-3.5 text-[#ea580c]" />
          <span>Full Sargam</span>
          <span className="font-normal text-[#84654f] tabular-nums">
            ({parsed.notes.length} notes · {parsed.barCount} bars)
          </span>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-[#84654f] hover:bg-[#fff5ec] hover:text-[#c2410c]"
          aria-expanded={!collapsed}
        >
          {collapsed ? (
            <>
              <span>Show</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              <span>Hide</span>
              <ChevronUp className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>

      {!collapsed && (
        <div className="mt-2 max-h-36 overflow-y-auto pr-1">
          {bars.length === 0 ? (
            <p className="text-xs text-[#84654f]">No notes in this piece.</p>
          ) : (
            <div className="flex flex-wrap items-center gap-y-1.5">
              {bars.map(([barIdx, events], idx) => {
                const inLoop =
                  loopRange.enabled &&
                  barIdx >= Math.min(loopRange.startBar, loopRange.endBar) &&
                  barIdx <= Math.max(loopRange.startBar, loopRange.endBar);

                return (
                  <div
                    key={barIdx}
                    className={`flex flex-wrap items-center gap-1 rounded-lg px-1.5 py-0.5 ${
                      inLoop ? 'bg-[#ffedd5]/70' : ''
                    }`}
                  >
                    {events.map((ev) => {
                      const isActive =
                        ev.startBeat <= currentBeat + 0.02 &&
                        ev.startBeat + ev.durationBeats > currentBeat - 0.02;

                      if (ev.kind === 'rest') {
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => onSeekBeat(ev.startBeat)}
                            className={`inline-flex h-8 min-w-[26px] items-center justify-center rounded-md border px-1.5 font-mono text-xs ${
                              isActive
                                ? 'border-[#ea580c] bg-[#ffedd5] text-[#9a3412]'
                                : 'border-[#f1d8c2] bg-[#fffaf5] text-[#a68a74] hover:border-[#ea580c]'
                            }`}
                            title="Rest — tap to seek"
                          >
                            _
                          </button>
                        );
                      }

                      const meta = getSwaraMeta(ev.swara!);
                      const holds =
                        ev.durationBeats > 1.05 ? Math.round(ev.durationBeats - 1) : 0;

                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => onSeekBeat(ev.startBeat)}
                          className={`inline-flex h-8 min-w-[30px] items-center justify-center gap-0.5 rounded-md border px-1.5 transition-transform ${
                            isActive
                              ? 'scale-105 border-[#7c2d12] shadow-sm'
                              : ev.isOutOfRange
                                ? 'border-dashed border-rose-500 bg-rose-50 text-rose-700'
                                : 'border-[#f1d8c2] bg-[#fff7ef] text-[#2b1d12] hover:border-[#ea580c]'
                          }`}
                          style={
                            isActive
                              ? { backgroundColor: meta.color, color: meta.textColor }
                              : undefined
                          }
                          title={`Bar ${barIdx + 1} · Tap to jump`}
                        >
                          <SwaraLabel
                            swara={ev.swara!}
                            octave={ev.octave ?? 0}
                            devanagari={devanagari}
                            size="sm"
                          />
                          {holds > 0 && (
                            <span className="font-mono text-[11px] opacity-75">
                              {'-'.repeat(Math.min(3, holds))}
                            </span>
                          )}
                        </button>
                      );
                    })}

                    {idx < bars.length - 1 && (
                      <span
                        className="px-1 font-mono text-sm font-bold text-[#d99252] select-none"
                        aria-hidden="true"
                      >
                        |
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
