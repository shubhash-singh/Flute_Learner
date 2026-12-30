import { Volume2, VolumeX } from 'lucide-react';
import type { UserPreferences } from '../music/types';

function MixerRow({
  label,
  volume,
  muted,
  onVolume,
  onToggleMute,
}: {
  label: string;
  volume: number;
  muted: boolean;
  onVolume: (v: number) => void;
  onToggleMute: () => void;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <button
        type="button"
        onClick={onToggleMute}
        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
          muted
            ? 'border-[#e8cbb1] bg-white text-[#a68a74]'
            : 'border-[#ea580c] bg-[#ffedd5] text-[#c2410c]'
        }`}
        aria-label={muted ? `Unmute ${label}` : `Mute ${label}`}
      >
        {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
      </button>
      <div className="flex flex-1 flex-col gap-0.5">
        <div className="flex justify-between text-[11px]">
          <span className="font-semibold text-[#2b1d12]">{label}</span>
          <span className="font-mono text-[#84654f] tabular-nums">
            {muted ? 'Muted' : `${Math.round(volume * 100)}%`}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.02}
          value={volume}
          onChange={(e) => onVolume(Number(e.target.value))}
          className="h-5 w-full cursor-pointer"
          aria-label={`${label} volume`}
        />
      </div>
    </div>
  );
}

export function MixerPanel({
  prefs,
  onUpdatePrefs,
}: {
  prefs: UserPreferences;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
}) {
  return (
    <div className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-[#f1d8c2] bg-[#fff7ef] p-3 sm:grid-cols-3">
      <MixerRow
        label="Melody (Flute)"
        volume={prefs.melodyVolume}
        muted={prefs.melodyMuted}
        onVolume={(melodyVolume) => onUpdatePrefs({ melodyVolume })}
        onToggleMute={() => onUpdatePrefs({ melodyMuted: !prefs.melodyMuted })}
      />
      <MixerRow
        label="Tanpura Drone"
        volume={prefs.droneVolume}
        muted={prefs.droneMuted}
        onVolume={(droneVolume) => onUpdatePrefs({ droneVolume })}
        onToggleMute={() => onUpdatePrefs({ droneMuted: !prefs.droneMuted })}
      />
      <MixerRow
        label="Metronome Click"
        volume={prefs.clickVolume}
        muted={prefs.clickMuted}
        onVolume={(clickVolume) => onUpdatePrefs({ clickVolume })}
        onToggleMute={() => onUpdatePrefs({ clickMuted: !prefs.clickMuted })}
      />
    </div>
  );
}
