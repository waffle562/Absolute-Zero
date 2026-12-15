import {
  addVal,
  checkSafePoly,
  computeAbsVal,
  computeCbrtRounded,
  computeFactorial,
  computePow2Val,
  computeSqrtRounded,
  distanceToZero,
  divByConstExact,
  evalParts,
  halveValRounded,
  hasImaginary,
  hasIrrational,
  isInteger,
  isOne,
  isZero,
  type MathValue,
  mulVal,
  powEInt,
  realPartVal,
  roundNearestInt,
  scaleVal,
  stripIrrationals,
  subVal,
  tryExactLn,
  tryExactTrig,
  valConst,
  valFromInt,
  valuesEqual,
} from './mathEngine.ts';
import {
  applyChaosEvent,
  CHAOS_BOMB_PUSH,
  CHAOS_EVENTS,
  CHAOS_HAND_LIMIT,
  CHAOS_ROLL_MAX,
  type ChaosEventKind,
  type ChaosEventResult,
  pickRandomIndices,
  resolveChaosTrigger,
  rollNonZeroInt,
  type ChaosTrigger,
  type Rng,
} from './chaos.ts';
import type { RulesetId } from './rulesets.ts';

export type GameFormat = 'duel' | 'multi';
export type DuelMode = 'cpu' | 'pvp';
export type CardType =
  | 'number'
  | 'operator'
  | 'constant'
  | 'special'
  | 'calculus'
  | 'complex'
  | 'log'
  | 'trig'
  | 'chaos';

export interface CardDef {
  id: string;
  sym: string;
  name: string;
  type: CardType;
  hint: string;
  intVal?: number;
  constKey?: 'r2' | 'e' | 'pi' | 'i';
}

export interface CardInstance {
  uid: number;
  id: string;
}

export interface TargetState {
  value: MathValue;
  integralActive: boolean;
  limitActive?: boolean;
  deltaActive?: boolean;
  skipNextTurn?: boolean;
  handCapActive?: boolean;
  doubleTurnNext?: boolean;
  handCount?: number;
}

export interface PlayerState extends TargetState {
  idx: number;
  name: string;
  isCPU: boolean;
  hand: CardInstance[];
  sealedCards?: CardInstance[];
  finished: boolean;
  finishOrder: number | null;
}

export interface ActionOption {
  label: string;
  legal: boolean;
  reason?: string;
  nextVal?: MathValue;
  nextInteg?: boolean;
  nextLimit?: boolean;
  nextDelta?: boolean;
  nextSkipTurn?: boolean;
  nextHandCap?: boolean;
  nextDoubleTurn?: boolean;
  isSwapTargets?: boolean;
  isSwapHands?: boolean;
  actorNextVal?: MathValue;
  actorNextInteg?: boolean;
  actorNextLimit?: boolean;
  actorNextDelta?: boolean;
  chaosRoll?: { max: number };
  discardRandom?: number;
  stealRandom?: number;
  morphHand?: boolean;
  reduceAllHandsTo?: number;
  triggerEvent?: ChaosTrigger;
  desc?: string;
}

export const CARD_META: Record<string, CardDef> = {
  '1': { id: '1', sym: '1', name: 'One', type: 'number', hint: '+1 or -1', intVal: 1 },
  '2': { id: '2', sym: '2', name: 'Two', type: 'number', hint: '+2 or -2', intVal: 2 },
  '3': { id: '3', sym: '3', name: 'Three', type: 'number', hint: '+3 or -3', intVal: 3 },
  '5': { id: '5', sym: '5', name: 'Five', type: 'number', hint: '+5 or -5', intVal: 5 },
  '8': { id: '8', sym: '8', name: 'Eight', type: 'number', hint: '+8 or -8', intVal: 8 },
  r2: { id: 'r2', sym: '√2', name: 'Root Two', type: 'number', hint: '±√2, ×√2, or ÷√2', constKey: 'r2' },
  e: { id: 'e', sym: 'e', name: "Euler's e", type: 'number', hint: '±e, ×e, eˣ (0–5), or ÷e', constKey: 'e' },
  pi: { id: 'pi', sym: 'π', name: 'Pi', type: 'number', hint: '±π, ×π, ×π/2, or ÷π', constKey: 'pi' },
  mul2: { id: 'mul2', sym: '×2', name: 'Double', type: 'operator', hint: 'Multiply by 2' },
  div2: { id: 'div2', sym: '÷2', name: 'Halve', type: 'operator', hint: 'Divide by 2 (rounds)' },
  sq: { id: 'sq', sym: 'x²', name: 'Square Power', type: 'operator', hint: 'Square target (x²)' },
  sqrt: { id: 'sqrt', sym: '√', name: 'Square Root', type: 'operator', hint: 'Root rounded (√-1 = i)' },
  cube: { id: 'cube', sym: 'x³', name: 'Cube Power', type: 'operator', hint: 'Cube target (x³); breaks lim' },
  cbrt: { id: 'cbrt', sym: '∛x', name: 'Cube Root', type: 'operator', hint: 'Cube root rounded (±)' },
  fact: { id: 'fact', sym: 'x!', name: 'Factorial', type: 'operator', hint: 'n! for 0≤n≤12 (0! = 1)' },
  abs: { id: 'abs', sym: '|x|', name: 'Absolute Value', type: 'operator', hint: '|−x|→x or |a+bi|→real' },
  exp2: { id: 'exp2', sym: '2ˣ', name: 'Power of 2', type: 'operator', hint: 'Computes 2ⁿ (2⁰=1)' },
  floor: { id: 'floor', sym: '⌊x⌋', name: 'Floor', type: 'operator', hint: 'Round down to int' },
  zero: { id: 'zero', sym: '0', name: 'Zero Power', type: 'special', hint: 'x⁰ = 1 (+3 in Chaos)' },
  sigma: { id: 'sigma', sym: 'Σ', name: 'Sigma Sum', type: 'special', hint: '± sum of hand ints' },
  delta: { id: 'delta', sym: 'Δ', name: 'Delta Curse', type: 'special', hint: '±2 & Δ×2 curse (2× next number)' },
  block: { id: 'block', sym: '∅', name: 'Nullify Turn', type: 'special', hint: "Blocks target's next turn" },
  cap2: { id: 'cap2', sym: '⊂', name: 'Subset Cap', type: 'special', hint: 'Reduces hand to 2 until next turn' },
  swap: { id: 'swap', sym: '⇄', name: 'Target Swap', type: 'special', hint: 'Swap Targets (+hands in Chaos)' },
  ln: { id: 'ln', sym: 'ln', name: 'Natural Log', type: 'log', hint: 'ln(1)=0, ln(e)=1; shrinks x>0' },
  sin: { id: 'sin', sym: 'sin', name: 'Sine', type: 'trig', hint: 'sin(kπ)=0; snaps ±1 (+3 in Chaos)' },
  cos: { id: 'cos', sym: 'cos', name: 'Cosine', type: 'trig', hint: 'cos(π/2)=0; snaps ±1 (+3 in Chaos)' },
  deriv: { id: 'deriv', sym: 'd/dx', name: 'Derivative', type: 'calculus', hint: '0 if |z|≤10; lifts ∫ curse' },
  i: { id: 'i', sym: 'i', name: 'Imaginary i', type: 'complex', hint: '±i, ×i, ×(−i), ×2i, ×i², Re(z)', constKey: 'i' },
  integ: { id: 'integ', sym: '∫', name: 'Integral Curse', type: 'calculus', hint: 'Curses +e; blocks d/dx finish' },
  lim: { id: 'lim', sym: 'lim', name: 'Limit Shield', type: 'calculus', hint: '1 step to 0; blocks ×2 & x²' },
  nabla: { id: 'nabla', sym: '∇', name: 'Nabla Purge', type: 'calculus', hint: 'Purges curses/lim+÷2; 0 if |z|≤5' },
  die: { id: 'die', sym: '⚅', name: 'Chaos Die', type: 'chaos', hint: `Target becomes a random ±1…${CHAOS_ROLL_MAX}` },
  bomb: { id: 'bomb', sym: '✹', name: 'Detonate', type: 'chaos', hint: `Foe: +${CHAOS_BOMB_PUSH} away from 0 & loses 2 cards` },
  thief: { id: 'thief', sym: '☞', name: 'Pickpocket', type: 'chaos', hint: 'Foe (2+ cards): steal 1 random card' },
  plague: { id: 'plague', sym: '☣', name: 'Plague', type: 'chaos', hint: 'Foe: ∫ and Δ curses at once' },
  triple: { id: 'triple', sym: '×3', name: 'Overload', type: 'chaos', hint: 'Multiply by 3 (shatters lim)' },
  storm: { id: 'storm', sym: '↯', name: 'Storm Caller', type: 'chaos', hint: 'Triggers a random Chaos Event now' },
  pact: { id: 'pact', sym: '☠', name: 'Blood Pact', type: 'chaos', hint: 'Self: ÷2, but lose 2 random cards' },
  hole: { id: 'hole', sym: '⊙', name: 'Event Horizon', type: 'chaos', hint: 'Everyone’s target is halved' },
  double: { id: 'double', sym: '⏩', name: 'Double Turn', type: 'chaos', hint: 'Self: play 2 cards on your next turn' },
  morph: { id: 'morph', sym: '❖', name: 'Card Morph', type: 'chaos', hint: 'Changes all cards in target’s hand' },
  nuke: { id: 'nuke', sym: '☢', name: 'Nuclear', type: 'chaos', hint: 'Reduces every player’s cards to 1' },
};

export const CHAOS_CARD_IDS: string[] = Object.values(CARD_META)
  .filter((m) => m.type === 'chaos')
  .map((m) => m.id);

export function isChaosCard(cardId: string): boolean {
  return CARD_META[cardId]?.type === 'chaos';
}

export const DERIV_MAX_DIST = 10;
export const MAX_ACTIVE_HAND_CARDS = 6;

export function enforceMaxActiveHand(
  hand: CardInstance[],
  discardPile: CardInstance[],
  maxCards = MAX_ACTIVE_HAND_CARDS
): { hand: CardInstance[]; discardPile: CardInstance[]; trimmed: CardInstance[] } {
  if (hand.length <= maxCards) {
    return { hand, discardPile, trimmed: [] };
  }
  const kept = hand.slice(0, maxCards);
  const trimmed = hand.slice(maxCards);
  return {
    hand: kept,
    discardPile: [...discardPile, ...trimmed],
    trimmed,
  };
}

export function getDeckSetCount(playerCount = 2): number {
  const safePlayers = Math.max(2, Math.min(6, playerCount));
  // Scales linearly with player count: 2 players = 1 set, 3 = 2 sets, 4 = 3 sets, 5 = 4 sets, 6 = 5 sets.
  return Math.max(1, safePlayers - 1);
}

export function randStartTarget(): number {
  return 16 + Math.floor(Math.random() * 9);
}

export function buildDeck(
  playerCount = 2,
  chaosOrRuleset: boolean | RulesetId = false
): CardInstance[] {
  const ruleset: RulesetId =
    typeof chaosOrRuleset === 'string'
      ? chaosOrRuleset
      : chaosOrRuleset
      ? 'chaos'
      : 'standard';
  const sets = getDeckSetCount(playerCount);
  const deck: CardInstance[] = [];
  let uid = 1;

  const overdriveExtras = new Set(['triple', 'hole', 'double']);

  for (const meta of Object.values(CARD_META)) {
    if (meta.type === 'chaos') {
      if (ruleset === 'chaos') {
        for (let s = 0; s < sets; s++) {
          deck.push({ uid: uid++, id: meta.id });
        }
      } else if (ruleset === 'overdrive' && overdriveExtras.has(meta.id)) {
        for (let s = 0; s < sets; s++) {
          deck.push({ uid: uid++, id: meta.id });
        }
      }
      continue;
    }

    for (let s = 0; s < sets; s++) {
      deck.push({ uid: uid++, id: meta.id });
    }
  }

  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

export function pullCardsFromPiles(
  drawPileIn: CardInstance[],
  discardPileIn: CardInstance[],
  count: number,
  rng: () => number = Math.random
): { drawn: CardInstance[]; drawPile: CardInstance[]; discardPile: CardInstance[] } {
  const drawPile = [...drawPileIn];
  let discardPile = [...discardPileIn];
  const drawn: CardInstance[] = [];

  for (let i = 0; i < count; i++) {
    if (drawPile.length === 0 && discardPile.length > 0) {
      for (let k = discardPile.length - 1; k > 0; k--) {
        const j = Math.floor(rng() * (k + 1));
        const tmp = discardPile[k];
        discardPile[k] = discardPile[j];
        discardPile[j] = tmp;
      }
      drawPile.push(...discardPile);
      discardPile = [];
    }
    const card = drawPile.pop();
    if (!card) break;
    drawn.push(card);
  }

  return { drawn, drawPile, discardPile };
}

export function getHandIntSum(hand: CardInstance[]): number {
  let sum = 0;
  for (const c of hand) {
    const m = CARD_META[c.id];
    if (m?.intVal) sum += m.intVal;
  }
  return sum;
}

function snapTrigOutput(raw: number): MathValue {
  return raw >= 0 ? valFromInt(1) : valFromInt(-1);
}

export function getCardActionsForTarget(
  cardId: string,
  activePlayer: PlayerState,
  target: TargetState & { finished?: boolean; hand?: CardInstance[] },
  isSelfTarget = false,
  chaos = false,
  derivMaxDist = DERIV_MAX_DIST
): ActionOption[] {
  const meta = CARD_META[cardId];
  const v = target.value;
  if (!meta) return [];
  if (target.finished) {
    return [{ label: 'Safe', legal: false, reason: 'Illegal play: This player already reached 0 and is safe!' }];
  }

  const hasLimit = Boolean(target.limitActive);
  const hasDelta = Boolean(target.deltaActive);

  if (meta.type === 'number' && (meta.intVal || (meta.constKey && meta.constKey !== 'i'))) {
    const mult = hasDelta ? 2 : 1;
    if (meta.intVal) {
      const effInt = meta.intVal * mult;
      const nVal = valFromInt(effInt);
      return [1, -1].map((sign) => {
        const label = `${sign > 0 ? '+' : '-'} ${effInt}${mult > 1 ? ' (Δ×2)' : ''}`;
        const nextVal = sign > 0 ? addVal(v, nVal) : subVal(v, nVal);
        return {
          label,
          legal: checkSafePoly(nextVal),
          reason: 'Illegal play: Result exceeds display precision.',
          nextVal,
          nextInteg: target.integralActive,
          nextLimit: hasLimit,
          nextDelta: false,
          desc: `${sign > 0 ? '+' : '-'}${effInt}${mult > 1 ? ' (Δ×2)' : ''}`,
        };
      });
    }
    if (meta.constKey && meta.constKey !== 'i') {
      const cVal = scaleVal(valConst(meta.constKey), mult, 1);
      const symLabel = mult > 1 ? `2${meta.sym}` : meta.sym;
      const options: ActionOption[] = [1, -1].map((sign) => {
        const label = `${sign > 0 ? '+' : '-'} ${symLabel}${mult > 1 ? ' (Δ×2)' : ''}`;
        const nextVal = sign > 0 ? addVal(v, cVal) : subVal(v, cVal);
        return {
          label,
          legal: checkSafePoly(nextVal),
          reason: 'Illegal play: Expression too complex.',
          nextVal,
          nextInteg: target.integralActive,
          nextLimit: hasLimit,
          nextDelta: false,
          desc: `${sign > 0 ? '+' : '-'}${symLabel}${mult > 1 ? ' (Δ×2)' : ''}`,
        };
      });

      if (meta.constKey === 'r2') {
        if (isZero(v)) {
          options.push(
            { label: '× √2', legal: false, reason: 'Illegal play: 0 × √2 is still 0.' },
            { label: '÷ √2', legal: false, reason: 'Illegal play: 0 ÷ √2 is still 0.' }
          );
        } else {
          const mulR2 = mulVal(v, valConst('r2'));
          const divR2 = divByConstExact(v, 'r2')!;
          options.push(
            {
              label: '× √2',
              legal: checkSafePoly(mulR2),
              reason: 'Illegal play: Expression too complex.',
              nextVal: mulR2,
              nextInteg: target.integralActive,
              nextLimit: hasLimit,
              nextDelta: hasDelta,
              desc: '×√2',
            },
            {
              label: '÷ √2',
              legal: checkSafePoly(divR2),
              reason: 'Illegal play: Expression too complex.',
              nextVal: divR2,
              nextInteg: target.integralActive,
              nextLimit: hasLimit,
              nextDelta: hasDelta,
              desc: '÷√2',
            }
          );
        }
      } else if (meta.constKey === 'e') {
        if (isZero(v)) {
          options.push({ label: '× e', legal: false, reason: 'Illegal play: 0 × e is still 0.' });
        } else {
          const mulE = mulVal(v, valConst('e'));
          options.push({
            label: '× e',
            legal: checkSafePoly(mulE),
            reason: 'Illegal play: Expression too complex.',
            nextVal: mulE,
            nextInteg: target.integralActive,
            nextLimit: hasLimit,
            nextDelta: hasDelta,
            desc: '×e',
          });
        }

        const nInt = isInteger(v) ? (v.terms[0]?.num ?? 0) : null;
        const expE = nInt !== null ? powEInt(nInt) : null;
        if (expE) {
          options.push({
            label: `e^(${nInt})`,
            legal: checkSafePoly(expE),
            reason: 'Illegal play: Expression too complex.',
            nextVal: expE,
            nextInteg: target.integralActive,
            nextLimit: hasLimit,
            nextDelta: hasDelta,
            desc: `e^${nInt}`,
          });
        } else {
          options.push({
            label: 'eˣ',
            legal: false,
            reason: 'Illegal play: eˣ requires a real integer from 0 to 5.',
          });
        }

        const divE = divByConstExact(v, 'e');
        if (divE) {
          options.push({
            label: '÷ e',
            legal: checkSafePoly(divE),
            reason: 'Illegal play: Expression too complex.',
            nextVal: divE,
            nextInteg: target.integralActive,
            nextLimit: hasLimit,
            nextDelta: hasDelta,
            desc: '÷e',
          });
        }
      } else if (meta.constKey === 'pi') {
        if (isZero(v)) {
          options.push(
            { label: '× π', legal: false, reason: 'Illegal play: 0 × π is still 0.' },
            { label: '× π/2', legal: false, reason: 'Illegal play: 0 × π/2 is still 0.' }
          );
        } else {
          const mulPi = mulVal(v, valConst('pi'));
          const mulHalfPi = scaleVal(mulPi, 1, 2);
          options.push(
            {
              label: '× π',
              legal: checkSafePoly(mulPi),
              reason: 'Illegal play: Expression too complex.',
              nextVal: mulPi,
              nextInteg: target.integralActive,
              nextLimit: hasLimit,
              nextDelta: hasDelta,
              desc: '×π',
            },
            {
              label: '× π/2',
              legal: checkSafePoly(mulHalfPi),
              reason: 'Illegal play: Expression too complex.',
              nextVal: mulHalfPi,
              nextInteg: target.integralActive,
              nextLimit: hasLimit,
              nextDelta: hasDelta,
              desc: '×π/2',
            }
          );
        }

        const divPi = divByConstExact(v, 'pi');
        if (divPi) {
          options.push({
            label: '÷ π',
            legal: checkSafePoly(divPi),
            reason: 'Illegal play: Expression too complex.',
            nextVal: divPi,
            nextInteg: target.integralActive,
            nextLimit: hasLimit,
            nextDelta: hasDelta,
            desc: '÷π',
          });
        }
      }

      return options;
    }
  }

  if (cardId === 'i') {
    const iVal = valConst('i');
    const negIVal = scaleVal(iVal, -1, 1);
    const twoIVal = scaleVal(iVal, 2, 1);
    const modes: Array<{ key: '+' | '-' | '×' | '×-' | '×2i' | 'neg'; label: string; desc: string }> = [
      { key: '+', label: '+ i', desc: '+i' },
      { key: '-', label: '- i', desc: '-i' },
      { key: '×', label: '× i (90°)', desc: '×i' },
      { key: '×-', label: '× (−i) (−90°)', desc: '×(-i)' },
      { key: '×2i', label: '× 2i (Surge)', desc: '×2i' },
      { key: 'neg', label: '× i² (−z)', desc: '×i² (-z)' },
    ];
    const options: ActionOption[] = modes.map((m) => {
      if ((m.key === '×' || m.key === '×-' || m.key === '×2i' || m.key === 'neg') && isZero(v)) {
        return { label: m.label, legal: false, reason: `Illegal play: 0 ${m.desc} is still 0.` };
      }
      const nextVal =
        m.key === '+'
          ? addVal(v, iVal)
          : m.key === '-'
          ? subVal(v, iVal)
          : m.key === '×'
          ? mulVal(v, iVal)
          : m.key === '×-'
          ? mulVal(v, negIVal)
          : m.key === '×2i'
          ? mulVal(v, twoIVal)
          : scaleVal(v, -1, 1);
      return {
        label: m.label,
        legal: checkSafePoly(nextVal),
        reason: 'Illegal play: Expression too complex.',
        nextVal,
        nextInteg: target.integralActive,
        nextLimit: hasLimit,
        nextDelta: hasDelta,
        desc: m.desc,
      };
    });

    if (hasImaginary(v) && v.terms.some((t) => t.i === 0)) {
      const reOnly = realPartVal(v);
      options.push({
        label: 'Re(z) (Drop i)',
        legal: checkSafePoly(reOnly),
        reason: 'Illegal play: Expression too complex.',
        nextVal: reOnly,
        nextInteg: target.integralActive,
        nextLimit: hasLimit,
        nextDelta: hasDelta,
        desc: 'Re(z)',
      });
    }

    return options;
  }

  if (cardId === 'mul2') {
    if (hasLimit) {
      return [{
        label: 'Break lim Shield',
        legal: true,
        nextVal: v,
        nextInteg: target.integralActive,
        nextLimit: false,
        nextDelta: hasDelta,
        desc: '×2 (shattered lim)',
      }];
    }
    if (isZero(v)) return [{ label: '× 2', legal: false, reason: 'Illegal play: 0 × 2 is still 0.' }];
    const nextVal = scaleVal(v, 2, 1);
    return [{
      label: '× 2',
      legal: checkSafePoly(nextVal),
      reason: 'Illegal play: Number too large to double.',
      nextVal,
      nextInteg: target.integralActive,
      nextLimit: hasLimit,
      nextDelta: hasDelta,
      desc: '×2',
    }];
  }

  if (cardId === 'div2') {
    if (isZero(v)) return [{ label: '÷ 2', legal: false, reason: 'Illegal play: 0 ÷ 2 is still 0.' }];
    const nextVal = halveValRounded(v);
    if (valuesEqual(nextVal, v)) {
      return [{ label: '÷ 2', legal: false, reason: 'Illegal play: Halving ±1 rounds right back to the same number.' }];
    }
    return [{
      label: '÷ 2',
      legal: checkSafePoly(nextVal),
      reason: 'Illegal play: Result exceeds display precision.',
      nextVal,
      nextInteg: target.integralActive,
      nextLimit: hasLimit,
      nextDelta: hasDelta,
      desc: '÷2',
    }];
  }

  if (cardId === 'sq') {
    if (hasLimit) {
      return [{
        label: 'Break lim Shield',
        legal: true,
        nextVal: v,
        nextInteg: target.integralActive,
        nextLimit: false,
        nextDelta: hasDelta,
        desc: 'x² (shattered lim)',
      }];
    }
    if (isZero(v) || isOne(v)) return [{ label: 'x²', legal: false, reason: 'Illegal play: Squaring 0 or 1 has no effect.' }];
    const nextVal = mulVal(v, v);
    return [{
      label: 'x²',
      legal: checkSafePoly(nextVal),
      reason: 'Illegal play: Result too large or complex to square.',
      nextVal,
      nextInteg: target.integralActive,
      nextLimit: hasLimit,
      nextDelta: hasDelta,
      desc: 'x²',
    }];
  }

  if (cardId === 'sqrt') {
    if (isZero(v) || isOne(v)) return [{ label: '√', legal: false, reason: 'Illegal play: √0 and √1 do not change the number.' }];
    const rooted = computeSqrtRounded(v);
    if (valuesEqual(rooted, v)) {
      return [{ label: '√', legal: false, reason: 'Illegal play: Rounded square root does not change this value.' }];
    }
    return [{
      label: '√',
      legal: checkSafePoly(rooted),
      reason: 'Illegal play: Result exceeds display precision.',
      nextVal: rooted,
      nextInteg: target.integralActive,
      nextLimit: hasLimit,
      nextDelta: hasDelta,
      desc: '√',
    }];
  }

  if (cardId === 'floor') {
    if (hasImaginary(v)) return [{ label: '⌊x⌋', legal: false, reason: 'Illegal play: Floor is undefined for complex numbers.' }];
    if (isInteger(v)) return [{ label: '⌊x⌋', legal: false, reason: 'Illegal play: Already an integer — Floor has no effect.' }];
    const { re } = evalParts(v);
    return [{
      label: '⌊x⌋',
      legal: true,
      nextVal: valFromInt(Math.floor(re)),
      nextInteg: target.integralActive,
      nextLimit: hasLimit,
      nextDelta: hasDelta,
      desc: '⌊x⌋',
    }];
  }

  if (cardId === 'cube') {
    if (hasLimit) {
      return [{
        label: 'Break lim Shield',
        legal: true,
        nextVal: v,
        nextInteg: target.integralActive,
        nextLimit: false,
        nextDelta: hasDelta,
        desc: 'x³ (shattered lim)',
      }];
    }
    if (isZero(v) || isOne(v) || valuesEqual(v, valFromInt(-1))) {
      return [{ label: 'x³', legal: false, reason: 'Illegal play: Cubing 0, 1, or -1 has no effect.' }];
    }
    const nextVal = mulVal(mulVal(v, v), v);
    return [{
      label: 'x³',
      legal: checkSafePoly(nextVal),
      reason: 'Illegal play: Result too large or complex to cube.',
      nextVal,
      nextInteg: target.integralActive,
      nextLimit: hasLimit,
      nextDelta: hasDelta,
      desc: 'x³',
    }];
  }

  if (cardId === 'cbrt') {
    if (isZero(v) || isOne(v) || valuesEqual(v, valFromInt(-1))) {
      return [{ label: '∛x', legal: false, reason: 'Illegal play: ∛0, ∛1, and ∛-1 do not change the number.' }];
    }
    const rooted = computeCbrtRounded(v);
    if (valuesEqual(rooted, v)) {
      return [{ label: '∛x', legal: false, reason: 'Illegal play: Rounded cube root does not change this value.' }];
    }
    return [{
      label: '∛x',
      legal: checkSafePoly(rooted),
      reason: 'Illegal play: Result exceeds display precision.',
      nextVal: rooted,
      nextInteg: target.integralActive,
      nextLimit: hasLimit,
      nextDelta: hasDelta,
      desc: '∛x',
    }];
  }

  if (cardId === 'fact') {
    if (hasImaginary(v)) {
      return [{ label: 'x!', legal: false, reason: 'Illegal play: Factorial is undefined for complex numbers.' }];
    }
    const { re } = evalParts(v);
    if (re < -1e-9) {
      return [{ label: 'x!', legal: false, reason: 'Illegal play: Factorial is undefined for negative numbers.' }];
    }
    const n = isInteger(v) ? v.terms[0].num : roundNearestInt(re);
    const factVal = computeFactorial(n);
    if (factVal === null) {
      return [{ label: 'x!', legal: false, reason: 'Illegal play: Factorial too large (supports 0! through 12!).' }];
    }
    const nextVal = valFromInt(factVal);
    if (valuesEqual(nextVal, v)) {
      return [{ label: `${n}!`, legal: false, reason: `Illegal play: ${n}! is already ${n}.` }];
    }
    return [{
      label: `${n}! → ${factVal}`,
      legal: true,
      nextVal,
      nextInteg: target.integralActive,
      nextLimit: hasLimit,
      nextDelta: hasDelta,
      desc: `${n}! = ${factVal}`,
    }];
  }

  if (cardId === 'abs') {
    const nextVal = computeAbsVal(v);
    if (valuesEqual(nextVal, v)) {
      return [{ label: '|x|', legal: false, reason: 'Illegal play: Target is already non-negative real!' }];
    }
    return [{
      label: hasImaginary(v) ? '|z| → Real' : '|x|',
      legal: checkSafePoly(nextVal),
      reason: 'Illegal play: Result exceeds display precision.',
      nextVal,
      nextInteg: target.integralActive,
      nextLimit: hasLimit,
      nextDelta: hasDelta,
      desc: hasImaginary(v) ? '|z|' : '|x|',
    }];
  }

  if (cardId === 'exp2') {
    if (hasImaginary(v)) {
      return [{ label: '2ˣ', legal: false, reason: 'Illegal play: 2ˣ requires a real exponent.' }];
    }
    const { re } = evalParts(v);
    const n = isInteger(v) ? v.terms[0].num : roundNearestInt(re);
    const nextVal = computePow2Val(n);
    if (!nextVal) {
      return [{ label: '2ˣ', legal: false, reason: 'Illegal play: Exponent must be between -12 and 29.' }];
    }
    return [{
      label: `2^(${n})`,
      legal: checkSafePoly(nextVal),
      reason: 'Illegal play: Result exceeds display precision.',
      nextVal,
      nextInteg: target.integralActive,
      nextLimit: hasLimit,
      nextDelta: hasDelta,
      desc: `2^${n}`,
    }];
  }

  if (cardId === 'zero') {
    if (chaos) {
      if (isZero(v)) return [{ label: 'x⁰ + 3 → 4', legal: false, reason: 'Illegal play: 0⁰ is indeterminate!' }];
      if (valuesEqual(v, valFromInt(4))) {
        return [{ label: 'x⁰ + 3 → 4', legal: false, reason: 'Illegal play: Target is already 4.' }];
      }
      return [{
        label: 'x⁰ + 3 → 4',
        legal: true,
        nextVal: valFromInt(4),
        nextInteg: target.integralActive,
        nextLimit: hasLimit,
        nextDelta: hasDelta,
        desc: 'x⁰+3=4',
      }];
    }
    if (isZero(v)) return [{ label: 'x⁰ → 1', legal: false, reason: 'Illegal play: 0⁰ is indeterminate!' }];
    if (isOne(v)) return [{ label: 'x⁰ → 1', legal: false, reason: 'Illegal play: Target is already 1.' }];
    return [{
      label: 'x⁰ → 1',
      legal: true,
      nextVal: valFromInt(1),
      nextInteg: target.integralActive,
      nextLimit: hasLimit,
      nextDelta: hasDelta,
      desc: 'x⁰=1',
    }];
  }

  if (cardId === 'sigma') {
    const sum = getHandIntSum(activePlayer.hand);
    if (sum === 0) {
      return [{ label: 'Σ', legal: false, reason: 'Illegal play: No whole-number cards in your hand to sum!' }];
    }
    return [1, -1].map((sign) => {
      const label = `${sign > 0 ? '+' : '-'} Σ(${sum})`;
      const sVal = valFromInt(sum);
      const nextVal = sign > 0 ? addVal(v, sVal) : subVal(v, sVal);
      return {
        label,
        legal: checkSafePoly(nextVal),
        reason: 'Illegal play: Result out of range.',
        nextVal,
        nextInteg: target.integralActive,
        nextLimit: hasLimit,
        nextDelta: hasDelta,
        desc: `${sign > 0 ? '+' : '-'}Σ(${sum})`,
      };
    });
  }

  if (cardId === 'ln') {
    if (hasImaginary(v)) return [{ label: 'ln(x)', legal: false, reason: 'Illegal play: Natural log requires a positive real number (no i).' }];
    const { re } = evalParts(v);
    if (re <= 0) return [{ label: 'ln(x)', legal: false, reason: 'Illegal play: ln(x) is only defined for x > 0.' }];
    const exact = tryExactLn(v);
    if (exact) {
      return [{
        label: isOne(v) ? 'ln(1) → 0' : 'ln(e^k)',
        legal: true,
        nextVal: exact,
        nextInteg: target.integralActive,
        nextLimit: hasLimit,
        nextDelta: hasDelta,
        desc: isOne(v) ? 'ln(1)=0' : 'ln(e^k)',
      }];
    }
    const lnVal = Math.log(re);
    const outInt = re >= 1 ? Math.max(1, Math.floor(lnVal)) : Math.min(-1, Math.ceil(lnVal));
    const opLabel = re >= 1 ? '⌊ln(x)⌋' : '⌈ln(x)⌉';
    return [{
      label: opLabel,
      legal: true,
      nextVal: valFromInt(outInt),
      nextInteg: target.integralActive,
      nextLimit: hasLimit,
      nextDelta: hasDelta,
      desc: `${opLabel}=${outInt}`,
    }];
  }

  if (cardId === 'sin' || cardId === 'cos') {
    const fn = cardId;
    if (hasImaginary(v)) {
      return [{ label: `${fn}(x)`, legal: false, reason: `Illegal play: ${fn}(x) applies to real numbers only.` }];
    }
    const exact = tryExactTrig(fn, v);
    if (exact) {
      const nextVal = chaos ? addVal(exact, valFromInt(3)) : exact;
      return [{
        label: chaos ? `${fn}(x) + 3` : `${fn}(x)`,
        legal: true,
        nextVal,
        nextInteg: target.integralActive,
        nextLimit: hasLimit,
        nextDelta: hasDelta,
        desc: chaos ? `${fn}+3 exact` : `${fn} exact`,
      }];
    }
    const { re } = evalParts(v);
    const raw = fn === 'sin' ? Math.sin(re) : Math.cos(re);
    const snapped = snapTrigOutput(raw);
    const nextVal = chaos ? addVal(snapped, valFromInt(3)) : snapped;
    return [{
      label: chaos ? `${fn}(x)+3 ≈` : `${fn}(x) ≈`,
      legal: true,
      nextVal,
      nextInteg: target.integralActive,
      nextLimit: hasLimit,
      nextDelta: hasDelta,
      desc: chaos ? `${fn}+3 snap` : `${fn} snap`,
    }];
  }

  if (cardId === 'deriv') {
    if (target.integralActive) {
      return [{
        label: 'Cancel ∫',
        legal: true,
        nextVal: stripIrrationals(v),
        nextInteg: false,
        nextLimit: hasLimit,
        nextDelta: hasDelta,
        desc: 'd/dx (canceled ∫)',
      }];
    }
    if (isZero(v)) return [{ label: 'd/dx → 0', legal: false, reason: 'Illegal play: Target is already 0.' }];
    const dist = distanceToZero(v);
    if (dist > derivMaxDist + 1e-9) {
      return [{
        label: 'd/dx → 0',
        legal: false,
        reason: `Illegal play: Target distance (${dist.toFixed(2)}) > ${derivMaxDist}. Steer within ${derivMaxDist} of 0 first (or cancel ∫)!`,
      }];
    }
    return [{
      label: 'd/dx → 0',
      legal: true,
      nextVal: valFromInt(0),
      nextInteg: false,
      nextLimit: false,
      nextDelta: false,
      desc: 'd/dx(c)=0',
    }];
  }

  if (cardId === 'integ') {
    if (target.integralActive) {
      return [{ label: '∫ (+e)', legal: false, reason: 'Illegal play: Target already has an active ∫ curse.' }];
    }
    const nextVal = addVal(v, valConst('e'));
    return [{
      label: 'Apply ∫ (+e)',
      legal: checkSafePoly(nextVal),
      reason: 'Illegal play: Expression too complex.',
      nextVal,
      nextInteg: true,
      nextLimit: hasLimit,
      nextDelta: hasDelta,
      desc: '∫ (+e)',
    }];
  }

  if (cardId === 'lim') {
    if (hasLimit) {
      return [{ label: 'Apply lim', legal: false, reason: 'Illegal play: Target already has an active lim shield.' }];
    }
    const { re } = evalParts(v);
    const nudge = re > 1e-9 ? valFromInt(-1) : re < -1e-9 ? valFromInt(1) : valFromInt(0);
    const nextVal = addVal(v, nudge);
    const nudgeText = re > 1e-9 ? '-1' : re < -1e-9 ? '+1' : '0';
    return [{
      label: `Apply lim (${nudgeText})`,
      legal: checkSafePoly(nextVal),
      reason: 'Illegal play: Expression too complex.',
      nextVal,
      nextInteg: target.integralActive,
      nextLimit: true,
      nextDelta: hasDelta,
      desc: `lim (${nudgeText})`,
    }];
  }

  if (cardId === 'delta') {
    if (hasDelta) {
      return [{ label: 'Δ Curse', legal: false, reason: 'Illegal play: Target already has an active Δ ×2 curse.' }];
    }
    const two = valFromInt(2);
    return [1, -1].map((sign) => {
      const nextVal = sign > 0 ? addVal(v, two) : subVal(v, two);
      return {
        label: `${sign > 0 ? '+ 2' : '- 2'} & Δ×2`,
        legal: checkSafePoly(nextVal),
        reason: 'Illegal play: Expression too complex.',
        nextVal,
        nextInteg: target.integralActive,
        nextLimit: hasLimit,
        nextDelta: true,
        desc: `${sign > 0 ? '+2' : '-2'} & Δ×2`,
      };
    });
  }

  if (cardId === 'nabla') {
    const hasAnyEffect = target.integralActive || hasLimit || hasDelta;
    if (hasAnyEffect) {
      const nextVal = halveValRounded(v);
      return [{
        label: 'Purge Effects & ÷2',
        legal: checkSafePoly(nextVal),
        reason: 'Illegal play: Result exceeds display precision.',
        nextVal,
        nextInteg: false,
        nextLimit: false,
        nextDelta: false,
        desc: '∇ purged & ÷2',
      }];
    }
    if (isZero(v)) return [{ label: '∇ → 0', legal: false, reason: 'Illegal play: Target is already 0.' }];
    const dist = distanceToZero(v);
    if (dist <= 5 + 1e-9) {
      return [{
        label: '∇ Collapse → 0',
        legal: true,
        nextVal: valFromInt(0),
        nextInteg: false,
        nextLimit: false,
        nextDelta: false,
        desc: '∇→0',
      }];
    }
    const nextVal = halveValRounded(v);
    return [{
      label: '∇ Halve (÷2)',
      legal: checkSafePoly(nextVal),
      reason: 'Illegal play: Result exceeds display precision.',
      nextVal,
      nextInteg: false,
      nextLimit: false,
      nextDelta: false,
      desc: '∇ (÷2)',
    }];
  }

  if (cardId === 'block') {
    if (isSelfTarget) {
      return [{ label: 'Block Turn (∅)', legal: false, reason: 'Illegal play: Pick an opponent to block their next turn!' }];
    }
    if (target.skipNextTurn) {
      return [{ label: 'Block Turn (∅)', legal: false, reason: "Illegal play: Target's next turn is already blocked!" }];
    }
    return [{
      label: 'Block Next Turn (∅)',
      legal: true,
      nextVal: v,
      nextInteg: target.integralActive,
      nextLimit: hasLimit,
      nextDelta: hasDelta,
      nextSkipTurn: true,
      nextHandCap: Boolean(target.handCapActive),
      desc: '∅ Turn Blocked',
    }];
  }

  if (cardId === 'cap2') {
    if (isSelfTarget) {
      return [{ label: 'Cap Hand to 2 (⊂)', legal: false, reason: 'Illegal play: Pick an opponent to reduce their hand!' }];
    }
    if (target.handCapActive) {
      return [{ label: 'Cap Hand to 2 (⊂)', legal: false, reason: 'Illegal play: Target is already reduced to 2 cards!' }];
    }
    const targetCardsCount = target.hand ? target.hand.length : (target.handCount ?? 0);
    if (targetCardsCount <= 2) {
      return [{ label: 'Cap Hand to 2 (⊂)', legal: false, reason: 'Illegal play: Target already has 2 or fewer cards.' }];
    }
    return [{
      label: 'Reduce Hand → 2 (⊂)',
      legal: true,
      nextVal: v,
      nextInteg: target.integralActive,
      nextLimit: hasLimit,
      nextDelta: hasDelta,
      nextSkipTurn: Boolean(target.skipNextTurn),
      nextHandCap: true,
      desc: '⊂ Hand → 2',
    }];
  }

  if (cardId === 'swap') {
    if (isSelfTarget) {
      return [{ label: 'Swap Targets (⇄)', legal: false, reason: 'Illegal play: Pick an opponent to swap targets with!' }];
    }
    return [{
      label: chaos ? 'Swap Targets & Hands (⇄)' : 'Swap Targets (⇄)',
      legal: true,
      nextVal: v,
      nextInteg: target.integralActive,
      nextLimit: hasLimit,
      nextDelta: hasDelta,
      isSwapTargets: true,
      isSwapHands: chaos,
      actorNextVal: v,
      actorNextInteg: target.integralActive,
      actorNextLimit: hasLimit,
      actorNextDelta: hasDelta,
      desc: chaos ? '⇄ Swapped Targets & Hands' : '⇄ Swapped Targets',
    }];
  }

  if (meta.type === 'chaos') {
    const base = {
      nextInteg: target.integralActive,
      nextLimit: hasLimit,
      nextDelta: hasDelta,
    };
    const targetHandCount = target.hand ? target.hand.length : (target.handCount ?? 0);

    if (cardId === 'die') {
      return [{
        label: `Roll ±1…${CHAOS_ROLL_MAX}`,
        legal: true,
        nextVal: v,
        ...base,
        chaosRoll: { max: CHAOS_ROLL_MAX },
        desc: '⚅ random roll',
      }];
    }

    if (cardId === 'bomb') {
      if (isSelfTarget) {
        return [{ label: 'Detonate (✹)', legal: false, reason: 'Illegal play: Detonate must target an opponent!' }];
      }
      const { re } = evalParts(v);
      const dir = re >= 0 ? 1 : -1;
      const nextVal = addVal(v, valFromInt(CHAOS_BOMB_PUSH * dir));
      return [{
        label: `Detonate (+${CHAOS_BOMB_PUSH} away · -2 cards)`,
        legal: checkSafePoly(nextVal),
        reason: 'Illegal play: Expression too complex.',
        nextVal,
        ...base,
        discardRandom: 2,
        desc: `✹ +${CHAOS_BOMB_PUSH} away & 2 cards lost`,
      }];
    }

    if (cardId === 'thief') {
      if (isSelfTarget) {
        return [{ label: 'Pickpocket (☞)', legal: false, reason: 'Illegal play: You cannot rob yourself — pick an opponent!' }];
      }
      if (targetHandCount <= 1) {
        return [{ label: 'Pickpocket (☞)', legal: false, reason: 'Illegal play: Thieves never take a target’s last card — they need 2+ cards!' }];
      }
      return [{
        label: 'Steal 1 random card',
        legal: true,
        nextVal: v,
        ...base,
        stealRandom: 1,
        desc: '☞ stole a card',
      }];
    }

    if (cardId === 'plague') {
      if (isSelfTarget) {
        return [{ label: 'Plague (☣)', legal: false, reason: 'Illegal play: Pick an opponent to infect!' }];
      }
      if (target.integralActive && hasDelta) {
        return [{ label: 'Plague (☣)', legal: false, reason: 'Illegal play: Target already carries both ∫ and Δ curses.' }];
      }
      const nextVal = target.integralActive ? v : addVal(v, valConst('e'));
      return [{
        label: target.integralActive ? 'Infect Δ (☣)' : hasDelta ? 'Infect ∫ (+e)' : 'Infect ∫ (+e) & Δ',
        legal: checkSafePoly(nextVal),
        reason: 'Illegal play: Expression too complex.',
        nextVal,
        nextInteg: true,
        nextLimit: hasLimit,
        nextDelta: true,
        desc: '☣ ∫ & Δ plague',
      }];
    }

    if (cardId === 'triple') {
      if (hasLimit) {
        return [{
          label: 'Break lim Shield',
          legal: true,
          nextVal: v,
          ...base,
          nextLimit: false,
          desc: '×3 (shattered lim)',
        }];
      }
      if (isZero(v)) return [{ label: '× 3', legal: false, reason: 'Illegal play: 0 × 3 is still 0.' }];
      const nextVal = scaleVal(v, 3, 1);
      return [{
        label: '× 3',
        legal: checkSafePoly(nextVal),
        reason: 'Illegal play: Number too large to triple.',
        nextVal,
        ...base,
        desc: '×3',
      }];
    }

    if (cardId === 'storm') {
      return [{
        label: 'Unleash Chaos Storm (↯)',
        legal: true,
        nextVal: v,
        ...base,
        triggerEvent: 'random',
        desc: '↯ random chaos event',
      }];
    }

    if (cardId === 'pact') {
      if (!isSelfTarget) {
        return [{ label: 'Blood Pact (☠)', legal: false, reason: 'Illegal play: Blood Pact only works on yourself!' }];
      }
      if (activePlayer.hand.length < 3) {
        return [{ label: 'Blood Pact (☠)', legal: false, reason: 'Illegal play: You need at least 2 other cards to sacrifice!' }];
      }
      const nextVal = halveValRounded(v);
      if (valuesEqual(nextVal, v)) {
        return [{ label: 'Blood Pact (☠)', legal: false, reason: 'Illegal play: Halving would not change your number.' }];
      }
      return [{
        label: 'Sacrifice 2 cards → ÷2',
        legal: checkSafePoly(nextVal),
        reason: 'Illegal play: Result exceeds display precision.',
        nextVal,
        ...base,
        discardRandom: 2,
        desc: '☠ ÷2 & 2 cards lost',
      }];
    }

    if (cardId === 'hole') {
      return [{
        label: 'Collapse the Horizon (⊙)',
        legal: true,
        nextVal: v,
        ...base,
        triggerEvent: 'horizon',
        desc: '⊙ everyone ÷2',
      }];
    }

    if (cardId === 'double') {
      if (!isSelfTarget) {
        return [{ label: 'Double Turn (⏩)', legal: false, reason: 'Illegal play: Double Turn only empowers yourself!' }];
      }
      if (activePlayer.doubleTurnNext) {
        return [{ label: 'Double Turn (⏩)', legal: false, reason: 'Illegal play: Double Turn is already queued for your next turn!' }];
      }
      return [{
        label: 'Play 2 Cards Next Turn (⏩)',
        legal: true,
        nextVal: v,
        ...base,
        nextDoubleTurn: true,
        desc: '⏩ 2 cards next turn',
      }];
    }

    if (cardId === 'morph') {
      const availableCount = isSelfTarget ? Math.max(0, activePlayer.hand.length - 1) : targetHandCount;
      if (availableCount === 0) {
        return [{ label: 'Card Morph (❖)', legal: false, reason: 'Illegal play: Target has no cards to replace!' }];
      }
      return [{
        label: isSelfTarget ? 'Morph Your Hand (❖)' : `Morph ${availableCount} Cards (❖)`,
        legal: true,
        nextVal: v,
        ...base,
        morphHand: true,
        desc: '❖ morphed hand',
      }];
    }

    if (cardId === 'nuke') {
      return [{
        label: 'Nuclear: All Hands → 1 (☢)',
        legal: true,
        nextVal: v,
        ...base,
        reduceAllHandsTo: 1,
        desc: '☢ all hands → 1',
      }];
    }
  }

  return [];
}

export type CpuDifficulty = 'easy' | 'normal' | 'hard';

export const BONUS_ZERO_CARD_IDS = new Set([
  '1',
  '2',
  '3',
  '5',
  '8',
  'r2',
  'e',
  'pi',
  'sigma',
]);

export interface CpuDecision {
  kind: 'play' | 'discard';
  cardUid?: number;
  targetIdx?: number;
  action?: ActionOption;
}

interface ScoredCandidate {
  cardUid: number;
  targetIdx: number;
  action: ActionOption;
  score: number;
}

function scoreCpuAction(
  cpu: PlayerState,
  card: CardInstance,
  target: PlayerState,
  act: ActionOption,
  curCpuDist: number,
  cpuHasDeriv: boolean,
  minOppDist: number
): number {
  const isSelf = target.idx === cpu.idx;
  const curTargetDist = distanceToZero(target.value);
  let score = 0;

  if (act.isSwapTargets) {
    // Swapping takes target's value for CPU and gives CPU's value to target
    const gain = curCpuDist - curTargetDist;
    const handBonus = act.isSwapHands ? (target.hand.length - Math.max(0, cpu.hand.length - 1)) * 4 : 0;
    if (gain > 1e-6) {
      score += gain * 13 + (curTargetDist <= 5 ? 25 : 0) + handBonus;
      if (cpu.integralActive && !target.integralActive) score += 10;
    } else {
      score -= 60;
    }
    return score;
  }

  if (act.nextSkipTurn && !target.skipNextTurn) {
    const isLeader = Math.abs(curTargetDist - minOppDist) < 1e-6;
    const threatMult = curTargetDist <= 5 ? 2.4 : curTargetDist <= DERIV_MAX_DIST ? 1.5 : 0.85;
    score += (isLeader ? 24 : 13) * threatMult;
    return score;
  }

  if (act.nextHandCap && !target.handCapActive) {
    const isLeader = Math.abs(curTargetDist - minOppDist) < 1e-6;
    const threatMult = curTargetDist <= 5 ? 2.2 : curTargetDist <= DERIV_MAX_DIST ? 1.4 : 0.85;
    score += (isLeader ? 21 : 12) * threatMult;
    return score;
  }

  if (act.nextDoubleTurn) {
    return isSelf ? (cpu.hand.length >= 2 ? 26 : 8) : -50;
  }

  if (act.morphHand) {
    if (isSelf) return cpu.hand.length <= 2 ? -4 : 6;
    const isLeader = Math.abs(curTargetDist - minOppDist) < 1e-6;
    return isLeader ? 24 : 12;
  }

  if (act.reduceAllHandsTo !== undefined) {
    return cpu.hand.length <= 2 ? 28 : 8;
  }

  if (act.chaosRoll) {
    const expected = (act.chaosRoll.max + 1) / 2;
    if (isSelf) return (curCpuDist - expected) * 6 - 4;
    const leaderMult = Math.abs(curTargetDist - minOppDist) < 1e-6 ? 1.3 : 0.6;
    return (expected - curTargetDist) * 5 * leaderMult - 6;
  }

  if (act.triggerEvent) {
    if (act.triggerEvent === 'horizon') {
      if (cpuHasDeriv && !cpu.integralActive && curCpuDist > DERIV_MAX_DIST && curCpuDist / 2 <= DERIV_MAX_DIST) {
        return 34;
      }
      const behind = curCpuDist - minOppDist;
      return behind >= 2 ? 35 + Math.min(50, behind * 3) : 6;
    }
    const behind = curCpuDist - minOppDist;
    return behind >= 2 ? 40 + Math.min(60, behind * 4) : 8;
  }

  if (act.stealRandom && !isSelf) {
    const handSize = target.hand.length;
    if (handSize <= 1) return -20;
    const isLeader = Math.abs(curTargetDist - minOppDist) < 1e-6;
    return 22 + Math.min(6, handSize) + (isLeader ? 8 : 0);
  }

  if (!act.nextVal) return -9999;
  const newDist = distanceToZero(act.nextVal);

  if (isSelf) {
    if (isZero(act.nextVal)) {
      score += 10000;
    } else {
      score += (curCpuDist - newDist) * 12;
      if (hasIrrational(cpu.value) && !hasIrrational(act.nextVal)) score += 10;
      if (hasImaginary(cpu.value) && !hasImaginary(act.nextVal)) score += 10;
      if (
        cpuHasDeriv &&
        !cpu.integralActive &&
        curCpuDist > DERIV_MAX_DIST &&
        newDist <= DERIV_MAX_DIST
      ) {
        score += 24;
      }
      if (
        (card.id === 'zero' || card.id === 'sin' || card.id === 'cos') &&
        curCpuDist < 2 &&
        !hasIrrational(cpu.value) &&
        !hasImaginary(cpu.value)
      ) {
        score -= 10;
      }
      if (cpu.integralActive && act.nextInteg === false) {
        score += 16;
      }
      if (!cpu.integralActive && act.nextInteg === true) {
        score -= 14;
      }
      if (card.id === 'lim' && !cpu.limitActive) {
        score += 7;
      }
      if (
        card.id === 'delta' &&
        !cpu.deltaActive &&
        cpu.hand.some((c) => CARD_META[c.id]?.type === 'number')
      ) {
        score += 9;
      }
    }
  } else {
    if (isZero(act.nextVal)) {
      return -9999; // Never help any opponent reach 0!
    }
    const isLeader = Math.abs(curTargetDist - minOppDist) < 1e-6;
    const leaderMult = isLeader ? 1.35 : 0.45;
    const threatMult =
      (curTargetDist <= 4 ? 2.4 : curTargetDist <= DERIV_MAX_DIST ? 1.45 : 0.9) * leaderMult;

    score += (newDist - curTargetDist) * 8 * threatMult;
    if (!hasIrrational(target.value) && hasIrrational(act.nextVal)) score += 12 * threatMult;
    if (!hasImaginary(target.value) && hasImaginary(act.nextVal)) score += 14 * threatMult;
    // Push threatening opponent outside d/dx finisher range (> 10) or apply Integral shield
    if (curTargetDist <= DERIV_MAX_DIST && newDist > DERIV_MAX_DIST) {
      score += 18 * threatMult;
    }
    if (!target.integralActive && act.nextInteg && curTargetDist <= DERIV_MAX_DIST) {
      score += 14 * threatMult;
    }
    if (target.integralActive && act.nextInteg === false) {
      score -= 24 * threatMult;
    }
    if (target.limitActive && act.nextLimit === false) {
      score += 4 * threatMult;
    }
    if (!target.deltaActive && act.nextDelta && newDist >= curTargetDist) {
      score += 4 * threatMult;
    }
  }

  if (act.discardRandom) {
    score += isSelf ? -6 * act.discardRandom : 7 * act.discardRandom;
  }

  return score;
}

function collectScoredCandidates(
  cpu: PlayerState,
  allPlayers: PlayerState[],
  chaos = false,
  derivMaxDist = DERIV_MAX_DIST
): ScoredCandidate[] {
  const curCpuDist = distanceToZero(cpu.value);
  const cpuHasDeriv = cpu.hand.some((c) => c.id === 'deriv');
  let minOppDist = Infinity;
  for (const p of allPlayers) {
    if (p.idx !== cpu.idx && !p.finished) {
      const d = distanceToZero(p.value);
      if (d < minOppDist) minOppDist = d;
    }
  }

  const candidates: ScoredCandidate[] = [];

  for (const card of cpu.hand) {
    for (const target of allPlayers) {
      if (target.finished) continue;
      const isSelf = target.idx === cpu.idx;
      const actions = getCardActionsForTarget(card.id, cpu, target, isSelf, chaos, derivMaxDist);

      for (const act of actions) {
        if (!act.legal || !act.nextVal) continue;
        // Never allow any move that gives an opponent exact 0
        if (!isSelf && isZero(act.nextVal)) continue;

        const score = scoreCpuAction(
          cpu,
          card,
          target,
          act,
          curCpuDist,
          cpuHasDeriv,
          minOppDist
        );

        candidates.push({ cardUid: card.uid, targetIdx: target.idx, action: act, score });
      }
    }
  }

  return candidates;
}

function pickLeastUsefulDiscardCardUid(
  cpu: PlayerState,
  allPlayers: PlayerState[],
  chaos = false,
  derivMaxDist = DERIV_MAX_DIST
): number {
  const curCpuDist = distanceToZero(cpu.value);
  const cpuHasDeriv = cpu.hand.some((c) => c.id === 'deriv');
  let minOppDist = Infinity;
  for (const p of allPlayers) {
    if (p.idx !== cpu.idx && !p.finished) {
      const d = distanceToZero(p.value);
      if (d < minOppDist) minOppDist = d;
    }
  }

  const keepScored = cpu.hand.map((card, index) => {
    let bestMoveScore = -30;
    for (const target of allPlayers) {
      if (target.finished) continue;
      const isSelf = target.idx === cpu.idx;
      const actions = getCardActionsForTarget(card.id, cpu, target, isSelf, chaos, derivMaxDist);
      for (const act of actions) {
        if (!act.legal || !act.nextVal) continue;
        if (!isSelf && isZero(act.nextVal)) continue;
        const s = scoreCpuAction(cpu, card, target, act, curCpuDist, cpuHasDeriv, minOppDist);
        if (s > bestMoveScore) bestMoveScore = s;
      }
    }

    let keepBonus = 5;
    if (card.id === 'deriv') keepBonus = 1000;
    else if (card.id === 'nabla') keepBonus = 950;
    else if (card.id === 'swap') keepBonus = 35;
    else if (card.id === 'block' || card.id === 'cap2') keepBonus = 22;
    else if (
      card.id === 'lim' ||
      card.id === 'floor' ||
      card.id === 'sqrt' ||
      card.id === 'cbrt' ||
      card.id === 'abs' ||
      card.id === 'div2' ||
      card.id === 'zero'
    ) {
      keepBonus = 14;
    } else if (
      card.id === 'integ' ||
      card.id === 'delta' ||
      card.id === 'ln' ||
      card.id === 'sin' ||
      card.id === 'cos' ||
      card.id === 'fact' ||
      card.id === 'i'
    ) {
      keepBonus = 9;
    } else if (card.id === 'r2' || card.id === 'e' || card.id === 'pi') {
      keepBonus = 8;
    } else if (card.id === 'sigma' && getHandIntSum(cpu.hand) === 0) {
      keepBonus = -15;
    } else if (CARD_META[card.id]?.type === 'chaos') {
      keepBonus = 13;
    } else if (card.id === 'exp2' || card.id === 'mul2' || card.id === 'sq' || card.id === 'cube') {
      keepBonus = 4;
    }

    return {
      uid: card.uid,
      keepScore: bestMoveScore + keepBonus,
      index,
    };
  });

  keepScored.sort((a, b) => a.keepScore - b.keepScore || a.index - b.index);
  return keepScored[0].uid;
}

export function chooseCpuMove(
  cpu: PlayerState,
  allPlayers: PlayerState[],
  cpuDiff: CpuDifficulty = 'normal',
  chaos = false,
  derivMaxDist = DERIV_MAX_DIST
): CpuDecision {
  const candidates = collectScoredCandidates(cpu, allPlayers, chaos, derivMaxDist);

  if (cpuDiff === 'hard') {
    for (const cand of candidates) {
      const isSelfMove = cand.targetIdx === cpu.idx;
      if (isSelfMove && cand.action.nextVal && isZero(cand.action.nextVal)) {
        continue;
      }

      const remainingHand = cpu.hand.filter((c) => c.uid !== cand.cardUid);
      // Build simulated public board state without ever inspecting opponents' hands
      const simPlayers: PlayerState[] = allPlayers.map((p) => ({
        idx: p.idx,
        name: p.name,
        isCPU: p.isCPU,
        value: p.value,
        integralActive: p.integralActive,
        limitActive: Boolean(p.limitActive),
        deltaActive: Boolean(p.deltaActive),
        skipNextTurn: Boolean(p.skipNextTurn),
        handCapActive: Boolean(p.handCapActive),
        hand: p.idx === cpu.idx ? remainingHand : [],
        finished: p.finished,
        finishOrder: p.finishOrder,
      }));

      const simCpu = simPlayers.find((p) => p.idx === cpu.idx)!;
      const simTarget = simPlayers.find((p) => p.idx === cand.targetIdx)!;

      if (cand.action.isSwapTargets) {
        const cpuVal = simCpu.value;
        const cpuInteg = simCpu.integralActive;
        const cpuLimit = Boolean(simCpu.limitActive);
        const cpuDelta = Boolean(simCpu.deltaActive);

        simCpu.value = simTarget.value;
        simCpu.integralActive = simTarget.integralActive;
        simCpu.limitActive = Boolean(simTarget.limitActive);
        simCpu.deltaActive = Boolean(simTarget.deltaActive);

        simTarget.value = cpuVal;
        simTarget.integralActive = cpuInteg;
        simTarget.limitActive = cpuLimit;
        simTarget.deltaActive = cpuDelta;
      } else if (cand.action.nextVal) {
        simTarget.value = cand.action.nextVal;
        simTarget.integralActive = cand.action.nextInteg ?? simTarget.integralActive;
        simTarget.limitActive = cand.action.nextLimit ?? Boolean(simTarget.limitActive);
        simTarget.deltaActive = cand.action.nextDelta ?? Boolean(simTarget.deltaActive);
        if (cand.action.nextSkipTurn !== undefined) {
          simTarget.skipNextTurn = cand.action.nextSkipTurn;
        }
        if (cand.action.nextHandCap !== undefined) {
          simTarget.handCapActive = cand.action.nextHandCap;
        }
      }

      const followUps = collectScoredCandidates(simCpu, simPlayers, chaos, derivMaxDist);
      followUps.sort((a, b) => b.score - a.score);
      const bestFollowUp = followUps.length > 0 ? followUps[0].score : 0;

      cand.score += Math.max(-25, Math.min(bestFollowUp, 200)) * 0.65;
      if (bestFollowUp >= 9000) {
        cand.score += 450;
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  if (candidates.length === 0 || candidates[0].score < -15) {
    return {
      kind: 'discard',
      cardUid: pickLeastUsefulDiscardCardUid(cpu, allPlayers, chaos, derivMaxDist),
    };
  }

  if (cpuDiff === 'easy') {
    const topThree = candidates.filter((c) => c.score >= -15).slice(0, 3);
    const chosen = topThree[Math.floor(Math.random() * topThree.length)] ?? candidates[0];
    return {
      kind: 'play',
      cardUid: chosen.cardUid,
      targetIdx: chosen.targetIdx,
      action: chosen.action,
    };
  }

  const best = candidates[0];
  return { kind: 'play', cardUid: best.cardUid, targetIdx: best.targetIdx, action: best.action };
}

export interface ChaosOverflowResult {
  players: PlayerState[];
  drawPile: CardInstance[];
  discardPile: CardInstance[];
  logs: string[];
}

/**
 * Applies a single card's effect to EVERY active (unfinished) player.
 * Used both by the 6-card hand overflow rule and the Chaos Draw (◈) world event.
 */
export function applyGlobalCardEffect(
  card: CardInstance,
  playersIn: PlayerState[],
  drawPileIn: CardInstance[],
  discardPileIn: CardInstance[],
  rng: Rng,
  fallbackSigmaHand?: CardInstance[],
  allowWildStorm = true
): ChaosOverflowResult {
  let players: PlayerState[] = playersIn.map((p) => ({
    ...p,
    hand: [...p.hand],
    sealedCards: [...(p.sealedCards ?? [])],
  }));
  let drawPile = [...drawPileIn];
  let discardPile = [...discardPileIn];
  const logs: string[] = [];

  const alive = players.filter((p) => !p.finished);
  if (alive.length === 0) {
    return { players, drawPile, discardPile, logs };
  }

  if (card.id === 'hole' || card.id === 'storm') {
    const evKind: ChaosEventKind =
      card.id === 'hole'
        ? 'horizon'
        : resolveChaosTrigger('random', rng, allowWildStorm ? null : 'wild_draw');
    const evRes = runChaosEvent(evKind, players, drawPile, discardPile, rng);
    return {
      players: evRes.players,
      drawPile: evRes.drawPile,
      discardPile: evRes.discardPile,
      logs: [evRes.log],
    };
  }

  if (card.id === 'nuke') {
    for (const ap of alive) {
      const pl = players[ap.idx];
      if (pl.sealedCards && pl.sealedCards.length > 0) {
        discardPile.push(...pl.sealedCards);
      }
      let curHand = [...pl.hand];
      if (curHand.length > 1) {
        const keepSet = new Set(pickRandomIndices(curHand.length, 1, rng));
        const kept: CardInstance[] = [];
        curHand.forEach((c, idx) => {
          if (keepSet.has(idx)) kept.push(c);
          else discardPile.push(c);
        });
        curHand = kept;
      }
      players[ap.idx] = {
        ...pl,
        hand: curHand,
        sealedCards: [],
        handCapActive: false,
      };
    }
    return { players, drawPile, discardPile, logs };
  }

  if (card.id === 'swap') {
    if (alive.length >= 2) {
      const snap = alive.map((p) => ({
        value: p.value,
        integralActive: p.integralActive,
        limitActive: Boolean(p.limitActive),
        deltaActive: Boolean(p.deltaActive),
        hand: [...p.hand],
        sealedCards: [...(p.sealedCards ?? [])],
        handCapActive: Boolean(p.handCapActive),
      }));
      alive.forEach((p, k) => {
        const inc = snap[(k - 1 + alive.length) % alive.length];
        players[p.idx] = {
          ...players[p.idx],
          value: inc.value,
          integralActive: inc.integralActive,
          limitActive: inc.limitActive,
          deltaActive: inc.deltaActive,
          hand: inc.hand,
          sealedCards: inc.sealedCards,
          handCapActive: inc.handCapActive,
        };
      });
    }
    return { players, drawPile, discardPile, logs };
  }

  if (card.id === 'thief') {
    if (alive.length >= 2) {
      const stolenQueue: Array<CardInstance | null> = alive.map((p) => {
        const cur = players[p.idx];
        if (cur.hand.length <= 1) return null;
        const [idx] = pickRandomIndices(cur.hand.length, 1, rng);
        const nextH = [...cur.hand];
        const [stolen] = nextH.splice(idx, 1);
        players[p.idx] = { ...cur, hand: nextH };
        return stolen;
      });
      alive.forEach((p, k) => {
        const gift = stolenQueue[(k - 1 + alive.length) % alive.length];
        if (gift) {
          players[p.idx] = {
            ...players[p.idx],
            hand: [...players[p.idx].hand, gift],
          };
        }
      });
    }
    return { players, drawPile, discardPile, logs };
  }

  if (card.id === 'double') {
    for (const ap of alive) {
      players[ap.idx] = { ...players[ap.idx], doubleTurnNext: true };
    }
    return { players, drawPile, discardPile, logs };
  }

  if (card.id === 'block') {
    for (const ap of alive) {
      players[ap.idx] = { ...players[ap.idx], skipNextTurn: true };
    }
    return { players, drawPile, discardPile, logs };
  }

  if (card.id === 'cap2') {
    for (const ap of alive) {
      const cur = players[ap.idx];
      if (!cur.handCapActive && cur.hand.length > 2) {
        const keepSet = new Set(pickRandomIndices(cur.hand.length, 2, rng));
        const kept: CardInstance[] = [];
        const sealed: CardInstance[] = [...(cur.sealedCards ?? [])];
        cur.hand.forEach((c, idx) => {
          if (keepSet.has(idx)) kept.push(c);
          else sealed.push(c);
        });
        players[ap.idx] = {
          ...cur,
          hand: kept,
          sealedCards: sealed,
          handCapActive: true,
        };
      }
    }
    return { players, drawPile, discardPile, logs };
  }

  if (card.id === 'morph') {
    for (const ap of alive) {
      const cur = players[ap.idx];
      if (cur.hand.length === 0) continue;
      const needed = cur.hand.length;
      const oldCards = [...cur.hand];
      const first = pullCardsFromPiles(drawPile, discardPile, needed, rng);
      drawPile = first.drawPile;
      discardPile = [...first.discardPile, ...oldCards];
      const morphed = [...first.drawn];
      if (morphed.length < needed) {
        const second = pullCardsFromPiles(drawPile, discardPile, needed - morphed.length, rng);
        drawPile = second.drawPile;
        discardPile = second.discardPile;
        morphed.push(...second.drawn);
      }
      players[ap.idx] = { ...cur, hand: morphed };
    }
    return { players, drawPile, discardPile, logs };
  }

  if (card.id === 'bomb') {
    for (const ap of alive) {
      const cur = players[ap.idx];
      const { re } = evalParts(cur.value);
      const dir = re >= 0 ? 1 : -1;
      const pushed = addVal(cur.value, valFromInt(CHAOS_BOMB_PUSH * dir));
      let curHand = [...cur.hand];
      const loss = Math.min(2, Math.max(0, curHand.length - 1));
      if (loss > 0) {
        const dropSet = new Set(pickRandomIndices(curHand.length, loss, rng));
        const kept: CardInstance[] = [];
        curHand.forEach((c, idx) => {
          if (dropSet.has(idx)) discardPile.push(c);
          else kept.push(c);
        });
        curHand = kept;
      }
      players[ap.idx] = {
        ...cur,
        value: checkSafePoly(pushed) ? pushed : cur.value,
        hand: curHand,
      };
    }
    return { players, drawPile, discardPile, logs };
  }

  if (card.id === 'plague') {
    for (const ap of alive) {
      const cur = players[ap.idx];
      const nextVal = cur.integralActive ? cur.value : addVal(cur.value, valConst('e'));
      players[ap.idx] = {
        ...cur,
        value: checkSafePoly(nextVal) ? nextVal : cur.value,
        integralActive: true,
        deltaActive: true,
      };
    }
    return { players, drawPile, discardPile, logs };
  }

  if (card.id === 'pact') {
    for (const ap of alive) {
      const cur = players[ap.idx];
      const halved = halveValRounded(cur.value);
      let curHand = [...cur.hand];
      const loss = Math.min(2, curHand.length);
      if (loss > 0) {
        const dropSet = new Set(pickRandomIndices(curHand.length, loss, rng));
        const kept: CardInstance[] = [];
        curHand.forEach((c, idx) => {
          if (dropSet.has(idx)) discardPile.push(c);
          else kept.push(c);
        });
        curHand = kept;
      }
      players[ap.idx] = {
        ...cur,
        value: checkSafePoly(halved) && !isZero(halved) ? halved : cur.value,
        hand: curHand,
      };
    }
    return { players, drawPile, discardPile, logs };
  }

  if (card.id === 'die') {
    for (const ap of alive) {
      const cur = players[ap.idx];
      const rolled = rollNonZeroInt(rng, CHAOS_ROLL_MAX);
      players[ap.idx] = {
        ...cur,
        value: valFromInt(rolled),
      };
    }
    return { players, drawPile, discardPile, logs };
  }

  const sigmaFallback =
    fallbackSigmaHand && getHandIntSum(fallbackSigmaHand) > 0
      ? fallbackSigmaHand
      : alive.find((p) => getHandIntSum(p.hand) > 0)?.hand ?? alive[0].hand;

  for (const ap of alive) {
    const cur = players[ap.idx];
    const syntheticActor: PlayerState = {
      ...cur,
      hand:
        card.id === 'sigma' && getHandIntSum(cur.hand) === 0
          ? sigmaFallback
          : cur.hand,
    };
    const options = getCardActionsForTarget(card.id, syntheticActor, cur, true).filter(
      (opt) => opt.legal && opt.nextVal
    );
    if (options.length === 0) continue;
    const chosen = options[Math.floor(rng() * options.length)];
    if (!chosen.nextVal) continue;
    players[ap.idx] = {
      ...cur,
      value: chosen.nextVal,
      integralActive: chosen.nextInteg ?? cur.integralActive,
      limitActive: chosen.nextLimit ?? Boolean(cur.limitActive),
      deltaActive: chosen.nextDelta ?? Boolean(cur.deltaActive),
    };
  }

  return { players, drawPile, discardPile, logs };
}

export interface RunChaosEventResult {
  players: PlayerState[];
  drawPile: CardInstance[];
  discardPile: CardInstance[];
  log: string;
  detail?: string;
}

export function runChaosEvent(
  kind: ChaosEventKind,
  playersIn: PlayerState[],
  drawPileIn: CardInstance[],
  discardPileIn: CardInstance[],
  rng: Rng
): RunChaosEventResult {
  if (kind !== 'wild_draw') {
    const res: ChaosEventResult = applyChaosEvent(kind, playersIn, drawPileIn, rng);
    return {
      players: res.players,
      drawPile: res.drawPile,
      discardPile:
        res.discarded.length > 0 ? [...discardPileIn, ...res.discarded] : [...discardPileIn],
      log: res.log,
      detail: res.detail,
    };
  }

  const meta = CHAOS_EVENTS.wild_draw;
  const drawPile = [...drawPileIn];
  let discardPile = [...discardPileIn];
  if (drawPile.length === 0) {
    return {
      players: playersIn.map((p) => ({ ...p })),
      drawPile,
      discardPile,
      log: `${meta.sym} CHAOS EVENT — ${meta.name}! The draw pile was empty.`,
      detail: 'The draw pile was empty',
    };
  }

  const pickIdx = Math.floor(rng() * drawPile.length);
  const [drawnCard] = drawPile.splice(pickIdx, 1);
  discardPile.push(drawnCard);
  const cMeta = CARD_META[drawnCard.id];
  const cardLabel = cMeta ? `${cMeta.sym} (${cMeta.name})` : drawnCard.id;

  const applied = applyGlobalCardEffect(
    drawnCard,
    playersIn,
    drawPile,
    discardPile,
    rng,
    undefined,
    false
  );
  const extra = applied.logs.length > 0 ? ` ${applied.logs.join(' ')}` : '';
  return {
    players: applied.players,
    drawPile: applied.drawPile,
    discardPile: applied.discardPile,
    log: `${meta.sym} CHAOS EVENT — ${meta.name}! Drew ${cardLabel} from the draw pile and applied it to EVERY player!${extra}`,
    detail: `Drew ${cardLabel}${extra ? ` · ${applied.logs.join(' ')}` : ''}`,
  };
}

/**
 * In Chaos Mode, hands are capped at 6 cards (CHAOS_HAND_LIMIT).
 * Any excess cards beyond 6 are drawn/removed and their effects apply to EVERY active player.
 */
export function resolveChaosHandOverflow(
  playersIn: PlayerState[],
  drawPileIn: CardInstance[],
  discardPileIn: CardInstance[],
  rng: Rng
): ChaosOverflowResult {
  let players: PlayerState[] = playersIn.map((p) => ({
    ...p,
    hand: [...p.hand],
    sealedCards: [...(p.sealedCards ?? [])],
  }));
  let drawPile = [...drawPileIn];
  let discardPile = [...discardPileIn];
  const logs: string[] = [];

  for (let pass = 0; pass < 4; pass++) {
    let anyOverflow = false;
    for (let ownerIdx = 0; ownerIdx < players.length; ownerIdx++) {
      const owner = players[ownerIdx];
      if (owner.finished || owner.hand.length <= CHAOS_HAND_LIMIT) continue;
      anyOverflow = true;

      const excessCards = owner.hand.slice(CHAOS_HAND_LIMIT);
      players[ownerIdx] = {
        ...owner,
        hand: owner.hand.slice(0, CHAOS_HAND_LIMIT),
      };

      for (const excessCard of excessCards) {
        discardPile.push(excessCard);
        const meta = CARD_META[excessCard.id];
        const cardLabel = meta ? `${meta.sym} (${meta.name})` : excessCard.id;
        logs.push(
          `💥 6-card limit! ${owner.name}'s excess ${cardLabel} triggers on EVERY player!`
        );

        const applied = applyGlobalCardEffect(
          excessCard,
          players,
          drawPile,
          discardPile,
          rng,
          owner.hand
        );
        players = applied.players;
        drawPile = applied.drawPile;
        discardPile = applied.discardPile;
        if (applied.logs.length > 0) logs.push(...applied.logs);
      }
    }
    if (!anyOverflow) break;
  }

  for (let i = 0; i < players.length; i++) {
    const owner = players[i];
    if (!owner.finished && owner.hand.length > CHAOS_HAND_LIMIT) {
      const clamped = enforceMaxActiveHand(owner.hand, discardPile, CHAOS_HAND_LIMIT);
      players[i] = { ...owner, hand: clamped.hand };
      discardPile = clamped.discardPile;
    }
  }

  return { players, drawPile, discardPile, logs };
}

