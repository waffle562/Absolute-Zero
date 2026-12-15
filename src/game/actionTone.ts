import { ActionOption } from './cards';
import { distanceToZero, hasImaginary, hasIrrational, isZero, MathValue } from './mathEngine';

export type ActionTone = 'best' | 'good' | 'neutral' | 'bad' | 'worst' | 'blocked';

export interface ActionToneResult {
  tone: ActionTone;
  className: string;
  hint: string;
}

const TONE_CLASSES: Record<ActionTone, string> = {
  best: 'bg-emerald-600/95 border-emerald-300 text-white hover:bg-emerald-500 shadow-[0_0_14px_rgba(16,185,129,0.32)]',
  good: 'bg-teal-700/90 border-teal-300/75 text-white hover:bg-teal-600',
  neutral: 'bg-amber-700/85 border-amber-300/70 text-amber-50 hover:bg-amber-600',
  bad: 'bg-orange-800/90 border-orange-400/75 text-orange-50 hover:bg-orange-700',
  worst: 'bg-red-800/95 border-red-400/80 text-white hover:bg-red-700 shadow-[0_0_12px_rgba(239,68,68,0.28)]',
  blocked: 'bg-white/10 border-white/15 text-slate-300 hover:bg-white/15',
};

function scoreAction(
  act: ActionOption,
  targetValue: MathValue,
  targetIntegralActive: boolean,
  isSelfTarget: boolean,
  targetLimitActive = false,
  targetDeltaActive = false,
  actorValue?: MathValue
): number {
  if (!act.legal || !act.nextVal) return Number.NEGATIVE_INFINITY;

  if (act.isSwapTargets) {
    if (!actorValue) return 0;
    const actorDist = distanceToZero(actorValue);
    const oppDist = distanceToZero(targetValue);
    return actorDist - oppDist;
  }

  if (act.nextSkipTurn) {
    return isSelfTarget ? -5 : 3.5;
  }

  if (act.nextHandCap) {
    return isSelfTarget ? -5 : 3.0;
  }

  if (act.nextDoubleTurn) {
    return isSelfTarget ? 4.0 : -5;
  }

  if (act.morphHand) {
    return isSelfTarget ? 1.0 : 3.0;
  }

  if (act.reduceAllHandsTo !== undefined) {
    return 2.5;
  }

  const hitsZero = isZero(act.nextVal);
  if (hitsZero) {
    return isSelfTarget ? 1_000_000 : -1_000_000;
  }

  const curDist = distanceToZero(targetValue);
  const nextDist = distanceToZero(act.nextVal);
  const deltaDist = nextDist - curDist;

  // For self: shrinking distance to 0 is positive; growing distance is negative.
  // For opponent: pushing opponent farther from 0 is positive; helping them closer is negative.
  let score = isSelfTarget ? -deltaDist : deltaDist;

  const losesCurse = targetIntegralActive && act.nextInteg === false;
  if (losesCurse) {
    // Clearing ∫ unblocks d/dx -> 0 and strips irrationals: good on self, bad on opponents.
    score += isSelfTarget ? 2.5 : -3.5;
  }

  const gainsCurse = !targetIntegralActive && act.nextInteg === true;
  if (gainsCurse) {
    // Applying ∫ curse blocks d/dx -> 0: hurts self, traps opponents.
    score += isSelfTarget ? -2.0 : 2.0;
  }

  const losesLimit = targetLimitActive && act.nextLimit === false;
  if (losesLimit) {
    score += isSelfTarget ? -0.5 : 1.0;
  }

  const gainsLimit = !targetLimitActive && act.nextLimit === true;
  if (gainsLimit) {
    score += isSelfTarget ? 1.5 : -0.5;
  }

  const gainsDelta = !targetDeltaActive && act.nextDelta === true;
  if (gainsDelta) {
    score += isSelfTarget ? 1.0 : 0;
  }

  const gainsImaginary = !hasImaginary(targetValue) && hasImaginary(act.nextVal);
  const losesImaginary = hasImaginary(targetValue) && !hasImaginary(act.nextVal);
  if (gainsImaginary) {
    score += isSelfTarget ? -0.4 : 0.4;
  } else if (losesImaginary) {
    score += isSelfTarget ? 0.4 : -0.4;
  }

  const gainsIrrational = !hasIrrational(targetValue) && hasIrrational(act.nextVal);
  const losesIrrational = hasIrrational(targetValue) && !hasIrrational(act.nextVal);
  if (gainsIrrational) {
    score += isSelfTarget ? -0.25 : 0.25;
  } else if (losesIrrational) {
    score += isSelfTarget ? 0.25 : -0.25;
  }

  return score;
}

export function getActionTones(
  actions: ActionOption[],
  targetValue: MathValue,
  targetIntegralActive: boolean,
  isSelfTarget: boolean,
  targetLimitActive = false,
  targetDeltaActive = false,
  actorValue?: MathValue
): ActionToneResult[] {
  const scores = actions.map((act) =>
    scoreAction(
      act,
      targetValue,
      targetIntegralActive,
      isSelfTarget,
      targetLimitActive,
      targetDeltaActive,
      actorValue
    )
  );

  const legalScores = scores.filter((s) => Number.isFinite(s));
  const maxLegal = legalScores.length > 0 ? Math.max(...legalScores) : 0;
  const minLegal = legalScores.length > 0 ? Math.min(...legalScores) : 0;

  return actions.map((act, idx) => {
    if (!act.legal || !act.nextVal) {
      return {
        tone: 'blocked',
        className: TONE_CLASSES.blocked,
        hint: act.reason || 'Illegal play',
      };
    }

    const score = scores[idx];
    const eps = 1e-6;

    if (act.isSwapTargets) {
      if (score > eps) {
        return {
          tone: 'best',
          className: TONE_CLASSES.best,
          hint: act.isSwapHands
            ? 'Good — swaps your target & hand for one closer to 0'
            : 'Good — swaps your target for one closer to 0',
        };
      }
      if (score < -eps) {
        return {
          tone: 'worst',
          className: TONE_CLASSES.worst,
          hint: act.isSwapHands
            ? 'Bad — gives away a target closer to 0 (and swaps hands)'
            : 'Bad — gives away a target closer to 0',
        };
      }
      return {
        tone: 'neutral',
        className: TONE_CLASSES.neutral,
        hint: act.isSwapHands
          ? 'Swaps targets & hands of equal distance from 0'
          : 'Swaps targets of equal distance from 0',
      };
    }

    if (act.nextSkipTurn) {
      return {
        tone: 'best',
        className: TONE_CLASSES.best,
        hint: "Blocks this opponent's next turn",
      };
    }

    if (act.nextHandCap) {
      return {
        tone: 'best',
        className: TONE_CLASSES.best,
        hint: 'Reduces this opponent to 2 cards until their next turn',
      };
    }

    if (act.nextDoubleTurn) {
      return {
        tone: 'best',
        className: TONE_CLASSES.best,
        hint: 'Enables playing 2 cards on your next turn',
      };
    }

    if (act.morphHand) {
      return {
        tone: isSelfTarget ? 'good' : 'best',
        className: isSelfTarget ? TONE_CLASSES.good : TONE_CLASSES.best,
        hint: isSelfTarget
          ? 'Replaces every card in your hand'
          : 'Replaces every card in this opponent’s hand',
      };
    }

    if (act.reduceAllHandsTo !== undefined) {
      return {
        tone: 'best',
        className: TONE_CLASSES.best,
        hint: 'Reduces every active player’s hand to 1 card',
      };
    }

    const hitsZero = isZero(act.nextVal);
    const losesCurse = targetIntegralActive && act.nextInteg === false;

    if (hitsZero) {
      const tone: ActionTone = isSelfTarget ? 'best' : 'worst';
      return {
        tone,
        className: TONE_CLASSES[tone],
        hint: isSelfTarget
          ? 'Reaches exact 0 — makes you safe!'
          : 'Reaches exact 0 — makes this opponent safe!',
      };
    }

    if (Math.abs(score) <= eps) {
      return {
        tone: 'neutral',
        className: TONE_CLASSES.neutral,
        hint: 'Same distance from 0',
      };
    }

    const gainsImaginary = !hasImaginary(targetValue) && hasImaginary(act.nextVal);
    const losesImaginary = hasImaginary(targetValue) && !hasImaginary(act.nextVal);
    const losesIrrational = hasIrrational(targetValue) && !hasIrrational(act.nextVal);
    const sameDist = Math.abs(distanceToZero(act.nextVal) - distanceToZero(targetValue)) <= eps;

    if (score > eps) {
      const isTop = score >= maxLegal - eps;
      const tone: ActionTone = isTop ? 'best' : 'good';
      return {
        tone,
        className: TONE_CLASSES[tone],
        hint: losesCurse && isSelfTarget
          ? 'Good — lifts your ∫ curse & irrationals'
          : sameDist && gainsImaginary && !isSelfTarget
          ? 'Good — forces opponent into imaginary i (blocks ln, sin, cos, ⌊x⌋, x!, 2ˣ)'
          : losesImaginary && isSelfTarget
          ? 'Good — returns your target to real numbers'
          : losesIrrational && isSelfTarget
          ? 'Good — clears irrational terms & shrinks closer to 0'
          : isSelfTarget
          ? 'Good — moves your target closer to 0'
          : 'Good — pushes opponent farther from 0',
      };
    }

    const isBottom = score <= minLegal + eps;
    const tone: ActionTone = isBottom ? 'worst' : 'bad';
    return {
      tone,
      className: TONE_CLASSES[tone],
      hint: losesCurse && !isSelfTarget
        ? 'Bad — lifts opponent’s ∫ curse & irrationals'
        : sameDist && gainsImaginary && isSelfTarget
        ? 'Caution — introduces imaginary i (blocks ln, sin, cos, ⌊x⌋, x!, 2ˣ)'
        : isSelfTarget
        ? 'Bad — moves your target farther from 0'
        : 'Bad — moves opponent closer to 0',
    };
  });
}
