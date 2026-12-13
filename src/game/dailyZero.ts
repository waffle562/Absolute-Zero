import {
  CARD_META,
  type CardInstance,
  getCardActionsForTarget,
  type PlayerState,
} from './cards.ts';
import { formatValue, isZero, type MathValue, valFromInt } from './mathEngine.ts';

export interface DailyZeroPuzzle {
  dateKey: string;
  attempt: number;
  startNumber: number;
  cards: CardInstance[];
  optimalCards: number;
  optimalSteps: string[];
}

export interface DailyZeroBestRecord {
  date: string;
  bestUsed: number;
}

const DAILY_STORAGE_KEY = 'az_daily_zero_best_v1';
const EXCLUDED_DAILY_CARDS = new Set(['block', 'cap2', 'swap']);

export function getTodayDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mathValueKey(v: MathValue): string {
  if (v.terms.length === 0) return '0';
  return v.terms
    .map((t) => `${t.num}/${t.den},${t.r2},${t.e},${t.pi},${t.i}`)
    .join(';');
}

export function solveDailyPuzzleShortest(
  startNumber: number,
  cards: CardInstance[],
  maxDepth = 5
): { minCards: number; steps: string[] } | null {
  interface SearchState {
    value: MathValue;
    integralActive: boolean;
    limitActive: boolean;
    deltaActive: boolean;
    mask: number;
    depth: number;
    steps: string[];
  }

  const n = cards.length;
  const fullMask = (1 << n) - 1;
  const startVal = valFromInt(startNumber);

  const initial: SearchState = {
    value: startVal,
    integralActive: false,
    limitActive: false,
    deltaActive: false,
    mask: fullMask,
    depth: 0,
    steps: [],
  };

  const visited = new Set<string>();
  visited.add(`${mathValueKey(startVal)}|0|0|0|${fullMask}`);

  const queue: SearchState[] = [initial];
  let qIdx = 0;

  while (qIdx < queue.length) {
    const cur = queue[qIdx++];
    if (cur.depth >= maxDepth) continue;

    const remainingHand: CardInstance[] = [];
    for (let i = 0; i < n; i++) {
      if ((cur.mask & (1 << i)) !== 0) {
        remainingHand.push(cards[i]);
      }
    }

    const simPlayer: PlayerState = {
      idx: 0,
      name: 'Daily',
      isCPU: false,
      value: cur.value,
      integralActive: cur.integralActive,
      limitActive: cur.limitActive,
      deltaActive: cur.deltaActive,
      hand: remainingHand,
      finished: false,
      finishOrder: null,
    };

    for (let i = 0; i < n; i++) {
      if ((cur.mask & (1 << i)) === 0) continue;
      const card = cards[i];
      const nextMask = cur.mask & ~(1 << i);
      const actions = getCardActionsForTarget(card.id, simPlayer, simPlayer, true);

      for (const act of actions) {
        if (!act.legal || !act.nextVal) continue;
        const nextDepth = cur.depth + 1;
        const stepDesc = `${CARD_META[card.id].sym} (${act.desc ?? act.label}) → ${formatValue(act.nextVal)}`;

        if (isZero(act.nextVal)) {
          return {
            minCards: nextDepth,
            steps: [...cur.steps, stepDesc],
          };
        }

        if (nextDepth >= maxDepth) continue;

        const nextInteg = act.nextInteg ?? cur.integralActive;
        const nextLimit = act.nextLimit ?? cur.limitActive;
        const nextDelta = act.nextDelta ?? cur.deltaActive;
        const key = `${mathValueKey(act.nextVal)}|${nextInteg ? 1 : 0}|${nextLimit ? 1 : 0}|${nextDelta ? 1 : 0}|${nextMask}`;
        if (visited.has(key)) continue;
        visited.add(key);

        queue.push({
          value: act.nextVal,
          integralActive: nextInteg,
          limitActive: nextLimit,
          deltaActive: nextDelta,
          mask: nextMask,
          depth: nextDepth,
          steps: [...cur.steps, stepDesc],
        });
      }
    }
  }

  return null;
}

function generateCandidatePuzzle(dateKey: string, attempt: number): {
  startNumber: number;
  cards: CardInstance[];
} {
  const seedStr = attempt === 0 ? dateKey : `${dateKey}-${attempt}`;
  const rng = createMulberry32(hashSeed(seedStr));
  const startNumber = 16 + Math.floor(rng() * 9);

  const eligible = Object.values(CARD_META).filter(
    (m) => m.type !== 'chaos' && !EXCLUDED_DAILY_CARDS.has(m.id)
  );
  const pool: string[] = [];
  for (let s = 0; s < 2; s++) {
    for (const meta of eligible) {
      pool.push(meta.id);
    }
  }

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  const cards: CardInstance[] = pool.slice(0, 6).map((id, idx) => ({
    uid: 9000 + idx + 1,
    id,
  }));

  return { startNumber, cards };
}

export function getDailyZeroPuzzle(dateKey = getTodayDateKey()): DailyZeroPuzzle {
  for (let attempt = 0; attempt < 200; attempt++) {
    const { startNumber, cards } = generateCandidatePuzzle(dateKey, attempt);
    const solution = solveDailyPuzzleShortest(startNumber, cards, 5);
    if (solution && solution.minCards >= 3 && solution.minCards <= 5) {
      return {
        dateKey,
        attempt,
        startNumber,
        cards,
        optimalCards: solution.minCards,
        optimalSteps: solution.steps,
      };
    }
  }

  // Deterministic fallback guaranteed to be solvable in 3 cards
  const fallbackCards: CardInstance[] = [
    { uid: 9001, id: '8' },
    { uid: 9002, id: '8' },
    { uid: 9003, id: '2' },
    { uid: 9004, id: 'pi' },
    { uid: 9005, id: 'ln' },
    { uid: 9006, id: 'lim' },
  ];
  return {
    dateKey,
    attempt: 200,
    startNumber: 18,
    cards: fallbackCards,
    optimalCards: 3,
    optimalSteps: ['- 8 → 10', '- 8 → 2', '- 2 → 0'],
  };
}

export function loadDailyZeroBest(dateKey = getTodayDateKey()): number | null {
  try {
    const raw = window.localStorage.getItem(DAILY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DailyZeroBestRecord>;
    if (parsed.date === dateKey && typeof parsed.bestUsed === 'number' && parsed.bestUsed >= 1) {
      return parsed.bestUsed;
    }
  } catch {
    // Ignore storage restrictions
  }
  return null;
}

export function saveDailyZeroBest(cardsUsed: number, dateKey = getTodayDateKey()): number {
  const prev = loadDailyZeroBest(dateKey);
  const nextBest = prev === null ? cardsUsed : Math.min(prev, cardsUsed);
  try {
    const payload: DailyZeroBestRecord = { date: dateKey, bestUsed: nextBest };
    window.localStorage.setItem(DAILY_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage restrictions
  }
  return nextBest;
}
