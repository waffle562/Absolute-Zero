import {
  addVal,
  halveValRounded,
  isZero,
  valConst,
  valFromInt,
} from './mathEngine.ts';
import type { CardInstance, PlayerState } from './cards.ts';

export type ChaosEventKind =
  | 'tremor'
  | 'cyclone'
  | 'curse_rain'
  | 'amnesty'
  | 'horizon'
  | 'famine'
  | 'windfall'
  | 'wild_draw';

export type ChaosTrigger = ChaosEventKind | 'random';

export interface ChaosEventMeta {
  kind: ChaosEventKind;
  sym: string;
  name: string;
  blurb: string;
}

export const CHAOS_EVENTS: Record<ChaosEventKind, ChaosEventMeta> = {
  tremor: {
    kind: 'tremor',
    sym: '≈',
    name: 'Tremor',
    blurb: 'Every target number is shaken by a random ±1…6 (never straight to 0).',
  },
  cyclone: {
    kind: 'cyclone',
    sym: '⟳',
    name: 'Cyclone',
    blurb: 'Every player passes their whole hand to the next player.',
  },
  curse_rain: {
    kind: 'curse_rain',
    sym: '☂',
    name: 'Curse Rain',
    blurb: 'Every player is struck with a ∫ or Δ curse (whichever they do not have yet).',
  },
  amnesty: {
    kind: 'amnesty',
    sym: '☮',
    name: 'Amnesty',
    blurb: 'All curses, shields, turn blocks and hand caps are wiped away.',
  },
  horizon: {
    kind: 'horizon',
    sym: '⊙',
    name: 'Event Horizon',
    blurb: 'Every target number is halved (rounded).',
  },
  famine: {
    kind: 'famine',
    sym: '✖',
    name: 'Famine',
    blurb: 'Every player loses one random card from their hand.',
  },
  windfall: {
    kind: 'windfall',
    sym: '✦',
    name: 'Windfall',
    blurb: 'Every player draws 2 bonus cards.',
  },
  wild_draw: {
    kind: 'wild_draw',
    sym: '◈',
    name: 'Chaos Draw',
    blurb: 'A random card is drawn from the draw pile and its effect is applied to every player.',
  },
};

export const CHAOS_EVENT_KINDS = Object.keys(CHAOS_EVENTS) as ChaosEventKind[];

/** Brutal rule tweaks */
export const CHAOS_STORM_INTERVAL = 4; // random chaos turn every 4 turns
export const CHAOS_HAND_LIMIT = 6; // max 6 cards per hand; excess cards apply to all players
export const CHAOS_START_MIN = 28;
export const CHAOS_START_SPAN = 15; // start target is 28…42
export const CHAOS_ROLL_MAX = 15; // Chaos Die rolls ±1…15
export const CHAOS_BOMB_PUSH = 3; // Detonate pushes target this far from 0

/* Seeded randomness */
export type Rng = () => number;

function hashInts(...nums: number[]): number {
  let h = 2166136261 >>> 0;
  for (const n of nums) {
    h ^= (Math.floor(n) | 0) >>> 0;
    h = Math.imul(h, 16777619) >>> 0;
    h ^= h >>> 13;
  }
  return h >>> 0;
}

export function randomChaosSeed(): number {
  return Math.floor(Math.random() * 0x7fffffff) + 1;
}

/** mulberry32 seeded from (seed, ...salts) */
export function makeChaosRng(seed: number, ...salts: number[]): Rng {
  let a = hashInts(seed, ...salts);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickRandomIndices(len: number, count: number, rng: Rng): number[] {
  const idxs = Array.from({ length: len }, (_, i) => i);
  const n = Math.min(count, len);
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(rng() * (len - i));
    const tmp = idxs[i];
    idxs[i] = idxs[j];
    idxs[j] = tmp;
  }
  return idxs.slice(0, n);
}

export function rollNonZeroInt(rng: Rng, max: number): number {
  const mag = 1 + Math.floor(rng() * max);
  return rng() < 0.5 ? -mag : mag;
}

export function chaosStartValue(): number {
  return CHAOS_START_MIN + Math.floor(Math.random() * CHAOS_START_SPAN);
}

/** Turns until the next scheduled random chaos turn: every 4 turns */
export function nextChaosCountdown(_rng?: Rng): number {
  return CHAOS_STORM_INTERVAL;
}

export function pickRandomEvent(rng: Rng, avoid?: ChaosEventKind | null): ChaosEventKind {
  const pool = avoid ? CHAOS_EVENT_KINDS.filter((k) => k !== avoid) : CHAOS_EVENT_KINDS;
  return pool[Math.floor(rng() * pool.length)];
}

export function resolveChaosTrigger(
  trigger: ChaosTrigger,
  rng: Rng,
  avoid?: ChaosEventKind | null
): ChaosEventKind {
  return trigger === 'random' ? pickRandomEvent(rng, avoid) : trigger;
}

export interface ChaosEventResult {
  players: PlayerState[];
  drawPile: CardInstance[];
  discarded: CardInstance[];
  log: string;
  detail?: string;
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : `−${Math.abs(n)}`;
}

export function applyChaosEvent(
  kind: ChaosEventKind,
  playersIn: PlayerState[],
  drawPileIn: CardInstance[],
  rng: Rng
): ChaosEventResult {
  const players = playersIn.map((p) => ({ ...p }));
  const drawPile = [...drawPileIn];
  const discarded: CardInstance[] = [];
  const meta = CHAOS_EVENTS[kind];
  const alive = players.filter((p) => !p.finished);
  let detail = '';

  switch (kind) {
    case 'tremor': {
      const parts: string[] = [];
      for (const p of alive) {
        let shift = rollNonZeroInt(rng, 6);
        let next = addVal(p.value, valFromInt(shift));
        if (isZero(next)) {
          shift = -shift;
          next = addVal(p.value, valFromInt(shift));
        }
        players[p.idx] = { ...players[p.idx], value: next };
        parts.push(`${p.name} ${signed(shift)}`);
      }
      detail = parts.join(', ');
      break;
    }

    case 'cyclone': {
      if (alive.length >= 2) {
        const hands = alive.map((p) => p.hand);
        alive.forEach((p, k) => {
          const incoming = hands[(k - 1 + alive.length) % alive.length];
          players[p.idx] = { ...players[p.idx], hand: incoming };
        });
        detail = 'hands rotated one seat';
      } else {
        detail = 'nobody to pass cards to';
      }
      break;
    }

    case 'curse_rain': {
      const parts: string[] = [];
      for (const p of alive) {
        const options: Array<'integ' | 'delta'> = [];
        if (!p.integralActive) options.push('integ');
        if (!p.deltaActive) options.push('delta');
        if (options.length === 0) continue;
        const pick = options[Math.floor(rng() * options.length)];
        if (pick === 'integ') {
          players[p.idx] = {
            ...players[p.idx],
            value: addVal(p.value, valConst('e')),
            integralActive: true,
          };
          parts.push(`${p.name} ∫`);
        } else {
          players[p.idx] = { ...players[p.idx], deltaActive: true };
          parts.push(`${p.name} Δ`);
        }
      }
      detail = parts.length > 0 ? parts.join(', ') : 'everyone was already cursed';
      break;
    }

    case 'amnesty': {
      let cleared = 0;
      for (const p of alive) {
        const hadAny =
          p.integralActive ||
          p.limitActive ||
          p.deltaActive ||
          p.skipNextTurn ||
          p.handCapActive;
        if (hadAny) cleared++;
        const sealed = p.sealedCards ?? [];
        players[p.idx] = {
          ...players[p.idx],
          integralActive: false,
          limitActive: false,
          deltaActive: false,
          skipNextTurn: false,
          handCapActive: false,
          hand: sealed.length > 0 ? [...p.hand, ...sealed] : p.hand,
          sealedCards: [],
        };
      }
      detail = cleared > 0 ? `${cleared} player(s) cleansed` : 'nothing to cleanse';
      break;
    }

    case 'horizon': {
      for (const p of alive) {
        const halved = halveValRounded(p.value);
        players[p.idx] = { ...players[p.idx], value: isZero(halved) ? p.value : halved };
      }
      detail = 'all targets halved';
      break;
    }

    case 'famine': {
      const parts: string[] = [];
      for (const p of alive) {
        const hand = [...players[p.idx].hand];
        if (hand.length <= 1) continue;
        const i = Math.floor(rng() * hand.length);
        const [gone] = hand.splice(i, 1);
        discarded.push(gone);
        players[p.idx] = { ...players[p.idx], hand };
        parts.push(p.name);
      }
      detail = parts.length > 0 ? `${parts.join(', ')} lost a card` : 'nobody had a card to spare';
      break;
    }

    case 'windfall': {
      const parts: string[] = [];
      for (const p of alive) {
        const hand = [...players[p.idx].hand];
        let drew = 0;
        while (drew < 2 && drawPile.length > 4) {
          const c = drawPile.pop();
          if (!c) break;
          hand.push(c);
          drew++;
        }
        players[p.idx] = { ...players[p.idx], hand };
        if (drew > 0) parts.push(`${p.name} +${drew}`);
      }
      detail = parts.length > 0 ? parts.join(', ') : 'the draw pile is nearly dry';
      break;
    }

    case 'wild_draw': {
      detail = '';
      break;
    }
  }

  return {
    players,
    drawPile,
    discarded,
    log: `${meta.sym} CHAOS EVENT — ${meta.name}! ${meta.blurb}${detail ? ` (${detail})` : ''}`,
    detail: detail || undefined,
  };
}
