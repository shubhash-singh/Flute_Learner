import { useEffect, useRef } from 'react';
import { ArrowRight, Eye, Mic, Volume2 } from 'lucide-react';
import type { AudioScheduler } from '../audio/scheduler';
import { findCurrentAndNextNotes } from '../music/timeline';
import type { LoopRange, TileFeedback, TimelineData } from '../music/types';
import { renderRainCanvas } from '../render/rainRenderer';
import { FingeringDiagram } from './FingeringDiagram';
import { StaticNotationView } from './StaticNotationView';

interface RainStageProps {
  scheduler: AudioScheduler;
  timeline: TimelineData;
  currentBeat: number;
  countInBeat: number | null;
  waitMode: boolean;
  waitPaused: boolean;
  audioUnlocked: boolean;
  useStaticView: boolean;
  devanagari: boolean;
  loopRange: LoopRange;
  feedbackByNoteId?: Map<number, TileFeedback>;
  practiceActive: boolean;
  onUnlockAudio: () => void;
  onAdvanceWait: () => void;
  onToggleView: () => void;
  onSeekBeat: (beat: number) => void;
  onBeatTick: (beat: number) => void;
}

export function RainStage({
  scheduler,
  timeline,
  currentBeat,
  countInBeat,
  waitMode,
  waitPaused,
  audioUnlocked,
  useStaticView,
  devanagari,
  loopRange,
  feedbackByNoteId,
  practiceActive,
  onUnlockAudio,
  onAdvanceWait,
  onToggleView,
  onSeekBeat,
  onBeatTick,
}: RainStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const latestRef = useRef({
    timeline,
    devanagari,
    loopRange,
    feedbackByNoteId,
    onBeatTick,
  });

  latestRef.current = {
    timeline,
    devanagari,
    loopRange,
    feedbackByNoteId,
    onBeatTick,
  };

  useEffect(() => {
    if (useStaticView) return;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let size = { w: 0, h: 0 };
    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(100, Math.floor(rect.width));
      const h = Math.max(180, Math.floor(rect.height));
      size = { w, h };
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);

    let rafId = 0;
    let lastEmit = 0;
    let visualBeat = scheduler.getCurrentBeat();
    const draw = (nowMs: number) => {
      const snap = scheduler.getSnapshot();
      const targetBeat = scheduler.getCurrentBeat();
      if (snap.isPlaying && !snap.waitPaused) {
        visualBeat = targetBeat;
      } else {
        const diff = targetBeat - visualBeat;
        visualBeat = Math.abs(diff) < 0.002 ? targetBeat : visualBeat + diff * 0.28;
      }
      const { timeline: tl, devanagari: dev, loopRange: lr, feedbackByNoteId: fb, onBeatTick: cb } =
        latestRef.current;
      renderRainCanvas(ctx, {
        timeline: tl,
        beat: visualBeat,
        devanagari: dev,
        loopRange: lr,
        feedbackByNoteId: fb,
        width: size.w,
        height: size.h,
      });
      if (nowMs - lastEmit > 60) {
        cb(targetBeat);
        lastEmit = nowMs;
      }
      rafId = window.requestAnimationFrame(draw);
    };
    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [scheduler, useStaticView]);

  const { current, next } = findCurrentAndNextNotes(timeline.parsed.notes, currentBeat);
  const shownCurrent = current ?? next;
  const nextPos = next ? timeline.noteIndexById.get(next.id) : undefined;
  const shownNext = current
    ? next
    : nextPos !== undefined
      ? timeline.parsed.notes[nextPos + 1] ?? null
      : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      {/* Main falling-note area */}
      <div
        ref={containerRef}
        className="relative min-h-[260px] flex-1 overflow-hidden rounded-2xl border border-[#f1d8c2] bg-white shadow-xs sm:min-h-[340px]"
      >
        {useStaticView ? (
          <StaticNotationView
            parsed={timeline.parsed}
            currentBeat={currentBeat}
            devanagari={devanagari}
            loopRange={loopRange}
            feedbackByNoteId={feedbackByNoteId}
            onSeekBeat={onSeekBeat}
          />
        ) : (
          <canvas
            ref={canvasRef}
            className="block h-full w-full"
            aria-label="Sargam falling-note rain view"
          />
        )}

        {/* Top overlay pills */}
        <div className="pointer-events-none absolute top-2 right-2 left-2 flex items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            {practiceActive && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50/95 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 shadow-xs backdrop-blur">
                <Mic className="h-3 w-3 animate-pulse" />
                Mic Live
              </span>
            )}
            {timeline.parsed.outOfRangeCount > 0 && (
              <span className="rounded-full border border-rose-300 bg-rose-50/95 px-2 py-0.5 text-[10px] font-semibold text-rose-700 shadow-xs">
                {timeline.parsed.outOfRangeCount} out of range (.P–P&apos;)
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleView}
            className="pointer-events-auto inline-flex h-8 items-center gap-1 rounded-lg border border-[#efd0b5] bg-white/95 px-2.5 text-[11px] font-semibold text-[#5c402c] shadow-xs backdrop-blur hover:border-[#ea580c] hover:text-[#c2410c]"
            title="Switch between falling rain and static highlighted notation"
          >
            <Eye className="h-3.5 w-3.5" />
            {useStaticView ? 'Rain View' : 'Static View'}
          </button>
        </div>

        {/* Count-in overlay */}
        {countInBeat !== null && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/45">
            <div className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-[#ea580c] bg-white text-5xl font-bold text-[#ea580c] shadow-xl tabular-nums">
              {countInBeat}
            </div>
          </div>
        )}

        {!audioUnlocked && (
          <div className="pointer-events-none absolute inset-x-3 bottom-14 flex justify-center">
            <button
              type="button"
              onClick={onUnlockAudio}
              className="pointer-events-auto inline-flex h-10 items-center gap-2 rounded-full border border-[#ea580c] bg-[#ea580c] px-4 text-xs font-semibold text-white shadow-lg hover:bg-[#c2410c]"
            >
              <Volume2 className="h-4 w-4" />
              Tap to enable sound
            </button>
          </div>
        )}
      </div>

      {waitMode && waitPaused && (
        <button
          type="button"
          onClick={onAdvanceWait}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#ea580c] text-sm font-bold text-white shadow-md transition-transform hover:bg-[#c2410c] active:scale-[0.99]"
        >
          <span>Next Note</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      )}

      {/* Fingering diagrams directly below hit line: large current + small next */}
      <div className="flex items-stretch gap-2">
        <FingeringDiagram
          note={shownCurrent}
          label={current ? 'Current' : 'Up Next'}
          size="large"
          devanagari={devanagari}
        />
        <FingeringDiagram
          note={shownNext}
          label="Next"
          size="small"
          devanagari={devanagari}
        />
      </div>
    </div>
  );
}
