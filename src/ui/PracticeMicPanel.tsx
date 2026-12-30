import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Headphones, Mic, MicOff, ShieldCheck, Target, X } from 'lucide-react';
import { MicEngine, type MicSample } from '../audio/micEngine';
import {
  calibrateSaFromReadings,
  classifyNoteSamples,
  evaluateNoteReading,
  matchPitchToSwara,
  SKIP_ATTACK_MS,
  summarizePracticeSession,
} from '../music/pitchScoring';
import { findActiveNoteIndex } from '../music/timeline';
import type { MatchedPitch, MicRating, ParsedPiece, ResolvedSa, TileFeedback } from '../music/types';
import { MicRecorderBar, type SavedRecording } from './MicRecorderBar';
import { PitchNeedle } from './PitchNeedle';
import { PracticeSummaryView } from './PracticeSummary';

interface PracticeMicPanelProps {
  parsed: ParsedPiece; resolvedSa: ResolvedSa; bpm: number; isPlaying: boolean;
  getLiveBeat: () => number; devanagari: boolean; droneOn: boolean;
  toleranceCents: number; latencyOffsetMs: number;
  feedbackByNoteId: Map<number, TileFeedback>;
  onFeedbackUpdate: (next: Map<number, TileFeedback>) => void;
  onChangeTolerance: (cents: number) => void;
  onChangeLatency: (ms: number) => void;
  onApplyCalibrationCents: (centsOffset: number) => void;
  onMicActiveChange: (active: boolean) => void;
  onLoopWeakestTransition: (fromSwaraId: string, toSwaraId: string) => void;
  onClose: () => void;
}

export function PracticeMicPanel(props: PracticeMicPanelProps) {
  const {
    parsed, resolvedSa, bpm, isPlaying, getLiveBeat, devanagari, droneOn,
    toleranceCents, latencyOffsetMs, feedbackByNoteId, onFeedbackUpdate,
    onChangeTolerance, onChangeLatency, onApplyCalibrationCents,
    onMicActiveChange, onLoopWeakestTransition, onClose,
  } = props;

  const engineRef = useRef<MicEngine | null>(null);
  const [micActive, setMicActive] = useState(false);
  const [recording, setRecording] = useState(false);
  const [savedTake, setSavedTake] = useState<SavedRecording | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [liveMatch, setLiveMatch] = useState<MatchedPitch | null>(null);
  const [octaveErrorLive, setOctaveErrorLive] = useState(false);
  const [calibrating, setCalibrating] = useState(false);
  const [calProgress, setCalProgress] = useState(0);
  const [calResult, setCalResult] = useState<{ medianHz: number; centsOffset: number } | null>(null);

  const calSamplesRef = useRef<number[]>([]);
  const calStartRef = useRef(0);
  const noteBucketsRef = useRef<Map<number, Array<{ rating: MicRating; centsError: number }>>>(new Map());
  const lastPushRef = useRef(0);
  const liveRef = useRef({ parsed, resolvedSa, bpm, isPlaying, toleranceCents, latencyOffsetMs, calibrating });
  liveRef.current = { parsed, resolvedSa, bpm, isPlaying, toleranceCents, latencyOffsetMs, calibrating };

  useEffect(() => () => {
    engineRef.current?.stop();
    onMicActiveChange(false);
  }, [onMicActiveChange]);

  useEffect(() => () => {
    if (savedTake?.url) URL.revokeObjectURL(savedTake.url);
  }, [savedTake]);

  const handleSample = (sample: MicSample | null) => {
    const st = liveRef.current;
    if (!sample) {
      setLiveMatch(null);
      setOctaveErrorLive(false);
      return;
    }
    if (st.calibrating) {
      calSamplesRef.current.push(sample.hz);
      const elapsed = performance.now() - calStartRef.current;
      setCalProgress(Math.min(100, Math.round((elapsed / 3000) * 100)));
      if (elapsed >= 3000) {
        setCalResult(calibrateSaFromReadings(calSamplesRef.current, st.resolvedSa.concertHz));
        setCalibrating(false);
      }
      return;
    }
    const match = matchPitchToSwara(sample.hz, st.resolvedSa.hz);
    setLiveMatch(match);
    if (!st.isPlaying || !match) {
      setOctaveErrorLive(false);
      return;
    }
    const beat = getLiveBeat() - (st.latencyOffsetMs / 1000) * (st.bpm / 60);
    const noteIdx = findActiveNoteIndex(st.parsed.notes, beat);
    if (noteIdx < 0) {
      setOctaveErrorLive(false);
      return;
    }
    const note = st.parsed.notes[noteIdx];
    if (note.semitoneOffset === undefined) return;
    if (((beat - note.startBeat) * 60000) / Math.max(1, st.bpm) < SKIP_ATTACK_MS) return;

    const ev = evaluateNoteReading(sample.hz, st.resolvedSa.hz, note.semitoneOffset, st.toleranceCents);
    setOctaveErrorLive(ev.isOctaveError);
    const bucket = noteBucketsRef.current.get(note.id) ?? [];
    bucket.push({ rating: ev.rating, centsError: ev.centsError });
    noteBucketsRef.current.set(note.id, bucket);

    const now = performance.now();
    if (now - lastPushRef.current > 120) {
      const next = new Map<number, TileFeedback>();
      for (const [id, samples] of noteBucketsRef.current.entries()) {
        const res = classifyNoteSamples(id, samples);
        if (res) next.set(id, res);
      }
      onFeedbackUpdate(next);
      lastPushRef.current = now;
    }
  };

  const startMic = async () => {
    setErrorText(null);
    const engine = engineRef.current ?? new MicEngine();
    engineRef.current = engine;
    const res = await engine.start(handleSample);
    if (!res.ok) {
      setErrorText(res.message ?? 'Could not access microphone.');
      setMicActive(false);
      onMicActiveChange(false);
      return;
    }
    setMicActive(true);
    onMicActiveChange(true);
  };

  const stopRecording = async () => {
    const take = await engineRef.current?.stopRecording();
    setRecording(false);
    if (take) {
      setSavedTake({
        url: URL.createObjectURL(take.blob),
        mimeType: take.mimeType,
        durationMs: take.durationMs,
      });
    }
  };

  const stopMic = async () => {
    if (recording) await stopRecording();
    engineRef.current?.stop();
    setMicActive(false);
    setRecording(false);
    setCalibrating(false);
    setLiveMatch(null);
    setOctaveErrorLive(false);
    onMicActiveChange(false);
  };

  const startRecording = () => {
    if (!engineRef.current?.startRecording()) {
      setErrorText('Audio recording is not supported in this browser.');
      return;
    }
    setSavedTake(null);
    setRecording(true);
  };

  const summary = useMemo(
    () => summarizePracticeSession(parsed.notes, feedbackByNoteId),
    [parsed.notes, feedbackByNoteId]
  );

  return (
    <div className="rounded-2xl border border-[#f1d8c2] bg-white p-3.5 text-xs shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#2b1d12]">
          <Mic className="h-4 w-4 text-[#ea580c]" />
          <span>Mic Practice (On-Device)</span>
        </div>
        <button type="button" onClick={() => void stopMic().then(onClose)} className="rounded-lg p-1 text-[#84654f] hover:bg-[#fff5ec] hover:text-[#2b1d12]" aria-label="Close practice mode">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#6b4d38]">
        <span className="inline-flex items-center gap-1 text-[#9a3412]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#ea580c]" />
          Audio stays on your device (never uploaded; recordings stay local).
        </span>
        {droneOn && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#ffedd5] px-2 py-0.5 font-medium text-[#9a3412]">
            <Headphones className="h-3 w-3" />
            Use headphones with drone on
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => (micActive ? void stopMic() : void startMic())}
          className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-bold ${
            micActive ? 'border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100' : 'bg-[#ea580c] text-white hover:bg-[#c2410c]'
          }`}
        >
          {micActive ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          {micActive ? 'Stop Mic' : 'Start Listening'}
        </button>
        {micActive && !calibrating && (
          <button
            type="button"
            onClick={() => {
              calSamplesRef.current = [];
              calStartRef.current = performance.now();
              setCalResult(null);
              setCalProgress(0);
              setCalibrating(true);
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#f1d8c2] bg-[#fff7ef] px-3 text-xs font-semibold text-[#5c402c] hover:border-[#ea580c]"
          >
            <Target className="h-3.5 w-3.5 text-[#ea580c]" />
            Calibrate Sa (3s)
          </button>
        )}
        {feedbackByNoteId.size > 0 && (
          <button
            type="button"
            onClick={() => { noteBucketsRef.current.clear(); onFeedbackUpdate(new Map()); }}
            className="inline-flex h-10 items-center rounded-xl border border-[#f1d8c2] px-3 text-xs text-[#84654f] hover:text-[#2b1d12]"
          >
            Clear Scores
          </button>
        )}
      </div>

      <MicRecorderBar
        micActive={micActive}
        recording={recording}
        saved={savedTake}
        onStartRecord={startRecording}
        onStopRecord={() => void stopRecording()}
        onDiscard={() => setSavedTake(null)}
      />

      {errorText && (
        <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{errorText}</span>
        </div>
      )}

      {calibrating && (
        <div className="mt-3 rounded-xl border border-[#fdba74] bg-[#fff7ed] p-2.5">
          <div className="font-semibold text-[#9a3412]">Play your Sa steadily for 3 seconds…</div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#ffedd5]">
            <div className="h-full bg-[#ea580c] transition-all" style={{ width: `${calProgress}%` }} />
          </div>
        </div>
      )}

      {calResult && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#fdba74] bg-[#fff7ed] p-2.5 text-[#2b1d12]">
          <span>
            Detected Sa: <strong className="tabular-nums">{calResult.medianHz.toFixed(1)} Hz</strong> ({calResult.centsOffset > 0 ? '+' : ''}{calResult.centsOffset}¢)
          </span>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => { onApplyCalibrationCents(calResult.centsOffset); setCalResult(null); }} className="rounded-lg bg-[#ea580c] px-2.5 py-1 text-[11px] font-bold text-white">
              Confirm
            </button>
            <button type="button" onClick={() => setCalResult(null)} className="rounded-lg border border-[#efc8a6] px-2.5 py-1 text-[11px] text-[#6b4d38]">
              Dismiss
            </button>
          </div>
        </div>
      )}

      <PitchNeedle liveMatch={liveMatch} octaveErrorLive={octaveErrorLive} toleranceCents={toleranceCents} devanagari={devanagari} />

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-[11px] text-[#6b4d38]">
            <span>Pitch tolerance</span>
            <span className="font-mono font-semibold text-[#2b1d12] tabular-nums">±{toleranceCents}¢</span>
          </div>
          <input type="range" min={10} max={60} step={5} value={toleranceCents} onChange={(e) => onChangeTolerance(Number(e.target.value))} />
        </label>
        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-[11px] text-[#6b4d38]">
            <span>Latency offset</span>
            <span className="font-mono font-semibold text-[#2b1d12] tabular-nums">{latencyOffsetMs > 0 ? '+' : ''}{latencyOffsetMs} ms</span>
          </div>
          <input type="range" min={-200} max={300} step={10} value={latencyOffsetMs} onChange={(e) => onChangeLatency(Number(e.target.value))} />
        </label>
      </div>

      <PracticeSummaryView summary={summary} onLoopWeakestTransition={onLoopWeakestTransition} />
    </div>
  );
}
