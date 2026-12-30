import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioScheduler } from '../audio/scheduler';
import { getStepTargetBeat } from '../music/timeline';
import type { LoopRange, ParsedPiece, UserPreferences } from '../music/types';

interface UsePlaybackArgs {
  parsed: ParsedPiece;
  beatsPerBar: number;
  initialBpm: number;
  saHz: number;
  prefs: UserPreferences;
  micActive: boolean;
}

export function usePlayback({
  parsed,
  beatsPerBar,
  initialBpm,
  saHz,
  prefs,
  micActive,
}: UsePlaybackArgs) {
  const [bpm, setBpmState] = useState(initialBpm);
  const [waitMode, setWaitModeState] = useState(false);
  const [loopRange, setLoopRangeState] = useState<LoopRange>({
    enabled: false,
    startBar: 0,
    endBar: 0,
  });
  const [tickVersion, setTickVersion] = useState(0);
  const [displayBeat, setDisplayBeat] = useState(0);

  const schedulerRef = useRef<AudioScheduler | null>(null);
  if (!schedulerRef.current) {
    schedulerRef.current = new AudioScheduler(() => {
      setTickVersion((v) => v + 1);
    });
  }
  const scheduler = schedulerRef.current;

  useEffect(() => {
    return () => {
      scheduler.dispose();
    };
  }, [scheduler]);

  useEffect(() => {
    scheduler.setPiece(parsed, beatsPerBar);
    const maxBar = Math.max(0, parsed.barCount - 1);
    setLoopRangeState((prev) => ({
      ...prev,
      startBar: Math.min(prev.startBar, maxBar),
      endBar: Math.min(prev.endBar, maxBar),
    }));
  }, [scheduler, parsed, beatsPerBar]);

  useEffect(() => {
    scheduler.setSaHz(saHz);
  }, [scheduler, saHz]);

  useEffect(() => {
    scheduler.setCountIn(prefs.countIn);
    scheduler.setMixer({
      melodyVolume: prefs.melodyVolume,
      melodyMuted: prefs.melodyMuted,
      droneVolume: prefs.droneVolume,
      droneMuted: prefs.droneMuted,
      clickVolume: prefs.clickVolume,
      clickMuted: prefs.clickMuted,
    });
  }, [scheduler, prefs]);

  useEffect(() => {
    scheduler.setPracticeMelodySuppressed(micActive);
  }, [scheduler, micActive]);

  useEffect(() => {
    scheduler.setWaitMode(waitMode);
  }, [scheduler, waitMode]);

  useEffect(() => {
    scheduler.setLoopRange(loopRange);
  }, [scheduler, loopRange]);

  // Auto-pause when tab is hidden or screen locks, preserving exact position.
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && scheduler.getSnapshot().isPlaying) {
        scheduler.pause();
        setDisplayBeat(scheduler.getCurrentBeat());
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [scheduler]);

  const setBpm = useCallback(
    (next: number) => {
      const clamped = Math.max(30, Math.min(200, Math.round(next)));
      setBpmState(clamped);
      scheduler.setBpm(clamped);
    },
    [scheduler]
  );

  const playPause = useCallback(async () => {
    const snap = scheduler.getSnapshot();
    if (snap.isPlaying) {
      scheduler.pause();
      setDisplayBeat(scheduler.getCurrentBeat());
    } else {
      await scheduler.play();
      setDisplayBeat(scheduler.getCurrentBeat());
    }
  }, [scheduler]);

  const restart = useCallback(() => {
    scheduler.restart();
    setDisplayBeat(scheduler.getCurrentBeat());
  }, [scheduler]);

  const seek = useCallback(
    (beat: number) => {
      scheduler.seek(beat);
      setDisplayBeat(scheduler.getCurrentBeat());
    },
    [scheduler]
  );

  const step = useCallback(
    (dir: -1 | 1) => {
      const target = getStepTargetBeat(parsed.notes, scheduler.getCurrentBeat(), dir);
      scheduler.seek(target);
      setDisplayBeat(target);
    },
    [scheduler, parsed.notes]
  );

  const advanceWait = useCallback(() => {
    scheduler.advanceWaitNote();
    setDisplayBeat(scheduler.getCurrentBeat());
  }, [scheduler]);

  const snap = scheduler.getSnapshot();
  // Keep displayBeat refreshed on discrete state changes.
  const currentBeat = snap.isPlaying && !snap.waitPaused ? displayBeat : snap.beat;

  return {
    scheduler,
    bpm,
    setBpm,
    waitMode,
    setWaitMode: setWaitModeState,
    loopRange,
    setLoopRange: setLoopRangeState,
    isPlaying: snap.isPlaying,
    countInBeat: snap.countInBeat,
    waitPaused: snap.waitPaused,
    audioUnlocked: snap.audioUnlocked,
    currentBeat,
    setDisplayBeat,
    tickVersion,
    playPause,
    restart,
    seek,
    step,
    advanceWait,
    getLiveBeat: useCallback(() => scheduler.getCurrentBeat(), [scheduler]),
    playSa: useCallback(() => {
      void scheduler.unlockAndPlaySa();
    }, [scheduler]),
    unlockAudio: useCallback(() => {
      void scheduler.clock.unlock().then(() => setTickVersion((v) => v + 1));
    }, [scheduler]),
  };
}
