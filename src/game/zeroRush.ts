import { CARD_META, type CardInstance } from './cards.ts';
import { addVal, scaleVal, valConst, valFromInt, type MathValue } from './mathEngine.ts';

export interface ZeroRushBest {
  bestScore: number;
  bestStage: number;
}

const STORAGE_KEY = 'az_zero_rush_best';

export function loadZeroRushBest(): ZeroRushBest | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ZeroRushBest>;
    if (
      typeof parsed.bestScore === 'number' &&
      Number.isFinite(parsed.bestScore) &&
      typeof parsed.bestStage === 'number' &&
      Number.isFinite(parsed.bestStage)
    ) {
      return { bestScore: parsed.bestScore, bestStage: parsed.bestStage };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveZeroRushBest(score: number, stage: number): ZeroRushBest {
  const prev = loadZeroRushBest();
  const next: ZeroRushBest = {
    bestScore: prev ? Math.max(prev.bestScore, score) : score,
    bestStage: prev ? Math.max(prev.bestStage, stage) : stage,
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage restrictions
  }
  return next;
}

const SOLO_BANNED_IDS = new Set([
  'block',
  'cap2',
  'swap',
  'thief',
  'bomb',
  'plague',
  'storm',
  'nuke',
  'double',
  'morph',
]);

export function buildRushDeck(startUid = 1): { cards: CardInstance[]; nextUid: number } {
  const poolIds = Object.values(CARD_META)
    .filter((m) => m.type !== 'chaos' && !SOLO_BANNED_IDS.has(m.id))
    .map((m) => m.id);

  // Add extra core utility & number cards so solo runs stay tactical and fluid
  const extraIds = ['1', '2', '3', '5', 'div2', 'sqrt', 'deriv', 'abs', 'floor', 'i', 'nabla'];
  const allIds = [...poolIds, ...poolIds, ...extraIds];
  let uid = startUid;
  const cards: CardInstance[] = allIds.map((id) => ({ uid: uid++, id }));

  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = cards[i];
    cards[i] = cards[j];
    cards[j] = tmp;
  }
  return { cards, nextUid: uid };
}

export function generateRushTarget(stage: number): { value: MathValue; label: string } {
  if (stage === 1) {
    const n = 9 + Math.floor(Math.random() * 7); // 9..15
    return { value: valFromInt(n), label: 'Warmup Target' };
  }
  if (stage % 3 === 0) {
    const reMag = 6 + Math.floor(Math.random() * (6 + Math.min(10, stage)));
    const imMag = 1 + Math.floor(Math.random() * 3);
    const reSign = Math.random() < 0.5 ? 1 : -1;
    const imSign = Math.random() < 0.5 ? 1 : -1;
    return {
      value: addVal(valFromInt(reMag * reSign), scaleVal(valConst('i'), imMag * imSign, 1)),
      label: 'Complex Rift Stage',
    };
  }
  const minMag = 12 + Math.min(24, stage * 3);
  const span = 10 + Math.min(18, stage * 2);
  const mag = minMag + Math.floor(Math.random() * span);
  const sign = stage >= 2 && Math.random() < 0.35 ? -1 : 1;
  return {
    value: valFromInt(mag * sign),
    label: stage >= 5 ? 'High-Stakes Target' : 'Target Stage',
  };
}
