import { getSwaraMeta } from '../music/swaras';
import type { LoopRange, NoteEvent, ParsedPiece, TileFeedback } from '../music/types';
import { SwaraLabel } from './SwaraLabel';

interface StaticNotationViewProps {
  parsed: ParsedPiece;
  currentBeat: number;
  devanagari: boolean;
  loopRange: LoopRange;
  feedbackByNoteId?: Map<number, TileFeedback>;
  onSeekBeat: (beat: number) => void;
}

export function StaticNotationView({
  parsed,
  currentBeat,
  devanagari,
  loopRange,
  feedbackByNoteId,
  onSeekBeat,
}: StaticNotationViewProps) {
  if (parsed.events.length === 0) {
    return (
      <div className="flex h-full min-h-[240px] items-center justify-center rounded-2xl border border-[#263142] bg-[#0f1520] p-6 text-center text-sm text-[#9aa4b2]">
        No notes in this piece yet. Pick one from the Library or write notation in Edit.
      </div>
    );
  }

  const barMap = new Map<number, NoteEvent[]>();
  for (const ev of parsed.events) {
    const list = barMap.get(ev.barIndex) ?? [];
    list.push(ev);
    barMap.set(ev.barIndex, list);
  }
  const bars = Array.from(barMap.entries()).sort((a, b) => a[0] - b[0]);

  return (
    <div
      className="h-full overflow-y-auto rounded-2xl border border-[#263142] bg-[#0f1520] p-3"
      role="region"
      aria-label="Static highlighted notation view"
    >
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {bars.map(([barIdx, events]) => {
          const inLoop =
            loopRange.enabled &&
            barIdx >= Math.min(loopRange.startBar, loopRange.endBar) &&
            barIdx <= Math.max(loopRange.startBar, loopRange.endBar);

          return (
            <div
              key={barIdx}
              className={`rounded-xl border p-2.5 ${
                inLoop
                  ? 'border-[#e6b86a]/45 bg-[#e6b86a]/6'
                  : 'border-[#232e40] bg-[#131923]'
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold tracking-wider text-[#7e8a9c] uppercase">
                <span>Bar {barIdx + 1}</span>
                {inLoop && <span className="text-[#e6b86a]">Loop</span>}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {events.map((ev) => {
                  const isActive =
                    ev.startBeat <= currentBeat + 0.02 &&
                    ev.startBeat + ev.durationBeats > currentBeat - 0.02;
                  const fb = feedbackByNoteId?.get(ev.id);

                  if (ev.kind === 'rest') {
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => onSeekBeat(ev.startBeat)}
                        className={`flex h-11 min-w-[36px] items-center justify-center rounded-lg border px-2 font-mono text-sm ${
                          isActive
                            ? 'border-[#e6b86a] bg-[#e6b86a]/20 text-[#f0ede6]'
                            : 'border-[#263142] bg-[#0c1017] text-[#6b778a]'
                        }`}
                      >
                        _
                      </button>
                    );
                  }

                  const meta = getSwaraMeta(ev.swara!);
                  const holds = ev.durationBeats > 1.05 ? Math.round(ev.durationBeats - 1) : 0;
                  const fbRing =
                    fb?.rating === 'hit'
                      ? 'ring-2 ring-emerald-400'
                      : fb?.rating === 'close'
                        ? 'ring-2 ring-amber-400'
                        : fb?.rating === 'octave'
                          ? 'ring-2 ring-purple-400'
                          : fb?.rating === 'missed'
                            ? 'ring-2 ring-rose-400'
                            : '';

                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => onSeekBeat(ev.startBeat)}
                      className={`flex h-11 min-w-[40px] items-center justify-center gap-1 rounded-lg border px-2.5 transition-transform ${
                        isActive
                          ? 'scale-[1.05] border-white text-[#0c1017] shadow-lg'
                          : ev.isOutOfRange
                            ? 'border-dashed border-rose-400 bg-rose-500/10 text-rose-200'
                            : 'border-[#2a364a] bg-[#1a2232] text-[#f0ede6]'
                      } ${fbRing}`}
                      style={isActive ? { backgroundColor: meta.color } : undefined}
                      title={`Beat ${(ev.startBeat + 1).toFixed(ev.durationBeats < 1 ? 1 : 0)} · ${ev.durationBeats.toFixed(ev.durationBeats % 1 === 0 ? 0 : 2)} beat(s)`}
                    >
                      <SwaraLabel
                        swara={ev.swara!}
                        octave={ev.octave ?? 0}
                        devanagari={devanagari}
                        size="md"
                      />
                      {holds > 0 && (
                        <span className="font-mono text-xs opacity-70">
                          {'-'.repeat(Math.min(3, holds))}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
