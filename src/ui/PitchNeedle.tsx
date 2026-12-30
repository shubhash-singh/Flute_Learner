import type { MatchedPitch } from '../music/types';
import { SwaraLabel } from './SwaraLabel';

export function PitchNeedle({
  liveMatch,
  octaveErrorLive,
  toleranceCents,
  devanagari,
}: {
  liveMatch: MatchedPitch | null;
  octaveErrorLive: boolean;
  toleranceCents: number;
  devanagari: boolean;
}) {
  const needlePct = liveMatch
    ? Math.max(0, Math.min(100, 50 + (liveMatch.centsError / 50) * 50))
    : 50;

  return (
    <div className="mt-3 rounded-xl border border-[#243432] bg-[#0b1110] p-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-[11px] uppercase tracking-wider text-[#8fa19e]">Live Note</span>
          {liveMatch ? (
            <span className="inline-flex min-w-[34px] items-center justify-center rounded-md bg-emerald-400/20 px-2 py-0.5 text-emerald-200">
              <SwaraLabel
                swara={liveMatch.swara}
                octave={liveMatch.octave}
                devanagari={devanagari}
                size="md"
              />
            </span>
          ) : (
            <span className="font-mono text-sm text-[#5f726f]">—</span>
          )}
          {octaveErrorLive && (
            <span className="rounded bg-purple-500/25 px-1.5 py-0.5 text-[10px] font-semibold text-purple-200">
              Wrong octave
            </span>
          )}
        </div>
        <span className="font-mono text-[11px] text-[#b5bfce] tabular-nums">
          {liveMatch
            ? `${liveMatch.centsError > 0 ? '+' : ''}${Math.round(liveMatch.centsError)}¢ · ${liveMatch.hz.toFixed(1)} Hz`
            : 'Play flute…'}
        </span>
      </div>

      <div className="relative mt-2 h-3 rounded-full bg-[#1a2624]">
        <div
          className="absolute inset-y-0 bg-emerald-500/25"
          style={{
            left: `${50 - (toleranceCents / 50) * 50}%`,
            right: `${50 - (toleranceCents / 50) * 50}%`,
          }}
        />
        <div className="absolute top-0 bottom-0 left-1/2 w-[2px] -translate-x-1/2 bg-[#e6b86a]" />
        <div
          className={`absolute top-1/2 h-4 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all ${
            liveMatch && Math.abs(liveMatch.centsError) <= toleranceCents
              ? 'bg-emerald-400'
              : 'bg-amber-300'
          }`}
          style={{ left: `${needlePct}%` }}
        />
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-[#6d807d] tabular-nums">
        <span>♭ -50¢</span>
        <span>0</span>
        <span>♯ +50¢</span>
      </div>
    </div>
  );
}
