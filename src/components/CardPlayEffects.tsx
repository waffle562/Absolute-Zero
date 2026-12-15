import React, { Component, Suspense, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CARD_META, CardInstance, CardType } from '../game/cards';

const LazyCardFx3D = React.lazy(() => import('./CardFx3D'));

class Fx3DErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

export function preloadCardFx3D(): void {
  void import('./CardFx3D').catch(() => {});
}

export const CARD_EFFECT_DURATION_MS = 4500;
const EFFECT_DURATION_SEC = 4.5;
const FADE_OUT_SEC = 0.5;

export type FxSpeed = 'normal' | 'fast' | 'off';

export function getFxDurationMs(speed: FxSpeed): number {
  if (speed === 'fast') return 1500;
  if (speed === 'off') return 0;
  return CARD_EFFECT_DURATION_MS;
}

export interface CardPlayEvent {
  uid: number;
  kind: 'play' | 'discard';
  cardId: string;
  actorIdx: number;
  actorName: string;
  targetIdx?: number;
  targetName?: string;
  actionDesc?: string;
  beforeStr?: string;
  afterStr?: string;
  isAttack?: boolean;
  activatedIntegral?: boolean;
  canceledIntegral?: boolean;
  activatedLimit?: boolean;
  canceledLimit?: boolean;
  activatedDelta?: boolean;
  triggeredDelta?: boolean;
  purgedEffects?: boolean;
  blockedTurn?: boolean;
  cappedHand?: boolean;
  swappedTargets?: boolean;
  swappedHands?: boolean;
  swapTargetAfterStr?: string;
  hitZero?: boolean;
}

interface CardTheme {
  accentHex: string;
  secondaryHex: string;
  glowHex: string;
  isDark?: boolean;
  cardBgClass: string;
  frameClass: string;
  headerBgClass: string;
  headerTextClass: string;
  symbolClass: string;
  nameTextClass: string;
  hintTextClass: string;
  medallionClass: string;
  bannerBgClass: string;
  badgeTextClass: string;
  sigilLabel: string;
}

const CARD_THEMES: Record<CardType, CardTheme> = {
  number: {
    accentHex: '#f59e0b',
    secondaryHex: '#fde68a',
    glowHex: 'rgba(245, 158, 11, 0.58)',
    cardBgClass: 'from-[#fffdf7] via-[#f8f0da] to-[#ead9b5]',
    frameClass: 'border-amber-700/35',
    headerBgClass: 'bg-amber-900/10 border-amber-800/20',
    headerTextClass: 'text-amber-900/80',
    symbolClass: 'text-slate-900 drop-shadow-[0_1px_0_rgba(255,255,255,0.7)]',
    nameTextClass: 'text-slate-900',
    hintTextClass: 'text-slate-600',
    medallionClass: 'border-amber-700/15 bg-amber-400/10',
    bannerBgClass: 'from-amber-950/95 via-amber-900/90 to-slate-950/95 border-amber-400/80',
    badgeTextClass: 'text-amber-300',
    sigilLabel: 'NUMBER STRIKE',
  },
  operator: {
    accentHex: '#f97316',
    secondaryHex: '#fed7aa',
    glowHex: 'rgba(249, 115, 22, 0.58)',
    cardBgClass: 'from-[#fffaf3] via-[#ffedd5] to-[#fcd7ad]',
    frameClass: 'border-orange-700/40',
    headerBgClass: 'bg-orange-900/10 border-orange-800/20',
    headerTextClass: 'text-orange-900/80',
    symbolClass: 'text-orange-800 drop-shadow-[0_1px_0_rgba(255,255,255,0.7)]',
    nameTextClass: 'text-slate-900',
    hintTextClass: 'text-orange-950/75',
    medallionClass: 'border-orange-700/20 bg-orange-500/10',
    bannerBgClass: 'from-orange-950/95 via-amber-950/90 to-slate-950/95 border-orange-400/80',
    badgeTextClass: 'text-orange-300',
    sigilLabel: 'MATHEMATICAL OPERATION',
  },
  constant: {
    accentHex: '#0ea5e9',
    secondaryHex: '#bae6fd',
    glowHex: 'rgba(56, 189, 248, 0.58)',
    cardBgClass: 'from-[#f4fbff] via-[#e0f2fe] to-[#bae6fd]',
    frameClass: 'border-sky-700/40',
    headerBgClass: 'bg-sky-900/10 border-sky-800/20',
    headerTextClass: 'text-sky-900/80',
    symbolClass: 'text-sky-800',
    nameTextClass: 'text-slate-900',
    hintTextClass: 'text-sky-950/75',
    medallionClass: 'border-sky-700/20 bg-sky-500/10',
    bannerBgClass: 'from-sky-950/95 via-cyan-950/90 to-slate-950/95 border-sky-400/80',
    badgeTextClass: 'text-sky-300',
    sigilLabel: 'NUMBER CONSTANT',
  },
  trig: {
    accentHex: '#6366f1',
    secondaryHex: '#c7d2fe',
    glowHex: 'rgba(129, 140, 248, 0.58)',
    cardBgClass: 'from-[#f5f6ff] via-[#e6e9ff] to-[#d0d6fe]',
    frameClass: 'border-indigo-700/40',
    headerBgClass: 'bg-indigo-900/10 border-indigo-800/20',
    headerTextClass: 'text-indigo-900/80',
    symbolClass: 'text-indigo-800',
    nameTextClass: 'text-slate-900',
    hintTextClass: 'text-indigo-950/75',
    medallionClass: 'border-indigo-700/20 bg-indigo-500/10',
    bannerBgClass: 'from-indigo-950/95 via-blue-950/90 to-slate-950/95 border-indigo-400/80',
    badgeTextClass: 'text-indigo-300',
    sigilLabel: 'HARMONIC WAVE',
  },
  log: {
    accentHex: '#14b8a6',
    secondaryHex: '#99f6e4',
    glowHex: 'rgba(45, 212, 191, 0.58)',
    cardBgClass: 'from-[#f2fcf9] via-[#ddf7f0] to-[#bceee1]',
    frameClass: 'border-teal-700/40',
    headerBgClass: 'bg-teal-900/10 border-teal-800/20',
    headerTextClass: 'text-teal-900/80',
    symbolClass: 'text-teal-800',
    nameTextClass: 'text-slate-900',
    hintTextClass: 'text-teal-950/75',
    medallionClass: 'border-teal-700/20 bg-teal-500/10',
    bannerBgClass: 'from-teal-950/95 via-emerald-950/95 to-slate-950/95 border-teal-400/80',
    badgeTextClass: 'text-teal-300',
    sigilLabel: 'LOGARITHMIC COLLAPSE',
  },
  complex: {
    accentHex: '#f43f5e',
    secondaryHex: '#fecdd3',
    glowHex: 'rgba(244, 63, 94, 0.65)',
    isDark: true,
    cardBgClass: 'from-[#2c0d24] via-[#1b0716] to-[#11040e]',
    frameClass: 'border-rose-400/40',
    headerBgClass: 'bg-rose-400/15 border-rose-300/25',
    headerTextClass: 'text-rose-200',
    symbolClass: 'text-rose-200 drop-shadow-[0_0_12px_rgba(244,63,94,0.65)]',
    nameTextClass: 'text-rose-50',
    hintTextClass: 'text-rose-200/80',
    medallionClass: 'border-rose-400/25 bg-rose-500/15',
    bannerBgClass: 'from-rose-950/95 via-red-950/90 to-slate-950/95 border-rose-400/85',
    badgeTextClass: 'text-rose-300',
    sigilLabel: 'COMPLEX RIFT',
  },
  calculus: {
    accentHex: '#8b5cf6',
    secondaryHex: '#ddd6fe',
    glowHex: 'rgba(167, 139, 250, 0.68)',
    isDark: true,
    cardBgClass: 'from-[#20123b] via-[#140b27] to-[#0b0618]',
    frameClass: 'border-violet-400/40',
    headerBgClass: 'bg-violet-400/15 border-violet-300/25',
    headerTextClass: 'text-violet-200',
    symbolClass: 'text-violet-100 drop-shadow-[0_0_12px_rgba(167,139,250,0.65)]',
    nameTextClass: 'text-violet-50',
    hintTextClass: 'text-violet-200/80',
    medallionClass: 'border-violet-400/25 bg-violet-500/15',
    bannerBgClass: 'from-violet-950/95 via-purple-950/90 to-slate-950/95 border-violet-400/85',
    badgeTextClass: 'text-violet-300',
    sigilLabel: 'CALCULUS SPELL',
  },
  special: {
    accentHex: '#eab308',
    secondaryHex: '#fef08a',
    glowHex: 'rgba(250, 204, 21, 0.66)',
    isDark: true,
    cardBgClass: 'from-[#261c08] via-[#171105] to-[#0d0902]',
    frameClass: 'border-amber-400/45',
    headerBgClass: 'bg-amber-400/15 border-amber-300/25',
    headerTextClass: 'text-amber-200',
    symbolClass: 'text-amber-300 drop-shadow-[0_0_12px_rgba(250,204,21,0.55)]',
    nameTextClass: 'text-amber-50',
    hintTextClass: 'text-amber-200/80',
    medallionClass: 'border-amber-400/25 bg-amber-500/15',
    bannerBgClass: 'from-amber-950/95 via-stone-900/95 to-slate-950/95 border-amber-300/85',
    badgeTextClass: 'text-amber-200',
    sigilLabel: 'ARCANE SPECIAL',
  },
  chaos: {
    accentHex: '#ef4444',
    secondaryHex: '#fca5a5',
    glowHex: 'rgba(239, 68, 68, 0.78)',
    isDark: true,
    cardBgClass: 'from-[#360711] via-[#21040a] to-[#110205]',
    frameClass: 'border-red-400/55',
    headerBgClass: 'bg-red-500/20 border-red-400/35',
    headerTextClass: 'text-red-200',
    symbolClass: 'text-red-100 drop-shadow-[0_0_14px_rgba(239,68,68,0.8)]',
    nameTextClass: 'text-white',
    hintTextClass: 'text-red-200/85',
    medallionClass: 'border-red-400/35 bg-red-500/20',
    bannerBgClass: 'from-red-950/95 via-rose-950/95 to-stone-950/95 border-red-400/90',
    badgeTextClass: 'text-red-300',
    sigilLabel: 'CHAOS RIFT',
  },
};

const CARD_EFFECT_TITLES: Record<string, string> = {
  '1': 'SINGLE BLADE SLASH (×1)',
  '2': 'TWIN BLADE SLASH (×2)',
  '3': 'TRIPLE BLADE SLASH (×3)',
  '5': 'FIVEFOLD BLADE SLASH (×5)',
  '8': 'OCTA-BLADE SLASH (×8)',
  r2: 'PRISMATIC √2 SLASH',
  e: 'EULER GOLDEN SLASH',
  pi: 'RADIANT π SLASH',
  mul2: 'OPERATION · INFERNO BLAZE (×2)',
  div2: 'OPERATION · TIDAL BISECTION (÷2)',
  sq: 'OPERATION · TECTONIC SURGE (x²)',
  sqrt: 'OPERATION · CYCLONE EXTRACTION (√)',
  cube: 'OPERATION · CUBIC SURGE (x³)',
  cbrt: 'OPERATION · CUBE ROOT (∛x)',
  fact: 'OPERATION · FACTORIAL SURGE (x!)',
  abs: 'OPERATION · ABSOLUTE MODULUS (|x|)',
  exp2: 'OPERATION · EXPONENTIAL POWER (2ˣ)',
  floor: 'OPERATION · COSMIC FLOOR (⌊x⌋)',
  ln: 'LOG · ABYSSAL WHIRLPOOL',
  i: 'COMPLEX · IMAGINARY SHIFT & ROTATION',
  zero: 'BLACK HOLE SINGULARITY',
  sin: 'SINE STAR CONSTELLATION',
  cos: 'COSINE STAR CONSTELLATION',
  integ: 'CURSE · INTEGRAL (+e)',
  deriv: 'CALCULUS · DERIVATIVE (d/dx)',
  lim: 'SHIELD · ASYMPTOTE SEAL (lim)',
  delta: 'CURSE · DELTA AMPLIFIER (Δ×2)',
  nabla: 'NABLA SHOCKWAVE PURGE',
  sigma: 'UNIVERSAL STAR CONVERGENCE',
  block: 'SPECIAL · NULLIFY TURN (∅)',
  cap2: 'SPECIAL · SUBSET CAP (⊂ 2 CARDS)',
  swap: 'SPECIAL · TARGET SWAP (⇄)',
  die: 'CHAOS · CHAOS DIE (⚅)',
  bomb: 'CHAOS · DETONATE (✹)',
  thief: 'CHAOS · PICKPOCKET (☞)',
  plague: 'CHAOS · PLAGUE (☣)',
  triple: 'CHAOS · OVERLOAD (×3)',
  storm: 'CHAOS · STORM CALLER (↯)',
  pact: 'CHAOS · BLOOD PACT (☠)',
  hole: 'CHAOS · EVENT HORIZON (⊙)',
  double: 'CHAOS · DOUBLE TURN (⏩)',
  morph: 'CHAOS · CARD MORPH (❖)',
  nuke: 'CHAOS · NUCLEAR (☢)',
};

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function formatCardTypeLabel(type: CardType): string {
  return type === 'operator' ? 'Operation' : capitalize(type);
}

export function getHandGridClass(count: number): string {
  if (count <= 3) return 'grid grid-cols-3 sm:flex sm:flex-wrap gap-1.5 sm:gap-2.5';
  if (count === 4) return 'grid grid-cols-4 sm:flex sm:flex-wrap gap-1.5 sm:gap-2.5';
  if (count === 5) return 'grid grid-cols-5 sm:flex sm:flex-wrap gap-1 sm:gap-2.5';
  if (count === 6) return 'grid grid-cols-3 sm:flex sm:flex-wrap gap-1.5 sm:gap-2.5';
  return 'grid grid-cols-4 sm:flex sm:flex-wrap gap-1 sm:gap-2.5';
}

interface DuelCardProps {
  card: CardInstance;
  selectable: boolean;
  isSelected: boolean;
  compact?: boolean;
  fluidMobile?: boolean;
  denseMobile?: boolean;
  onSelect?: () => void;
  onSelectUid?: (uid: number) => void;
}

export const DuelCard = React.memo(
  function DuelCard({
    card,
    selectable,
    isSelected,
    compact = false,
    fluidMobile = false,
    denseMobile = false,
    onSelect,
    onSelectUid,
  }: DuelCardProps) {
    const m = CARD_META[card.id];
    if (!m) return null;
    const theme = CARD_THEMES[m.type];

  return (
    <button
      type="button"
      disabled={!selectable}
      aria-pressed={selectable ? isSelected : undefined}
      onClick={() => {
        if (!selectable) return;
        if (onSelectUid) onSelectUid(card.uid);
        else if (onSelect) onSelect();
      }}
      className={`group relative overflow-hidden flex flex-col justify-between text-center select-none rounded-xl bg-gradient-to-b ${theme.cardBgClass} border-2 transition-[transform,border-color,box-shadow] duration-150 ease-out shrink-0 ${
        compact
          ? 'w-[42px] sm:w-[68px] h-[56px] sm:h-[92px] p-0.5 sm:p-1.5 pointer-events-none border-white/25'
          : fluidMobile
          ? `w-full min-w-0 sm:w-[98px] md:w-[104px] lg:w-[120px] ${
              denseMobile
                ? 'min-h-[82px] p-1 sm:p-2'
                : 'min-h-[78px] p-1.5 sm:p-2'
            } sm:min-h-[136px] md:min-h-[144px] lg:min-h-[160px] shadow-[0_6px_16px_rgba(0,0,0,0.45)] active:scale-[0.95]`
          : 'snap-start w-[84px] sm:w-[98px] md:w-[104px] lg:w-[120px] min-h-[116px] sm:min-h-[136px] md:min-h-[144px] lg:min-h-[160px] p-1.5 sm:p-2 shadow-[0_8px_20px_rgba(0,0,0,0.45)] active:scale-[0.95]'
      } ${
        isSelected
          ? m.type === 'chaos'
            ? '-translate-y-2.5 sm:-translate-y-3 border-red-400 ring-3 sm:ring-4 ring-red-500/55 shadow-[0_18px_32px_rgba(239,68,68,0.52)]'
            : '-translate-y-2.5 sm:-translate-y-3 border-amber-400 ring-3 sm:ring-4 ring-amber-400/50 shadow-[0_18px_32px_rgba(245,158,11,0.48)]'
          : selectable
          ? m.type === 'chaos'
            ? 'border-red-500/70 [@media(hover:hover)]:hover:-translate-y-1.5 [@media(hover:hover)]:hover:shadow-[0_14px_26px_rgba(239,68,68,0.34)] cursor-pointer'
            : theme.isDark
            ? 'border-white/30 [@media(hover:hover)]:hover:border-amber-300/75 [@media(hover:hover)]:hover:-translate-y-1.5 [@media(hover:hover)]:hover:shadow-xl cursor-pointer'
            : 'border-amber-900/35 [@media(hover:hover)]:hover:border-amber-600/70 [@media(hover:hover)]:hover:-translate-y-1.5 [@media(hover:hover)]:hover:shadow-xl cursor-pointer'
          : 'border-slate-900/25 opacity-95'
      }`}
    >
      {/* Inner foil border */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-1 rounded-lg border ${theme.frameClass}`}
      />

      {/* Symmetrical corner bevel accents */}
      {!compact && (
        <>
          <span
            aria-hidden="true"
            style={{ backgroundColor: theme.accentHex }}
            className="pointer-events-none absolute top-1.5 left-1.5 w-1.5 h-1.5 rotate-45 opacity-75"
          />
          <span
            aria-hidden="true"
            style={{ backgroundColor: theme.accentHex }}
            className="pointer-events-none absolute top-1.5 right-1.5 w-1.5 h-1.5 rotate-45 opacity-45"
          />
          <span
            aria-hidden="true"
            style={{ backgroundColor: theme.accentHex }}
            className="pointer-events-none absolute bottom-1.5 left-1.5 w-1.5 h-1.5 rotate-45 opacity-45"
          />
          <span
            aria-hidden="true"
            style={{ backgroundColor: theme.accentHex }}
            className="pointer-events-none absolute bottom-1.5 right-1.5 w-1.5 h-1.5 rotate-45 opacity-75"
          />
        </>
      )}

      {/* Foil sweep shimmer */}
      {!compact && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent ${
            theme.isDark ? 'via-white/15' : 'via-white/60'
          } to-transparent transition-transform duration-500 ${
            isSelected
              ? 'translate-x-0 opacity-75'
              : '-translate-x-full [@media(hover:hover)]:group-hover:translate-x-full opacity-0 [@media(hover:hover)]:group-hover:opacity-70'
          }`}
        />
      )}

      {/* Card Top Index Strip */}
      <div
        className={`relative z-10 flex items-center justify-between gap-1 px-1 sm:px-1.5 py-0.5 rounded-md border font-bold ${
          compact ? 'text-[9px] sm:text-[11px]' : denseMobile ? 'text-[9px] sm:text-[11px]' : 'text-[10px] sm:text-[11px]'
        } ${theme.headerBgClass} ${theme.headerTextClass}`}
      >
        <span className="font-mono-num shrink-0">{m.sym}</span>
        {!compact && (
          <span
            className={`font-semibold text-[8.5px] sm:text-[9.5px] tracking-wide uppercase truncate ${
              denseMobile ? 'hidden sm:inline' : ''
            }`}
          >
            {formatCardTypeLabel(m.type)}
          </span>
        )}
      </div>

      {/* Center Medallion & Symbol */}
      <div className="relative z-10 flex items-center justify-center my-0.5 sm:my-1">
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute rounded-full border ${theme.medallionClass} ${
            compact
              ? 'w-7 h-7 sm:w-10 sm:h-10'
              : fluidMobile && denseMobile
              ? 'w-8 h-8 sm:w-14 sm:h-14 lg:w-[70px] lg:h-[70px]'
              : fluidMobile
              ? 'w-9 h-9 sm:w-14 sm:h-14 lg:w-[70px] lg:h-[70px]'
              : 'w-11 h-11 sm:w-14 sm:h-14 lg:w-[70px] lg:h-[70px]'
          }`}
        />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute rounded-full border border-dashed opacity-35 ${theme.frameClass} ${
            compact
              ? 'w-5 h-5 sm:w-8 sm:h-8'
              : fluidMobile && denseMobile
              ? 'w-6 h-6 sm:w-11 sm:h-11 lg:w-[56px] lg:h-[56px]'
              : fluidMobile
              ? 'w-7 h-7 sm:w-11 sm:h-11 lg:w-[56px] lg:h-[56px]'
              : 'w-9 h-9 sm:w-11 sm:h-11 lg:w-[56px] lg:h-[56px]'
          }`}
        />
        <div
          className={`relative font-mono-num font-extrabold leading-none ${theme.symbolClass} ${
            compact
              ? 'text-sm sm:text-2xl'
              : fluidMobile && denseMobile
              ? m.sym.length >= 3
                ? 'text-[1.05rem] sm:text-[1.7rem] lg:text-[2rem]'
                : 'text-[1.45rem] sm:text-[2.4rem] lg:text-[2.8rem]'
              : fluidMobile
              ? m.sym.length >= 3
                ? 'text-[1.15rem] sm:text-[1.7rem] lg:text-[2rem]'
                : 'text-[1.6rem] sm:text-[2.4rem] lg:text-[2.8rem]'
              : m.sym.length >= 3
              ? 'text-[1.35rem] sm:text-[1.7rem] lg:text-[2rem]'
              : 'text-[1.95rem] sm:text-[2.4rem] lg:text-[2.8rem]'
          }`}
        >
          {m.sym}
        </div>
      </div>

      {/* Footer Name & Hint */}
      <div className="relative z-10 pt-0.5">
        <div
          className={`font-display font-bold leading-tight truncate ${theme.nameTextClass} ${
            compact
              ? 'text-[8px] sm:text-[9.5px]'
              : fluidMobile && denseMobile
              ? 'text-[9px] sm:text-[12px] lg:text-[13px]'
              : fluidMobile
              ? 'text-[9.5px] sm:text-[12px] lg:text-[13px]'
              : 'text-[10.5px] sm:text-[12px] lg:text-[13px]'
          }`}
        >
          {m.name}
        </div>
        {!compact && (
          <div
            className={`leading-tight mt-0.5 ${theme.hintTextClass} ${
              fluidMobile && denseMobile
                ? 'hidden sm:block text-[10px] lg:text-[11px] line-clamp-2'
                : fluidMobile
                ? 'text-[8.5px] sm:text-[10px] lg:text-[11px] line-clamp-1 sm:line-clamp-2'
                : 'text-[9px] sm:text-[10px] lg:text-[11px] line-clamp-2'
            }`}
          >
            {m.hint}
          </div>
        )}
      </div>
    </button>
    );
  },
  (prev, next) =>
    prev.card.uid === next.card.uid &&
    prev.card.id === next.card.id &&
    prev.selectable === next.selectable &&
    prev.isSelected === next.isSelected &&
    prev.compact === next.compact &&
    prev.fluidMobile === next.fluidMobile &&
    prev.denseMobile === next.denseMobile &&
    prev.onSelect === next.onSelect &&
    prev.onSelectUid === next.onSelectUid
);

/* ============================================================================
   RESULT BANNER ENTRANCE MOTION
   ============================================================================ */

function getTypeContainerMotion(_type: CardType) {
  return {
    initial: { y: 12, scale: 0.94, opacity: 0 },
    animate: { y: [12, 0, 0, 0, -6], scale: [0.94, 1.01, 1, 1, 0.98], opacity: [0, 1, 1, 1, 0] },
  };
}

function getTypeCardMotion(_type: CardType) {
  return {
    initial: { scale: 1.12, y: -10, opacity: 0 },
    animate: {
      scale: [1.12, 0.98, 1, 1, 0.97],
      y: [-10, 0, 0, 0, 0],
      opacity: [0, 1, 1, 1, 0],
    },
  };
}

/* ============================================================================
   TARGET DECK / BOX 3D VISUAL FX RENDERER
   ============================================================================ */

function getSceneAccentPalette(event: CardPlayEvent, accent: string, secondary: string) {
  if (event.canceledIntegral) {
    return { primary: '#e879f9', secondary: '#f5d0fe', bg: 'radial-gradient(circle, rgba(217,70,239,0.2), rgba(14,6,26,0.92) 60%, rgba(3,4,10,0.97))', shake: 'heavy' as const };
  }
  if (event.canceledLimit) {
    return { primary: '#5eead4', secondary: '#ccfbf1', bg: 'radial-gradient(circle, rgba(45,212,191,0.2), rgba(6,22,22,0.92) 60%, rgba(3,6,10,0.97))', shake: 'heavy' as const };
  }
  if (event.triggeredDelta) {
    return { primary: '#e879f9', secondary: '#fde047', bg: 'radial-gradient(circle, rgba(232,121,249,0.2), rgba(24,6,32,0.92) 60%, rgba(4,4,10,0.97))', shake: 'heavy' as const };
  }
  switch (event.cardId) {
    case 'mul2':
      return { primary: '#f97316', secondary: '#fef08a', bg: 'radial-gradient(ellipse at 50% 85%, rgba(251,146,60,0.22), rgba(24,8,4,0.92) 58%, rgba(5,3,2,0.97))', shake: 'heavy' as const };
    case 'div2':
      return { primary: '#38bdf8', secondary: '#e0f2fe', bg: 'linear-gradient(180deg, rgba(6,22,36,0.94), rgba(2,132,199,0.2) 55%, rgba(3,10,18,0.97))', shake: 'light' as const };
    case 'sq':
    case 'cube':
      return { primary: '#f59e0b', secondary: '#fde047', bg: 'linear-gradient(180deg, rgba(10,6,4,0.95), rgba(68,28,8,0.45) 60%, rgba(28,12,4,0.96))', shake: 'heavy' as const };
    case 'sqrt':
    case 'cbrt':
      return { primary: '#38bdf8', secondary: '#e0f2fe', bg: 'linear-gradient(180deg, rgba(6,12,24,0.95), rgba(8,52,72,0.36) 55%, rgba(4,12,22,0.97))', shake: 'light' as const };
    case 'fact':
      return { primary: '#fb923c', secondary: '#fef08a', bg: 'radial-gradient(circle, rgba(249,115,22,0.34), rgba(34,12,4,0.94) 60%, rgba(5,3,2,0.98))', shake: 'heavy' as const };
    case 'abs':
      return { primary: '#fbbf24', secondary: '#fef3c7', bg: 'radial-gradient(circle, rgba(245,158,11,0.24), rgba(14,22,38,0.94) 62%, rgba(4,7,14,0.98))', shake: 'light' as const };
    case 'exp2':
      return { primary: '#f97316', secondary: '#fde047', bg: 'radial-gradient(ellipse at 50% 80%, rgba(234,88,12,0.28), rgba(26,10,4,0.94) 60%, rgba(4,3,8,0.98))', shake: 'heavy' as const };
    case 'floor':
      return { primary: '#a855f7', secondary: '#fef08a', bg: 'radial-gradient(ellipse at 50% 50%, rgba(168,85,247,0.2), rgba(10,24,40,0.9) 55%, rgba(4,5,14,0.97))', shake: 'light' as const };
    case 'ln':
      return { primary: '#2dd4bf', secondary: '#e0f2fe', bg: 'radial-gradient(circle, rgba(2,6,18,0.96) 20%, rgba(8,64,74,0.34) 58%, rgba(3,10,16,0.97))', shake: 'light' as const };
    case 'sin':
    case 'cos':
      return { primary: '#818cf8', secondary: '#fef08a', bg: 'radial-gradient(circle, rgba(30,27,75,0.62), rgba(5,8,18,0.97))', shake: undefined };
    case 'i':
      return { primary: '#c084fc', secondary: '#f43f5e', bg: 'radial-gradient(circle, rgba(59,7,100,0.32), rgba(6,3,14,0.95) 58%, rgba(2,1,6,0.98))', shake: 'light' as const };
    case 'zero':
      return { primary: '#fbbf24', secondary: '#fef08a', bg: 'radial-gradient(circle, rgba(0,0,0,0.98) 25%, rgba(42,16,2,0.46) 58%, rgba(2,2,8,0.98))', shake: 'heavy' as const };
    case 'integ':
      return { primary: '#a855f7', secondary: '#f3e8ff', bg: 'radial-gradient(circle, rgba(126,34,206,0.34), rgba(12,4,20,0.97))', shake: 'heavy' as const };
    case 'deriv':
      return { primary: '#c084fc', secondary: '#f5d0fe', bg: 'radial-gradient(circle, rgba(68,16,112,0.34), rgba(6,4,14,0.97))', shake: undefined };
    case 'lim':
      return { primary: '#2dd4bf', secondary: '#99f6e4', bg: 'radial-gradient(circle, rgba(13,92,84,0.32), rgba(4,16,16,0.97))', shake: 'light' as const };
    case 'delta':
      return { primary: '#e879f9', secondary: '#fef08a', bg: 'radial-gradient(circle, rgba(134,25,143,0.34), rgba(14,4,20,0.97))', shake: 'heavy' as const };
    case 'nabla':
      return { primary: '#fda4af', secondary: '#a5b4fc', bg: 'radial-gradient(circle, rgba(159,18,57,0.3), rgba(24,22,68,0.44) 55%, rgba(6,5,16,0.97))', shake: 'heavy' as const };
    case 'block':
      return { primary: '#fb7185', secondary: '#fecdd3', bg: 'radial-gradient(circle, rgba(136,19,55,0.34), rgba(12,4,8,0.97) 72%)', shake: 'heavy' as const };
    case 'cap2':
      return { primary: '#34d399', secondary: '#a7f3d0', bg: 'radial-gradient(circle, rgba(6,95,70,0.32), rgba(4,14,12,0.97) 72%)', shake: 'light' as const };
    case 'swap':
      return { primary: '#38bdf8', secondary: '#fbbf24', bg: 'radial-gradient(circle, rgba(120,53,15,0.24), rgba(7,89,133,0.24) 52%, rgba(5,9,18,0.97) 80%)', shake: 'light' as const };
    case 'r2':
      return { primary: '#38bdf8', secondary: '#bae6fd', bg: 'radial-gradient(circle, rgba(14,116,144,0.26), rgba(4,10,18,0.97) 75%)', shake: 'light' as const };
    case 'e':
      return { primary: '#fbbf24', secondary: '#fef08a', bg: 'radial-gradient(circle, rgba(146,64,14,0.26), rgba(10,7,3,0.97) 75%)', shake: 'light' as const };
    case 'pi':
      return { primary: '#a78bfa', secondary: '#e9d5ff', bg: 'radial-gradient(circle, rgba(91,33,182,0.26), rgba(8,6,18,0.97) 75%)', shake: 'light' as const };
    case 'die':
      return { primary: '#ef4444', secondary: '#fde047', bg: 'radial-gradient(circle, rgba(220,38,38,0.34), rgba(113,63,18,0.22) 55%, rgba(6,3,5,0.98))', shake: 'light' as const };
    case 'bomb':
      return { primary: '#f97316', secondary: '#fecaca', bg: 'radial-gradient(circle, rgba(220,38,38,0.44), rgba(154,52,18,0.34) 55%, rgba(6,2,2,0.98))', shake: 'heavy' as const };
    case 'thief':
      return { primary: '#fbbf24', secondary: '#fef08a', bg: 'radial-gradient(circle, rgba(180,83,9,0.34), rgba(30,27,75,0.28) 58%, rgba(4,4,10,0.98))', shake: 'light' as const };
    case 'plague':
      return { primary: '#dc2626', secondary: '#e879f9', bg: 'radial-gradient(circle, rgba(153,27,27,0.42), rgba(88,28,135,0.34) 56%, rgba(6,2,8,0.98))', shake: 'heavy' as const };
    case 'triple':
      return { primary: '#ef4444', secondary: '#fecaca', bg: 'radial-gradient(circle, rgba(185,28,28,0.38), rgba(24,4,8,0.96) 65%, rgba(5,2,4,0.98))', shake: 'heavy' as const };
    case 'storm':
      return { primary: '#ef4444', secondary: '#fca5a5', bg: 'radial-gradient(circle, rgba(220,38,38,0.42), rgba(76,5,25,0.45) 56%, rgba(6,2,6,0.98))', shake: 'heavy' as const };
    case 'pact':
      return { primary: '#be123c', secondary: '#fda4af', bg: 'radial-gradient(circle, rgba(136,19,55,0.44), rgba(24,4,12,0.96) 62%, rgba(4,1,4,0.98))', shake: 'heavy' as const };
    case 'hole':
      return { primary: '#c084fc', secondary: '#fecaca', bg: 'radial-gradient(circle, rgba(0,0,0,0.98) 22%, rgba(127,29,29,0.42) 55%, rgba(5,2,10,0.98))', shake: 'heavy' as const };
    case 'double':
      return { primary: '#f43f5e', secondary: '#fde047', bg: 'radial-gradient(circle, rgba(225,29,72,0.36), rgba(30,6,18,0.95) 62%, rgba(5,2,6,0.98))', shake: 'light' as const };
    case 'morph':
      return { primary: '#e11d48', secondary: '#a5b4fc', bg: 'radial-gradient(circle, rgba(190,18,60,0.36), rgba(30,27,75,0.38) 58%, rgba(5,2,8,0.98))', shake: 'light' as const };
    case 'nuke':
      return { primary: '#ef4444', secondary: '#fef08a', bg: 'radial-gradient(circle, rgba(239,68,68,0.5), rgba(124,45,18,0.38) 52%, rgba(6,2,2,0.99))', shake: 'heavy' as const };
    case '5':
    case '8':
      return { primary: accent, secondary, bg: `radial-gradient(circle, ${accent}2e, rgba(4,7,12,0.97) 76%)`, shake: 'heavy' as const };
    default:
      return { primary: accent, secondary, bg: `radial-gradient(circle, ${accent}26, rgba(4,7,12,0.97) 76%)`, shake: 'light' as const };
  }
}

function CardAttackVfxLayer({
  event,
  primary,
  secondary,
  durationSec,
  reducedMotion,
}: {
  event: CardPlayEvent;
  primary: string;
  secondary: string;
  durationSec: number;
  reducedMotion: boolean;
}) {
  if (reducedMotion) return null;
  const tFast = Math.min(0.46, durationSec * 0.38);
  const tMed = Math.min(0.68, durationSec * 0.52);

  const renderSlashLines = (angles: Array<{ x1: number; y1: number; x2: number; y2: number; delay?: number; w?: number }>) => (
    <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
      {angles.map((ln, idx) => (
        <motion.line
          key={idx}
          x1={ln.x1}
          y1={ln.y1}
          x2={ln.x2}
          y2={ln.y2}
          stroke={idx % 2 === 0 ? secondary : primary}
          strokeWidth={ln.w ?? 3.5}
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 0] }}
          transition={{ duration: tFast, delay: ln.delay ?? idx * 0.045, ease: 'easeOut' }}
        />
      ))}
    </svg>
  );

  const renderCardEffect = () => {
    switch (event.cardId) {
      case '1':
        return renderSlashLines([{ x1: 22, y1: 86, x2: 178, y2: 14, w: 4 }]);
      case '2':
        return renderSlashLines([
          { x1: 24, y1: 86, x2: 176, y2: 14, delay: 0, w: 3.6 },
          { x1: 24, y1: 14, x2: 176, y2: 86, delay: 0.06, w: 3.6 },
        ]);
      case '3':
        return renderSlashLines([
          { x1: 18, y1: 72, x2: 158, y2: 10, delay: 0, w: 3 },
          { x1: 30, y1: 86, x2: 170, y2: 24, delay: 0.05, w: 3.4 },
          { x1: 42, y1: 94, x2: 184, y2: 38, delay: 0.1, w: 3 },
        ]);
      case '5':
        return renderSlashLines([
          { x1: 18, y1: 82, x2: 182, y2: 18, delay: 0, w: 3 },
          { x1: 18, y1: 18, x2: 182, y2: 82, delay: 0.04, w: 3 },
          { x1: 100, y1: 6, x2: 100, y2: 94, delay: 0.08, w: 3 },
          { x1: 12, y1: 50, x2: 188, y2: 50, delay: 0.11, w: 2.8 },
          { x1: 52, y1: 8, x2: 148, y2: 92, delay: 0.14, w: 2.8 },
        ]);
      case '8':
        return renderSlashLines([
          { x1: 12, y1: 50, x2: 188, y2: 50, delay: 0, w: 2.8 },
          { x1: 100, y1: 4, x2: 100, y2: 96, delay: 0.02, w: 2.8 },
          { x1: 26, y1: 12, x2: 174, y2: 88, delay: 0.04, w: 2.8 },
          { x1: 26, y1: 88, x2: 174, y2: 12, delay: 0.06, w: 2.8 },
          { x1: 56, y1: 6, x2: 144, y2: 94, delay: 0.08, w: 2.4 },
          { x1: 144, y1: 6, x2: 56, y2: 94, delay: 0.1, w: 2.4 },
          { x1: 14, y1: 30, x2: 186, y2: 70, delay: 0.12, w: 2.4 },
          { x1: 14, y1: 70, x2: 186, y2: 30, delay: 0.14, w: 2.4 },
        ]);
      case 'r2':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.polygon
              points="40,80 160,80 160,20"
              fill="none"
              stroke={secondary}
              strokeWidth="2.5"
              initial={{ pathLength: 0, opacity: 0.9 }}
              animate={{ pathLength: [0, 1, 1], opacity: [0, 0.95, 0] }}
              transition={{ duration: tMed, ease: 'easeOut' }}
            />
            <motion.line
              x1="34"
              y1="84"
              x2="168"
              y2="16"
              stroke={primary}
              strokeWidth="4"
              initial={{ pathLength: 0, opacity: 1 }}
              animate={{ pathLength: [0, 1], opacity: [0.2, 1, 0] }}
              transition={{ duration: tFast, delay: 0.06 }}
            />
          </svg>
        );
      case 'e':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.path
              d="M 15 86 Q 110 82 145 48 T 184 12"
              fill="none"
              stroke={secondary}
              strokeWidth="3.5"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 0] }}
              transition={{ duration: tMed, ease: 'easeOut' }}
            />
            <motion.circle
              cx="145"
              cy="48"
              r="18"
              fill="none"
              stroke={primary}
              strokeWidth="2"
              initial={{ scale: 0.4, opacity: 0.8 }}
              animate={{ scale: 1.8, opacity: 0 }}
              transition={{ duration: tMed, delay: 0.08 }}
            />
          </svg>
        );
      case 'pi':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.ellipse
              cx="100"
              cy="50"
              rx="68"
              ry="34"
              fill="none"
              stroke={secondary}
              strokeWidth="3"
              strokeDasharray="16 8"
              initial={{ rotate: -25, scale: 0.55, opacity: 0.9 }}
              animate={{ rotate: 160, scale: 1.15, opacity: 0 }}
              style={{ originX: '100px', originY: '50px' }}
              transition={{ duration: tMed, ease: 'easeOut' }}
            />
            <motion.circle
              cx="100"
              cy="50"
              r="28"
              fill="none"
              stroke={primary}
              strokeWidth="2.5"
              initial={{ scale: 0.3, opacity: 0.9 }}
              animate={{ scale: 1.85, opacity: 0 }}
              transition={{ duration: tMed }}
            />
          </svg>
        );
      case 'mul2':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            {[58, 142].map((cx, i) => (
              <motion.path
                key={cx}
                d={`M ${cx - 16} 96 Q ${cx} 28 ${cx + 16} 96 Z`}
                fill={i === 0 ? primary : secondary}
                initial={{ y: 26, opacity: 0, scaleY: 0.4 }}
                animate={{ y: -22, opacity: [0, 0.55, 0], scaleY: [0.4, 1.3, 0.8] }}
                transition={{ duration: tFast, delay: i * 0.06, ease: 'easeOut' }}
              />
            ))}
          </svg>
        );
      case 'triple':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            {[55, 100, 145].map((x, i) => (
              <motion.line
                key={x}
                x1={x}
                y1="96"
                x2={x}
                y2="6"
                stroke={i === 1 ? '#fef08a' : primary}
                strokeWidth={i === 1 ? 5 : 3.5}
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: [0, 1], opacity: [0, 0.95, 0] }}
                transition={{ duration: tFast, delay: i * 0.05 }}
              />
            ))}
          </svg>
        );
      case 'div2':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.line
              x1="100"
              y1="2"
              x2="100"
              y2="98"
              stroke="#ffffff"
              strokeWidth="4"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: [0, 1], opacity: [0, 1, 0] }}
              transition={{ duration: tFast * 0.85 }}
            />
            <motion.rect
              x="36"
              y="22"
              width="52"
              height="56"
              rx="6"
              fill="none"
              stroke={secondary}
              strokeWidth="2.5"
              initial={{ x: 0, opacity: 0.7 }}
              animate={{ x: -24, opacity: 0 }}
              transition={{ duration: tMed, delay: 0.08 }}
            />
            <motion.rect
              x="112"
              y="22"
              width="52"
              height="56"
              rx="6"
              fill="none"
              stroke={primary}
              strokeWidth="2.5"
              initial={{ x: 0, opacity: 0.7 }}
              animate={{ x: 24, opacity: 0 }}
              transition={{ duration: tMed, delay: 0.08 }}
            />
          </svg>
        );
      case 'sq':
      case 'cube':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            {[0, 1, 2].map((idx) => (
              <motion.rect
                key={idx}
                x="72"
                y="22"
                width="56"
                height="56"
                rx="4"
                fill="none"
                stroke={idx === 1 ? secondary : primary}
                strokeWidth="3"
                initial={{ scale: 0.35, rotate: event.cardId === 'cube' ? idx * 15 : 0, opacity: 0.9 }}
                animate={{
                  scale: 1.6 + idx * 0.45,
                  rotate: event.cardId === 'cube' ? idx * 15 + 45 : 0,
                  opacity: 0,
                }}
                style={{ originX: '100px', originY: '50px' }}
                transition={{ duration: tMed, delay: idx * 0.06, ease: 'easeOut' }}
              />
            ))}
          </svg>
        );
      case 'sqrt':
      case 'cbrt':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.circle
              cx="100"
              cy="50"
              r="38"
              fill="none"
              stroke={secondary}
              strokeWidth="3"
              strokeDasharray={event.cardId === 'cbrt' ? '20 14' : '28 16'}
              initial={{ rotate: 0, scale: 1.35, opacity: 0.9 }}
              animate={{ rotate: -260, scale: 0.3, opacity: 0 }}
              style={{ originX: '100px', originY: '50px' }}
              transition={{ duration: tMed, ease: 'easeInOut' }}
            />
            <motion.path
              d="M 28 56 L 52 56 L 68 84 L 94 20 L 172 20"
              fill="none"
              stroke={primary}
              strokeWidth="3"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: [0, 1], opacity: [0, 0.9, 0] }}
              transition={{ duration: tFast }}
            />
          </svg>
        );
      case 'fact':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            {[42, 70, 100, 130, 158].map((x, idx) => (
              <motion.line
                key={x}
                x1={x}
                y1="92"
                x2={x}
                y2="8"
                stroke={idx % 2 === 0 ? secondary : primary}
                strokeWidth="3.5"
                strokeDasharray="16 6 4 6"
                initial={{ y: 38, opacity: 0 }}
                animate={{ y: -24, opacity: [0, 1, 0] }}
                transition={{ duration: tFast, delay: idx * 0.04 }}
              />
            ))}
          </svg>
        );
      case 'abs':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.line
              x1="48"
              y1="12"
              x2="48"
              y2="88"
              stroke={secondary}
              strokeWidth="6"
              strokeLinecap="round"
              initial={{ x: -34, opacity: 0 }}
              animate={{ x: [ -34, 8, 0 ], opacity: [0, 1, 0] }}
              transition={{ duration: tMed }}
            />
            <motion.line
              x1="152"
              y1="12"
              x2="152"
              y2="88"
              stroke={secondary}
              strokeWidth="6"
              strokeLinecap="round"
              initial={{ x: 34, opacity: 0 }}
              animate={{ x: [ 34, -8, 0 ], opacity: [0, 1, 0] }}
              transition={{ duration: tMed }}
            />
          </svg>
        );
      case 'exp2':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            {[36, 78, 120, 162].map((x, idx) => (
              <motion.rect
                key={x}
                x={x - 10}
                y={82 - (idx + 1) * 16}
                width="20"
                height={(idx + 1) * 16}
                rx="3"
                fill={idx === 3 ? secondary : primary}
                initial={{ scaleY: 0, opacity: 0 }}
                animate={{ scaleY: [0, 1.15, 0], opacity: [0, 0.65, 0] }}
                style={{ originY: '82px' }}
                transition={{ duration: tFast, delay: idx * 0.045 }}
              />
            ))}
          </svg>
        );
      case 'floor':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.rect
              x="44"
              y="14"
              width="112"
              height="18"
              rx="4"
              fill={primary}
              initial={{ y: -22, opacity: 0.9 }}
              animate={{ y: 54, opacity: [0.9, 1, 0] }}
              transition={{ duration: tFast * 0.9, ease: 'easeIn' }}
            />
            <motion.line
              x1="14"
              y1="82"
              x2="186"
              y2="82"
              stroke={secondary}
              strokeWidth="4.5"
              initial={{ scaleX: 0.2, opacity: 0 }}
              animate={{ scaleX: 1, opacity: [0, 1, 0] }}
              style={{ originX: '100px' }}
              transition={{ duration: tMed, delay: 0.09 }}
            />
          </svg>
        );
      case 'ln':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            {[16, 28, 40].map((r, idx) => (
              <motion.circle
                key={r}
                cx="100"
                cy="50"
                r={r}
                fill="none"
                stroke={idx === 0 ? secondary : primary}
                strokeWidth="2.5"
                strokeDasharray="18 10"
                initial={{ scale: 2.1, rotate: 0, opacity: 0 }}
                animate={{ scale: 0.25, rotate: 240, opacity: [0, 0.95, 0] }}
                style={{ originX: '100px', originY: '50px' }}
                transition={{ duration: tMed, delay: idx * 0.05 }}
              />
            ))}
          </svg>
        );
      case 'sin':
      case 'cos':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.path
              d={
                event.cardId === 'sin'
                  ? 'M 6 50 Q 32 10 56 50 T 106 50 T 156 50 T 196 50'
                  : 'M 6 20 Q 32 50 56 80 T 106 20 T 156 80 T 196 50'
              }
              fill="none"
              stroke={secondary}
              strokeWidth="3.5"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 0] }}
              transition={{ duration: tMed, ease: 'easeOut' }}
            />
            <motion.path
              d={
                event.cardId === 'sin'
                  ? 'M 6 50 Q 32 90 56 50 T 106 50 T 156 50 T 196 50'
                  : 'M 6 80 Q 32 50 56 20 T 106 80 T 156 20 T 196 50'
              }
              fill="none"
              stroke={primary}
              strokeWidth="2"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: [0, 1, 1], opacity: [0, 0.8, 0] }}
              transition={{ duration: tMed, delay: 0.06 }}
            />
          </svg>
        );
      case 'i':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.g
              initial={{ rotate: 0, opacity: 0.9 }}
              animate={{ rotate: 90, opacity: 0 }}
              style={{ originX: '100px', originY: '50px' }}
              transition={{ duration: tMed, ease: 'easeOut' }}
            >
              <line x1="25" y1="50" x2="175" y2="50" stroke={primary} strokeWidth="3" />
              <line x1="100" y1="8" x2="100" y2="92" stroke={secondary} strokeWidth="3" />
              <circle cx="100" cy="50" r="24" fill="none" stroke={secondary} strokeWidth="2" strokeDasharray="6 6" />
            </motion.g>
          </svg>
        );
      case 'zero':
      case 'hole':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.circle
              cx="100"
              cy="50"
              r="42"
              fill="rgba(0,0,0,0.85)"
              stroke={primary}
              strokeWidth="3.5"
              initial={{ scale: 2.2, opacity: 0 }}
              animate={{ scale: [2.2, 0.65, 0.15], opacity: [0, 0.95, 0] }}
              style={{ originX: '100px', originY: '50px' }}
              transition={{ duration: tMed, ease: 'easeInOut' }}
            />
            <motion.ellipse
              cx="100"
              cy="50"
              rx="66"
              ry="20"
              fill="none"
              stroke={secondary}
              strokeWidth="2.5"
              initial={{ rotate: -18, scale: 1.5, opacity: 0.85 }}
              animate={{ rotate: 165, scale: 0.3, opacity: 0 }}
              style={{ originX: '100px', originY: '50px' }}
              transition={{ duration: tMed }}
            />
          </svg>
        );
      case 'sigma':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            {[0, 60, 120, 180, 240, 300].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              return (
                <motion.line
                  key={deg}
                  x1={100 + Math.cos(rad) * 78}
                  y1={50 + Math.sin(rad) * 44}
                  x2="100"
                  y2="50"
                  stroke={deg % 120 === 0 ? secondary : primary}
                  strokeWidth="3"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: [0, 1], opacity: [0, 1, 0] }}
                  transition={{ duration: tFast, delay: (deg / 360) * 0.08 }}
                />
              );
            })}
          </svg>
        );
      case 'integ':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.ellipse
              cx="100"
              cy="50"
              rx="58"
              ry="28"
              fill="none"
              stroke={primary}
              strokeWidth="3.5"
              strokeDasharray="12 8"
              initial={{ scale: 1.6, rotate: 0, opacity: 0 }}
              animate={{ scale: 0.82, rotate: -120, opacity: [0, 0.95, 0] }}
              style={{ originX: '100px', originY: '50px' }}
              transition={{ duration: tMed }}
            />
            <motion.ellipse
              cx="100"
              cy="50"
              rx="46"
              ry="22"
              fill="none"
              stroke={secondary}
              strokeWidth="2.5"
              strokeDasharray="10 6"
              initial={{ scale: 1.4, rotate: 45, opacity: 0 }}
              animate={{ scale: 0.72, rotate: 150, opacity: [0, 0.9, 0] }}
              style={{ originX: '100px', originY: '50px' }}
              transition={{ duration: tMed, delay: 0.05 }}
            />
          </svg>
        );
      case 'deriv':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.line
              x1="18"
              y1="90"
              x2="182"
              y2="10"
              stroke={secondary}
              strokeWidth="4"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: [0, 1], opacity: [0, 1, 0] }}
              transition={{ duration: tFast }}
            />
            {event.canceledIntegral && (
              <motion.polygon
                points="70,35 130,30 142,65 88,75"
                fill="none"
                stroke="#f5d0fe"
                strokeWidth="3"
                initial={{ scale: 0.7, opacity: 1 }}
                animate={{ scale: 1.9, rotate: 28, opacity: 0 }}
                style={{ originX: '100px', originY: '50px' }}
                transition={{ duration: tMed }}
              />
            )}
          </svg>
        );
      case 'lim':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.polygon
              points="60,14 140,14 176,50 140,86 60,86 24,50"
              fill="none"
              stroke={secondary}
              strokeWidth="3.5"
              initial={{ scale: 1.45, opacity: 0 }}
              animate={{ scale: [1.45, 0.95, 1.05], opacity: [0, 1, 0] }}
              style={{ originX: '100px', originY: '50px' }}
              transition={{ duration: tMed }}
            />
          </svg>
        );
      case 'delta':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            {[0, 1].map((idx) => (
              <motion.polygon
                key={idx}
                points="100,12 152,84 48,84"
                fill="none"
                stroke={idx === 0 ? primary : secondary}
                strokeWidth="3"
                initial={{ scale: 0.4, opacity: 0.9 }}
                animate={{ scale: 1.65 + idx * 0.35, opacity: 0 }}
                style={{ originX: '100px', originY: '54px' }}
                transition={{ duration: tMed, delay: idx * 0.1 }}
              />
            ))}
          </svg>
        );
      case 'nabla':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.polygon
              points="46,16 154,16 100,88"
              fill="none"
              stroke={secondary}
              strokeWidth="3.5"
              initial={{ scale: 0.4, opacity: 1 }}
              animate={{ scale: 1.9, opacity: 0 }}
              style={{ originX: '100px', originY: '48px' }}
              transition={{ duration: tMed }}
            />
          </svg>
        );
      case 'block':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.g
              initial={{ scale: 1.75, opacity: 0 }}
              animate={{ scale: [1.75, 0.95, 1.05], opacity: [0, 1, 0] }}
              style={{ originX: '100px', originY: '50px' }}
              transition={{ duration: tMed }}
            >
              <circle cx="100" cy="50" r="34" fill="none" stroke={primary} strokeWidth="4.5" />
              <line x1="74" y1="76" x2="126" y2="24" stroke={secondary} strokeWidth="4.5" />
            </motion.g>
          </svg>
        );
      case 'cap2':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.path
              d="M 52 16 L 32 16 L 32 84 L 52 84"
              fill="none"
              stroke={secondary}
              strokeWidth="4.5"
              initial={{ x: -26, opacity: 0 }}
              animate={{ x: [ -26, 6, 0 ], opacity: [0, 1, 0] }}
              transition={{ duration: tMed }}
            />
            <motion.path
              d="M 148 16 L 168 16 L 168 84 L 148 84"
              fill="none"
              stroke={secondary}
              strokeWidth="4.5"
              initial={{ x: 26, opacity: 0 }}
              animate={{ x: [ 26, -6, 0 ], opacity: [0, 1, 0] }}
              transition={{ duration: tMed }}
            />
          </svg>
        );
      case 'swap':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.path
              d="M 32 34 C 72 8, 128 8, 168 34"
              fill="none"
              stroke={secondary}
              strokeWidth="3.5"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: [0, 1], opacity: [0, 1, 0] }}
              transition={{ duration: tFast }}
            />
            <motion.path
              d="M 168 66 C 128 92, 72 92, 32 66"
              fill="none"
              stroke={primary}
              strokeWidth="3.5"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: [0, 1], opacity: [0, 1, 0] }}
              transition={{ duration: tFast, delay: 0.05 }}
            />
          </svg>
        );
      case 'die':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.rect
              x="70"
              y="20"
              width="60"
              height="60"
              rx="10"
              fill="none"
              stroke={secondary}
              strokeWidth="3"
              initial={{ rotate: 0, scale: 0.6, opacity: 0.9 }}
              animate={{ rotate: 270, scale: 1.45, opacity: 0 }}
              style={{ originX: '100px', originY: '50px' }}
              transition={{ duration: tMed }}
            />
          </svg>
        );
      case 'bomb':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.circle
              cx="100"
              cy="50"
              r="24"
              fill={primary}
              initial={{ scale: 0.2, opacity: 0.9 }}
              animate={{ scale: 3.1, opacity: 0 }}
              style={{ originX: '100px', originY: '50px' }}
              transition={{ duration: tMed, ease: 'easeOut' }}
            />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              return (
                <motion.line
                  key={deg}
                  x1="100"
                  y1="50"
                  x2={100 + Math.cos(rad) * 86}
                  y2={50 + Math.sin(rad) * 46}
                  stroke={secondary}
                  strokeWidth="3"
                  initial={{ pathLength: 0, opacity: 0.9 }}
                  animate={{ pathLength: [0, 1], opacity: [0.9, 0] }}
                  transition={{ duration: tFast }}
                />
              );
            })}
          </svg>
        );
      case 'thief':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.path
              d="M 18 76 Q 92 14 182 28"
              fill="none"
              stroke={secondary}
              strokeWidth="4"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: [0, 1], opacity: [0, 1, 0] }}
              transition={{ duration: tFast }}
            />
            <motion.circle
              cx="148"
              cy="32"
              r="14"
              fill="none"
              stroke={primary}
              strokeWidth="3"
              initial={{ scale: 0.3, opacity: 0 }}
              animate={{ scale: 1.7, opacity: [0, 1, 0] }}
              transition={{ duration: tFast, delay: 0.08 }}
            />
          </svg>
        );
      case 'plague':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            {[0, 120, 240].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              return (
                <motion.circle
                  key={deg}
                  cx={100 + Math.cos(rad) * 20}
                  cy={50 + Math.sin(rad) * 14}
                  r="18"
                  fill="none"
                  stroke={deg === 120 ? secondary : primary}
                  strokeWidth="3"
                  initial={{ scale: 0.4, rotate: 0, opacity: 0 }}
                  animate={{ scale: 1.7, rotate: 90, opacity: [0, 0.9, 0] }}
                  style={{ originX: '100px', originY: '50px' }}
                  transition={{ duration: tMed }}
                />
              );
            })}
          </svg>
        );
      case 'storm':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.polyline
              points="46,4 72,42 54,48 92,94"
              fill="none"
              stroke="#fef08a"
              strokeWidth="3.5"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: [0, 1], opacity: [0, 1, 0, 1, 0] }}
              transition={{ duration: tMed }}
            />
            <motion.polyline
              points="154,4 128,44 148,50 112,94"
              fill="none"
              stroke={secondary}
              strokeWidth="3.5"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: [0, 1], opacity: [0, 1, 0, 1, 0] }}
              transition={{ duration: tMed, delay: 0.06 }}
            />
          </svg>
        );
      case 'pact':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.circle
              cx="100"
              cy="50"
              r="38"
              fill="none"
              stroke={primary}
              strokeWidth="3"
              strokeDasharray="10 6"
              initial={{ rotate: 0, scale: 0.6, opacity: 0 }}
              animate={{ rotate: 180, scale: 1.35, opacity: [0, 0.95, 0] }}
              style={{ originX: '100px', originY: '50px' }}
              transition={{ duration: tMed }}
            />
            <motion.line
              x1="44"
              y1="14"
              x2="156"
              y2="86"
              stroke={secondary}
              strokeWidth="4"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: [0, 1], opacity: [0, 1, 0] }}
              transition={{ duration: tFast, delay: 0.06 }}
            />
          </svg>
        );
      case 'double':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            {[46, 102].map((x, idx) => (
              <motion.polyline
                key={x}
                points={`${x},22 ${x + 34},50 ${x},78`}
                fill="none"
                stroke={idx === 0 ? primary : secondary}
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ x: -30, opacity: 0 }}
                animate={{ x: [ -30, 26 ], opacity: [0, 1, 0] }}
                transition={{ duration: tFast, delay: idx * 0.08 }}
              />
            ))}
          </svg>
        );
      case 'morph':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            {[0, 90, 180, 270].map((deg, idx) => {
              const rad = (deg * Math.PI) / 180;
              return (
                <motion.polygon
                  key={deg}
                  points="100,38 112,50 100,62 88,50"
                  fill={idx % 2 === 0 ? secondary : '#a5b4fc'}
                  initial={{ x: 0, y: 0, scale: 0.6, opacity: 0.9 }}
                  animate={{
                    x: Math.cos(rad) * 58,
                    y: Math.sin(rad) * 28,
                    rotate: 180,
                    scale: 0.2,
                    opacity: 0,
                  }}
                  style={{ originX: '100px', originY: '50px' }}
                  transition={{ duration: tMed, delay: idx * 0.03 }}
                />
              );
            })}
          </svg>
        );
      case 'nuke':
        return (
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" className="w-full h-full">
            <motion.circle
              cx="100"
              cy="50"
              r="30"
              fill="#ef4444"
              initial={{ scale: 0.2, opacity: 0.95 }}
              animate={{ scale: 3.4, opacity: 0 }}
              style={{ originX: '100px', originY: '50px' }}
              transition={{ duration: tMed }}
            />
            <motion.circle
              cx="100"
              cy="50"
              r="36"
              fill="none"
              stroke="#fef08a"
              strokeWidth="4"
              strokeDasharray="24 14"
              initial={{ rotate: 0, scale: 0.5, opacity: 0.95 }}
              animate={{ rotate: 180, scale: 2.2, opacity: 0 }}
              style={{ originX: '100px', originY: '50px' }}
              transition={{ duration: tMed }}
            />
          </svg>
        );
      default:
        return renderSlashLines([{ x1: 24, y1: 82, x2: 176, y2: 18, w: 3.5 }]);
    }
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-[5] overflow-hidden">
      {renderCardEffect()}
    </div>
  );
}

function renderTargetEffectArtwork(
  event: CardPlayEvent,
  accent: string,
  secondary: string,
  reducedMotion: boolean,
  durationSec = EFFECT_DURATION_SEC,
  lite3d = false
) {
  const dur = Math.max(0.6, durationSec);
  const speedScale = dur / EFFECT_DURATION_SEC;
  const fadeStart = Math.max(0.5, (dur - FADE_OUT_SEC) / dur);
  const palette = getSceneAccentPalette(event, accent, secondary);

  return (
    <motion.div
      aria-hidden="true"
      initial={{ opacity: 0 }}
      animate={
        reducedMotion || !palette.shake
          ? { opacity: [0, 1, 1, 0] }
          : palette.shake === 'heavy'
          ? {
              opacity: [0, 1, 1, 0],
              x: [0, -4, 3, -1, 0],
              y: [0, 2, -2, 0, 0],
            }
          : {
              opacity: [0, 1, 1, 0],
              x: [0, -2, 2, 0],
              y: [0, 1, -1, 0],
            }
      }
      transition={{
        opacity: { duration: dur, times: [0, 0.04, fadeStart, 1], ease: 'easeOut' },
        x: { duration: Math.min(0.22, dur * 0.2), delay: 0.1 * speedScale, ease: 'easeOut' },
        y: { duration: Math.min(0.22, dur * 0.2), delay: 0.1 * speedScale, ease: 'easeOut' },
      }}
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl z-20"
    >
      <div style={{ background: palette.bg }} className="absolute inset-0 z-0" />
      <CardAttackVfxLayer
        event={event}
        primary={palette.primary}
        secondary={palette.secondary}
        durationSec={dur}
        reducedMotion={reducedMotion}
      />
      {!reducedMotion && (
        <motion.div
          aria-hidden="true"
          initial={{ scale: 0.45, opacity: 0.85 }}
          animate={{ scale: 1.9, opacity: 0 }}
          transition={{ duration: Math.min(0.65, dur * 0.45), delay: 0.08 * speedScale, ease: 'easeOut' }}
          style={{ borderColor: palette.primary }}
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full border-2 z-15"
        />
      )}
      <Fx3DErrorBoundary>
        <Suspense fallback={null}>
          <LazyCardFx3D
            event={event}
            accent={palette.primary}
            secondary={palette.secondary}
            durationSec={dur}
            reducedMotion={reducedMotion}
            lite3d={lite3d}
          />
        </Suspense>
      </Fx3DErrorBoundary>
      {CARD_META[event.cardId] && (
        <div
          style={{ borderColor: `${palette.primary}66` }}
          className="absolute top-2 left-2 z-30 inline-flex items-center gap-1.5 rounded-md bg-black/75 border px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase text-slate-100 shadow"
        >
          <span>{CARD_META[event.cardId].sym}</span>
          <span className="text-slate-300">{CARD_META[event.cardId].name}</span>
        </div>
      )}
      {event.beforeStr !== undefined && event.afterStr !== undefined && (
        <div
          style={{ borderColor: `${palette.primary}88` }}
          className="absolute bottom-2 right-2 z-30 inline-flex items-center gap-1.5 rounded-lg bg-black/90 border px-3 py-1 font-mono-num text-xs sm:text-sm font-bold shadow-xl"
        >
          <span className="text-slate-300">{event.beforeStr}</span>
          <span className="text-amber-300">{event.swappedTargets ? '⇄' : '→'}</span>
          <span className={event.hitZero ? 'text-emerald-300' : 'text-white'}>{event.afterStr}</span>
        </div>
      )}
    </motion.div>
  );
}

interface CardActivationOverlayProps {
  event: CardPlayEvent | null;
  placement?: 'center' | 'top' | 'bottom';
  durationMs?: number;
  onDismiss?: () => void;
}

export function CardActivationOverlay({
  event,
  placement = 'center',
  durationMs = CARD_EFFECT_DURATION_MS,
  onDismiss,
}: CardActivationOverlayProps) {
  const prefersReduced = useReducedMotion() ?? false;
  const activeEvent = event && event.kind !== 'discard' ? event : null;
  const meta = activeEvent ? CARD_META[activeEvent.cardId] : undefined;
  const durationSec = Math.max(0.6, durationMs / 1000);
  const fadeStart = Math.max(0.5, (durationSec - FADE_OUT_SEC) / durationSec);

  const alignmentClass =
    placement === 'top'
      ? 'items-start pt-[calc(3.75rem+env(safe-area-inset-top))] sm:pt-[calc(4.25rem+env(safe-area-inset-top))]'
      : placement === 'bottom'
      ? 'items-end pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-[max(1rem,env(safe-area-inset-bottom))]'
      : 'items-center';

  return (
    <AnimatePresence>
      {activeEvent && meta && (() => {
        const theme = CARD_THEMES[meta.type];
        const cardEffectName = CARD_EFFECT_TITLES[activeEvent.cardId] ?? theme.sigilLabel;
        const calloutLabel = activeEvent.hitZero
          ? `ABSOLUTE ZERO · ${cardEffectName}`
          : activeEvent.swappedTargets
          ? activeEvent.swappedHands
            ? 'TARGETS & HANDS SWAPPED · ⇄'
            : 'TARGETS SWAPPED · ⇄'
          : activeEvent.blockedTurn
          ? 'TURN NULLIFIED · ∅'
          : activeEvent.cappedHand
          ? 'HAND CAPPED TO 2 · ⊂'
          : activeEvent.canceledIntegral
          ? '∫ CURSE LIFTED · d/dx vs ∫'
          : activeEvent.canceledLimit
          ? 'lim SHIELD SHATTERED!'
          : activeEvent.purgedEffects
          ? 'EFFECTS PURGED · ∇'
          : activeEvent.activatedIntegral
          ? 'INTEGRAL CURSE APPLIED · ∫ (+e)'
          : activeEvent.activatedLimit
          ? 'LIMIT SHIELD SET · lim'
          : activeEvent.activatedDelta
          ? 'DELTA CURSE APPLIED · Δ×2'
          : activeEvent.triggeredDelta
          ? `Δ×2 CURSE TRIGGERED · ${cardEffectName}`
          : activeEvent.isAttack
          ? `DIRECT STRIKE · ${cardEffectName}`
          : `${theme.sigilLabel} · ${cardEffectName}`;

        const containerMotion = getTypeContainerMotion(meta.type);
        const cardMotion = getTypeCardMotion(meta.type);
        const bannerPalette = getSceneAccentPalette(activeEvent, theme.accentHex, theme.secondaryHex);

        return (
          <React.Fragment key={activeEvent.uid}>
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0.22, 0.18, 0] }}
              exit={{ opacity: 0, transition: { duration: FADE_OUT_SEC } }}
              transition={{
                duration: durationSec,
                times: [0, 0.06, fadeStart, 1],
              }}
              className="pointer-events-none fixed inset-0 z-30 bg-black"
            />
            <motion.div
              aria-live="polite"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 0.96, transition: { duration: FADE_OUT_SEC } }}
              transition={{ duration: 0.18 }}
              className={`pointer-events-none fixed inset-0 z-40 flex justify-center overflow-hidden px-4 ${alignmentClass}`}
            >
              <motion.div
                role={onDismiss ? 'button' : undefined}
                tabIndex={onDismiss ? 0 : undefined}
                aria-label={onDismiss ? 'Skip card effect animation' : undefined}
                onClick={onDismiss}
                onKeyDown={
                  onDismiss
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onDismiss();
                        }
                      }
                    : undefined
                }
                initial={prefersReduced ? { opacity: 0 } : containerMotion.initial}
                animate={prefersReduced ? { opacity: [0, 0.98, 0.98, 0] } : containerMotion.animate}
                exit={{ opacity: 0, scale: 0.95, transition: { duration: FADE_OUT_SEC } }}
                transition={{
                  duration: durationSec,
                  times: prefersReduced ? [0, 0.06, fadeStart, 1] : [0, 0.06, 0.16, fadeStart, 1],
                  ease: [0.22, 1, 0.36, 1],
                }}
                style={{
                  boxShadow: `0 0 36px ${theme.glowHex}, inset 0 1px 0 rgba(255,255,255,0.18)`,
                }}
                className={`relative w-full max-w-md rounded-2xl border-y-2 sm:border-2 bg-gradient-to-r ${theme.bannerBgClass} px-3.5 py-2.5 sm:px-5 sm:py-3.5 shadow-2xl flex items-center justify-center gap-3 sm:gap-4 overflow-hidden ${
                  onDismiss ? 'pointer-events-auto cursor-pointer' : ''
                }`}
              >
                <div className="pointer-events-none absolute inset-0 opacity-40 z-0 overflow-hidden">
                  <CardAttackVfxLayer
                    event={activeEvent}
                    primary={bannerPalette.primary}
                    secondary={bannerPalette.secondary}
                    durationSec={durationSec}
                    reducedMotion={prefersReduced}
                  />
                </div>
                {!prefersReduced && (
                  <motion.div
                    aria-hidden="true"
                    initial={{ x: '-120%' }}
                    animate={{ x: '220%' }}
                    transition={{ duration: Math.min(0.95, durationSec * 0.55), delay: 0.08, ease: 'easeInOut' }}
                    className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/15 to-transparent z-0"
                  />
                )}
                <motion.div
                  initial={prefersReduced ? { opacity: 0 } : cardMotion.initial}
                  animate={prefersReduced ? { opacity: [0, 1, 1, 0] } : cardMotion.animate}
                  transition={{
                    duration: durationSec,
                    times: prefersReduced ? [0, 0.06, fadeStart, 1] : [0, 0.07, 0.18, fadeStart, 1],
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  style={{ transformPerspective: 850 }}
                  className={`relative z-10 shrink-0 w-[84px] sm:w-[98px] min-h-[116px] sm:min-h-[134px] rounded-xl bg-gradient-to-b ${theme.cardBgClass} border-2 ${
                    meta.type === 'chaos' ? 'border-red-400' : 'border-amber-400'
                  } p-2 flex flex-col justify-between text-center overflow-hidden shadow-xl`}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-1 rounded-md border ${theme.frameClass}`}
                  />
                  <div className={`relative z-10 flex items-center justify-between text-[10px] font-bold ${theme.headerTextClass}`}>
                    <span>{meta.sym}</span>
                    <span>{formatCardTypeLabel(meta.type)}</span>
                  </div>
                  <div
                    className={`relative z-10 font-mono-num font-extrabold leading-none ${theme.symbolClass} ${
                      meta.sym.length >= 3 ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-5xl'
                    }`}
                  >
                    {meta.sym}
                  </div>
                  <div className="relative z-10">
                    <div className={`font-bold text-xs ${theme.nameTextClass}`}>{meta.name}</div>
                    <div className={`text-[10px] leading-tight ${theme.hintTextClass}`}>
                      {activeEvent.actionDesc ?? meta.hint}
                    </div>
                  </div>
                </motion.div>

                <div className="relative z-10 min-w-0 text-left space-y-1.5 flex-1">
                  <div className={`text-[11px] sm:text-xs font-extrabold tracking-wider ${theme.badgeTextClass}`}>
                    {calloutLabel}
                  </div>
                  <div className="font-display text-lg sm:text-xl font-bold text-white leading-tight truncate">
                    {activeEvent.actorName}
                    {activeEvent.targetName && (
                      <span className="text-slate-300 font-sans text-sm font-semibold">
                        {' '}
                        {activeEvent.swappedTargets ? '⇄' : '→'} {activeEvent.targetName}
                      </span>
                    )}
                  </div>
                  {activeEvent.beforeStr !== undefined && activeEvent.afterStr !== undefined && (
                    <div className="inline-flex items-center gap-2 rounded-lg bg-black/50 border border-white/15 px-3 py-1 font-mono-num text-sm sm:text-base font-bold">
                      <span className="text-slate-300">{activeEvent.beforeStr}</span>
                      <span className="text-amber-400">{activeEvent.swappedTargets ? '⇄' : '→'}</span>
                      <span className={activeEvent.hitZero ? 'text-emerald-300 text-lg' : 'text-white'}>
                        {activeEvent.afterStr}
                      </span>
                    </div>
                  )}
                  {onDismiss && (
                    <div className="text-[10px] text-slate-300/75 font-medium">
                      Tap to skip
                    </div>
                  )}
                </div>
              </motion.div>
            </motion.div>
          </React.Fragment>
        );
      })()}
    </AnimatePresence>
  );
}

const GLOBAL_AFFECTING_CARDS = new Set(['hole', 'nuke', 'storm']);

export function isPlayerAffectedByEvent(
  event: CardPlayEvent | null,
  playerIdx: number,
  finished = false
): boolean {
  if (!event || event.kind !== 'play') return false;
  if (event.targetIdx === playerIdx) return true;
  if (event.cardId === 'swap' && event.actorIdx === playerIdx) return true;
  if (GLOBAL_AFFECTING_CARDS.has(event.cardId) && !finished) return true;
  return false;
}

interface TargetImpactBadgeProps {
  event: CardPlayEvent | null;
  playerIdx: number;
  finished?: boolean;
  durationMs?: number;
}

export function TargetImpactBadge({
  event,
  playerIdx,
  finished = false,
  durationMs = CARD_EFFECT_DURATION_MS,
}: TargetImpactBadgeProps) {
  const prefersReduced = useReducedMotion() ?? false;
  if (!event || !isPlayerAffectedByEvent(event, playerIdx, finished)) return null;

  const isPrimaryTarget = event.targetIdx === playerIdx;
  const effectiveEvent: CardPlayEvent = isPrimaryTarget
    ? event
    : event.cardId === 'swap' && event.actorIdx === playerIdx
    ? {
        ...event,
        targetIdx: playerIdx,
        beforeStr: event.afterStr,
        afterStr: event.swapTargetAfterStr,
      }
    : {
        ...event,
        targetIdx: playerIdx,
        beforeStr: undefined,
        afterStr: undefined,
        hitZero: false,
      };

  const meta = CARD_META[effectiveEvent.cardId];
  const theme = meta ? CARD_THEMES[meta.type] : CARD_THEMES.special;
  const accentColor = effectiveEvent.hitZero
    ? '#fbbf24'
    : effectiveEvent.canceledIntegral || effectiveEvent.purgedEffects || effectiveEvent.activatedIntegral
    ? '#c084fc'
    : effectiveEvent.canceledLimit || effectiveEvent.activatedLimit
    ? '#5eead4'
    : effectiveEvent.activatedDelta || effectiveEvent.triggeredDelta
    ? '#e879f9'
    : effectiveEvent.blockedTurn
    ? '#fb7185'
    : effectiveEvent.cappedHand
    ? '#34d399'
    : effectiveEvent.swappedTargets
    ? '#38bdf8'
    : effectiveEvent.isAttack
    ? '#f87171'
    : theme.accentHex;

  return renderTargetEffectArtwork(
    effectiveEvent,
    accentColor,
    theme.secondaryHex,
    prefersReduced,
    Math.max(0.4, durationMs / 1000),
    !isPrimaryTarget && GLOBAL_AFFECTING_CARDS.has(effectiveEvent.cardId)
  );
}
