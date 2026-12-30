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
            ? 'border-[#2b374b] bg-[#0c1017] text-[#6b778a]'
            : 'border-[#e6b86a]/40 bg-[#e6b86a]/15 text-[#e6b86a]'
        }`}
        aria-label={muted ? `Unmute ${label}` : `Mute ${label}`}
      >
        {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
      </button>
      <div className="flex flex-1 flex-col gap-0.5">
        <div className="flex justify-between text-[11px]">
          <span className="font-medium text-[#d6dce6]">{label}</span>
          <span className="font-mono text-[#9aa4b2] tabular-nums">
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
    <div className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-[#263142] bg-[#0f1520] p-3 sm:grid-cols-3">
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
