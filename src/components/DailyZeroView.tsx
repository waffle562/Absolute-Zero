import React, { useMemo, useState } from 'react';
import { ArrowLeft, Calendar, Check, Copy, Eye, EyeOff, RotateCcw, Sparkles } from 'lucide-react';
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
import { DuelCard } from './CardPlayEffects';

interface DailyZeroViewProps {
  soundEnabled: boolean;
  voiceEnabled: boolean;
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

    speakCardAction(soundEnabled && voiceEnabled, {
      kind: 'play',
      cardId: selectedCard.id,
      actionDesc: act.desc ?? act.label,
      canceledIntegral,
      canceledLimit,
      purgedEffects,
      triggeredDelta,
      hitZero,
    });

    const nextUsed = [...usedUids, selectedCard.uid];
    setStepsLog((prev) => [
      ...prev,
      {
        cardSym: meta.sym,
        cardName: meta.name,
        desc: act.desc ?? act.label,
        beforeStr: formatValue(value),
        afterStr: formatValue(act.nextVal!),
      },
    ]);
    setUsedUids(nextUsed);
    setValue(act.nextVal);
    setIntegralActive(nextInteg);
    setLimitActive(nextLimit);
    setDeltaActive(nextDelta);
    setSelectedCardUid(null);
    setToast(null);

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
    <main className="flex-1 w-full max-w-[960px] mx-auto px-4 sm:px-6 py-5 flex flex-col gap-4">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Menu
          </button>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-xs font-bold text-amber-200">
            <Calendar className="w-3.5 h-3.5" />
            <span>Daily Zero · {puzzle.dateKey}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {bestUsed !== null && (
            <div className="px-3 py-1.5 rounded-xl bg-emerald-950/60 border border-emerald-400/40 text-xs font-semibold text-emerald-200">
              Today&apos;s Best: <strong className="font-mono-num">{bestUsed}</strong> cards
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowOptimal((s) => !s)}
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
              showOptimal
                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                : 'bg-white/10 hover:bg-white/15 border-white/15'
            }`}
          >
            {showOptimal ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {showOptimal ? 'Hide Solution' : 'Show Solution'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Puzzle Target Card */}
      <section className="rounded-2xl bg-[#082018]/80 border border-white/15 p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Daily Zero Puzzle</h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
              Start at <strong className="font-mono-num text-white">{puzzle.startNumber}</strong> and reach exact{' '}
              <strong className="text-emerald-300">0</strong> using as few of the 6 cards as possible (each card once).
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Cards Used</div>
              <div className="font-mono-num text-2xl font-bold text-amber-300">
                {usedUids.length} / {puzzle.cards.length}
              </div>
            </div>
            <div className="flex items-baseline gap-2.5 bg-black/35 border border-white/15 rounded-xl px-4 py-2.5">
              <span className="text-xs font-semibold text-slate-300">Value</span>
              <span className="font-display font-bold text-3xl sm:text-4xl text-white font-mono-num">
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
            {solved ? 'Exact 0 reached!' : `Distance to 0: ${dist.toFixed(4)}`}
          </span>
        </div>

        {toast && (
          <div className="px-3.5 py-2 rounded-lg text-sm font-semibold bg-red-500/20 border border-red-400/55 text-red-100">
            {toast}
          </div>
        )}

        {/* Legal Actions for Selected Card */}
        {!solved && selectedCard && (
          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-300">
              Play {CARD_META[selectedCard.id].sym} ({CARD_META[selectedCard.id].name}):
            </span>
            {actions.map((act, i) => {
              const preview = act.legal && act.nextVal ? formatValue(act.nextVal) : 'Blocked';
              const toneInfo = actionTones[i];
              return (
                <button
                  key={`${selectedCard.uid}-${i}`}
                  type="button"
                  title={toneInfo.hint}
                  onClick={() => handlePlayAction(act)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-bold border transition-transform duration-150 hover:-translate-y-0.5 ${toneInfo.className}`}
                >
                  <span>{act.label}</span>
                  <span className="font-mono-num text-xs opacity-90">→ {preview}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Solved Banner */}
      {solved && (
        <section className="rounded-2xl bg-emerald-950/65 border border-emerald-400/50 p-5 space-y-4">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300 uppercase tracking-wider mb-1">
                <Sparkles className="w-4 h-4" />
                Puzzle Solved
              </div>
              <h2 className="font-display text-2xl font-bold text-white">
                Reached 0 in {usedUids.length} {usedUids.length === 1 ? 'card' : 'cards'}!
              </h2>
              <p className="text-sm text-slate-200 mt-1">
                Optimal solution: <strong className="font-mono-num text-amber-300">{puzzle.optimalCards}</strong> cards
                {bestUsed !== null && (
                  <>
                    {' · '}Today&apos;s best:{' '}
                    <strong className="font-mono-num text-emerald-300">{bestUsed}</strong> cards
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => void handleCopyResult()}
                className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm inline-flex items-center gap-1.5"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied!' : 'Copy result'}
              </button>
              <button
                type="button"
                onClick={() => setShowOptimal((s) => !s)}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-semibold"
              >
                {showOptimal ? 'Hide Solution' : 'Show Solution'}
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-semibold"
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
              className="text-xs text-slate-300 hover:text-white underline"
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

      {/* Available Cards */}
      <section className="rounded-2xl bg-[#082018]/65 border border-white/15 p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-white">
            Available Cards ({remainingCards.length} left)
          </span>
          {!solved && remainingCards.length === 0 && (
            <span className="text-xs font-semibold text-rose-300">
              Out of cards — click Reset to try another route!
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          {puzzle.cards.map((card) => {
            const isUsed = usedUids.includes(card.uid);
            if (isUsed) {
              return (
                <div
                  key={card.uid}
                  className="w-[74px] sm:w-[84px] h-[106px] sm:h-[118px] rounded-xl border border-dashed border-white/15 bg-black/25 flex flex-col items-center justify-center text-xs text-slate-500"
                >
                  <span className="font-mono-num font-bold text-base">{CARD_META[card.id].sym}</span>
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
                onSelect={() => {
                  playTone(soundEnabled, 520, 0.06, 'triangle', 0.05);
                  setToast(null);
                  setSelectedCardUid((prev) => (prev === card.uid ? null : card.uid));
                }}
              />
            );
          })}
        </div>

        {stepsLog.length > 0 && (
          <div className="pt-3 border-t border-white/10 space-y-1">
            <div className="text-xs font-semibold text-slate-300">Your Moves</div>
            <div className="flex flex-wrap gap-2 text-xs font-mono-num">
              {stepsLog.map((s, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 rounded-lg bg-black/30 border border-white/10 text-slate-200"
                >
                  {idx + 1}. {s.cardSym} ({s.beforeStr} → {s.afterStr})
                </span>
              ))}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
