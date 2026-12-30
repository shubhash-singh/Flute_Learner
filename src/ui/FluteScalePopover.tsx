import { RotateCcw, X } from 'lucide-react';
import { formatHz } from '../music/pitch';
import type { FluteScaleConfig, ResolvedSa } from '../music/types';

interface FluteScalePopoverProps {
  fluteScale: FluteScaleConfig;
  resolvedSa: ResolvedSa;
  overridePieceSa: boolean;
  pieceSaTag?: string;
  onChangeScale: (next: FluteScaleConfig) => void;
  onChangeOverride: (override: boolean) => void;
  onClose: () => void;
}

export function FluteScalePopover({
  fluteScale,
  resolvedSa,
  overridePieceSa,
  pieceSaTag,
  onChangeScale,
  onChangeOverride,
  onClose,
}: FluteScalePopoverProps) {
  return (
    <div
      className="fixed inset-x-3 top-[66px] z-50 mx-auto max-w-sm rounded-2xl border border-[#324056] bg-[#161e2b] p-4 shadow-2xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-80"
      role="dialog"
      aria-label="Flute scale tuning settings"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[#f0ede6]">Flute Tuning & Scale</h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-[#9aa4b2] hover:bg-[#232e42] hover:text-[#f0ede6]"
          aria-label="Close tuning menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 rounded-xl border border-[#263142] bg-[#0f1520] px-3 py-2 text-xs">
        <div className="flex items-baseline justify-between">
          <span className="text-[#9aa4b2]">Effective Sa pitch</span>
          <span className="font-semibold text-[#e6b86a] tabular-nums">
            {resolvedSa.label} · {formatHz(resolvedSa.hz)}
          </span>
        </div>
        <div className="mt-1 text-[11px] text-[#7c889b]">
          Changing scale updates sound &amp; mic targets live. Notation and fingerings stay unchanged.
        </div>
      </div>

      <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-xs text-[#d6dce6]">
        <input
          type="checkbox"
          checked={fluteScale.labelledByPa}
          onChange={(e) =>
            onChangeScale({ ...fluteScale, labelledByPa: e.target.checked })
          }
          className="mt-0.5 h-4 w-4 accent-[#e6b86a]"
        />
        <span>
          <strong className="font-medium text-[#f0ede6]">
            My flute is labelled by its all-closed note (Pa)
          </strong>
          <span className="mt-0.5 block text-[11px] text-[#9aa4b2]">
            Sets Sa 5 semitones above the label.
          </span>
        </span>
      </label>

      <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-xs text-[#d6dce6]">
        <input
          type="checkbox"
          checked={overridePieceSa}
          onChange={(e) => onChangeOverride(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-[#e6b86a]"
        />
        <span>
          <strong className="font-medium text-[#f0ede6]">
            Override piece’s saved Sa with my flute
          </strong>
          {pieceSaTag && (
            <span className="mt-0.5 block text-[11px] text-[#9aa4b2]">
              Current piece saved Sa: {pieceSaTag}
            </span>
          )}
        </span>
      </label>

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#9aa4b2]">Fine-tune</span>
          <div className="flex items-center gap-2">
            <span className="font-mono font-semibold text-[#f0ede6] tabular-nums">
              {fluteScale.fineTuneCents > 0 ? '+' : ''}
              {fluteScale.fineTuneCents} cents
            </span>
            {fluteScale.fineTuneCents !== 0 && (
              <button
                type="button"
                onClick={() => onChangeScale({ ...fluteScale, fineTuneCents: 0 })}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-[#e6b86a] hover:bg-[#232e42]"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>
        </div>
        <input
          type="range"
          min={-50}
          max={50}
          step={1}
          value={fluteScale.fineTuneCents}
          onChange={(e) =>
            onChangeScale({ ...fluteScale, fineTuneCents: Number(e.target.value) })
          }
          className="mt-1.5 h-6 w-full cursor-pointer"
          aria-label="Fine-tune cents"
        />
        <div className="flex justify-between text-[10px] text-[#6b778a] tabular-nums">
          <span>-50¢</span>
          <span>0</span>
          <span>+50¢</span>
        </div>
      </div>
    </div>
  );
}
