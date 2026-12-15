import React, { useCallback, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Filter,
  Flame,
  FlaskConical,
  HelpCircle,
  Layers,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import { getActionTones } from '../game/actionTone';
import {
  CARD_META,
  getCardActionsForTarget,
  type ActionOption,
  type PlayerState,
} from '../game/cards';
import {
  ACADEMY_CATEGORIES,
  buildQuizRound,
  CARD_ACADEMY_BY_ID,
  CARD_ACADEMY_ENTRIES,
  getCardTypeBadgeLabel,
  loadCardAcademySave,
  saveCardAcademySave,
  type AcademyActivityMode,
  type AcademyCategory,
  type AcademyQuestion,
  type CardAcademySave,
} from '../game/cardAcademy';
import {
  formatApprox,
  formatValue,
  isZero,
  type MathValue,
} from '../game/mathEngine';
import {
  playDuelCardFx,
  playErrorBuzz,
  playTone,
  playWinFanfare,
} from '../game/soundFx';
import { DuelCard } from './CardPlayEffects';

interface CardAcademyViewProps {
  soundEnabled: boolean;
  onBack: () => void;
  onSaveUpdated?: (save: CardAcademySave) => void;
}

const OPPONENT_PREF_CARDS = new Set(['block', 'cap2', 'swap', 'bomb', 'thief', 'plague']);

const ACTIVITY_TABS: Array<{
  id: AcademyActivityMode;
  label: string;
  shortDesc: string;
}> = [
  { id: 'mixed', label: 'Mixed Challenge', shortDesc: 'Equations, ID & real math' },
  { id: 'flashcards', label: 'Flash Cards', shortDesc: 'All 43 cards + live lab' },
  { id: 'multiple_choice', label: 'Multiple Choice', shortDesc: 'Formulas & interactions' },
  { id: 'identification', label: 'Card ID', shortDesc: 'Spot the matching card' },
];

type AcademyModal = null | 'activity' | 'category' | 'details' | 'lab';

export default function CardAcademyView({
  soundEnabled,
  onBack,
  onSaveUpdated,
}: CardAcademyViewProps) {
  const [activity, setActivity] = useState<AcademyActivityMode>('mixed');
  const [activeModal, setActiveModal] = useState<AcademyModal>(null);
  const [save, setSave] = useState<CardAcademySave>(() => loadCardAcademySave());

  // Flash Cards + Live Equation Lab state
  const [selectedCategory, setSelectedCategory] = useState<'All' | AcademyCategory>('All');
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [labPresetIdx, setLabPresetIdx] = useState(0);
  const [labInteg, setLabInteg] = useState(false);
  const [labLimit, setLabLimit] = useState(false);
  const [labDelta, setLabDelta] = useState(false);
  const [labChaos, setLabChaos] = useState(false);
  const [labResult, setLabResult] = useState<{
    actionLabel: string;
    beforeStr: string;
    afterVal: MathValue;
    note?: string;
  } | null>(null);

  // Quiz state (used for Mixed Challenge, Multiple Choice, Identification)
  const [questions, setQuestions] = useState<AcademyQuestion[]>(() => buildQuizRound('mixed', 8));
  const [qIdx, setQIdx] = useState(0);
  const [pickedOptionIdx, setPickedOptionIdx] = useState<number | null>(null);
  const [pickedCardId, setPickedCardId] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [roundBestStreak, setRoundBestStreak] = useState(0);
  const [roundDone, setRoundDone] = useState(false);

  const persistSave = useCallback(
    (updater: (prev: CardAcademySave) => CardAcademySave) => {
      setSave((prev) => {
        const next = updater(prev);
        saveCardAcademySave(next);
        onSaveUpdated?.(next);
        return next;
      });
    },
    [onSaveUpdated]
  );

  const filteredEntries = useMemo(() => {
    if (selectedCategory === 'All') return CARD_ACADEMY_ENTRIES;
    return CARD_ACADEMY_ENTRIES.filter((e) => e.category === selectedCategory);
  }, [selectedCategory]);

  const activeEntry = filteredEntries[cardIndex] ?? filteredEntries[0] ?? CARD_ACADEMY_ENTRIES[0];
  const activeMeta = CARD_META[activeEntry.cardId];
  const activePreset =
    activeEntry.samplePresets[labPresetIdx] ?? activeEntry.samplePresets[0];
  const isMastered = save.masteredCardIds.includes(activeEntry.cardId);
  const activeActivityMeta = ACTIVITY_TABS.find((t) => t.id === activity) ?? ACTIVITY_TABS[0];

  const resetLabForCard = useCallback((cardId: string) => {
    setLabPresetIdx(0);
    setLabInteg(false);
    setLabLimit(false);
    setLabDelta(false);
    setLabChaos(CARD_META[cardId]?.type === 'chaos');
    setLabResult(null);
  }, []);

  const selectCategory = (cat: 'All' | AcademyCategory) => {
    playTone(soundEnabled, 480, 0.05, 'triangle', 0.04);
    setSelectedCategory(cat);
    setCardIndex(0);
    setFlipped(false);
    setActiveModal(null);
    const first =
      cat === 'All'
        ? CARD_ACADEMY_ENTRIES[0]
        : CARD_ACADEMY_ENTRIES.find((e) => e.category === cat) ?? CARD_ACADEMY_ENTRIES[0];
    resetLabForCard(first.cardId);
  };

  const stepFlashCard = (delta: number) => {
    if (filteredEntries.length === 0) return;
    playTone(soundEnabled, 520, 0.05, 'triangle', 0.045);
    const nextIdx = (cardIndex + delta + filteredEntries.length) % filteredEntries.length;
    setCardIndex(nextIdx);
    setFlipped(false);
    setActiveModal(null);
    resetLabForCard(filteredEntries[nextIdx].cardId);
  };

  const jumpToCardById = (cardId: string) => {
    const entry = CARD_ACADEMY_BY_ID[cardId];
    if (!entry) return;
    playTone(soundEnabled, 560, 0.06, 'sine', 0.05);
    setActivity('flashcards');
    setSelectedCategory('All');
    const idx = CARD_ACADEMY_ENTRIES.findIndex((e) => e.cardId === cardId);
    setCardIndex(idx >= 0 ? idx : 0);
    setFlipped(true);
    resetLabForCard(cardId);
    setActiveModal('lab');
  };

  const toggleMastered = (cardId: string) => {
    const already = save.masteredCardIds.includes(cardId);
    playTone(soundEnabled, already ? 360 : 740, 0.09, 'sine', 0.06);
    persistSave((prev) => ({
      ...prev,
      masteredCardIds: already
        ? prev.masteredCardIds.filter((id) => id !== cardId)
        : [...prev.masteredCardIds, cardId],
    }));
  };

  const startQuizRound = useCallback(
    (mode: Exclude<AcademyActivityMode, 'flashcards'>) => {
      setQuestions(buildQuizRound(mode, 8));
      setQIdx(0);
      setPickedOptionIdx(null);
      setPickedCardId(null);
      setScore(0);
      setCorrectCount(0);
      setStreak(0);
      setRoundBestStreak(0);
      setRoundDone(false);
    },
    []
  );

  const handleSwitchActivity = (next: AcademyActivityMode) => {
    setActiveModal(null);
    if (next === activity) return;
    playTone(soundEnabled, 540, 0.06, 'triangle', 0.05);
    setActivity(next);
    if (next !== 'flashcards') {
      startQuizRound(next);
    }
  };

  // Live Formula Lab evaluation
  const labTargetPlayer: PlayerState = useMemo(() => {
    const isSelf = !OPPONENT_PREF_CARDS.has(activeEntry.cardId);
    return {
      idx: isSelf ? 0 : 1,
      name: isSelf ? 'Self' : 'Rival',
      isCPU: false,
      value: activePreset.value,
      integralActive: labInteg,
      limitActive: labLimit,
      deltaActive: labDelta,
      hand: [
        { uid: 901, id: '1' },
        { uid: 902, id: '3' },
        { uid: 903, id: '5' },
        { uid: 904, id: 'e' },
      ],
      finished: false,
      finishOrder: null,
    };
  }, [activeEntry.cardId, activePreset.value, labDelta, labInteg, labLimit]);

  const labSelfTarget = !OPPONENT_PREF_CARDS.has(activeEntry.cardId);

  const labActions = useMemo(
    () =>
      getCardActionsForTarget(
        activeEntry.cardId,
        labTargetPlayer,
        labTargetPlayer,
        labSelfTarget,
        labChaos
      ),
    [activeEntry.cardId, labChaos, labSelfTarget, labTargetPlayer]
  );

  const labTones = useMemo(
    () =>
      getActionTones(
        labActions,
        activePreset.value,
        labInteg,
        labSelfTarget,
        labLimit,
        labDelta,
        activePreset.value
      ),
    [activePreset.value, labActions, labDelta, labInteg, labLimit, labSelfTarget]
  );

  const handleRunLabAction = (act: ActionOption) => {
    if (!act.legal || !act.nextVal) {
      playErrorBuzz(soundEnabled);
      setLabResult({
        actionLabel: act.label,
        beforeStr: formatValue(activePreset.value),
        afterVal: activePreset.value,
        note: act.reason || 'Blocked under current target/effects.',
      });
      return;
    }

    const hitZero = isZero(act.nextVal);
    playDuelCardFx(soundEnabled, {
      kind: 'play',
      cardId: activeEntry.cardId,
      cardType: activeMeta.type,
      isAttack: !labSelfTarget,
      activatedIntegral: !labInteg && Boolean(act.nextInteg),
      canceledIntegral: labInteg && act.nextInteg === false && activeEntry.cardId === 'deriv',
      activatedLimit: !labLimit && Boolean(act.nextLimit),
      canceledLimit: labLimit && act.nextLimit === false && ['mul2', 'sq', 'cube', 'triple'].includes(activeEntry.cardId),
      activatedDelta: !labDelta && Boolean(act.nextDelta),
      triggeredDelta: labDelta && act.nextDelta === false && (activeMeta.type === 'number' || activeMeta.type === 'constant'),
      purgedEffects: activeEntry.cardId === 'nabla' && (labInteg || labLimit || labDelta),
      hitZero,
    });

    const notes: string[] = [];
    if (hitZero) notes.push('Exact 0 reached (Safe!)');
    if (labInteg && act.nextInteg === false) notes.push('∫ Curse lifted!');
    if (!labInteg && act.nextInteg) notes.push('∫ Curse applied');
    if (labLimit && act.nextLimit === false) notes.push('lim Shield shattered!');
    if (!labLimit && act.nextLimit) notes.push('lim Shield active');
    if (labDelta && act.nextDelta === false) notes.push('Δ ×2 doubled this play!');
    if (!labDelta && act.nextDelta) notes.push('Δ ×2 Curse active');
    if (act.isSwapTargets) {
      notes.push(labChaos ? 'Swaps Target Numbers, effects, AND hands!' : 'Swaps Target Numbers & active effects!');
    }

    setLabResult({
      actionLabel: act.label,
      beforeStr: formatValue(activePreset.value),
      afterVal: act.nextVal,
      note: notes.join(' · ') || undefined,
    });
  };

  // Quiz handlers
  const currentQ = questions[qIdx];
  const answered = pickedOptionIdx !== null || pickedCardId !== null;
  const isCurrentCorrect = Boolean(
    currentQ &&
      ((currentQ.kind === 'multiple_choice' && pickedOptionIdx === currentQ.correctIndex) ||
        (currentQ.kind === 'identification' && pickedCardId === currentQ.correctCardId))
  );

  const finalizeQuestionResult = (correct: boolean, relatedIds: string[]) => {
    if (correct) {
      const nextStreak = streak + 1;
      const pts = 100 + streak * 25;
      const nextScore = score + pts;
      const nextCorrect = correctCount + 1;
      const nextBestStreak = Math.max(roundBestStreak, nextStreak);
      setScore(nextScore);
      setCorrectCount(nextCorrect);
      setStreak(nextStreak);
      setRoundBestStreak(nextBestStreak);
      playTone(soundEnabled, 660 + Math.min(4, streak) * 55, 0.12, 'triangle', 0.06);

      persistSave((prev) => {
        const merged = Array.from(new Set([...prev.masteredCardIds, ...relatedIds.filter((id) => Boolean(CARD_META[id]))]));
        return {
          ...prev,
          masteredCardIds: merged,
          bestGauntletScore: Math.max(prev.bestGauntletScore, nextScore),
          bestStreak: Math.max(prev.bestStreak, nextBestStreak),
        };
      });
    } else {
      setStreak(0);
      playErrorBuzz(soundEnabled);
    }
  };

  const submitMcOption = (idx: number) => {
    if (!currentQ || answered) return;
    setPickedOptionIdx(idx);
    finalizeQuestionResult(idx === currentQ.correctIndex, currentQ.relatedCardIds);
  };

  const submitIdCard = (cardId: string) => {
    if (!currentQ || answered) return;
    setPickedCardId(cardId);
    finalizeQuestionResult(cardId === currentQ.correctCardId, currentQ.relatedCardIds);
  };

  const advanceQuestion = () => {
    if (qIdx + 1 >= questions.length) {
      setRoundDone(true);
      if (correctCount >= Math.ceil(questions.length * 0.6)) {
        playWinFanfare(soundEnabled);
      } else {
        playTone(soundEnabled, 523.25, 0.14, 'sine', 0.06);
      }
      persistSave((prev) => ({
        ...prev,
        bestGauntletScore: Math.max(prev.bestGauntletScore, score),
        bestStreak: Math.max(prev.bestStreak, roundBestStreak),
        quizzesCompleted: prev.quizzesCompleted + 1,
      }));
      return;
    }
    playTone(soundEnabled, 520, 0.06, 'triangle', 0.045);
    setQIdx((i) => i + 1);
    setPickedOptionIdx(null);
    setPickedCardId(null);
  };

  return (
    <main className="relative z-10 flex-1 min-h-0 overflow-y-auto w-full max-w-[920px] mx-auto px-3 sm:px-6 py-3 sm:py-5 pb-[max(1rem,env(safe-area-inset-bottom))] flex flex-col gap-3 sm:gap-4">
      {/* Compact Top Bar — Single Activity Selector Button instead of laying out all modes at once */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="btn-game-play min-h-[44px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs sm:text-sm font-bold text-white inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTone(soundEnabled, 520, 0.05, 'triangle', 0.04);
              setActiveModal('activity');
            }}
            className="btn-game-choice min-h-[44px] px-3.5 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-xs sm:text-sm font-bold text-white inline-flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-sky-300 shrink-0" />
            <span>{activeActivityMeta.label}</span>
            <ChevronDown className="w-4 h-4 text-sky-200 shrink-0" />
          </button>
        </div>

        <div className="flex items-center gap-3 sm:gap-4 text-xs font-semibold text-slate-200">
          <div className="inline-flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-sky-300 shrink-0" />
            <span>
              Mastered:{' '}
              <strong className="font-mono-num text-white">
                {save.masteredCardIds.length}/{CARD_ACADEMY_ENTRIES.length}
              </strong>
            </span>
          </div>
          {save.bestGauntletScore > 0 && (
            <div className="inline-flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
              <span>
                Best:{' '}
                <strong className="font-mono-num text-amber-200">{save.bestGauntletScore}</strong>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ==================== FLASH CARDS (CLEAN PROGRESSIVE LAYOUT) ==================== */}
      {activity === 'flashcards' && (
        <section className="rounded-2xl arena-panel border border-white/15 p-4 sm:p-6 space-y-4">
          {/* Top Flashcard Bar with dedicated Category button */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setActiveModal('category')}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/15 text-xs font-bold text-white inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Filter className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>
                  {selectedCategory} ({filteredEntries.length})
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              </button>

              <span className="text-xs font-semibold text-slate-300">
                <strong className="font-mono-num text-white">
                  {cardIndex + 1}/{filteredEntries.length}
                </strong>{' '}
                · {getCardTypeBadgeLabel(activeMeta.type)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleMastered(activeEntry.cardId)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 whitespace-nowrap ${
                  isMastered
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-white/8 border-white/15 text-slate-200 hover:bg-white/12'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{isMastered ? 'Mastered' : 'Mark Mastered'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playTone(soundEnabled, 580, 0.06, 'sine', 0.05);
                  setFlipped((f) => !f);
                }}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold bg-sky-500 hover:bg-sky-400 text-slate-950 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{flipped ? 'Show Front' : 'Flip Card'}</span>
              </button>
            </div>
          </div>

          {!flipped ? (
            <div
              onClick={() => {
                playTone(soundEnabled, 580, 0.06, 'sine', 0.05);
                setFlipped(true);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setFlipped(true);
                }
              }}
              className="cursor-pointer rounded-2xl bg-black/25 border border-white/12 hover:border-sky-400/50 p-6 sm:p-8 flex flex-col items-center text-center gap-4 transition-colors"
            >
              <div className="pointer-events-none">
                <DuelCard
                  card={{ uid: 1, id: activeEntry.cardId }}
                  selectable={false}
                  isSelected={false}
                />
              </div>
              <div className="space-y-1 max-w-md">
                <h2 className="font-display text-2xl font-extrabold text-white">
                  {activeMeta.sym} · {activeMeta.name}
                </h2>
                <p className="text-sm text-slate-300">
                  {activeEntry.realMathMeaning
                    ? 'Recall what happens in real mathematics, its game rule, and interactions.'
                    : 'Recall its Chaos rule, interactions, and math fun fact.'}
                </p>
                <p className="text-xs font-bold text-sky-300 pt-1">
                  Tap card to flip
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Calm Core Card Summary */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 rounded-xl bg-black/25 border border-white/12 p-4">
                <div className="pointer-events-none shrink-0 mx-auto sm:mx-0">
                  <DuelCard
                    card={{ uid: 1, id: activeEntry.cardId }}
                    selectable={false}
                    isSelected={false}
                  />
                </div>
                <div className="space-y-2.5 flex-1 min-w-0">
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                    {activeMeta.sym} — {activeMeta.name}
                  </h2>

                  {activeEntry.realMathMeaning && activeEntry.realMathEquation && (
                    <div className="rounded-xl bg-sky-950/60 border border-sky-400/35 px-3.5 py-2.5 space-y-1.5">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-sky-300">
                        In Real Math (Mathematical World)
                      </span>
                      <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                        {activeEntry.realMathMeaning}
                      </p>
                      <div className="rounded-lg bg-black/35 border border-sky-400/20 px-2.5 py-1.5 font-mono-num text-xs sm:text-sm font-bold text-sky-100">
                        Example: {activeEntry.realMathEquation}
                      </div>
                    </div>
                  )}

                  <div className="rounded-xl bg-emerald-950/60 border border-emerald-400/35 px-3.5 py-2.5 space-y-1">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                      In | Zero | (Game Rule &amp; Play Example)
                    </span>
                    <p className="text-xs sm:text-sm text-amber-200 font-semibold">
                      {activeEntry.formula}
                    </p>
                    <span className="block font-mono-num text-xs sm:text-sm font-bold text-white">
                      {activeEntry.gameEquation}
                    </span>
                  </div>
                </div>
              </div>

              {/* Focused Action Buttons instead of dumping Interactions, Fun Fact & Lab all at once */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    playTone(soundEnabled, 520, 0.05, 'triangle', 0.04);
                    setActiveModal('details');
                  }}
                  className="btn-game-choice min-h-[48px] px-4 py-2.5 rounded-xl bg-white/7 hover:bg-white/12 border border-white/15 text-xs sm:text-sm font-bold text-white inline-flex items-center justify-between gap-2"
                >
                  <span className="inline-flex items-center gap-2">
                    <Layers className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>Interactions &amp; Fun Fact</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTone(soundEnabled, 560, 0.05, 'triangle', 0.045);
                    setActiveModal('lab');
                  }}
                  className="btn-game-choice min-h-[48px] px-4 py-2.5 rounded-xl bg-sky-500/18 hover:bg-sky-500/26 border border-sky-400/45 text-xs sm:text-sm font-bold text-sky-100 inline-flex items-center justify-between gap-2"
                >
                  <span className="inline-flex items-center gap-2">
                    <FlaskConical className="w-4 h-4 text-sky-300 shrink-0" />
                    <span>Open Live Equation Lab</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-sky-300 shrink-0" />
                </button>
              </div>
            </div>
          )}

          {/* Flashcard Footer Controls */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => stepFlashCard(-1)}
              className="btn-game-play min-h-[44px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs sm:text-sm font-bold text-white inline-flex items-center gap-1.5"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Prev</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const rand = Math.floor(Math.random() * filteredEntries.length);
                setCardIndex(rand);
                setFlipped(false);
                resetLabForCard(filteredEntries[rand].cardId);
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/6 hover:bg-white/12 border border-white/12 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Random</span>
            </button>

            <button
              type="button"
              onClick={() => stepFlashCard(1)}
              className="btn-game-cta min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* ==================== QUIZ ARENA (MIXED / MC / IDENTIFICATION) ==================== */}
      {activity !== 'flashcards' && (
        <section className="rounded-2xl arena-panel border border-white/15 p-4 sm:p-6 space-y-4">
          {roundDone ? (
            <div className="text-center space-y-4 py-4">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-300 mx-auto">
                <Trophy className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                  Round Complete!
                </h2>
                <p className="text-sm text-slate-300">
                  You solved <strong className="text-white font-mono-num">{correctCount}</strong> of{' '}
                  <strong className="text-white font-mono-num">{questions.length}</strong> challenges.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5 max-w-md mx-auto">
                <div className="rounded-xl bg-black/30 border border-white/12 p-3">
                  <div className="text-[11px] text-slate-400 font-semibold">Score</div>
                  <div className="font-mono-num text-xl font-extrabold text-amber-300">{score}</div>
                </div>
                <div className="rounded-xl bg-black/30 border border-white/12 p-3">
                  <div className="text-[11px] text-slate-400 font-semibold">Accuracy</div>
                  <div className="font-mono-num text-xl font-extrabold text-emerald-300">
                    {Math.round((correctCount / Math.max(1, questions.length)) * 100)}%
                  </div>
                </div>
                <div className="rounded-xl bg-black/30 border border-white/12 p-3">
                  <div className="text-[11px] text-slate-400 font-semibold">Max Streak</div>
                  <div className="font-mono-num text-xl font-extrabold text-sky-300">
                    {roundBestStreak}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => startQuizRound(activity)}
                  className="btn-game-cta min-h-[46px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm inline-flex items-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Play New Round</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchActivity('flashcards')}
                  className="btn-game-play min-h-[46px] px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-sm inline-flex items-center gap-2"
                >
                  <BookOpen className="w-4 h-4 text-sky-300" />
                  <span>Review Flash Cards</span>
                </button>
              </div>
            </div>
          ) : currentQ ? (
            <>
              {/* Score / Progress Strip */}
              <div className="flex items-center justify-between gap-2 flex-wrap pb-2 border-b border-white/10">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
                  <span className="font-mono-num text-white">
                    Question {qIdx + 1} / {questions.length}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-sky-300">
                    {currentQ.kind === 'identification' ? 'Identification' : 'Multiple Choice'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300">{currentQ.topic}</span>
                </div>

                <div className="flex items-center gap-3 text-xs font-bold">
                  {streak > 0 && (
                    <span className="inline-flex items-center gap-1 text-orange-300">
                      <Flame className="w-3.5 h-3.5" />
                      <span className="font-mono-num">{streak}x</span>
                    </span>
                  )}
                  <span className="font-mono-num text-amber-200">Score {score}</span>
                </div>
              </div>

              {/* Question Prompt */}
              <div className="space-y-2.5">
                <h2 className="font-display text-lg sm:text-xl font-bold text-white leading-snug">
                  {currentQ.prompt}
                </h2>
                {currentQ.equationBanner && (
                  <div className="rounded-xl bg-black/35 border border-sky-400/35 px-4 py-3 font-mono-num text-sm sm:text-base font-bold text-sky-100">
                    {currentQ.equationBanner}
                  </div>
                )}
              </div>

              {/* Answer Choices */}
              {currentQ.kind === 'multiple_choice' && currentQ.options && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {currentQ.options.map((opt, idx) => {
                    const isPicked = pickedOptionIdx === idx;
                    const isRight = idx === currentQ.correctIndex;
                    let cls =
                      'bg-white/6 hover:bg-white/12 border-white/15 text-slate-100';
                    if (answered) {
                      if (isRight) {
                        cls = 'bg-emerald-600/25 border-emerald-400 text-emerald-100';
                      } else if (isPicked) {
                        cls = 'bg-rose-600/25 border-rose-400 text-rose-100';
                      } else {
                        cls = 'bg-white/4 border-white/10 text-slate-400 opacity-75';
                      }
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={answered}
                        onClick={() => submitMcOption(idx)}
                        className={`btn-game-choice min-h-[54px] text-left p-3.5 rounded-xl border text-sm font-semibold flex items-center justify-between gap-2.5 ${cls}`}
                      >
                        <span>{opt}</span>
                        {answered && isRight && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                        )}
                        {answered && isPicked && !isRight && (
                          <XCircle className="w-4 h-4 text-rose-300 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {currentQ.kind === 'identification' && currentQ.cardChoices && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  {currentQ.cardChoices.map((cid, idx) => {
                    const isPicked = pickedCardId === cid;
                    const isRight = cid === currentQ.correctCardId;
                    const meta = CARD_META[cid];
                    return (
                      <div
                        key={cid}
                        className={`rounded-2xl p-2.5 border flex flex-col items-center gap-2 transition-colors ${
                          answered
                            ? isRight
                              ? 'bg-emerald-600/20 border-emerald-400'
                              : isPicked
                              ? 'bg-rose-600/20 border-rose-400'
                              : 'bg-white/4 border-white/10 opacity-70'
                            : 'bg-white/5 border-white/12'
                        }`}
                      >
                        <DuelCard
                          card={{ uid: idx + 1, id: cid }}
                          selectable={!answered}
                          isSelected={isPicked}
                          fluidMobile
                          onSelect={() => submitIdCard(cid)}
                        />
                        {answered && (
                          <span
                            className={`text-xs font-bold text-center ${
                              isRight
                                ? 'text-emerald-200'
                                : isPicked
                                ? 'text-rose-200'
                                : 'text-slate-400'
                            }`}
                          >
                            {isRight ? `✓ ${meta?.name}` : isPicked ? `✗ ${meta?.name}` : meta?.name}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Explanation Feedback + Next Button */}
              {answered && (
                <div
                  className={`rounded-xl border p-3.5 sm:p-4 space-y-3 ${
                    isCurrentCorrect
                      ? 'bg-emerald-950/60 border-emerald-400/45'
                      : 'bg-rose-950/50 border-rose-400/45'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="space-y-1 flex-1 min-w-[200px]">
                      <div className="font-display font-bold text-sm text-white flex items-center gap-1.5">
                        {isCurrentCorrect ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                            <span>Correct!</span>
                          </>
                        ) : (
                          <>
                            <HelpCircle className="w-4 h-4 text-rose-300 shrink-0" />
                            <span>Not quite — here&apos;s how it works:</span>
                          </>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                        {currentQ.explanation}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {currentQ.relatedCardIds[0] && (
                        <button
                          type="button"
                          onClick={() => jumpToCardById(currentQ.relatedCardIds[0])}
                          className="min-h-[42px] px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-sky-200 whitespace-nowrap"
                        >
                          Inspect {CARD_META[currentQ.relatedCardIds[0]]?.sym} Lab
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={advanceQuestion}
                        className="btn-game-cta min-h-[42px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <span>
                          {qIdx + 1 >= questions.length ? 'Finish Round' : 'Next Question'}
                        </span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </section>
      )}

      {/* ==================== MODAL 1: ACTIVITY MODE PICKER ==================== */}
      {activeModal === 'activity' && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl arena-panel border border-white/20 p-5 space-y-3 shadow-2xl animate-panel-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-extrabold text-white">
                  Choose Study Mode
                </h2>
                <p className="text-xs text-slate-300">
                  Pick one activity to focus on at a time.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setActiveModal(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {ACTIVITY_TABS.map((tab) => {
                const selected = activity === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSwitchActivity(tab.id)}
                    className={`btn-game-choice w-full min-h-[56px] text-left px-4 py-3 rounded-xl border flex items-center justify-between gap-3 ${
                      selected
                        ? 'bg-sky-500/20 border-sky-400 text-white'
                        : 'bg-white/6 hover:bg-white/10 border-white/12 text-slate-200'
                    }`}
                  >
                    <div>
                      <span className="block font-display font-bold text-sm text-white">
                        {tab.label}
                      </span>
                      <span className="block text-xs text-slate-300">{tab.shortDesc}</span>
                    </div>
                    {selected && <CheckCircle2 className="w-4 h-4 text-sky-300 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 2: FLASHCARD CATEGORY PICKER ==================== */}
      {activeModal === 'category' && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl arena-panel border border-white/20 p-5 space-y-3 shadow-2xl animate-panel-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-white">
                Filter Card Deck
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setActiveModal(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5 max-h-[65dvh] overflow-y-auto pr-1">
              {(['All', ...ACADEMY_CATEGORIES] as const).map((cat) => {
                const count =
                  cat === 'All'
                    ? CARD_ACADEMY_ENTRIES.length
                    : CARD_ACADEMY_ENTRIES.filter((e) => e.category === cat).length;
                const selected = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => selectCategory(cat)}
                    className={`w-full min-h-[46px] px-3.5 py-2 rounded-xl border text-left text-sm font-bold flex items-center justify-between gap-2 ${
                      selected
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-white/6 hover:bg-white/12 text-slate-100 border-white/12'
                    }`}
                  >
                    <span>{cat}</span>
                    <span className="font-mono-num text-xs opacity-85">{count} cards</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 3: INTERACTIONS & FUN FACT ==================== */}
      {activeModal === 'details' && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl arena-panel border border-white/20 p-5 space-y-4 shadow-2xl animate-panel-in max-h-[85dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-white">
                {activeMeta.sym} — {activeMeta.name}
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setActiveModal(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-white/5 border border-white/12 p-3.5 space-y-2">
              <h3 className="font-display text-sm font-bold text-sky-200 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-sky-300 shrink-0" />
                <span>Card Interactions</span>
              </h3>
              <ul className="space-y-1.5 text-xs sm:text-sm text-slate-200 leading-relaxed list-disc pl-4">
                {activeEntry.interactions.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-3.5 space-y-2">
              <h3 className="font-display text-sm font-bold text-amber-200 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                <span>Math Fun Fact</span>
              </h3>
              <p className="text-xs sm:text-sm text-amber-50/90 leading-relaxed">
                {activeEntry.funFact}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 4: LIVE EQUATION LAB ==================== */}
      {activeModal === 'lab' && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl arena-panel border border-sky-400/35 p-5 space-y-3.5 shadow-2xl animate-panel-in max-h-[88dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-extrabold text-white flex items-center gap-2">
                  <FlaskConical className="w-5 h-5 text-sky-300 shrink-0" />
                  <span>{activeMeta.sym} Live Equation Lab</span>
                </h2>
                <p className="text-xs text-slate-300">
                  Target ({labSelfTarget ? 'Self' : 'Rival'}):{' '}
                  <strong className="font-mono-num text-white">
                    {formatValue(activePreset.value)}
                  </strong>
                  {formatApprox(activePreset.value) ? ` (${formatApprox(activePreset.value)})` : ''}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setActiveModal(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Preset Targets */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Sample Target
              </span>
              <div className="flex flex-wrap gap-1.5">
                {activeEntry.samplePresets.map((preset, idx) => (
                  <button
                    key={`${activeEntry.cardId}-preset-${idx}`}
                    type="button"
                    onClick={() => {
                      setLabPresetIdx(idx);
                      setLabResult(null);
                    }}
                    className={`min-h-[38px] px-3 py-1 rounded-lg font-mono-num text-xs font-bold border ${
                      labPresetIdx === idx
                        ? 'bg-sky-500 text-slate-950 border-sky-400'
                        : 'bg-white/8 text-slate-200 border-white/12 hover:bg-white/15'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Effect Modifiers */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Active Status / Rules
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: '∫ Curse', active: labInteg, toggle: () => setLabInteg((v) => !v) },
                  { label: 'lim Shield', active: labLimit, toggle: () => setLabLimit((v) => !v) },
                  { label: 'Δ ×2', active: labDelta, toggle: () => setLabDelta((v) => !v) },
                  { label: 'Chaos Rules', active: labChaos, toggle: () => setLabChaos((v) => !v) },
                ].map((mod) => (
                  <button
                    key={mod.label}
                    type="button"
                    onClick={() => {
                      mod.toggle();
                      setLabResult(null);
                    }}
                    className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-bold border ${
                      mod.active
                        ? 'bg-violet-500/30 border-violet-300 text-violet-100'
                        : 'bg-white/5 border-white/12 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {mod.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Actions */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Test Card Action
              </span>
              <div className="flex flex-wrap gap-2">
                {labActions.map((act, idx) => {
                  const tone = labTones[idx];
                  const preview = act.legal && act.nextVal ? formatValue(act.nextVal) : 'Blocked';
                  return (
                    <button
                      key={`${activeEntry.cardId}-act-${idx}`}
                      type="button"
                      onClick={() => handleRunLabAction(act)}
                      className={`btn-game-play min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border inline-flex items-center gap-2 ${tone.className}`}
                    >
                      <span>{act.label}</span>
                      <span className="font-mono-num text-xs opacity-90">
                        {act.isSwapTargets ? '⇄' : '→'} {preview}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {labResult && (
              <div className="rounded-xl bg-emerald-950/60 border border-emerald-400/35 px-3.5 py-2.5 text-xs sm:text-sm text-emerald-100 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <strong className="text-white">{labResult.actionLabel}:</strong>{' '}
                  <span className="font-mono-num">
                    {labResult.beforeStr} → {formatValue(labResult.afterVal)}
                  </span>
                  {formatApprox(labResult.afterVal) ? (
                    <span className="font-mono-num text-emerald-200/80 ml-1.5">
                      ({formatApprox(labResult.afterVal)})
                    </span>
                  ) : null}
                </div>
                {labResult.note && (
                  <span className="text-xs font-semibold text-amber-200">
                    {labResult.note}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
