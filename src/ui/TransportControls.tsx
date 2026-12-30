import { useState } from 'react';
import {
  Hand,
  Mic,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sliders,
  Timer,
} from 'lucide-react';
import type { LoopRange, UserPreferences } from '../music/types';
import { MixerPanel } from './MixerPanel';

interface TransportControlsProps {
  isPlaying: boolean;
  currentBeat: number;
  totalBeats: number;
  barCount: number;
  bpm: number;
  waitMode: boolean;
  loopRange: LoopRange;
  prefs: UserPreferences;
  practiceOpen: boolean;
  onPlayPause: () => void;
  onRestart: () => void;
  onStep: (dir: -1 | 1) => void;
  onSeek: (beat: number) => void;
  onChangeBpm: (bpm: number) => void;
  onToggleWait: () => void;
  onToggleCountIn: () => void;
  onChangeLoop: (loop: LoopRange) => void;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onTogglePractice: () => void;
}

export function TransportControls({
  isPlaying,
  currentBeat,
  totalBeats,
  barCount,
  bpm,
  waitMode,
  loopRange,
  prefs,
  practiceOpen,
  onPlayPause,
  onRestart,
  onStep,
  onSeek,
  onChangeBpm,
  onToggleWait,
  onToggleCountIn,
  onChangeLoop,
  onUpdatePrefs,
  onTogglePractice,
}: TransportControlsProps) {
  const [mixerOpen, setMixerOpen] = useState(false);
  const maxBarIdx = Math.max(0, barCount - 1);

  return (
    <div className="rounded-2xl border border-[#f1d8c2] bg-white p-3 shadow-xs">
      <div className="flex items-center gap-2.5">
        <span className="w-11 font-mono text-[11px] font-medium text-[#84654f] tabular-nums">
          b{Math.min(totalBeats, currentBeat + 1).toFixed(0)}
        </span>
        <input
          type="range"
          min={0}
          max={Math.max(0.1, totalBeats)}
          step={0.05}
          value={Math.min(totalBeats, Math.max(0, currentBeat))}
          onChange={(e) => onSeek(Number(e.target.value))}
          className="h-6 flex-1 cursor-pointer"
          aria-label="Seek position"
          disabled={totalBeats <= 0}
        />
        <span className="w-11 text-right font-mono text-[11px] font-medium text-[#84654f] tabular-nums">
          /{Math.round(totalBeats)}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#f1d8c2] bg-[#fff7ef] text-[#5c402c] hover:border-[#ea580c] hover:text-[#c2410c]"
            title="Restart"
            aria-label="Restart"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onStep(-1)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#f1d8c2] bg-[#fff7ef] text-[#5c402c] hover:border-[#ea580c] hover:text-[#c2410c]"
            title="Previous note (Left arrow)"
            aria-label="Step back"
          >
            <SkipBack className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onPlayPause}
            className="inline-flex h-12 min-w-[88px] items-center justify-center gap-1.5 rounded-xl bg-[#ea580c] px-4 text-sm font-bold text-white shadow-sm transition-transform hover:bg-[#c2410c] active:scale-[0.98]"
            aria-label={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
          >
            {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            onClick={() => onStep(1)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#f1d8c2] bg-[#fff7ef] text-[#5c402c] hover:border-[#ea580c] hover:text-[#c2410c]"
            title="Next note (Right arrow)"
            aria-label="Step forward"
          >
            <SkipForward className="h-4 w-4" />
          </button>
        </div>

        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-[#f1d8c2] bg-[#fff7ef] px-2.5 py-1.5 sm:max-w-[280px]">
          <span className="shrink-0 text-[11px] font-semibold text-[#84654f]">BPM</span>
          <input
            type="range"
            min={30}
            max={200}
            step={1}
            value={bpm}
            onChange={(e) => onChangeBpm(Number(e.target.value))}
            className="h-6 min-w-0 flex-1 cursor-pointer"
            aria-label="Tempo BPM"
          />
          <input
            type="number"
            min={30}
            max={200}
            value={bpm}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (Number.isFinite(val)) onChangeBpm(val);
            }}
            className="w-14 shrink-0 rounded-md border border-[#efc8a6] bg-white px-1 py-0.5 text-center font-mono text-xs font-bold text-[#c2410c] tabular-nums focus:border-[#ea580c] focus:outline-none"
            aria-label="Tempo BPM value"
          />
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleCountIn}
          className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
            prefs.countIn
              ? 'border-[#ea580c] bg-[#ffedd5] text-[#9a3412]'
              : 'border-[#f1d8c2] bg-[#fffaf5] text-[#6b4d38] hover:border-[#e4ba96] hover:text-[#2b1d12]'
          }`}
        >
          <Timer className="h-3.5 w-3.5" />
          4-beat count-in
        </button>

        <button
          type="button"
          onClick={onToggleWait}
          className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
            waitMode
              ? 'border-[#ea580c] bg-[#ea580c] text-white'
              : 'border-[#f1d8c2] bg-[#fffaf5] text-[#6b4d38] hover:border-[#e4ba96] hover:text-[#2b1d12]'
          }`}
        >
          <Hand className="h-3.5 w-3.5" />
          Wait
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() =>
              onChangeLoop({
                ...loopRange,
                enabled: !loopRange.enabled,
                endBar: Math.min(maxBarIdx, Math.max(loopRange.startBar, loopRange.endBar)),
              })
            }
            className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
              loopRange.enabled
                ? 'border-[#ea580c] bg-[#ffedd5] text-[#9a3412]'
                : 'border-[#f1d8c2] bg-[#fffaf5] text-[#6b4d38] hover:border-[#e4ba96] hover:text-[#2b1d12]'
            }`}
          >
            <Repeat className="h-3.5 w-3.5" />
            Loop
          </button>
          {loopRange.enabled && barCount > 0 && (
            <div className="flex items-center gap-1 rounded-lg border border-[#fdba74] bg-[#fff7ed] px-1.5 py-1 text-[11px] tabular-nums">
              <span className="text-[#84654f]">Bar</span>
              <select
                value={Math.min(maxBarIdx, loopRange.startBar)}
                onChange={(e) => onChangeLoop({ ...loopRange, startBar: Number(e.target.value) })}
                className="bg-transparent font-bold text-[#c2410c] focus:outline-none"
                aria-label="Loop start bar"
              >
                {Array.from({ length: barCount }, (_, i) => (
                  <option key={i} value={i} className="bg-white text-[#2b1d12]">{i + 1}</option>
                ))}
              </select>
              <span className="text-[#b8977e]">–</span>
              <select
                value={Math.min(maxBarIdx, loopRange.endBar)}
                onChange={(e) => onChangeLoop({ ...loopRange, endBar: Number(e.target.value) })}
                className="bg-transparent font-bold text-[#c2410c] focus:outline-none"
                aria-label="Loop end bar"
              >
                {Array.from({ length: barCount }, (_, i) => (
                  <option key={i} value={i} className="bg-white text-[#2b1d12]">{i + 1}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMixerOpen((v) => !v)}
          className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
            mixerOpen
              ? 'border-[#ea580c] bg-[#ffedd5] text-[#9a3412]'
              : 'border-[#f1d8c2] bg-[#fffaf5] text-[#6b4d38] hover:border-[#e4ba96] hover:text-[#2b1d12]'
          }`}
        >
          <Sliders className="h-3.5 w-3.5" />
          Mixer
        </button>

        <button
          type="button"
          onClick={onTogglePractice}
          className={`ml-auto inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
            practiceOpen
              ? 'border-[#c2410c] bg-[#c2410c] text-white'
              : 'border-[#fdba74] bg-[#fff7ed] text-[#9a3412] hover:bg-[#ffedd5]'
          }`}
        >
          <Mic className="h-3.5 w-3.5" />
          Mic Practice
        </button>
      </div>

      {mixerOpen && <MixerPanel prefs={prefs} onUpdatePrefs={onUpdatePrefs} />}
    </div>
  );
}
