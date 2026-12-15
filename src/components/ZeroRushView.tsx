import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Flame, RefreshCw, RotateCcw, SkipForward, Timer, Trophy, X } from 'lucide-react';
import { getActionTones } from '../game/actionTone';
import {
  ActionOption,
  CARD_META,
  type CardInstance,
  getCardActionsForTarget,
  type PlayerState,
} from '../game/cards';
import {
  distanceToZero,
  formatApprox,
  formatValue,
  isZero,
  type MathValue,
} from '../game/mathEngine';
import { playDuelCardFx, playErrorBuzz, playTone, playWinFanfare, speakCardAction } from '../game/soundFx';
import {
  buildRushDeck,
  generateRushTarget,
  loadZeroRushBest,
  saveZeroRushBest,
  type ZeroRushBest,
} from '../game/zeroRush';
import {
  CardActivationOverlay,
  CardPlayEvent,
  DuelCard,
  FxSpeed,
  getHandGridClass,
  TargetImpactBadge,
} from './CardPlayEffects';

interface ZeroRushViewProps {
  soundEnabled: boolean;
  voiceEnabled: boolean;
  fxSpeed?: FxSpeed;
  onBack: () => void;
  onBestUpdated?: (best: ZeroRushBest) => void;
}

const START_TIME_SEC = 60;
const STAGE_CLEAR_BONUS_SEC = 12;
const REROLL_PENALTY_SEC = 5;
const SKIP_PENALTY_SEC = 8;
const MAX_HAND_SIZE = 5;

export default function ZeroRushView({
  soundEnabled,
  voiceEnabled,
  fxSpeed = 'fast',
  onBack,
  onBestUpdated,
}: ZeroRushViewProps) {
  const initialDeck = useRef(buildRushDeck(1));
  const nextUidRef = useRef(initialDeck.current.nextUid);
  const [drawPile, setDrawPile] = useState<CardInstance[]>(() => initialDeck.current.cards.slice(5));
  const [hand, setHand] = useState<CardInstance[]>(() => initialDeck.current.cards.slice(0, 5));

  const initialTarget = useRef(generateRushTarget(1));
  const [stage, setStage] = useState(1);
  const [stageLabel, setStageLabel] = useState(initialTarget.current.label);
  const [value, setValue] = useState<MathValue>(initialTarget.current.value);
  const [integralActive, setIntegralActive] = useState(false);
  const [limitActive, setLimitActive] = useState(false);
  const [deltaActive, setDeltaActive] = useState(false);

  const [score, setScore] = useState(0);
  const [clears, setClears] = useState(0);
  const [cardsPlayedThisStage, setCardsPlayedThisStage] = useState(0);
  const [timeLeft, setTimeLeft] = useState(START_TIME_SEC);
  const [gameOver, setGameOver] = useState(false);
  const [stagePaused, setStagePaused] = useState(false);

  const [selectedCardUid, setSelectedCardUid] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [best, setBest] = useState<ZeroRushBest | null>(() => loadZeroRushBest());
  const [activeFx, setActiveFx] = useState<CardPlayEvent | null>(null);
  const fxUidRef = useRef(0);
  const fxTimerRef = useRef<number | null>(null);
  const advanceTimerRef = useRef<number | null>(null);
  const fxDurationMs = fxSpeed === 'off' ? 0 : fxSpeed === 'fast' ? 950 : 1400;

  useEffect(() => {
    return () => {
      if (fxTimerRef.current !== null) window.clearTimeout(fxTimerRef.current);
      if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current);
    };
  }, []);

  // Countdown timer
  useEffect(() => {
    if (gameOver || stagePaused) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setGameOver(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [gameOver, stagePaused]);

  // Save best score whenever run ends or score climbs
  useEffect(() => {
    if (!gameOver && score === 0) return;
    const updated = saveZeroRushBest(score, stage);
    setBest(updated);
    onBestUpdated?.(updated);
  }, [gameOver, score, stage, onBestUpdated]);

  const dismissActiveFx = () => {
    if (fxTimerRef.current !== null) {
      window.clearTimeout(fxTimerRef.current);
      fxTimerRef.current = null;
    }
    setActiveFx(null);
  };

  const handleSelectCardUid = useCallback(
    (uid: number) => {
      playTone(soundEnabled, 520, 0.06, 'triangle', 0.05);
      setToast(null);
      setSelectedCardUid((prev) => (prev === uid ? null : uid));
    },
    [soundEnabled]
  );

  const pullCards = useCallback(
    (count: number, currentPile: CardInstance[]): { drawn: CardInstance[]; nextPile: CardInstance[] } => {
      let pile = [...currentPile];
      const drawn: CardInstance[] = [];
      for (let i = 0; i < count; i++) {
        if (pile.length === 0) {
          const rebuilt = buildRushDeck(nextUidRef.current);
          nextUidRef.current = rebuilt.nextUid;
          pile = rebuilt.cards;
        }
        const c = pile.pop();
        if (c) drawn.push(c);
      }
      return { drawn, nextPile: pile };
    },
    []
  );

  const handleRestart = () => {
    if (fxTimerRef.current !== null) window.clearTimeout(fxTimerRef.current);
    if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current);
    const freshDeck = buildRushDeck(nextUidRef.current);
    nextUidRef.current = freshDeck.nextUid;
    const freshTarget = generateRushTarget(1);

    setHand(freshDeck.cards.slice(0, 5));
    setDrawPile(freshDeck.cards.slice(5));
    setStage(1);
    setStageLabel(freshTarget.label);
    setValue(freshTarget.value);
    setIntegralActive(false);
    setLimitActive(false);
    setDeltaActive(false);
    setScore(0);
    setClears(0);
    setCardsPlayedThisStage(0);
    setTimeLeft(START_TIME_SEC);
    setGameOver(false);
    setStagePaused(false);
    setSelectedCardUid(null);
    setToast(null);
    setActiveFx(null);
  };

  const handleRerollHand = () => {
    if (gameOver || stagePaused || timeLeft <= REROLL_PENALTY_SEC) return;
    playTone(soundEnabled, 360, 0.09, 'triangle', 0.06);
    const { drawn, nextPile } = pullCards(5, drawPile);
    setHand(drawn);
    setDrawPile(nextPile);
    setSelectedCardUid(null);
    setTimeLeft((t) => Math.max(1, t - REROLL_PENALTY_SEC));
    setToast(`Hand rerolled (-${REROLL_PENALTY_SEC}s)`);
  };

  const handleSkipTarget = () => {
    if (gameOver || stagePaused || timeLeft <= SKIP_PENALTY_SEC) return;
    playTone(soundEnabled, 310, 0.1, 'sawtooth', 0.04);
    const nextTarget = generateRushTarget(stage);
    setValue(nextTarget.value);
    setStageLabel(nextTarget.label);
    setIntegralActive(false);
    setLimitActive(false);
    setDeltaActive(false);
    setCardsPlayedThisStage(0);
    setSelectedCardUid(null);
    setTimeLeft((t) => Math.max(1, t - SKIP_PENALTY_SEC));
    setToast(`Skipped to a new target (-${SKIP_PENALTY_SEC}s)`);
  };

  const selectedCard =
    selectedCardUid !== null ? hand.find((c) => c.uid === selectedCardUid) ?? null : null;

  const simPlayer: PlayerState = {
    idx: 0,
    name: 'You',
    isCPU: false,
    value,
    integralActive,
    limitActive,
    deltaActive,
    hand,
    finished: gameOver,
    finishOrder: null,
  };

  const actions: ActionOption[] =
    !gameOver && !stagePaused && selectedCard
      ? getCardActionsForTarget(selectedCard.id, simPlayer, simPlayer, true)
      : [];
  const actionTones = getActionTones(
    actions,
    value,
    integralActive,
    true,
    limitActive,
    deltaActive,
    value
  );

  const handleApplyAction = (act: ActionOption) => {
    if (gameOver || stagePaused || !selectedCard) return;
    if (!act.legal || !act.nextVal) {
      playErrorBuzz(soundEnabled);
      setToast(act.reason || 'Illegal play.');
      return;
    }

    const beforeStr = formatValue(value);
    const afterStr = formatValue(act.nextVal);
    const nextInt = act.nextInteg ?? integralActive;
    const nextLim = act.nextLimit ?? limitActive;
    const nextDel = act.nextDelta ?? deltaActive;
    const meta = CARD_META[selectedCard.id];
    const hitZero = isZero(act.nextVal);

    const remainingAfterPlay = hand.filter((c) => c.uid !== selectedCard.uid);
    let nextHand = remainingAfterPlay;
    let nextPile = drawPile;

    if (!hitZero) {
      // Draw 1 replacement card (or refill to 4 if hand ran dry)
      const drawNeeded = remainingAfterPlay.length === 0 ? 4 : remainingAfterPlay.length < MAX_HAND_SIZE ? 1 : 0;
      if (drawNeeded > 0) {
        const res = pullCards(drawNeeded, nextPile);
        nextHand = [...remainingAfterPlay, ...res.drawn];
        nextPile = res.nextPile;
      }
    }

    setHand(nextHand);
    setDrawPile(nextPile);
    setValue(act.nextVal);
    setIntegralActive(nextInt);
    setLimitActive(nextLim);
    setDeltaActive(nextDel);
    setSelectedCardUid(null);
    setToast(null);

    const nextPlayedCount = cardsPlayedThisStage + 1;
    setCardsPlayedThisStage(nextPlayedCount);

    playDuelCardFx(soundEnabled, {
      kind: 'play',
      cardId: selectedCard.id,
      cardType: meta?.type,
      isAttack: false,
      activatedIntegral: !integralActive && nextInt,
      canceledIntegral: integralActive && !nextInt && selectedCard.id === 'deriv',
      activatedLimit: !limitActive && nextLim,
      canceledLimit:
        limitActive && !nextLim && (selectedCard.id === 'mul2' || selectedCard.id === 'sq' || selectedCard.id === 'cube'),
      activatedDelta: !deltaActive && nextDel,
      triggeredDelta: deltaActive && !nextDel && meta?.type === 'number',
      purgedEffects: selectedCard.id === 'nabla' && (integralActive || limitActive || deltaActive),
      hitZero,
    });

    speakCardAction(voiceEnabled, {
      kind: 'play',
      cardId: selectedCard.id,
      actionDesc: act.desc,
      canceledIntegral: integralActive && !nextInt && selectedCard.id === 'deriv',
      canceledLimit: limitActive && !nextLim,
      purgedEffects: selectedCard.id === 'nabla' && (integralActive || limitActive || deltaActive),
      hitZero,
    });

    if (fxDurationMs > 0) {
      if (fxTimerRef.current !== null) window.clearTimeout(fxTimerRef.current);
      const ev: CardPlayEvent = {
        uid: ++fxUidRef.current,
        kind: 'play',
        cardId: selectedCard.id,
        actorIdx: 0,
        actorName: 'You',
        targetIdx: 0,
        targetName: 'Target',
        actionDesc: act.desc,
        beforeStr,
        afterStr,
        isAttack: false,
        activatedIntegral: !integralActive && nextInt,
        canceledIntegral: integralActive && !nextInt && selectedCard.id === 'deriv',
        activatedLimit: !limitActive && nextLim,
        canceledLimit:
          limitActive && !nextLim && (selectedCard.id === 'mul2' || selectedCard.id === 'sq' || selectedCard.id === 'cube'),
        activatedDelta: !deltaActive && nextDel,
        triggeredDelta: deltaActive && !nextDel && meta?.type === 'number',
        purgedEffects: selectedCard.id === 'nabla' && (integralActive || limitActive || deltaActive),
        hitZero,
      };
      setActiveFx(ev);
      fxTimerRef.current = window.setTimeout(() => {
        setActiveFx(null);
        fxTimerRef.current = null;
      }, fxDurationMs);
    }

    if (hitZero) {
      playWinFanfare(soundEnabled);
      const efficiencyBonus = Math.max(20, 120 - nextPlayedCount * 20);
      const stagePts = 100 * stage + efficiencyBonus;
      const nextStage = stage + 1;

      setScore((s) => s + stagePts);
      setClears((c) => c + 1);
      setTimeLeft((t) => Math.min(99, t + STAGE_CLEAR_BONUS_SEC));
      setStagePaused(true);
      setToast(`Stage ${stage} cleared! +${stagePts} pts · +${STAGE_CLEAR_BONUS_SEC}s`);

      const refillTarget = Math.min(MAX_HAND_SIZE, Math.max(5, nextHand.length + 2));
      const bonusDrawCount = Math.max(0, refillTarget - nextHand.length);
      const bonusPull = pullCards(bonusDrawCount, nextPile);
      const nextStageHand = [...nextHand, ...bonusPull.drawn];
      setHand(nextStageHand);
      setDrawPile(bonusPull.nextPile);

      if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = window.setTimeout(() => {
        advanceTimerRef.current = null;
        const upcoming = generateRushTarget(nextStage);
        setStage(nextStage);
        setStageLabel(upcoming.label);
        setValue(upcoming.value);
        setIntegralActive(false);
        setLimitActive(false);
        setDeltaActive(false);
        setCardsPlayedThisStage(0);
        setStagePaused(false);
      }, fxDurationMs > 0 ? Math.min(1100, fxDurationMs) : 450);
    }
  };

  const activeTags: string[] = [];
  if (integralActive) activeTags.push('∫ Curse (+e)');
  if (limitActive) activeTags.push('lim Shield (blocks ×2/x²/x³)');
  if (deltaActive) activeTags.push('Δ ×2 Curse (2× next number)');

  const approx = formatApprox(value);
  const dist = distanceToZero(value);

  return (
    <main className="relative z-10 flex-1 min-h-0 overflow-y-auto sm:overflow-visible w-full max-w-[920px] mx-auto px-2 sm:px-6 py-1.5 sm:py-3.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex flex-col gap-1.5 sm:gap-3">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="btn-game-play min-h-[42px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Menu</span>
          </button>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-200 truncate">
            <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">Series Sprint · Stg {stage}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 flex-wrap ml-auto">
          <div className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-slate-200">
            <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              <strong className="font-mono-num text-white">{score}</strong>
            </span>
            {best && (
              <span className="hidden sm:inline text-slate-400 font-normal">
                · Best <strong className="font-mono-num text-emerald-300">{best.bestScore}</strong>
              </span>
            )}
          </div>
          <div
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border font-mono-num text-xs sm:text-sm font-extrabold ${
              timeLeft <= 10
                ? 'bg-rose-500/20 border-rose-400/70 text-rose-200'
                : 'bg-sky-500/15 border-sky-400/50 text-sky-200'
            }`}
          >
            <Timer className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>{timeLeft}s</span>
          </div>
          <button
            type="button"
            onClick={handleRestart}
            className="btn-game-play min-h-[42px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restart</span>
          </button>
        </div>
      </div>

      {/* Cohesive Playfield (Target + Hand stay tightly paired with zero dead gap) */}
      <div className="flex flex-col gap-2 sm:gap-3 my-auto">
      {/* Target Display */}
      <section className="relative rounded-2xl arena-panel border border-white/15 p-2.5 sm:p-4 flex flex-col gap-2 sm:gap-2.5 overflow-hidden">
        <TargetImpactBadge event={activeFx} playerIdx={0} durationMs={fxDurationMs} />
        <div
          className={`flex flex-col gap-2.5 sm:gap-3 transition-opacity duration-150 ${
            activeFx ? 'opacity-0 pointer-events-none select-none' : 'opacity-100'
          }`}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h1 className="font-display text-lg sm:text-xl font-bold text-white">
                {stageLabel} · Stage {stage}
              </h1>
              <p className="text-xs text-slate-300">
                Hit exact <strong className="text-white">0</strong> for +{STAGE_CLEAR_BONUS_SEC}s &amp; bonus points!
              </p>
            </div>
            <div className="text-xs text-slate-300 text-right font-mono-num">
              <div>
                Clears: <strong className="text-emerald-300">{clears}</strong> · Moves:{' '}
                <strong className="text-white">{cardsPlayedThisStage}</strong>
              </div>
              {!isZero(value) && <div>|z| = {dist.toFixed(2)}</div>}
            </div>
          </div>

          <div className="rounded-xl bg-black/35 border border-white/10 py-2.5 sm:py-3.5 px-3 text-center">
            <div className="text-[10px] sm:text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-0.5 sm:mb-1">
              Target Number
            </div>
            <div
              className={`font-mono-num font-extrabold tracking-tight leading-none ${
                isZero(value)
                  ? 'text-3xl sm:text-5xl text-emerald-300'
                  : 'text-3xl sm:text-5xl text-white'
              }`}
            >
              {formatValue(value)}
            </div>
            {approx && (
              <div className="font-mono-num text-xs text-slate-300 mt-1">{approx}</div>
            )}
          </div>

          {activeTags.length > 0 && (
            <div className="flex flex-wrap gap-2 text-xs text-amber-200 font-semibold">
              {activeTags.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </div>
          )}

          {toast && (
            <div className="px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/50 text-amber-100 text-xs sm:text-sm font-semibold">
              {toast}
            </div>
          )}
        </div>
      </section>

      {/* Hand + Action Dock */}
      {!gameOver ? (
        <section className="rounded-2xl arena-panel border border-white/15 p-2.5 sm:p-4 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs sm:text-sm font-bold text-white">
              Hand ({hand.length}/{MAX_HAND_SIZE})
            </span>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                disabled={stagePaused || timeLeft <= REROLL_PENALTY_SEC}
                onClick={handleRerollHand}
                className="btn-game-play min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 border border-white/15 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reroll -{REROLL_PENALTY_SEC}s</span>
              </button>
              <button
                type="button"
                disabled={stagePaused || timeLeft <= SKIP_PENALTY_SEC}
                onClick={handleSkipTarget}
                className="btn-game-play min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 border border-white/15 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>Skip -{SKIP_PENALTY_SEC}s</span>
              </button>
            </div>
          </div>

          <div className={`${getHandGridClass(hand.length)} pt-1.5 sm:pt-2.5 pb-0.5`}>
            {hand.map((card) => (
              <DuelCard
                key={card.uid}
                card={card}
                selectable={!stagePaused && !gameOver}
                isSelected={card.uid === selectedCardUid}
                fluidMobile
                denseMobile={hand.length >= 4 && hand.length !== 6}
                onSelectUid={handleSelectCardUid}
              />
            ))}
          </div>

          {!stagePaused && selectedCard && (
            <div className="rounded-xl bg-black/40 border border-white/15 p-3 space-y-2 animate-panel-in">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">
                  Play {CARD_META[selectedCard.id].sym} ({CARD_META[selectedCard.id].name}):
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedCardUid(null)}
                  className="min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/10 inline-flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {actions.map((act, i) => {
                  const preview = act.legal && act.nextVal ? formatValue(act.nextVal) : 'Blocked';
                  const tone = actionTones[i];
                  return (
                    <button
                      key={i}
                      type="button"
                      title={tone.hint}
                      onClick={() => handleApplyAction(act)}
                      className={`btn-game-play min-h-[46px] flex-1 sm:flex-initial min-w-[120px] inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-sm font-bold border whitespace-nowrap ${tone.className}`}
                    >
                      <span>{act.label}</span>
                      <span className="font-mono-num text-xs opacity-90">→ {preview}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      ) : (
        <section className="rounded-2xl bg-gradient-to-br from-amber-950/60 via-slate-900/80 to-black/75 border border-amber-400/55 p-5 sm:p-6 text-center space-y-4">
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Time&apos;s Up!
            </div>
            <h2 className="font-display text-3xl font-extrabold text-white">
              Final Score: <span className="font-mono-num text-amber-300">{score}</span>
            </h2>
            <p className="text-sm text-slate-300">
              Reached <strong className="text-white">Stage {stage}</strong> · Cleared{' '}
              <strong className="text-emerald-300">{clears}</strong>{' '}
              {clears === 1 ? 'target' : 'targets'}
              {best && ` · Best Score: ${best.bestScore} (Stage ${best.bestStage})`}
            </p>
          </div>
          <div className="flex justify-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={handleRestart}
              className="btn-game-cta min-h-[46px] px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
            >
              Play Again
            </button>
            <button
              type="button"
              onClick={onBack}
              className="btn-game-play min-h-[46px] px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-semibold"
            >
              Back to Menu
            </button>
          </div>
        </section>
      )}
      </div>

      <CardActivationOverlay
        event={activeFx}
        durationMs={fxDurationMs}
        onDismiss={dismissActiveFx}
        placement="bottom"
      />
    </main>
  );
}
