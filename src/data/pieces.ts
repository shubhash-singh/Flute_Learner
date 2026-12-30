import raagsRaw from './raags.json';
import type { Piece, RaagDef } from '../music/types';

export const RAAGS: RaagDef[] = raagsRaw as RaagDef[];

export const BUILT_IN_PIECES: Piece[] = [
  {
    id: 'starter-sargam',
    title: 'Sargam (Bilawal)',
    type: 'starter',
    raag: 'Bilawal',
    difficulty: 'beginner',
    bpm: 72,
    sa: 'Medium G',
    beatsPerBar: 4,
    notation: "S R G m P D N S' | S' N D P m G R S",
    tags: ['scale', 'warmup', 'starter'],
    builtIn: true,
  },
  {
    id: 'drill-ma-pa',
    title: 'Ma–Pa Drill',
    type: 'drill',
    raag: 'Bilawal',
    difficulty: 'beginner',
    bpm: 60,
    sa: 'Medium G',
    beatsPerBar: 4,
    notation: 'm P m P | m - P - | P m P m | P - m -',
    tags: ['drill', 'transition', 'half-hole'],
    builtIn: true,
  },
  {
    id: 'drill-ga-pa',
    title: 'Ga–Pa Drill',
    type: 'drill',
    raag: 'Bilawal',
    difficulty: 'beginner',
    bpm: 60,
    sa: 'Medium G',
    beatsPerBar: 4,
    notation: 'G P G P | G - P - | P G P G | P - G -',
    tags: ['drill', 'transition', 'finger-coordination'],
    builtIn: true,
  },
  {
    id: 'drill-ga-dha',
    title: 'Ga–Dha Drill',
    type: 'drill',
    raag: 'Bilawal',
    difficulty: 'intermediate',
    bpm: 56,
    sa: 'Medium G',
    beatsPerBar: 4,
    notation: 'G D G D | G - D - | D G D G | D - G -',
    tags: ['drill', 'transition', 'jump'],
    builtIn: true,
  },
  {
    id: 'song-twinkle',
    title: 'Twinkle Twinkle (Public Domain)',
    type: 'song',
    raag: 'Bilawal',
    difficulty: 'beginner',
    bpm: 88,
    sa: 'Medium G',
    beatsPerBar: 4,
    notation: 'S S P P D D P - | m m G G R R S -',
    tags: ['song', 'public-domain', 'melody'],
    builtIn: true,
  },
  {
    id: 'song-happy-birthday',
    title: 'Happy Birthday (Public Domain)',
    type: 'song',
    raag: 'Bilawal',
    difficulty: 'beginner',
    bpm: 84,
    sa: 'Medium G',
    beatsPerBar: 3,
    notation:
      '[.P .P] | .D .P S | .N - [.P .P] | .D .P R | S - [.P .P] | P G S | .N .D [m m] | G S R | S - -',
    tags: ['song', 'public-domain', 'mandra'],
    builtIn: true,
  },
];

export function raagsAsPieces(): Piece[] {
  return RAAGS.map((raag) => ({
    id: `raag-${raag.id}`,
    title: `Raag ${raag.name} — Aroha / Avaroha`,
    type: 'raag',
    raag: raag.name,
    difficulty: 'beginner',
    bpm: 64,
    sa: 'Medium G',
    beatsPerBar: 4,
    notation: `${raag.aroha} | ${raag.avaroha}`,
    tags: ['raag', raag.thaat.toLowerCase(), raag.timeOfDay.toLowerCase()],
    builtIn: true,
  }));
}

export function getAllBuiltInPieces(): Piece[] {
  return [...BUILT_IN_PIECES, ...raagsAsPieces()];
}
