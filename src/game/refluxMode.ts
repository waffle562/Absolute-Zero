import type { CharacterId } from './characters';

export type CapsuleTier = 'dampener' | 'linear' | 'quadratic' | 'exponential' | 'singularity';

export interface FormulaCapsule {
  uid: number;
  id: string;
  name: string;
  sym: string;
  delta: number;
  tier: CapsuleTier;
  blurb: string;
}

export type TrickCardId =
  | 'peek'
  | 'chaser'
  | 'double_tray'
  | 'swap'
  | 'spiritum'
  | 'iron_stomach';

export interface TrickCardDef {
  id: TrickCardId;
  sym: string;
  name: string;
  minLoad: number;
  costCredits: number;
  blurb: string;
}

export interface TrickCardInstance {
  uid: number;
  id: TrickCardId;
}

export interface OverflowRival {
  stage: number;
  characterId: CharacterId;
  name: string;
  title: string;
  limit: number;
  accent: string;
}

export interface RefluxSaveData {
  xp: number;
  level: number;
  coins: number;
  wins: number;
  overkills: number;
  bestStreak: number;
  currentStreak: number;
}

export const TRICK_CARDS: Record<TrickCardId, TrickCardDef> = {
  peek: {
    id: 'peek',
    sym: '👁',
    name: 'Domain Probe',
    minLoad: 0,
    costCredits: 15,
    blurb: 'Reveal 1 shuffled formula capsule after the permutation.',
  },
  double_tray: {
    id: 'double_tray',
    sym: '+4k',
    name: 'Coefficient Boost',
    minLoad: 4,
    costCredits: 20,
    blurb: 'Increase the highest-value capsule in this set by +4.',
  },
  chaser: {
    id: 'chaser',
    sym: '−5',
    name: 'Inverse Dampener',
    minLoad: 6,
    costCredits: 25,
    blurb: 'Subtract 5 from your own Formula Load (requires Σx ≥ 6).',
  },
  swap: {
    id: 'swap',
    sym: '⇄',
    name: 'Variable Swap',
    minLoad: 8,
    costCredits: 30,
    blurb: 'Swap your selected capsule with your rival right before evaluation!',
  },
  spiritum: {
    id: 'spiritum',
    sym: '∞',
    name: 'Singularity Term',
    minLoad: 10,
    costCredits: 35,
    blurb: 'Replace the smallest capsule with a +12 Singularity Spike!',
  },
  iron_stomach: {
    id: 'iron_stomach',
    sym: '≤+',
    name: 'Raise Upper Bound',
    minLoad: 12,
    costCredits: 40,
    blurb: 'Raise your Critical Limit by +4 for the rest of this duel.',
  },
};

const TRICK_POOL: TrickCardId[] = [
  'peek',
  'double_tray',
  'chaser',
  'swap',
  'spiritum',
  'iron_stomach',
];

const CAPSULE_TEMPLATES: Omit<FormulaCapsule, 'uid'>[] = [
  { id: 'inverse_offset', name: 'Inverse Offset', sym: '−2', delta: -2, tier: 'dampener', blurb: 'Reduces load by 2' },
  { id: 'zero_identity', name: 'Zero Identity', sym: '0', delta: 0, tier: 'dampener', blurb: 'Neutral term (+0)' },
  { id: 'linear_step', name: 'Linear Shift', sym: '+2', delta: 2, tier: 'linear', blurb: 'Adds +2x step' },
  { id: 'prime_shift', name: 'Prime Increment', sym: '+3', delta: 3, tier: 'linear', blurb: 'Adds prime +3' },
  { id: 'quadratic_term', name: 'Quadratic Term', sym: '+4', delta: 4, tier: 'quadratic', blurb: 'Adds +4 square' },
  { id: 'euler_step', name: 'Euler Step', sym: '+5', delta: 5, tier: 'quadratic', blurb: 'Adds +5 surge' },
  { id: 'factorial_surge', name: 'Factorial Surge', sym: '+6', delta: 6, tier: 'exponential', blurb: '3! spike (+6)' },
  { id: 'power_spike', name: 'Cubic Power', sym: '+8', delta: 8, tier: 'exponential', blurb: '2³ jump (+8)' },
  { id: 'asymptote_burst', name: 'Asymptote Surge', sym: '+10', delta: 10, tier: 'singularity', blurb: 'Near-limit (+10)' },
  { id: 'singularity', name: 'Singularity Spike', sym: '+12', delta: 12, tier: 'singularity', blurb: 'Critical +12 jump' },
];

const RIVAL_ROSTER: Omit<OverflowRival, 'stage' | 'limit'>[] = [
  { characterId: 'modulo_imp', name: 'Modulo Imp', title: 'Remainder Trickster (a mod b)', accent: 'text-orange-300' },
  { characterId: 'vector_baron', name: 'Vector Baron', title: 'Magnitude Challenger (v⃗)', accent: 'text-purple-300' },
  { characterId: 'asymptote', name: 'Lady Asymptote', title: 'Archon of Divergence (1/x)', accent: 'text-rose-300' },
  { characterId: 'singularity', name: 'Lady Singularity', title: 'Sovereign of Overflow (0⁰)', accent: 'text-red-300' },
];

const STORAGE_KEY = 'az_reflux_save_v1';

export function xpForNextLevel(level: number): number {
  return 20 + (level - 1) * 14;
}

export function playerMaxLimitForLevel(level: number): number {
  return 18 + Math.min(18, (level - 1) * 2);
}

export function playerMaxSealsForLevel(level: number): number {
  if (level >= 5) return 3;
  if (level >= 3) return 2;
  return 1;
}

export function playerTrickHandSizeForLevel(level: number): number {
  if (level >= 4) return 4;
  return 3;
}

export function loadRefluxSave(): RefluxSaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        xp: 0,
        level: 1,
        coins: 40,
        wins: 0,
        overkills: 0,
        bestStreak: 0,
        currentStreak: 0,
      };
    }
    const parsed = JSON.parse(raw) as Partial<RefluxSaveData>;
    return {
      xp: typeof parsed.xp === 'number' && parsed.xp >= 0 ? Math.floor(parsed.xp) : 0,
      level: typeof parsed.level === 'number' && parsed.level >= 1 ? Math.floor(parsed.level) : 1,
      coins: typeof parsed.coins === 'number' && parsed.coins >= 0 ? Math.floor(parsed.coins) : 40,
      wins: typeof parsed.wins === 'number' && parsed.wins >= 0 ? Math.floor(parsed.wins) : 0,
      overkills: typeof parsed.overkills === 'number' && parsed.overkills >= 0 ? Math.floor(parsed.overkills) : 0,
      bestStreak: typeof parsed.bestStreak === 'number' && parsed.bestStreak >= 0 ? Math.floor(parsed.bestStreak) : 0,
      currentStreak: typeof parsed.currentStreak === 'number' && parsed.currentStreak >= 0 ? Math.floor(parsed.currentStreak) : 0,
    };
  } catch {
    return {
      xp: 0,
      level: 1,
      coins: 40,
      wins: 0,
      overkills: 0,
      bestStreak: 0,
      currentStreak: 0,
    };
  }
}

export function saveRefluxData(data: RefluxSaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage restrictions
  }
}

export function applyRefluxXp(
  save: RefluxSaveData,
  earnedXp: number,
  earnedCoins: number,
  didWin: boolean,
  wasSupercritical: boolean
): { next: RefluxSaveData; leveledUp: boolean } {
  let xp = save.xp + Math.max(0, Math.floor(earnedXp));
  let level = save.level;
  let leveledUp = false;
  while (xp >= xpForNextLevel(level) && level < 20) {
    xp -= xpForNextLevel(level);
    level += 1;
    leveledUp = true;
  }
  const currentStreak = didWin ? save.currentStreak + 1 : 0;
  const bestStreak = Math.max(save.bestStreak, currentStreak);
  const next: RefluxSaveData = {
    xp,
    level,
    coins: save.coins + Math.max(0, Math.floor(earnedCoins)),
    wins: save.wins + (didWin ? 1 : 0),
    overkills: save.overkills + (wasSupercritical ? 1 : 0),
    bestStreak,
    currentStreak,
  };
  saveRefluxData(next);
  return { next, leveledUp };
}

export function getRivalForStage(stage: number): OverflowRival {
  const idx = Math.min(RIVAL_ROSTER.length - 1, Math.max(0, stage - 1));
  const base = RIVAL_ROSTER[idx];
  const limit = 16 + Math.min(24, (stage - 1) * 3);
  return {
    stage,
    characterId: base.characterId,
    name: stage > RIVAL_ROSTER.length ? `${base.name} +${stage - RIVAL_ROSTER.length}` : base.name,
    title: stage > RIVAL_ROSTER.length ? `Theorem Gauntlet #${stage}` : base.title,
    limit,
    accent: base.accent,
  };
}

let nextCapsuleUid = 1;
let nextTrickUid = 1;

export function generateCapsuleSet(stage: number): FormulaCapsule[] {
  const maxTierIdx =
    stage <= 1
      ? CAPSULE_TEMPLATES.length - 2
      : CAPSULE_TEMPLATES.length - 1;
  const chosen: FormulaCapsule[] = [];
  const usedIds = new Set<string>();

  const lowPool = CAPSULE_TEMPLATES.filter((e) => e.delta <= 3);
  const midPool = CAPSULE_TEMPLATES.filter((e) => e.delta >= 3 && e.delta <= 6);
  const highPool = CAPSULE_TEMPLATES.slice(0, maxTierIdx + 1).filter((e) => e.delta >= 6);

  const pickOne = (pool: Omit<FormulaCapsule, 'uid'>[]) => {
    const candidates = pool.filter((p) => !usedIds.has(p.id));
    const src = candidates.length > 0 ? candidates : pool;
    const picked = src[Math.floor(Math.random() * src.length)];
    usedIds.add(picked.id);
    return { ...picked, uid: nextCapsuleUid++ };
  };

  chosen.push(pickOne(lowPool));
  chosen.push(pickOne(midPool));
  chosen.push(pickOne(highPool));
  return chosen;
}

export function generateTrickHand(count: number): TrickCardInstance[] {
  const hand: TrickCardInstance[] = [];
  const openers: TrickCardId[] = ['peek', 'double_tray'];
  hand.push({
    uid: nextTrickUid++,
    id: openers[Math.floor(Math.random() * openers.length)],
  });
  while (hand.length < count) {
    const pick = TRICK_POOL[Math.floor(Math.random() * TRICK_POOL.length)];
    hand.push({ uid: nextTrickUid++, id: pick });
  }
  return hand;
}

export function drawTrickCard(): TrickCardInstance {
  const pick = TRICK_POOL[Math.floor(Math.random() * TRICK_POOL.length)];
  return { uid: nextTrickUid++, id: pick };
}

export function makeSpecificTrickCard(id: TrickCardId): TrickCardInstance {
  return { uid: nextTrickUid++, id };
}

export function shuffleCapsules(tray: FormulaCapsule[]): FormulaCapsule[] {
  const copy = [...tray];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}
