import { valFromInt, type MathValue } from './mathEngine.ts';

export type RulesetId = 'standard' | 'chaos' | 'blitz' | 'overdrive';

export interface RulesetMeta {
  id: RulesetId;
  name: string;
  shortName: string;
  badgeText: string;
  tagline: string;
  description: string;
  startingHandSize: number;
  playsPerTurn: number;
  drawPerTurn: number;
  derivMaxDist: number;
  hasLastChance: boolean;
  turnTimerSec: number;
}

export const RULESETS: Record<RulesetId, RulesetMeta> = {
  standard: {
    id: 'standard',
    name: 'Linear Standard',
    shortName: 'Linear',
    badgeText: 'f(x)=0 · 30s',
    tagline: '30s/Turn · Targets 16–24 · Classic 32-card formula deck',
    description: '30s per turn, targets 16–24, draw 1 card/turn with the classic 32-card formula deck.',
    startingHandSize: 5,
    playsPerTurn: 1,
    drawPerTurn: 1,
    derivMaxDist: 10,
    hasLastChance: true,
    turnTimerSec: 30,
  },
  chaos: {
    id: 'chaos',
    name: 'Chaos Theorem',
    shortName: 'Chaos',
    badgeText: 'Chaos Δ · 35s',
    tagline: '35s/Turn · 28–42 Starts · Max 6 Cards · Shift Every 4 Turns',
    description:
      '35s per turn, 28–42 starts, 6-card limit (excess hits ALL!), Chaos shift every 4 turns, plus 11 Chaos cards.',
    startingHandSize: 5,
    playsPerTurn: 1,
    drawPerTurn: 1,
    derivMaxDist: 10,
    hasLastChance: true,
    turnTimerSec: 35,
  },
  blitz: {
    id: 'blitz',
    name: 'Delta Blitz (dt→0)',
    shortName: 'Δ Blitz',
    badgeText: '10s Clock',
    tagline: '10s Shot Clock · 10–16 Starts · Max 6 Cards',
    description:
      '10-second turn clock, fast 10–16 starts, draw 2/turn (max 6 active cards), d/dx ≤ 6, no Last Chance draw.',
    startingHandSize: 4,
    playsPerTurn: 1,
    drawPerTurn: 2,
    derivMaxDist: 6,
    hasLastChance: false,
    turnTimerSec: 10,
  },
  overdrive: {
    id: 'overdrive',
    name: 'Chain Rule (2×)',
    shortName: 'Chain 2×',
    badgeText: '2 Plays · 25s/Play',
    tagline: '25s/Play · 2 Cards Every Turn · Max 6 Cards',
    description:
      '25s per play (2 plays/turn) to chain equations! Big 40–64 starts, draw 2/turn (max 6 active), includes ×3, ⊙ & ⏩.',
    startingHandSize: 6,
    playsPerTurn: 2,
    drawPerTurn: 2,
    derivMaxDist: 10,
    hasLastChance: true,
    turnTimerSec: 25,
  },
};

export const RULESET_LIST: RulesetMeta[] = [
  RULESETS.standard,
  RULESETS.chaos,
  RULESETS.blitz,
  RULESETS.overdrive,
];

export function isValidRuleset(val: unknown): val is RulesetId {
  return (
    val === 'standard' ||
    val === 'chaos' ||
    val === 'blitz' ||
    val === 'overdrive'
  );
}

export function buildStartValueForRuleset(
  ruleset: RulesetId,
  randInt: (min: number, span: number) => number = (min, span) => min + Math.floor(Math.random() * span)
): MathValue {
  switch (ruleset) {
    case 'chaos':
      return valFromInt(randInt(28, 15)); // 28..42
    case 'blitz':
      return valFromInt(randInt(10, 7)); // 10..16
    case 'overdrive':
      return valFromInt(randInt(40, 25)); // 40..64
    case 'standard':
    default:
      return valFromInt(randInt(16, 9)); // 16..24
  }
}
