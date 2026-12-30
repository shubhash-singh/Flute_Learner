export type SwaraSymbol =
  | 'S'
  | 'r'
  | 'R'
  | 'g'
  | 'G'
  | 'm'
  | 'M'
  | 'P'
  | 'd'
  | 'D'
  | 'n'
  | 'N';

export type SwaraQuality = 'shuddh' | 'komal' | 'tivra';

export type SwaraId = string;

export interface SwaraMeta {
  symbol: SwaraSymbol;
  semitone: number;
  quality: SwaraQuality;
  baseName: string;
  devanagari: string;
  color: string;
  colorDark: string;
  textColor: string;
  degreeIndex: number;
}

export interface SwaraRef {
  swara: SwaraSymbol;
  octave: number;
  swaraId: SwaraId;
  semitoneOffset: number;
}

export interface NoteEvent {
  id: number;
  kind: 'note' | 'rest';
  swara?: SwaraSymbol;
  octave?: number;
  swaraId?: SwaraId;
  semitoneOffset?: number;
  startBeat: number;
  durationBeats: number;
  barIndex: number;
  isOutOfRange: boolean;
  line: number;
  col: number;
  raw: string;
}

export interface ParseError {
  message: string;
  line: number;
  col: number;
  token?: string;
}

export interface ParsedHeaders {
  title?: string;
  bpm?: number;
  sa?: string;
  beatsPerBar?: number;
}

export interface ParsedPiece {
  events: NoteEvent[];
  notes: NoteEvent[];
  errors: ParseError[];
  headers: ParsedHeaders;
  totalBeats: number;
  barCount: number;
  hasExplicitBars: boolean;
  barRanges: BarRange[];
  outOfRangeCount: number;
}

export interface BarRange {
  barIndex: number;
  startBeat: number;
  endBeat: number;
}

export interface LaneDef {
  laneIndex: number;
  swaraId: SwaraId;
  swara: SwaraSymbol;
  octave: number;
  semitoneOffset: number;
  isOutOfRange: boolean;
}

export interface TimelineData {
  parsed: ParsedPiece;
  lanes: LaneDef[];
  laneBySwaraId: Map<SwaraId, number>;
  noteIndexById: Map<number, number>;
}

export type FluteNoteName =
  | 'C'
  | 'C#'
  | 'D'
  | 'D#'
  | 'E'
  | 'F'
  | 'F#'
  | 'G'
  | 'G#'
  | 'A'
  | 'A#'
  | 'B';

export type FluteSize = 'Bass' | 'Medium';

export interface FluteScaleConfig {
  note: FluteNoteName;
  size: FluteSize;
  labelledByPa: boolean;
  fineTuneCents: number;
}

export interface ResolvedSa {
  midi: number;
  noteName: FluteNoteName;
  octave: number;
  label: string;
  hz: number;
  concertHz: number;
}

export type PieceType = 'starter' | 'drill' | 'alankar' | 'raag' | 'song' | 'custom';
export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export interface Piece {
  id: string;
  title: string;
  type: PieceType;
  raag: string;
  difficulty: Difficulty;
  bpm: number;
  sa: string;
  beatsPerBar: number;
  notation: string;
  tags: string[];
  builtIn?: boolean;
  createdAt?: number;
  updatedAt?: number;
}

export interface RaagDef {
  id: string;
  name: string;
  thaat: string;
  aroha: string;
  avaroha: string;
  pakad: string;
  vadi: string;
  samvadi: string;
  timeOfDay: string;
  verifiedByTeacher: boolean;
}

export type HoleState = 'X' | 'H' | 'O';
export type BreathHint = 'gentle' | 'medium' | 'strong';

export interface FingeringEntry {
  swara: SwaraSymbol;
  pattern: string;
  holes: [HoleState, HoleState, HoleState, HoleState, HoleState, HoleState];
}

export type MicRating = 'hit' | 'close' | 'missed' | 'octave';

export interface TileFeedback {
  noteId: number;
  rating: MicRating;
  avgCentsError: number;
  samples: number;
}

export interface PitchReading {
  hz: number;
  clarity: number;
  rms: number;
  timestampMs: number;
}

export interface MatchedPitch {
  hz: number;
  swara: SwaraSymbol;
  octave: number;
  swaraId: SwaraId;
  semitoneOffset: number;
  centsError: number;
  expectedHz: number;
}

export interface SwaraStat {
  swaraId: SwaraId;
  attempts: number;
  hits: number;
  closes: number;
  misses: number;
  octaves: number;
  accuracy: number;
}

export interface TransitionStat {
  key: string;
  fromSwaraId: SwaraId;
  toSwaraId: SwaraId;
  attempts: number;
  hits: number;
  closes: number;
  misses: number;
  octaves: number;
  accuracy: number;
}

export interface PracticeSummary {
  overallAccuracy: number;
  totalNotes: number;
  hits: number;
  closes: number;
  misses: number;
  octaves: number;
  bySwara: SwaraStat[];
  byTransition: TransitionStat[];
  weakestTransition: TransitionStat | null;
}

export interface UserPreferences {
  fluteScale: FluteScaleConfig;
  overridePieceSa: boolean;
  devanagari: boolean;
  melodyVolume: number;
  droneVolume: number;
  clickVolume: number;
  melodyMuted: boolean;
  droneMuted: boolean;
  clickMuted: boolean;
  countIn: boolean;
  staticViewOverride: 'auto' | 'rain' | 'static';
  toleranceCents: number;
  latencyOffsetMs: number;
  favouriteIds: string[];
}

export interface LoopRange {
  enabled: boolean;
  startBar: number;
  endBar: number;
}
