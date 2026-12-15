import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Calendar, Check, Copy, Eye, EyeOff, RotateCcw, Sparkles, X } from 'lucide-react';
import { getActionTones } from '../game/actionTone';
import {
  ActionOption,
  CARD_META,
  getCardActionsForTarget,
  PlayerState,
} from '../game/cards';
import {
  getDailyZeroPuzzle,
  loadDailyZeroBest,
  saveDailyZeroBest,
} from '../game/dailyZero';
import {
  distanceToZero,
  formatApprox,
  formatValue,
  isZero,
  MathValue,
  valFromInt,
} from '../game/mathEngine';
import { playDuelCardFx, playErrorBuzz, playTone, playWinFanfare, speakCardAction } from '../game/soundFx';
import {
  CardActivationOverlay,
  CardPlayEvent,
  DuelCard,
  FxSpeed,
  getHandGridClass,
  TargetImpactBadge,
} from './CardPlayEffects';

interface DailyZeroViewProps {
  soundEnabled: boolean;
  voiceEnabled: boolean;
  fxSpeed?: FxSpeed;
  onBack: () => void;
  onBestUpdated?: (dateKey: string, bestUsed: number) => void;
}

interface DailyStepRecord {
  cardSym: string;
  cardName: string;
  desc: string;
  beforeStr: string;
  afterStr: string;
}

export default function DailyZeroView({
  soundEnabled,
  voiceEnabled,
  fxSpeed = 'fast',
  onBack,
  onBestUpdated,
}: DailyZeroViewProps) {
  const puzzle = useMemo(() => getDailyZeroPuzzle(), []);
  const [bestUsed, setBestUsed] = useState<number | null>(() => loadDailyZeroBest(puzzle.dateKey));
  const [usedUids, setUsedUids] = useState<number[]>([]);
  const [value, setValue] = useState<MathValue>(() => valFromInt(puzzle.startNumber));
  const [integralActive, setIntegralActive] = useState(false);
  const [limitActive, setLimitActive] = useState(false);
  const [deltaActive, setDeltaActive] = useState(false);
  const [selectedCardUid, setSelectedCardUid] = useState<number | null>(null);
  const [stepsLog, setStepsLog] = useState<DailyStepRecord[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showOptimal, setShowOptimal] = useState(false);
  const [activeFx, setActiveFx] = useState<CardPlayEvent | null>(null);
  const fxUidRef = useRef(0);
  const fxTimerRef = useRef<number | null>(null);
  const fxDurationMs = fxSpeed === 'off' ? 0 : fxSpeed === 'fast' ? 1200 : 1750;

  useEffect(() => {
    return () => {
      if (fxTimerRef.current !== null) window.clearTimeout(fxTimerRef.current);
    };
  }, []);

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

  const solved = isZero(value);
  const remainingCards = puzzle.cards.filter((c) => !usedUids.includes(c.uid));
  const selectedCard =
    selectedCardUid !== null ? remainingCards.find((c) => c.uid === selectedCardUid) ?? null : null;

  const simPlayer: PlayerState = {
    idx: 0,
    name: 'You',
    isCPU: false,
    value,
    integralActive,
    limitActive,
    deltaActive,
    hand: remainingCards,
    finished: solved,
    finishOrder: solved ? 1 : null,
  };

  const actions: ActionOption[] =
    !solved && selectedCard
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

  const handleReset = () => {
    playTone(soundEnabled, 420, 0.07, 'sine', 0.05);
    dismissActiveFx();
    setUsedUids([]);
    setValue(valFromInt(puzzle.startNumber));
    setIntegralActive(false);
    setLimitActive(false);
    setDeltaActive(false);
    setSelectedCardUid(null);
    setStepsLog([]);
    setToast(null);
    setCopied(false);
  };

  const handlePlayAction = (act: ActionOption) => {
    if (solved || !selectedCard) return;
    if (!act.legal || !act.nextVal) {
      playErrorBuzz(soundEnabled);
      setToast(act.reason || 'Illegal move on current value.');
      return;
    }

    const meta = CARD_META[selectedCard.id];
    const nextInteg = act.nextInteg ?? integralActive;
    const nextLimit = act.nextLimit ?? limitActive;
    const nextDelta = act.nextDelta ?? deltaActive;
    const hitZero = isZero(act.nextVal);

    const canceledIntegral = integralActive && !nextInteg && selectedCard.id === 'deriv';
    const canceledLimit = limitActive && !nextLimit && (selectedCard.id === 'mul2' || selectedCard.id === 'sq');
    const triggeredDelta = deltaActive && !nextDelta && meta?.type === 'number';
    const purgedEffects = selectedCard.id === 'nabla' && (integralActive || limitActive || deltaActive);

    playDuelCardFx(soundEnabled, {
      kind: 'play',
      cardId: selectedCard.id,
      cardType: meta?.type,
      isAttack: false,
      activatedIntegral: !integralActive && nextInteg,
      canceledIntegral,
      activatedLimit: !limitActive && nextLimit,
      canceledLimit,
      activatedDelta: !deltaActive && nextDelta,
      triggeredDelta,
      purgedEffects,
      hitZero,
    });

    speakCardAction(voiceEnabled, {
      kind: 'play',
      cardId: selectedCard.id,
      actionDesc: act.desc ?? act.label,
      canceledIntegral,
      canceledLimit,
      purgedEffects,
      triggeredDelta,
      hitZero,
    });

    const beforeStr = formatValue(value);
    const afterStr = formatValue(act.nextVal!);
    const nextUsed = [...usedUids, selectedCard.uid];
    setStepsLog((prev) => [
      ...prev,
      {
        cardSym: meta.sym,
        cardName: meta.name,
        desc: act.desc ?? act.label,
        beforeStr,
        afterStr,
      },
    ]);
    setUsedUids(nextUsed);
    setValue(act.nextVal);
    setIntegralActive(nextInteg);
    setLimitActive(nextLimit);
    setDeltaActive(nextDelta);
    setSelectedCardUid(null);
    setToast(null);

    if (fxDurationMs > 0) {
      fxUidRef.current += 1;
      setActiveFx({
        uid: fxUidRef.current,
        kind: 'play',
        cardId: selectedCard.id,
        actorIdx: 0,
        actorName: 'You',
        targetIdx: 0,
        targetName: 'Puzzle Target',
        actionDesc: act.desc ?? act.label,
        beforeStr,
        afterStr,
        isAttack: false,
        activatedIntegral: !integralActive && nextInteg,
        canceledIntegral,
        activatedLimit: !limitActive && nextLimit,
        canceledLimit,
        activatedDelta: !deltaActive && nextDelta,
        triggeredDelta,
        purgedEffects,
        hitZero,
      });
      if (fxTimerRef.current !== null) window.clearTimeout(fxTimerRef.current);
      fxTimerRef.current = window.setTimeout(() => {
        fxTimerRef.current = null;
        setActiveFx(null);
      }, fxDurationMs);
    }

    if (hitZero) {
      const updatedBest = saveDailyZeroBest(nextUsed.length, puzzle.dateKey);
      setBestUsed(updatedBest);
      onBestUpdated?.(puzzle.dateKey, updatedBest);
      playWinFanfare(soundEnabled);
    }
  };

  const handleCopyResult = async () => {
    const line = stepsLog.map((s) => s.cardSym).join(' → ');
    const summary = `| Zero | Daily ${puzzle.dateKey}\nStart: ${puzzle.startNumber} · Used ${usedUids.length} cards (Best possible: ${puzzle.optimalCards})\n${line} = 0`;
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setToast('Clipboard permission blocked in this browser.');
    }
  };

  const activeTags: string[] = [];
  if (integralActive) activeTags.push('∫ Curse (+e · blocks d/dx)');
  if (limitActive) activeTags.push('lim Shield (blocks ×2/x²)');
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
            <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">Daily Zero · {puzzle.dateKey}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap ml-auto">
          {bestUsed !== null && (
            <span className="text-xs font-semibold text-emerald-300">
              Best: <strong className="font-mono-num">{bestUsed}</strong>
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowOptimal((s) => !s)}
            className={`btn-game-play min-h-[42px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${
              showOptimal
                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                : 'bg-white/10 hover:bg-white/15 border-white/15'
            }`}
          >
            {showOptimal ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showOptimal ? 'Hide' : 'Solution'}</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="btn-game-play min-h-[42px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Cohesive Playfield (Puzzle Target + Cards stay tightly paired with zero dead gap) */}
      <div className="flex flex-col gap-2 sm:gap-3 my-auto">
      {/* Puzzle Target Card */}
      <section className="relative rounded-2xl arena-panel border border-white/15 p-2.5 sm:p-4 flex flex-col gap-2 sm:gap-2.5 overflow-hidden">
        <TargetImpactBadge event={activeFx} playerIdx={0} durationMs={fxDurationMs} />
        <div
          className={`flex flex-col gap-2 sm:gap-3 transition-opacity duration-150 ${
            activeFx ? 'opacity-0 pointer-events-none select-none' : 'opacity-100'
          }`}
        >
          <div className="flex items-center justify-between gap-2.5 flex-wrap">
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-2xl font-extrabold text-white">Daily Zero Puzzle</h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                Start at <strong className="font-mono-num text-white">{puzzle.startNumber}</strong> · reach exact{' '}
                <strong className="text-emerald-300">0</strong> in minimal cards.
              </p>
            </div>

            <div className="flex items-center gap-3 ml-auto">
              <div className="text-right">
                <div className="text-[11px] text-slate-400 font-semibold">Used</div>
                <div className="font-mono-num text-lg sm:text-2xl font-extrabold text-amber-300">
                  {usedUids.length}/{puzzle.cards.length}
                </div>
              </div>
              <div className="flex items-baseline gap-2 bg-black/40 border border-white/15 rounded-xl px-3.5 py-2">
                <span className="hidden sm:inline text-xs font-semibold text-slate-300">Value</span>
                <span className="font-display font-extrabold text-2xl sm:text-4xl text-white font-mono-num">
                  {formatValue(value)}
                </span>
                {approx && <span className="font-mono-num text-xs text-slate-300">{approx}</span>}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
            <span className={activeTags.length > 0 ? 'text-violet-200 font-semibold' : 'text-slate-400'}>
              {activeTags.length > 0 ? activeTags.join(' · ') : 'No active curses or shields'}
            </span>
            <span className="font-mono-num text-slate-300">
              {solved ? 'Exact 0 reached!' : `Distance: ${dist.toFixed(4)}`}
            </span>
          </div>

          {toast && (
            <div className="px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-red-500/20 border border-red-400/55 text-red-100">
              {toast}
            </div>
          )}
        </div>
      </section>

      <CardActivationOverlay
        event={activeFx}
        placement="bottom"
        durationMs={fxDurationMs}
        onDismiss={dismissActiveFx}
      />

      {/* Solved Banner */}
      {solved && (
        <section className="rounded-2xl bg-emerald-950/65 border border-emerald-400/50 p-4 sm:p-5 space-y-3">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300 mb-1">
                <Sparkles className="w-4 h-4" />
                <span>Puzzle Solved</span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                Reached 0 in {usedUids.length} {usedUids.length === 1 ? 'card' : 'cards'}!
              </h2>
              <p className="text-xs sm:text-sm text-slate-200 mt-1">
                Optimal: <strong className="font-mono-num text-amber-300">{puzzle.optimalCards}</strong> cards
                {bestUsed !== null && (
                  <>
                    {' · '}Today&apos;s best:{' '}
                    <strong className="font-mono-num text-emerald-300">{bestUsed}</strong> cards
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleCopyResult()}
                className="btn-game-cta min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm inline-flex items-center gap-1.5"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copied!' : 'Copy Result'}</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="btn-game-play min-h-[44px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-semibold"
              >
                Try Again
              </button>
            </div>
          </div>
        </section>
      )}

      {showOptimal && (
        <section className="rounded-2xl bg-black/35 border border-amber-400/45 p-4 text-xs sm:text-sm text-slate-200 space-y-1.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-bold text-amber-300">
              Daily Zero Solution ({puzzle.optimalCards} cards · Start: {puzzle.startNumber})
            </span>
            <button
              type="button"
              onClick={() => setShowOptimal(false)}
              className="min-h-[44px] px-2 text-xs text-slate-300 hover:text-white underline"
            >
              Hide
            </button>
          </div>
          <div className="space-y-1 font-mono-num">
            {puzzle.optimalSteps.map((step, idx) => (
              <div key={idx}>
                {idx + 1}. {step}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Available Cards + Thumb Action Dock */}
      <section className="rounded-2xl arena-panel border border-white/15 p-2 sm:p-4 space-y-1.5 sm:space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs sm:text-sm font-bold text-white">
              Your Cards ({remainingCards.length} left)
            </span>
            {!solved && remainingCards.length > 0 && selectedCard === null && (
              <span className="hidden sm:inline text-xs text-slate-300">· Tap a card to play</span>
            )}
          </div>
          {!solved && remainingCards.length === 0 && (
            <span className="text-xs font-semibold text-rose-300">
              Out of cards — tap Reset!
            </span>
          )}
        </div>

        <div className={`${getHandGridClass(puzzle.cards.length)} pt-1.5 sm:pt-2 pb-0.5`}>
          {puzzle.cards.map((card) => {
            const isUsed = usedUids.includes(card.uid);
            if (isUsed) {
              return (
                <div
                  key={card.uid}
                  className="w-full min-w-0 sm:w-[98px] md:w-[104px] lg:w-[120px] min-h-[78px] sm:min-h-[136px] md:min-h-[144px] lg:min-h-[160px] rounded-xl border border-dashed border-white/15 bg-black/25 flex flex-col items-center justify-center text-xs text-slate-500"
                >
                  <span className="font-mono-num font-bold text-lg">{CARD_META[card.id].sym}</span>
                  <span>Used</span>
                </div>
              );
            }
            return (
              <DuelCard
                key={card.uid}
                card={card}
                selectable={!solved}
                isSelected={card.uid === selectedCardUid}
                fluidMobile
                onSelectUid={handleSelectCardUid}
              />
            );
          })}
        </div>

        {/* Thumb-zone Action Buttons right below cards */}
        {!solved && selectedCard && (
          <div className="rounded-xl bg-black/40 border border-white/15 p-3 space-y-2.5 animate-panel-in">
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
            <div className="flex flex-wrap items-stretch sm:items-center gap-2">
              {actions.map((act, i) => {
                const preview = act.legal && act.nextVal ? formatValue(act.nextVal) : 'Blocked';
                const toneInfo = actionTones[i];
                return (
                  <button
                    key={`${selectedCard.uid}-${i}`}
                    type="button"
                    title={toneInfo.hint}
                    onClick={() => handlePlayAction(act)}
                    className={`btn-game-play min-h-[46px] flex-1 sm:flex-initial min-w-[120px] inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-sm font-bold border whitespace-nowrap ${toneInfo.className}`}
                  >
                    <span>{act.label}</span>
                    <span className="font-mono-num text-xs opacity-90">→ {preview}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {stepsLog.length > 0 && (
          <div className="pt-2 border-t border-white/10 space-y-1">
            <div className="text-xs font-semibold text-slate-300">Your Moves</div>
            <div className="flex flex-wrap gap-2 text-xs font-mono-num text-slate-200">
              {stepsLog.map((s, idx) => (
                <span key={idx}>
                  {idx + 1}. {s.cardSym} ({s.beforeStr}→{s.afterStr})
                  {idx < stepsLog.length - 1 && <span className="text-slate-500 ml-1.5">·</span>}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>
      </div>
    </main>
  );
}
