import { clampFineTuneCents } from '../music/pitch';
import type {
  Piece,
  ResolvedSa,
  TileFeedback,
  TimelineData,
  UserPreferences,
} from '../music/types';
import { FullSargamCard } from './FullSargamCard';
import { PracticeMicPanel } from './PracticeMicPanel';
import { RainStage } from './RainStage';
import { TransportControls } from './TransportControls';
import type { usePlayback } from './usePlayback';

interface PracticeViewProps {
  currentPiece: Piece;
  timeline: TimelineData;
  resolvedSa: ResolvedSa;
  prefs: UserPreferences;
  playback: ReturnType<typeof usePlayback>;
  useStaticView: boolean;
  practiceOpen: boolean;
  micActive: boolean;
  feedbackByNoteId: Map<number, TileFeedback>;
  onFeedbackUpdate: (next: Map<number, TileFeedback>) => void;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onMicActiveChange: (active: boolean) => void;
  onTogglePractice: () => void;
  onClosePractice: () => void;
  onLoopWeakest: (fromSwaraId: string, toSwaraId: string) => void;
  onFixErrors: () => void;
}

export function PracticeView({
  currentPiece,
  timeline,
  resolvedSa,
  prefs,
  playback,
  useStaticView,
  practiceOpen,
  micActive,
  feedbackByNoteId,
  onFeedbackUpdate,
  onUpdatePrefs,
  onMicActiveChange,
  onTogglePractice,
  onClosePractice,
  onLoopWeakest,
  onFixErrors,
}: PracticeViewProps) {
  return (
    <div className="flex flex-1 flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="min-w-0">
          <h1 className="truncate text-sm font-bold text-[#2b1d12] sm:text-base">
            {currentPiece.title}
          </h1>
          <p className="text-[11px] text-[#84654f]">
            {currentPiece.raag} · {currentPiece.beatsPerBar} beats/bar ·{' '}
            {timeline.parsed.notes.length} notes · {timeline.lanes.length} lanes
          </p>
        </div>
        {timeline.parsed.errors.length > 0 && (
          <button
            type="button"
            onClick={onFixErrors}
            className="rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700"
          >
            {timeline.parsed.errors.length} notation error(s) — Fix
          </button>
        )}
      </div>

      <RainStage
        scheduler={playback.scheduler}
        timeline={timeline}
        currentBeat={playback.currentBeat}
        countInBeat={playback.countInBeat}
        waitMode={playback.waitMode}
        waitPaused={playback.waitPaused}
        audioUnlocked={playback.audioUnlocked}
        useStaticView={useStaticView}
        devanagari={prefs.devanagari}
        loopRange={playback.loopRange}
        feedbackByNoteId={feedbackByNoteId}
        practiceActive={micActive}
        onUnlockAudio={playback.unlockAudio}
        onAdvanceWait={playback.advanceWait}
        onToggleView={() =>
          onUpdatePrefs({ staticViewOverride: useStaticView ? 'rain' : 'static' })
        }
        onSeekBeat={playback.seek}
        onBeatTick={playback.setDisplayBeat}
      />

      <FullSargamCard
        parsed={timeline.parsed}
        currentBeat={playback.currentBeat}
        devanagari={prefs.devanagari}
        loopRange={playback.loopRange}
        onSeekBeat={playback.seek}
      />

      {practiceOpen && (
        <PracticeMicPanel
          parsed={timeline.parsed}
          resolvedSa={resolvedSa}
          bpm={playback.bpm}
          isPlaying={playback.isPlaying}
          getLiveBeat={playback.getLiveBeat}
          devanagari={prefs.devanagari}
          droneOn={!prefs.droneMuted}
          toleranceCents={prefs.toleranceCents}
          latencyOffsetMs={prefs.latencyOffsetMs}
          feedbackByNoteId={feedbackByNoteId}
          onFeedbackUpdate={onFeedbackUpdate}
          onChangeTolerance={(toleranceCents) => onUpdatePrefs({ toleranceCents })}
          onChangeLatency={(latencyOffsetMs) => onUpdatePrefs({ latencyOffsetMs })}
          onApplyCalibrationCents={(centsOffset) =>
            onUpdatePrefs({
              fluteScale: {
                ...prefs.fluteScale,
                fineTuneCents: clampFineTuneCents(centsOffset),
              },
            })
          }
          onMicActiveChange={onMicActiveChange}
          onLoopWeakestTransition={onLoopWeakest}
          onClose={onClosePractice}
        />
      )}

      <TransportControls
        isPlaying={playback.isPlaying}
        currentBeat={playback.currentBeat}
        totalBeats={timeline.parsed.totalBeats}
        barCount={timeline.parsed.barCount}
        bpm={playback.bpm}
        waitMode={playback.waitMode}
        loopRange={playback.loopRange}
        prefs={prefs}
        practiceOpen={practiceOpen}
        onPlayPause={() => void playback.playPause()}
        onRestart={playback.restart}
        onStep={playback.step}
        onSeek={playback.seek}
        onChangeBpm={playback.setBpm}
        onToggleWait={() => playback.setWaitMode((v) => !v)}
        onToggleCountIn={() => onUpdatePrefs({ countIn: !prefs.countIn })}
        onChangeLoop={playback.setLoopRange}
        onUpdatePrefs={onUpdatePrefs}
        onTogglePractice={onTogglePractice}
      />
    </div>
  );
}
