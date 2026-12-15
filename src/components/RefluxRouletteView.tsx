import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Atom,
  Flame,
  RefreshCw,
  Shield,
  ShoppingBag,
  Shuffle,
  Skull,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { CharacterAvatar } from './CharacterAvatar';
import { FxSpeed } from './CardPlayEffects';
import {
  applyRefluxXp,
  drawTrickCard,
  FormulaCapsule,
  generateCapsuleSet,
  generateTrickHand,
  getRivalForStage,
  loadRefluxSave,
  makeSpecificTrickCard,
  playerMaxLimitForLevel,
  playerMaxSealsForLevel,
  playerTrickHandSizeForLevel,
  RefluxSaveData,
  shuffleCapsules,
  TRICK_CARDS,
  TrickCardId,
  TrickCardInstance,
  xpForNextLevel,
} from '../game/refluxMode';
import {
  playDuelCardFx,
  playErrorBuzz,
  playTone,
  playWinFanfare,
  speakCardAction,
} from '../game/soundFx';

interface RefluxRouletteViewProps {
  soundEnabled: boolean;
  voiceEnabled: boolean;
  fxSpeed: FxSpeed;
  onBack: () => void;
  onSaveUpdated?: (save: RefluxSaveData) => void;
}

type RoundPhase = 'preview' | 'shuffling' | 'pick' | 'cheers' | 'match_end';

interface EvalSummary {
  playerIdx: number;
  rivalIdx: number;
  swapped: boolean;
  playerCapsule: FormulaCapsule;
  rivalCapsule: FormulaCapsule;
  outcome: 'continue' | 'rival_overflow' | 'player_overflow' | 'both_overflow';
  supercritical: boolean;
  note: string;
}

function tierCardStyle(tier: FormulaCapsule['tier']): string {
  switch (tier) {
    case 'dampener':
      return 'border-cyan-400/60 bg-cyan-950/55 text-cyan-100';
    case 'linear':
      return 'border-emerald-400/50 bg-emerald-950/55 text-emerald-100';
    case 'quadratic':
      return 'border-amber-400/55 bg-amber-950/55 text-amber-100';
    case 'exponential':
      return 'border-orange-400/65 bg-orange-950/60 text-orange-100';
    case 'singularity':
      return 'border-rose-400/75 bg-rose-950/70 text-rose-100 shadow-[0_0_20px_rgba(244,63,94,0.22)]';
  }
}

export default function RefluxRouletteView({
  soundEnabled,
  voiceEnabled,
  fxSpeed,
  onBack,
  onSaveUpdated,
}: RefluxRouletteViewProps) {
  const [save, setSave] = useState<RefluxSaveData>(() => loadRefluxSave());
  const [stage, setStage] = useState<number>(1);
  const [roundNum, setRoundNum] = useState<number>(1);
  const [phase, setPhase] = useState<RoundPhase>('preview');

  const [playerLoad, setPlayerLoad] = useState<number>(0);
  const [rivalLoad, setRivalLoad] = useState<number>(0);
  const [playerBonusLimit, setPlayerBonusLimit] = useState<number>(0);
  const [seals, setSeals] = useState<number>(() => playerMaxSealsForLevel(loadRefluxSave().level));

  const [tray, setTray] = useState<FormulaCapsule[]>(() => generateCapsuleSet(1));
  const [rerollsLeft, setRerollsLeft] = useState<number>(1);
  const [trickHand, setTrickHand] = useState<TrickCardInstance[]>(() =>
    generateTrickHand(playerTrickHandSizeForLevel(loadRefluxSave().level))
  );
  const [peekedSlot, setPeekedSlot] = useState<number | null>(null);
  const [armedSwap, setArmedSwap] = useState<boolean>(false);
  const [statusLog, setStatusLog] = useState<string>(
    'Inspect the 3 formula terms. Lock In to permute, or raise your Load Σx to unlock stronger Theorem Tricks!'
  );
  const [evalSummary, setEvalSummary] = useState<EvalSummary | null>(null);
  const [matchResult, setMatchResult] = useState<{
    won: boolean;
    supercritical: boolean;
    earnedXp: number;
    earnedCredits: number;
    leveledUp: boolean;
  } | null>(null);
  const [tricksModalTab, setTricksModalTab] = useState<'hand' | 'shop' | null>(null);

  const shuffleTimerRef = useRef<number | null>(null);

  const rival = getRivalForStage(stage);
  const playerLimit = playerMaxLimitForLevel(save.level) + playerBonusLimit;
  const maxSeals = playerMaxSealsForLevel(save.level);
  const maxHandSize = playerTrickHandSizeForLevel(save.level);
  const nextLvXp = xpForNextLevel(save.level);

  useEffect(() => {
    return () => {
      if (shuffleTimerRef.current !== null) {
        window.clearTimeout(shuffleTimerRef.current);
      }
    };
  }, []);

  const startStage = useCallback(
    (targetStage: number, keepSeals?: number, currentSave?: RefluxSaveData) => {
      const s = currentSave ?? save;
      if (shuffleTimerRef.current !== null) {
        window.clearTimeout(shuffleTimerRef.current);
        shuffleTimerRef.current = null;
      }
      setStage(targetStage);
      setRoundNum(1);
      setPhase('preview');
      setPlayerLoad(0);
      setRivalLoad(0);
      setPlayerBonusLimit(0);
      setSeals(keepSeals ?? playerMaxSealsForLevel(s.level));
      setTray(generateCapsuleSet(targetStage));
      setRerollsLeft(1);
      setTrickHand(generateTrickHand(playerTrickHandSizeForLevel(s.level)));
      setPeekedSlot(null);
      setArmedSwap(false);
      setEvalSummary(null);
      setMatchResult(null);
      setTricksModalTab(null);
      const nextRival = getRivalForStage(targetStage);
      setStatusLog(
        `Equation Trial #${targetStage} vs ${nextRival.name} (Limit ${nextRival.limit}). Inspect the 3 formula terms!`
      );
    },
    [save]
  );

  const handleRerollTray = () => {
    if (phase !== 'preview' || rerollsLeft <= 0) return;
    playTone(soundEnabled, 460, 0.08, 'triangle', 0.06);
    setTray(generateCapsuleSet(stage));
    setRerollsLeft((r) => Math.max(0, r - 1));
    setPeekedSlot(null);
    setStatusLog('Equation set regenerated! Inspect the new terms, then Lock In & Permute.');
  };

  const handleLockAndShuffle = () => {
    if (phase !== 'preview') return;
    playTone(soundEnabled, 580, 0.1, 'sine', 0.08);
    setPhase('shuffling');
    setPeekedSlot(null);
    setStatusLog('Permuting unknown variables f₁, f₂, f₃…');

    const delay = fxSpeed === 'off' ? 120 : fxSpeed === 'fast' ? 350 : 650;
    shuffleTimerRef.current = window.setTimeout(() => {
      shuffleTimerRef.current = null;
      setTray((prev) => shuffleCapsules(prev));
      setPhase('pick');
      setStatusLog(
        armedSwap
          ? 'Variable Swap armed! Pick a hidden term—your selection swaps with the rival before solving!'
          : `Pick one hidden term f(x)! ${rival.name} chooses from the remaining two.`
      );
    }, delay);
  };

  const handlePlayTrick = (card: TrickCardInstance) => {
    const def = TRICK_CARDS[card.id];
    if (playerLoad < def.minLoad) {
      playErrorBuzz(soundEnabled);
      setStatusLog(`Locked: ${def.name} requires Formula Load Σx ≥ ${def.minLoad}!`);
      return;
    }

    if (card.id === 'peek') {
      if (phase !== 'pick') {
        playErrorBuzz(soundEnabled);
        setStatusLog('Domain Probe can only be played right after the variables are permuted!');
        return;
      }
      if (peekedSlot !== null) {
        playErrorBuzz(soundEnabled);
        setStatusLog('One variable term is already revealed this round!');
        return;
      }
      const slot = Math.floor(Math.random() * tray.length);
      setPeekedSlot(slot);
      setTrickHand((h) => h.filter((c) => c.uid !== card.uid));
      setTricksModalTab(null);
      playDuelCardFx(soundEnabled, { kind: 'play', cardId: 'sqrt' });
      setStatusLog(`Domain Probe revealed f${slot + 1}: ${tray[slot].name} (${tray[slot].sym})!`);
      return;
    }

    if (card.id === 'swap') {
      if (phase !== 'preview' && phase !== 'pick') return;
      if (armedSwap) {
        playErrorBuzz(soundEnabled);
        setStatusLog('Variable Swap is already armed for this round!');
        return;
      }
      setArmedSwap(true);
      setTrickHand((h) => h.filter((c) => c.uid !== card.uid));
      setTricksModalTab(null);
      playDuelCardFx(soundEnabled, { kind: 'play', cardId: 'swap', swappedTargets: true });
      setStatusLog('Variable Swap armed! When you pick f(x), it will secretly swap with your rival.');
      return;
    }

    if (phase !== 'preview') {
      playErrorBuzz(soundEnabled);
      setStatusLog(`${def.name} must be played before Lock In & Permute!`);
      return;
    }

    setTrickHand((h) => h.filter((c) => c.uid !== card.uid));
    setTricksModalTab(null);

    if (card.id === 'double_tray') {
      setTray((prev) => {
        let maxIdx = 0;
        for (let i = 1; i < prev.length; i++) {
          if (prev[i].delta > prev[maxIdx].delta) maxIdx = i;
        }
        return prev.map((el, idx) =>
          idx === maxIdx
            ? {
                ...el,
                delta: el.delta + 4,
                sym: el.delta + 4 >= 0 ? `+${el.delta + 4}` : `${el.delta + 4}`,
                tier: el.delta + 4 >= 10 ? 'singularity' : 'exponential',
                name: `${el.name} ★`,
              }
            : el
        );
      });
      playDuelCardFx(soundEnabled, { kind: 'play', cardId: 'mul2', isAttack: true });
      setStatusLog('Coefficient Boost increased the highest term in this set by +4!');
    } else if (card.id === 'chaser') {
      setPlayerLoad((v) => Math.max(0, v - 5));
      playDuelCardFx(soundEnabled, { kind: 'play', cardId: 'div2' });
      setStatusLog('Inverse Dampener subtracted 5 from your Formula Load!');
    } else if (card.id === 'spiritum') {
      setTray((prev) => {
        let minIdx = 0;
        for (let i = 1; i < prev.length; i++) {
          if (prev[i].delta < prev[minIdx].delta) minIdx = i;
        }
        return prev.map((el, idx) =>
          idx === minIdx
            ? {
                uid: el.uid,
                id: 'singularity',
                name: 'Singularity Spike',
                sym: '+12',
                delta: 12,
                tier: 'singularity',
                blurb: 'Critical +12 jump',
              }
            : el
        );
      });
      playDuelCardFx(soundEnabled, { kind: 'play', cardId: 'plague', isAttack: true });
      setStatusLog('Singularity Term injected a critical +12 spike into the equation set!');
    } else if (card.id === 'iron_stomach') {
      setPlayerBonusLimit((b) => b + 4);
      playDuelCardFx(soundEnabled, { kind: 'play', cardId: 'lim', activatedLimit: true });
      setStatusLog('Raise Upper Bound expanded your Critical Limit by +4 for this trial!');
    }
  };

  const handlePickCapsule = (chosenIdx: number) => {
    if (phase !== 'pick') return;
    const remaining = [0, 1, 2].filter((i) => i !== chosenIdx);
    const rivalPick = remaining[Math.floor(Math.random() * remaining.length)];

    const finalPlayerIdx = armedSwap ? rivalPick : chosenIdx;
    const finalRivalIdx = armedSwap ? chosenIdx : rivalPick;
    const playerCapsule = tray[finalPlayerIdx];
    const rivalCapsule = tray[finalRivalIdx];

    const nextPlayerLoad = Math.max(0, playerLoad + playerCapsule.delta);
    const nextRivalLoad = Math.max(0, rivalLoad + rivalCapsule.delta);
    const playerBusted = nextPlayerLoad >= playerLimit;
    const rivalBusted = nextRivalLoad >= rival.limit;
    const supercritical = rivalBusted && nextRivalLoad >= rival.limit + 10;

    let outcome: EvalSummary['outcome'] = 'continue';
    let note = `Evaluated! You drew ${playerCapsule.name} (${playerCapsule.sym}) and ${rival.name} drew ${rivalCapsule.name} (${rivalCapsule.sym}).`;

    if (rivalBusted && playerBusted) {
      outcome = 'both_overflow';
      note = 'Mutual Overflow! Both breached Critical Limit simultaneously — Both recover −4 and replay.';
      playErrorBuzz(soundEnabled);
    } else if (rivalBusted) {
      outcome = 'rival_overflow';
      note = supercritical
        ? `SUPERCRITICAL! ${rival.name} spiked to ${nextRivalLoad}/${rival.limit} (+${nextRivalLoad - rival.limit} past limit)!`
        : `${rival.name} reached ${nextRivalLoad}/${rival.limit} and overflowed! You win Trial #${stage}!`;
      playWinFanfare(soundEnabled);
    } else if (playerBusted) {
      outcome = 'player_overflow';
      note =
        seals > 1
          ? `Overflow! You reached ${nextPlayerLoad}/${playerLimit} — Safety Seal shattered! Recover −5 and continue.`
          : `Overflow! You reached ${nextPlayerLoad}/${playerLimit} with 0 Safety Seals left — Trial Failed!`;
      playErrorBuzz(soundEnabled);
    } else {
      playDuelCardFx(soundEnabled, {
        kind: 'play',
        cardId: playerCapsule.delta <= 0 ? 'div2' : '5',
      });
    }

    if (voiceEnabled) {
      speakCardAction(true, {
        kind: 'play',
        cardId: '5',
        actionDesc:
          outcome === 'rival_overflow'
            ? supercritical
              ? 'Supercritical!'
              : 'Rival overflowed!'
            : `${playerCapsule.name}`,
        hitZero: outcome === 'rival_overflow',
      });
    }

    setPlayerLoad(nextPlayerLoad);
    setRivalLoad(nextRivalLoad);
    setArmedSwap(false);
    setEvalSummary({
      playerIdx: finalPlayerIdx,
      rivalIdx: finalRivalIdx,
      swapped: armedSwap,
      playerCapsule,
      rivalCapsule,
      outcome,
      supercritical,
      note,
    });
    setStatusLog(note);
    setPhase('cheers');
  };

  const handleAdvanceAfterEval = () => {
    if (!evalSummary) return;

    if (evalSummary.outcome === 'rival_overflow') {
      const earnedXp = Math.max(8, playerLoad + (evalSummary.supercritical ? 14 : 6));
      const earnedCredits = (18 + stage * 6) * (evalSummary.supercritical ? 2 : 1);
      const { next, leveledUp } = applyRefluxXp(save, earnedXp, earnedCredits, true, evalSummary.supercritical);
      setSave(next);
      onSaveUpdated?.(next);
      setMatchResult({
        won: true,
        supercritical: evalSummary.supercritical,
        earnedXp,
        earnedCredits,
        leveledUp,
      });
      setPhase('match_end');
      return;
    }

    if (evalSummary.outcome === 'player_overflow') {
      if (seals > 1) {
        setSeals((c) => c - 1);
        setPlayerLoad((v) => Math.max(0, v - 5));
        setRoundNum((r) => r + 1);
        setTray(generateCapsuleSet(stage));
        setRerollsLeft(1);
        setPeekedSlot(null);
        setEvalSummary(null);
        setPhase('preview');
        setStatusLog('Safety Seal absorbed the overflow (−5 Formula Load). Next round!');
      } else {
        const earnedXp = Math.max(4, playerLoad);
        const earnedCredits = Math.max(6, Math.floor(playerLoad / 2));
        const { next, leveledUp } = applyRefluxXp(save, earnedXp, earnedCredits, false, false);
        setSave(next);
        onSaveUpdated?.(next);
        setSeals(0);
        setMatchResult({
          won: false,
          supercritical: false,
          earnedXp,
          earnedCredits,
          leveledUp,
        });
        setPhase('match_end');
      }
      return;
    }

    if (evalSummary.outcome === 'both_overflow') {
      setPlayerLoad((v) => Math.max(0, v - 4));
      setRivalLoad((v) => Math.max(0, v - 4));
    }

    setRoundNum((r) => r + 1);
    setTray(generateCapsuleSet(stage));
    setRerollsLeft(1);
    setPeekedSlot(null);
    setEvalSummary(null);
    setTrickHand((prev) =>
      prev.length < maxHandSize ? [...prev, drawTrickCard()] : prev
    );
    setPhase('preview');
    setStatusLog('New equation set ready! Inspect the 3 terms and select your Theorem Tricks.');
  };

  const handleBuyTrick = (id: TrickCardId) => {
    const def = TRICK_CARDS[id];
    if (save.coins < def.costCredits) {
      playErrorBuzz(soundEnabled);
      return;
    }
    if (trickHand.length >= maxHandSize + 1) {
      playErrorBuzz(soundEnabled);
      setStatusLog('Theorem pouch is full for this trial!');
      return;
    }
    const nextSave: RefluxSaveData = { ...save, coins: save.coins - def.costCredits };
    setSave(nextSave);
    onSaveUpdated?.(nextSave);
    setTrickHand((h) => [...h, makeSpecificTrickCard(id)]);
    playTone(soundEnabled, 680, 0.08, 'triangle', 0.07);
  };

  const playerRatio = Math.min(100, Math.round((playerLoad / Math.max(1, playerLimit)) * 100));
  const rivalRatio = Math.min(100, Math.round((rivalLoad / Math.max(1, rival.limit)) * 100));

  const isTrickPhaseOk = (id: TrickCardId) =>
    id === 'peek' ? phase === 'pick' : id === 'swap' ? phase === 'preview' || phase === 'pick' : phase === 'preview';

  const readyTricksCount = trickHand.filter((card) => {
    const def = TRICK_CARDS[card.id];
    return playerLoad >= def.minLoad && isTrickPhaseOk(card.id);
  }).length;

  return (
    <main className="relative z-10 flex-1 min-h-0 overflow-y-auto sm:overflow-visible w-full max-w-[980px] mx-auto px-2 sm:px-6 py-1.5 sm:py-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex flex-col justify-between sm:justify-start gap-2 sm:gap-3.5">
      {/* Top Bar */}
      <div className="rounded-2xl arena-panel-chaos border border-rose-400/35 p-2 sm:p-4 flex flex-wrap items-center justify-between gap-2 sm:gap-3 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="btn-game-play min-h-[38px] sm:min-h-[44px] px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Menu</span>
          </button>
          <div>
            <h1 className="font-display text-base sm:text-xl font-extrabold text-white leading-tight flex items-center gap-1.5">
              <Atom className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Overflow Theorem</span>
            </h1>
            <p className="text-[10.5px] sm:text-xs text-rose-200/80">
              Trial #{stage} · Round {roundNum} · Push rival past Limit
            </p>
          </div>
        </div>

        <div className="text-right ml-auto">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">
            Rank {save.level} ({save.xp}/{nextLvXp} XP)
          </div>
          <div className="font-mono-num text-[11px] sm:text-sm font-bold text-amber-300">
            {save.coins} Credits · Streak {save.currentStreak}
          </div>
        </div>
      </div>

      {/* Duelist Load Meters */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3 shrink-0">
        {/* Rival Meter + Portrait */}
        <div className="rounded-2xl arena-panel-chaos border border-rose-400/35 p-2 sm:p-4 space-y-1.5 sm:space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <CharacterAvatar
                characterId={rival.characterId}
                size="lg"
                mood={
                  rivalRatio >= 75 || evalSummary?.outcome === 'rival_overflow'
                    ? 'danger'
                    : phase === 'shuffling' || phase === 'pick'
                    ? 'acting'
                    : 'idle'
                }
              />
              <div className="min-w-0">
                <div className={`font-display font-bold text-base sm:text-lg truncate ${rival.accent}`}>
                  {rival.name}
                </div>
                <div className="text-[11px] text-slate-300 truncate">{rival.title}</div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono-num text-xl sm:text-2xl font-extrabold text-white">
                {rivalLoad} <span className="text-sm text-slate-400">/ {rival.limit}</span>
              </div>
              <div className="text-[10px] text-rose-300 font-semibold">
                Supercritical {rival.limit + 10}+
              </div>
            </div>
          </div>
          <div className="h-3 rounded-full bg-black/45 border border-white/10 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                rivalRatio >= 75 ? 'bg-rose-500' : 'bg-amber-500'
              }`}
              style={{ width: `${rivalRatio}%` }}
            />
          </div>
        </div>

        {/* Player Meter & Safety Seals */}
        <div className="rounded-2xl arena-panel border border-white/15 p-2.5 sm:p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-display font-bold text-base sm:text-lg text-white flex items-center gap-2">
                <span>Your Load Σx</span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300">
                  <Shield className="w-3.5 h-3.5" />
                  <span>{seals}/{maxSeals} Seals</span>
                </span>
              </div>
              <div className="text-[11px] text-slate-300">
                Higher Load unlocks stronger Theorem Tricks!
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono-num text-xl sm:text-2xl font-extrabold text-white">
                {playerLoad} <span className="text-sm text-slate-400">/ {playerLimit}</span>
              </div>
              <div className="text-[10px] text-slate-300">Limit = Overflow</div>
            </div>
          </div>
          <div className="h-3 rounded-full bg-black/45 border border-white/10 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                playerRatio >= 80 ? 'bg-red-500' : playerRatio >= 50 ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
              style={{ width: `${playerRatio}%` }}
            />
          </div>
        </div>
      </section>

      {/* Center Table: 3 Formula Capsules */}
      <section className="rounded-2xl arena-panel border border-white/15 p-2.5 sm:p-4 space-y-2 sm:space-y-3 shrink-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="text-xs sm:text-sm font-semibold text-slate-200">{statusLog}</div>
          {armedSwap && (
            <span className="text-xs font-bold text-cyan-300 shrink-0">
              ⇄ Variable Swap Armed
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-4 max-w-2xl mx-auto">
          {tray.map((capsule, idx) => {
            const isFaceDown = phase === 'shuffling' || phase === 'pick';
            const isPeeked = phase === 'pick' && peekedSlot === idx;
            const showFront = !isFaceDown || isPeeked;

            const isPlayerPick = phase === 'cheers' && evalSummary?.playerIdx === idx;
            const isRivalPick = phase === 'cheers' && evalSummary?.rivalIdx === idx;

            if (!showFront) {
              return (
                <button
                  key={`${capsule.uid}-${idx}`}
                  type="button"
                  disabled={phase !== 'pick'}
                  onClick={() => handlePickCapsule(idx)}
                  className={`min-h-[100px] sm:min-h-[154px] rounded-2xl border-2 border-amber-400/55 bg-gradient-to-b from-[#2b0914] to-[#12040a] p-2 sm:p-3 flex flex-col items-center justify-center gap-1 sm:gap-2 transition-all ${
                    phase === 'shuffling'
                      ? 'animate-pulse opacity-85'
                      : '[@media(hover:hover)]:hover:-translate-y-1 [@media(hover:hover)]:hover:border-amber-300 active:scale-95 cursor-pointer shadow-lg'
                  }`}
                >
                  <span className="font-display text-xl sm:text-3xl font-extrabold text-amber-300">
                    f{idx + 1}(x)
                  </span>
                  <span className="font-display font-bold text-[11px] sm:text-sm text-amber-100">
                    {phase === 'shuffling' ? 'Permuting…' : 'Unknown Term'}
                  </span>
                  <span className="text-[10px] sm:text-xs text-slate-300">
                    {phase === 'pick' ? 'Tap to Select' : 'Wait…'}
                  </span>
                </button>
              );
            }

            return (
              <div
                key={`${capsule.uid}-${idx}`}
                onClick={() => {
                  if (phase === 'pick') handlePickCapsule(idx);
                }}
                className={`min-h-[100px] sm:min-h-[154px] rounded-2xl border-2 p-2 sm:p-3.5 flex flex-col items-center justify-between text-center transition-all ${tierCardStyle(
                  capsule.tier
                )} ${
                  phase === 'pick' ? 'cursor-pointer ring-2 ring-cyan-300/70 [@media(hover:hover)]:hover:-translate-y-1' : ''
                } ${
                  isPlayerPick
                    ? 'ring-4 ring-amber-400 scale-[1.03]'
                    : isRivalPick
                    ? 'ring-4 ring-rose-400 scale-[1.03]'
                    : ''
                }`}
              >
                <div className="text-[9.5px] sm:text-xs font-bold uppercase tracking-wider opacity-85">
                  {isPlayerPick
                    ? evalSummary?.swapped
                      ? 'Yours (Swapped!)'
                      : 'Your Term'
                    : isRivalPick
                    ? `${rival.name}`
                    : isPeeked
                    ? 'Probed!'
                    : capsule.tier}
                </div>
                <div className="font-display text-2xl sm:text-4xl font-extrabold font-mono-num">
                  {capsule.sym}
                </div>
                <div>
                  <div className="font-display font-bold text-[11px] sm:text-sm leading-tight">
                    {capsule.name}
                  </div>
                  <div className="text-[9.5px] sm:text-[11px] opacity-80 mt-0.5 line-clamp-2">{capsule.blurb}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Phase Action Buttons (Max 3 focused controls) */}
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 pt-2">
          {phase === 'preview' && (
            <>
              <button
                type="button"
                disabled={rerollsLeft <= 0}
                onClick={handleRerollTray}
                className="btn-game-play min-h-[46px] px-3.5 sm:px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Re-Draw ({rerollsLeft})</span>
              </button>
              <button
                type="button"
                onClick={() => setTricksModalTab('hand')}
                className={`btn-game-play min-h-[46px] px-3.5 sm:px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 ${
                  readyTricksCount > 0
                    ? 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/60 text-amber-200'
                    : 'bg-white/10 hover:bg-white/15 border-white/20 text-slate-200'
                }`}
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>
                  Tricks ({trickHand.length})
                  {readyTricksCount > 0 ? ` · ${readyTricksCount} Ready` : ''}
                </span>
              </button>
              <button
                type="button"
                onClick={handleLockAndShuffle}
                className="btn-game-cta min-h-[46px] px-5 sm:px-6 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-display font-extrabold text-sm inline-flex items-center gap-2 shadow-[0_6px_20px_rgba(244,63,94,0.35)]"
              >
                <Shuffle className="w-4 h-4" />
                <span>Lock In &amp; Permute</span>
              </button>
            </>
          )}

          {phase === 'pick' && (
            <button
              type="button"
              onClick={() => setTricksModalTab('hand')}
              className={`btn-game-play min-h-[44px] px-4 py-2 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 ${
                readyTricksCount > 0
                  ? 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/60 text-amber-200'
                  : 'bg-white/10 hover:bg-white/15 border-white/20 text-slate-200'
              }`}
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>
                Tricks ({trickHand.length})
                {readyTricksCount > 0 ? ` · ${readyTricksCount} Ready` : ''}
              </span>
            </button>
          )}

          {phase === 'cheers' && evalSummary && (
            <button
              type="button"
              onClick={handleAdvanceAfterEval}
              className="btn-game-cta min-h-[48px] px-7 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-sm sm:text-base"
            >
              {evalSummary.outcome === 'rival_overflow'
                ? 'Claim Victory!'
                : evalSummary.outcome === 'player_overflow' && seals <= 1
                ? 'See Final Results'
                : 'Next Round →'}
            </button>
          )}
        </div>
      </section>

      {/* Unified Theorem Tricks & Shop Modal */}
      {tricksModalTab && (
        <div
          onClick={() => setTricksModalTab(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Theorem Tricks and Shop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[88dvh] overflow-y-auto overscroll-contain rounded-2xl bg-[#19060d] border border-rose-400/35 p-4 sm:p-6 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl space-y-4 animate-panel-in"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-300" />
                  <span>Theorem Tricks</span>
                </h2>
                <p className="text-xs text-slate-300">
                  Load Σx: <strong className="font-mono-num text-white">{playerLoad}</strong> · Credits:{' '}
                  <strong className="font-mono-num text-amber-300">{save.coins}c</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTricksModalTab(null)}
                aria-label="Close Theorem Tricks"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTricksModalTab('hand')}
                className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                  tricksModalTab === 'hand'
                    ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                    : 'bg-white/5 hover:bg-white/10 border-white/15 text-slate-300'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Your Hand ({trickHand.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setTricksModalTab('shop')}
                className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                  tricksModalTab === 'shop'
                    ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                    : 'bg-white/5 hover:bg-white/10 border-white/15 text-slate-300'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Shop ({save.coins}c)</span>
              </button>
            </div>

            {tricksModalTab === 'hand' ? (
              trickHand.length === 0 ? (
                <div className="rounded-xl bg-black/30 border border-white/10 p-4 text-center space-y-2.5">
                  <p className="text-xs sm:text-sm text-slate-300">
                    No Theorem Tricks in hand right now. Draw 1 each round or pick one up in the Shop.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTricksModalTab('shop')}
                    className="btn-game-play min-h-[42px] px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs font-bold"
                  >
                    Open Shop
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2">
                  {trickHand.map((card) => {
                    const def = TRICK_CARDS[card.id];
                    const unlocked = playerLoad >= def.minLoad;
                    const phaseOk = isTrickPhaseOk(card.id);
                    const playable = unlocked && phaseOk;
                    return (
                      <button
                        key={card.uid}
                        type="button"
                        disabled={!playable}
                        onClick={() => handlePlayTrick(card)}
                        className={`min-h-[60px] text-left p-3 rounded-xl border transition-all flex items-start gap-2.5 ${
                          playable
                            ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/60 text-white active:scale-[0.98]'
                            : 'bg-white/5 border-white/10 text-slate-400 opacity-65 cursor-not-allowed'
                        }`}
                      >
                        <span className="text-lg font-mono-num font-bold shrink-0 leading-none pt-0.5 text-amber-300">
                          {def.sym}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-xs sm:text-sm truncate text-white">
                              {def.name}
                            </span>
                            <span
                              className={`font-mono-num text-[10px] font-bold shrink-0 ${
                                playable ? 'text-emerald-300' : 'text-rose-300'
                              }`}
                            >
                              {!unlocked
                                ? `Need Σx ≥ ${def.minLoad}`
                                : !phaseOk
                                ? card.id === 'peek'
                                  ? 'After Permute'
                                  : 'Before Lock In'
                                : 'Use Now'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-300 leading-snug mt-0.5">{def.blurb}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(Object.keys(TRICK_CARDS) as TrickCardId[]).map((id) => {
                  const def = TRICK_CARDS[id];
                  const pouchFull = trickHand.length >= maxHandSize + 1;
                  const canAfford = save.coins >= def.costCredits && !pouchFull;
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={!canAfford}
                      onClick={() => handleBuyTrick(id)}
                      className="min-h-[68px] text-left p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 disabled:opacity-45 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs sm:text-sm text-white">
                          {def.sym} {def.name}
                        </span>
                        <span className="font-mono-num text-xs font-bold text-amber-300">
                          {def.costCredits}c
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug">{def.blurb}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Trial End Modal */}
      {phase === 'match_end' && matchResult && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-[#19060d] border border-rose-400/40 p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl space-y-4 animate-panel-in">
            <div className="flex items-center gap-3">
              <CharacterAvatar
                characterId={rival.characterId}
                size="lg"
                mood={matchResult.won ? 'danger' : 'acting'}
              />
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-2xl font-extrabold text-white flex items-center gap-2">
                  {matchResult.won ? (
                    <Trophy className="w-5 h-5 text-amber-300 shrink-0" />
                  ) : (
                    <Skull className="w-5 h-5 text-rose-400 shrink-0" />
                  )}
                  <span>
                    {matchResult.supercritical
                      ? 'SUPERCRITICAL!'
                      : matchResult.won
                      ? `Trial #${stage} Cleared!`
                      : 'Domain Overflow!'}
                  </span>
                </h2>
                <p className="text-xs text-slate-300">
                  {matchResult.won
                    ? `${rival.name} overflowed at ${rivalLoad}/${rival.limit}.`
                    : `${rival.name} outlasted your threshold (${playerLoad}/${playerLimit}).`}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-black/35 border border-white/15 p-3.5 text-xs sm:text-sm space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-300">Formula Experience Earned</span>
                <strong className="font-mono-num text-emerald-300">+{matchResult.earnedXp} XP</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-300">
                  Credits Earned {matchResult.supercritical ? '(2× Supercritical!)' : ''}
                </span>
                <strong className="font-mono-num text-amber-300">+{matchResult.earnedCredits} Credits</strong>
              </div>
              {matchResult.leveledUp && (
                <div className="pt-1.5 border-t border-white/10 text-amber-200 font-bold flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>Rank Up! Rank {save.level} — Critical Limit &amp; Seals Upgraded!</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2.5">
              {matchResult.won ? (
                <button
                  type="button"
                  onClick={() => startStage(stage + 1, seals, save)}
                  className="btn-game-cta flex-1 min-h-[46px] px-5 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-sm"
                >
                  Next Challenger (#{stage + 1})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => startStage(1, undefined, save)}
                  className="btn-game-cta flex-1 min-h-[46px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
                >
                  Retry Gauntlet
                </button>
              )}
              <button
                type="button"
                onClick={onBack}
                className="btn-game-play min-h-[46px] px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 font-semibold text-sm"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
