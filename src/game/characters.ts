import type { CpuDifficulty } from './cards';

export type CharacterId =
  | 'pythagoras'
  | 'ada'
  | 'gauss'
  | 'euler'
  | 'noether'
  | 'hypatia'
  | 'modulo_imp'
  | 'vector_baron'
  | 'asymptote'
  | 'singularity';

export interface CharacterProfile {
  id: CharacterId;
  name: string;
  title: string;
  formulaBadge: string;
  primaryHex: string;
  secondaryHex: string;
  accentTextClass: string;
}

export const CHARACTERS: Record<CharacterId, CharacterProfile> = {
  pythagoras: {
    id: 'pythagoras',
    name: 'Pythagoras Jr.',
    title: 'Right-Triangle Apprentice',
    formulaBadge: 'a²+b²',
    primaryHex: '#f59e0b',
    secondaryHex: '#78350f',
    accentTextClass: 'text-amber-300',
  },
  ada: {
    id: 'ada',
    name: 'Ada Vector',
    title: 'Algorithmic Tactician',
    formulaBadge: 'f(x)',
    primaryHex: '#10b981',
    secondaryHex: '#064e3b',
    accentTextClass: 'text-emerald-300',
  },
  gauss: {
    id: 'gauss',
    name: 'Gauss Prime',
    title: 'Grandmaster of Sums',
    formulaBadge: 'Σ∞',
    primaryHex: '#a78bfa',
    secondaryHex: '#4c1d95',
    accentTextClass: 'text-violet-300',
  },
  euler: {
    id: 'euler',
    name: 'Euler Spark',
    title: 'Exponential Strategist',
    formulaBadge: 'eⁱπ',
    primaryHex: '#38bdf8',
    secondaryHex: '#0c4a6e',
    accentTextClass: 'text-sky-300',
  },
  noether: {
    id: 'noether',
    name: 'Noether Guard',
    title: 'Symmetry Keeper',
    formulaBadge: '∇·F',
    primaryHex: '#2dd4bf',
    secondaryHex: '#134e4a',
    accentTextClass: 'text-teal-300',
  },
  hypatia: {
    id: 'hypatia',
    name: 'Hypatia Star',
    title: 'Conic Solver',
    formulaBadge: '√x',
    primaryHex: '#f472b6',
    secondaryHex: '#831843',
    accentTextClass: 'text-pink-300',
  },
  modulo_imp: {
    id: 'modulo_imp',
    name: 'Modulo Imp',
    title: 'Remainder Trickster',
    formulaBadge: 'a mod b',
    primaryHex: '#fb923c',
    secondaryHex: '#7c2d12',
    accentTextClass: 'text-orange-300',
  },
  vector_baron: {
    id: 'vector_baron',
    name: 'Vector Baron',
    title: 'Magnitude Challenger',
    formulaBadge: 'v⃗=⟨x,y⟩',
    primaryHex: '#c084fc',
    secondaryHex: '#581c87',
    accentTextClass: 'text-purple-300',
  },
  asymptote: {
    id: 'asymptote',
    name: 'Lady Asymptote',
    title: 'Archon of Divergence',
    formulaBadge: '1/x→∞',
    primaryHex: '#fb7185',
    secondaryHex: '#881337',
    accentTextClass: 'text-rose-300',
  },
  singularity: {
    id: 'singularity',
    name: 'Lady Singularity',
    title: 'Sovereign of Overflow',
    formulaBadge: '0⁰',
    primaryHex: '#ef4444',
    secondaryHex: '#7f1d1d',
    accentTextClass: 'text-red-300',
  },
};

export const DUEL_OPPONENT_IDS: CharacterId[] = [
  'ada',
  'gauss',
  'pythagoras',
  'euler',
  'noether',
  'hypatia',
  'modulo_imp',
  'vector_baron',
  'asymptote',
  'singularity',
];

const MULTI_CPU_ROSTER: CharacterId[] = [
  'ada',
  'gauss',
  'euler',
  'noether',
  'hypatia',
  'pythagoras',
];

export function pickRandomDuelCpuCharacterId(excludeId?: CharacterId): CharacterId {
  const pool =
    excludeId && DUEL_OPPONENT_IDS.length > 1
      ? DUEL_OPPONENT_IDS.filter((id) => id !== excludeId)
      : DUEL_OPPONENT_IDS;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function getDuelCpuCharacter(
  diff: CpuDifficulty,
  overrideId?: CharacterId
): CharacterProfile {
  if (overrideId && CHARACTERS[overrideId]) {
    return CHARACTERS[overrideId];
  }
  if (diff === 'easy') return CHARACTERS.pythagoras;
  if (diff === 'hard') return CHARACTERS.gauss;
  return CHARACTERS.ada;
}

export function getMultiCpuCharacter(seatIdx: number, name?: string): CharacterProfile {
  if (name) {
    const lower = name.toLowerCase();
    for (const c of Object.values(CHARACTERS)) {
      if (lower.includes(c.name.toLowerCase())) return c;
    }
  }
  const id = MULTI_CPU_ROSTER[Math.abs(seatIdx) % MULTI_CPU_ROSTER.length];
  return CHARACTERS[id];
}
