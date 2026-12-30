import { useEffect, useState } from 'react';
import { Circle, Download, Square, Trash2 } from 'lucide-react';

export interface SavedRecording {
  url: string;
  mimeType: string;
  durationMs: number;
}

interface MicRecorderBarProps {
  micActive: boolean;
  recording: boolean;
  saved: SavedRecording | null;
  onStartRecord: () => void;
  onStopRecord: () => void;
  onDiscard: () => void;
}

function formatDuration(ms: number): string {
  const sec = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function extensionForMime(mime: string): string {
  if (mime.includes('mp4')) return 'm4a';
  if (mime.includes('ogg')) return 'ogg';
  return 'webm';
}

export function MicRecorderBar({
  micActive,
  recording,
  saved,
  onStartRecord,
  onStopRecord,
  onDiscard,
}: MicRecorderBarProps) {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!recording) {
      setElapsedMs(0);
      return;
    }
    const start = Date.now();
    const id = window.setInterval(() => setElapsedMs(Date.now() - start), 250);
    return () => window.clearInterval(id);
  }, [recording]);

  if (!micActive && !saved) return null;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-[#f1d8c2] bg-[#fffaf5] p-2.5">
      {micActive && (
        <button
          type="button"
          onClick={recording ? onStopRecord : onStartRecord}
          className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors ${
            recording
              ? 'bg-rose-600 text-white hover:bg-rose-700'
              : 'border border-[#fdba74] bg-[#ffedd5] text-[#9a3412] hover:bg-[#fed7aa]'
          }`}
        >
          {recording ? (
            <>
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>Stop Rec ({formatDuration(elapsedMs)})</span>
            </>
          ) : (
            <>
              <Circle className="h-3.5 w-3.5 fill-rose-600 text-rose-600" />
              <span>Record Take</span>
            </>
          )}
        </button>
      )}

      {saved && !recording && (
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <audio
            controls
            src={saved.url}
            className="h-8 min-w-[180px] flex-1"
            aria-label="Recorded flute take playback"
          />
          <span className="font-mono text-[11px] text-[#84654f] tabular-nums">
            {formatDuration(saved.durationMs)}
          </span>
          <a
            href={saved.url}
            download={`sargam-rain-take.${extensionForMime(saved.mimeType)}`}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#fdba74] bg-[#ffedd5] px-2.5 text-[11px] font-semibold text-[#9a3412] hover:bg-[#fed7aa]"
          >
            <Download className="h-3.5 w-3.5" />
            Save
          </a>
          <button
            type="button"
            onClick={onDiscard}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#f1d8c2] text-[#84654f] hover:border-rose-300 hover:text-rose-600"
            title="Discard recording"
            aria-label="Discard recording"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
