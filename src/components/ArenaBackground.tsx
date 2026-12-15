import React, { useEffect, useState } from 'react';
import type { RulesetId } from '../game/rulesets';

type ArenaTheme = RulesetId | 'rush';

interface ArenaBackgroundProps {
  chaos: boolean;
  ruleset?: ArenaTheme;
}

const FLOATING_GLYPHS_BY_MODE: Record<
  ArenaTheme,
  Array<{ left: string; top: string; sym: string; color: string; dur: string; delay: string; size: string }>
> = {
  standard: [
    { left: '4%', top: '86%', sym: 'π', color: 'text-emerald-300/70', dur: '7.5s', delay: '0s', size: 'text-xl' },
    { left: '10%', top: '92%', sym: '∑', color: 'text-amber-300/70', dur: '8.8s', delay: '-2.4s', size: 'text-lg' },
    { left: '22%', top: '88%', sym: '0', color: 'text-cyan-300/65', dur: '7.2s', delay: '-4.9s', size: 'text-2xl' },
    { left: '36%', top: '94%', sym: '∫', color: 'text-violet-300/65', dur: '9.4s', delay: '-1.2s', size: 'text-xl' },
    { left: '54%', top: '90%', sym: 'e', color: 'text-teal-300/65', dur: '8.1s', delay: '-6.1s', size: 'text-xl' },
    { left: '68%', top: '87%', sym: 'Δ', color: 'text-amber-300/65', dur: '8.5s', delay: '-3.5s', size: 'text-lg' },
    { left: '84%', top: '91%', sym: '√', color: 'text-emerald-300/75', dur: '7.4s', delay: '-4.2s', size: 'text-xl' },
    { left: '93%', top: '85%', sym: '∞', color: 'text-sky-300/75', dur: '9.0s', delay: '-6.8s', size: 'text-xl' },
  ],
  chaos: [
    { left: '4%', top: '86%', sym: '☣', color: 'text-red-400/75', dur: '6.8s', delay: '0s', size: 'text-xl' },
    { left: '11%', top: '92%', sym: '☢', color: 'text-orange-300/70', dur: '7.9s', delay: '-2.1s', size: 'text-lg' },
    { left: '24%', top: '88%', sym: '0', color: 'text-rose-300/70', dur: '6.4s', delay: '-4.8s', size: 'text-2xl' },
    { left: '38%', top: '94%', sym: '∫', color: 'text-fuchsia-300/65', dur: '8.5s', delay: '-1.5s', size: 'text-xl' },
    { left: '53%', top: '90%', sym: '↯', color: 'text-amber-300/70', dur: '7.4s', delay: '-5.4s', size: 'text-xl' },
    { left: '68%', top: '87%', sym: 'Δ', color: 'text-red-300/70', dur: '7.8s', delay: '-3.1s', size: 'text-lg' },
    { left: '85%', top: '91%', sym: '⊙', color: 'text-orange-300/75', dur: '6.7s', delay: '-3.9s', size: 'text-xl' },
    { left: '94%', top: '85%', sym: '×3', color: 'text-rose-300/75', dur: '8.2s', delay: '-6.2s', size: 'text-base' },
  ],
  blitz: [
    { left: '4%', top: '86%', sym: '⚡', color: 'text-sky-300/80', dur: '5.8s', delay: '0s', size: 'text-xl' },
    { left: '11%', top: '92%', sym: '÷2', color: 'text-cyan-300/75', dur: '6.4s', delay: '-2.1s', size: 'text-lg' },
    { left: '23%', top: '88%', sym: '0', color: 'text-amber-300/75', dur: '5.6s', delay: '-4.2s', size: 'text-2xl' },
    { left: '37%', top: '94%', sym: '×2', color: 'text-sky-200/70', dur: '6.8s', delay: '-1.3s', size: 'text-lg' },
    { left: '54%', top: '90%', sym: '√', color: 'text-teal-300/75', dur: '6.1s', delay: '-4.9s', size: 'text-xl' },
    { left: '69%', top: '87%', sym: '10s', color: 'text-amber-300/70', dur: '6.5s', delay: '-2.7s', size: 'text-sm' },
    { left: '85%', top: '91%', sym: 'd/dx', color: 'text-cyan-300/75', dur: '5.9s', delay: '-3.6s', size: 'text-base' },
    { left: '94%', top: '85%', sym: '⚡', color: 'text-sky-300/75', dur: '6.6s', delay: '-5.4s', size: 'text-xl' },
  ],
  overdrive: [
    { left: '4%', top: '86%', sym: '⏩', color: 'text-violet-300/80', dur: '6.4s', delay: '0s', size: 'text-xl' },
    { left: '11%', top: '92%', sym: 'x²', color: 'text-amber-300/75', dur: '7.4s', delay: '-2.2s', size: 'text-lg' },
    { left: '24%', top: '88%', sym: '0', color: 'text-fuchsia-300/70', dur: '6.2s', delay: '-4.5s', size: 'text-2xl' },
    { left: '37%', top: '94%', sym: 'x³', color: 'text-violet-200/70', dur: '7.8s', delay: '-1.4s', size: 'text-lg' },
    { left: '53%', top: '90%', sym: '×3', color: 'text-amber-300/75', dur: '6.9s', delay: '-5.1s', size: 'text-lg' },
    { left: '68%', top: '87%', sym: 'Σ', color: 'text-indigo-300/75', dur: '7.3s', delay: '-3.0s', size: 'text-xl' },
    { left: '85%', top: '91%', sym: '⊙', color: 'text-purple-300/75', dur: '6.5s', delay: '-3.8s', size: 'text-xl' },
    { left: '94%', top: '85%', sym: '2ˣ', color: 'text-amber-200/75', dur: '7.6s', delay: '-5.8s', size: 'text-lg' },
  ],
  rush: [
    { left: '4%', top: '86%', sym: 'i', color: 'text-fuchsia-300/80', dur: '7.2s', delay: '0s', size: 'text-2xl' },
    { left: '11%', top: '92%', sym: '|z|', color: 'text-cyan-300/75', dur: '8.4s', delay: '-2.3s', size: 'text-lg' },
    { left: '23%', top: '88%', sym: '0', color: 'text-rose-300/70', dur: '6.8s', delay: '-4.6s', size: 'text-2xl' },
    { left: '37%', top: '94%', sym: '×i', color: 'text-violet-300/70', dur: '8.9s', delay: '-1.3s', size: 'text-lg' },
    { left: '54%', top: '90%', sym: '√-1', color: 'text-pink-300/70', dur: '7.7s', delay: '-5.5s', size: 'text-base' },
    { left: '68%', top: '87%', sym: '∇', color: 'text-cyan-300/75', dur: '8.1s', delay: '-3.2s', size: 'text-xl' },
    { left: '85%', top: '91%', sym: 'a+bi', color: 'text-fuchsia-300/75', dur: '7.1s', delay: '-4.0s', size: 'text-sm' },
    { left: '94%', top: '85%', sym: 'i²', color: 'text-sky-300/75', dur: '8.6s', delay: '-6.3s', size: 'text-lg' },
  ],
};

const SPARKS_BY_MODE: Record<
  ArenaTheme,
  Array<{ left: string; top: string; color: string; size: number; dur: string; delay: string }>
> = {
  standard: [
    { left: '6%', top: '82%', color: '#fbbf24', size: 8, dur: '6.2s', delay: '0s' },
    { left: '14%', top: '90%', color: '#34d399', size: 9, dur: '7.6s', delay: '-3.1s' },
    { left: '32%', top: '85%', color: '#38bdf8', size: 7, dur: '6.9s', delay: '-5.4s' },
    { left: '64%', top: '88%', color: '#a78bfa', size: 8, dur: '8.3s', delay: '-1.8s' },
    { left: '87%', top: '80%', color: '#fbbf24', size: 9, dur: '6.6s', delay: '-4.2s' },
    { left: '95%', top: '91%', color: '#2dd4bf', size: 7, dur: '8.1s', delay: '-5.9s' },
  ],
  chaos: [
    { left: '6%', top: '82%', color: '#ef4444', size: 9, dur: '5.8s', delay: '0s' },
    { left: '14%', top: '90%', color: '#f97316', size: 8, dur: '6.9s', delay: '-2.7s' },
    { left: '32%', top: '85%', color: '#e879f9', size: 8, dur: '6.4s', delay: '-4.9s' },
    { left: '64%', top: '88%', color: '#fbbf24', size: 9, dur: '7.4s', delay: '-1.6s' },
    { left: '87%', top: '80%', color: '#f43f5e', size: 9, dur: '6.0s', delay: '-4.0s' },
    { left: '95%', top: '91%', color: '#fb923c', size: 7, dur: '7.2s', delay: '-5.6s' },
  ],
  blitz: [
    { left: '6%', top: '82%', color: '#38bdf8', size: 9, dur: '5.2s', delay: '0s' },
    { left: '14%', top: '90%', color: '#22d3ee', size: 8, dur: '6.1s', delay: '-2.3s' },
    { left: '32%', top: '85%', color: '#fbbf24', size: 8, dur: '5.7s', delay: '-4.5s' },
    { left: '64%', top: '88%', color: '#60a5fa', size: 9, dur: '6.5s', delay: '-1.4s' },
    { left: '87%', top: '80%', color: '#2dd4bf', size: 9, dur: '5.4s', delay: '-3.7s' },
    { left: '95%', top: '91%', color: '#fbbf24', size: 7, dur: '6.3s', delay: '-5.0s' },
  ],
  overdrive: [
    { left: '6%', top: '82%', color: '#a78bfa', size: 9, dur: '5.8s', delay: '0s' },
    { left: '14%', top: '90%', color: '#fbbf24', size: 9, dur: '6.9s', delay: '-2.7s' },
    { left: '32%', top: '85%', color: '#c084fc', size: 8, dur: '6.4s', delay: '-4.9s' },
    { left: '64%', top: '88%', color: '#818cf8', size: 9, dur: '7.4s', delay: '-1.6s' },
    { left: '87%', top: '80%', color: '#f59e0b', size: 9, dur: '6.0s', delay: '-4.0s' },
    { left: '95%', top: '91%', color: '#e879f9', size: 7, dur: '7.2s', delay: '-5.6s' },
  ],
  rush: [
    { left: '6%', top: '82%', color: '#e879f9', size: 9, dur: '6.0s', delay: '0s' },
    { left: '14%', top: '90%', color: '#38bdf8', size: 8, dur: '7.2s', delay: '-2.9s' },
    { left: '32%', top: '85%', color: '#f43f5e', size: 8, dur: '6.6s', delay: '-5.0s' },
    { left: '64%', top: '88%', color: '#a78bfa', size: 9, dur: '7.8s', delay: '-1.7s' },
    { left: '87%', top: '80%', color: '#22d3ee', size: 9, dur: '6.3s', delay: '-4.1s' },
    { left: '95%', top: '91%', color: '#f472b6', size: 7, dur: '7.5s', delay: '-5.7s' },
  ],
};

const MODE_PALETTE: Record<
  ArenaTheme,
  {
    waveA: string;
    waveB: string;
    beam: string;
    orbA: string;
    orbB: string;
    orbC: string;
    strokePrimary: string;
    strokeSecondary: string;
    strokeTertiary: string;
    ringGradStart: string;
    ringGradMid: string;
    ringGradEnd: string;
    staticDotA: string;
    staticDotB: string;
    frameBorder: string;
  }
> = {
  standard: {
    waveA: 'bg-[radial-gradient(ellipse_at_center,rgba(52,211,153,0.26)_0%,rgba(34,211,238,0.16)_42%,rgba(251,191,36,0.14)_66%,transparent_80%)]',
    waveB: 'bg-[radial-gradient(ellipse_at_center,rgba(167,139,250,0.2)_0%,rgba(45,212,191,0.22)_44%,rgba(52,211,153,0.14)_68%,transparent_80%)]',
    beam: 'bg-gradient-to-r from-transparent via-emerald-300/12 to-transparent',
    orbA: 'bg-[radial-gradient(circle,rgba(16,185,129,0.44)_0%,rgba(6,182,212,0.18)_48%,transparent_72%)]',
    orbB: 'bg-[radial-gradient(circle,rgba(245,158,11,0.34)_0%,rgba(99,102,241,0.2)_48%,transparent_72%)]',
    orbC: 'bg-[radial-gradient(circle,rgba(45,212,191,0.28)_0%,transparent_68%)]',
    strokePrimary: 'rgba(52,211,153,0.34)',
    strokeSecondary: 'rgba(56,189,248,0.3)',
    strokeTertiary: 'rgba(251,191,36,0.32)',
    ringGradStart: '#34d399',
    ringGradMid: '#38bdf8',
    ringGradEnd: '#fbbf24',
    staticDotA: 'bg-emerald-300',
    staticDotB: 'bg-amber-300',
    frameBorder: 'border-emerald-300/14',
  },
  chaos: {
    waveA: 'bg-[radial-gradient(ellipse_at_center,rgba(239,68,68,0.28)_0%,rgba(245,158,11,0.16)_42%,rgba(217,70,239,0.14)_66%,transparent_80%)]',
    waveB: 'bg-[radial-gradient(ellipse_at_center,rgba(217,70,239,0.22)_0%,rgba(244,63,94,0.24)_44%,rgba(249,115,22,0.14)_68%,transparent_80%)]',
    beam: 'bg-gradient-to-r from-transparent via-rose-400/14 to-transparent',
    orbA: 'bg-[radial-gradient(circle,rgba(239,68,68,0.44)_0%,rgba(190,18,60,0.18)_48%,transparent_72%)]',
    orbB: 'bg-[radial-gradient(circle,rgba(249,115,22,0.38)_0%,rgba(217,70,239,0.18)_48%,transparent_72%)]',
    orbC: 'bg-[radial-gradient(circle,rgba(244,63,94,0.28)_0%,transparent_68%)]',
    strokePrimary: 'rgba(251,113,133,0.34)',
    strokeSecondary: 'rgba(251,191,36,0.3)',
    strokeTertiary: 'rgba(232,121,249,0.32)',
    ringGradStart: '#fb7185',
    ringGradMid: '#fbbf24',
    ringGradEnd: '#e879f9',
    staticDotA: 'bg-red-400',
    staticDotB: 'bg-amber-300',
    frameBorder: 'border-red-400/16',
  },
  blitz: {
    waveA: 'bg-[radial-gradient(ellipse_at_center,rgba(14,165,233,0.28)_0%,rgba(34,211,238,0.18)_42%,rgba(251,191,36,0.14)_66%,transparent_80%)]',
    waveB: 'bg-[radial-gradient(ellipse_at_center,rgba(56,189,248,0.22)_0%,rgba(20,184,166,0.22)_44%,rgba(59,130,246,0.14)_68%,transparent_80%)]',
    beam: 'bg-gradient-to-r from-transparent via-sky-300/14 to-transparent',
    orbA: 'bg-[radial-gradient(circle,rgba(14,165,233,0.44)_0%,rgba(6,182,212,0.2)_48%,transparent_72%)]',
    orbB: 'bg-[radial-gradient(circle,rgba(251,191,36,0.3)_0%,rgba(59,130,246,0.2)_48%,transparent_72%)]',
    orbC: 'bg-[radial-gradient(circle,rgba(34,211,238,0.26)_0%,transparent_68%)]',
    strokePrimary: 'rgba(56,189,248,0.36)',
    strokeSecondary: 'rgba(34,211,238,0.32)',
    strokeTertiary: 'rgba(251,191,36,0.34)',
    ringGradStart: '#38bdf8',
    ringGradMid: '#22d3ee',
    ringGradEnd: '#fbbf24',
    staticDotA: 'bg-sky-300',
    staticDotB: 'bg-amber-300',
    frameBorder: 'border-sky-400/18',
  },
  overdrive: {
    waveA: 'bg-[radial-gradient(ellipse_at_center,rgba(139,92,246,0.28)_0%,rgba(245,158,11,0.16)_42%,rgba(168,85,247,0.16)_66%,transparent_80%)]',
    waveB: 'bg-[radial-gradient(ellipse_at_center,rgba(99,102,241,0.24)_0%,rgba(192,132,252,0.2)_44%,rgba(251,191,36,0.14)_68%,transparent_80%)]',
    beam: 'bg-gradient-to-r from-transparent via-violet-300/14 to-transparent',
    orbA: 'bg-[radial-gradient(circle,rgba(139,92,246,0.44)_0%,rgba(79,70,229,0.2)_48%,transparent_72%)]',
    orbB: 'bg-[radial-gradient(circle,rgba(245,158,11,0.36)_0%,rgba(168,85,247,0.2)_48%,transparent_72%)]',
    orbC: 'bg-[radial-gradient(circle,rgba(192,132,252,0.26)_0%,transparent_68%)]',
    strokePrimary: 'rgba(167,139,250,0.36)',
    strokeSecondary: 'rgba(251,191,36,0.32)',
    strokeTertiary: 'rgba(192,132,252,0.34)',
    ringGradStart: '#a78bfa',
    ringGradMid: '#fbbf24',
    ringGradEnd: '#c084fc',
    staticDotA: 'bg-violet-300',
    staticDotB: 'bg-amber-300',
    frameBorder: 'border-violet-400/18',
  },
  rush: {
    waveA: 'bg-[radial-gradient(ellipse_at_center,rgba(217,70,239,0.26)_0%,rgba(56,189,248,0.18)_42%,rgba(244,63,94,0.14)_66%,transparent_80%)]',
    waveB: 'bg-[radial-gradient(ellipse_at_center,rgba(244,63,94,0.22)_0%,rgba(167,139,250,0.22)_44%,rgba(34,211,238,0.14)_68%,transparent_80%)]',
    beam: 'bg-gradient-to-r from-transparent via-fuchsia-300/13 to-transparent',
    orbA: 'bg-[radial-gradient(circle,rgba(217,70,239,0.42)_0%,rgba(124,58,237,0.2)_48%,transparent_72%)]',
    orbB: 'bg-[radial-gradient(circle,rgba(56,189,248,0.34)_0%,rgba(244,63,94,0.2)_48%,transparent_72%)]',
    orbC: 'bg-[radial-gradient(circle,rgba(244,114,182,0.26)_0%,transparent_68%)]',
    strokePrimary: 'rgba(232,121,249,0.36)',
    strokeSecondary: 'rgba(56,189,248,0.32)',
    strokeTertiary: 'rgba(244,63,94,0.32)',
    ringGradStart: '#e879f9',
    ringGradMid: '#38bdf8',
    ringGradEnd: '#fb7185',
    staticDotA: 'bg-fuchsia-300',
    staticDotB: 'bg-sky-300',
    frameBorder: 'border-fuchsia-400/18',
  },
};

const STATIC_STARS = [
  { left: '8%', top: '22%' },
  { left: '90%', top: '18%' },
  { left: '10%', top: '76%' },
  { left: '89%', top: '78%' },
];

/**
 * Static mode applies to Android phones/tablets, iPads/iPhones, touch-only hardware,
 * and OS reduced-motion preferences. Desktop/PC browsers keep the full animated backdrop.
 */
function detectStaticDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator;
  const ua = nav?.userAgent || '';
  const isMobileOrTabletUa =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Kindle|Silk|Tablet/i.test(ua);
  const isIpadDesktopUa =
    nav?.platform === 'MacIntel' && typeof nav.maxTouchPoints === 'number' && nav.maxTouchPoints > 1;
  const isTouchOnlyHardware =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return isMobileOrTabletUa || isIpadDesktopUa || isTouchOnlyHardware || prefersReducedMotion;
}

export const ArenaBackground: React.FC<ArenaBackgroundProps> = React.memo(({ chaos, ruleset }) => {
  const [isStatic, setIsStatic] = useState<boolean>(() => detectStaticDevice());

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mqTouch = window.matchMedia('(hover: none) and (pointer: coarse)');
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setIsStatic(detectStaticDevice());
    update();
    if (typeof mqTouch.addEventListener === 'function') {
      mqTouch.addEventListener('change', update);
      mqMotion.addEventListener('change', update);
      return () => {
        mqTouch.removeEventListener('change', update);
        mqMotion.removeEventListener('change', update);
      };
    }
    mqTouch.addListener(update);
    mqMotion.addListener(update);
    return () => {
      mqTouch.removeListener(update);
      mqMotion.removeListener(update);
    };
  }, []);

  const activeMode: ArenaTheme = ruleset ?? (chaos ? 'chaos' : 'standard');
  const isChaosVisual = activeMode === 'chaos';
  const glyphs = FLOATING_GLYPHS_BY_MODE[activeMode];
  const sparks = SPARKS_BY_MODE[activeMode];
  const pal = MODE_PALETTE[activeMode];
  const gradId = `ringGrad-${activeMode}`;

  return (
    <div
      aria-hidden="true"
      className="arena-bg-layer pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Continuous scrolling geometric coordinate grid across the full PC viewport */}
      {!isStatic && (
        <div
          className={`arena-grid-drift absolute -inset-24 ${
            isChaosVisual ? 'arena-grid-chaos' : 'arena-grid-std'
          }`}
        />
      )}

      {/* Sweeping aurora ribbons + diagonal sheen beam (PC only, radial gradients avoid heavy GPU blur passes) */}
      {!isStatic && (
        <>
          <div className={`arena-wave-a absolute -inset-x-1/4 top-[10%] h-[38vh] rounded-[100%] ${pal.waveA}`} />
          <div className={`arena-wave-b absolute -inset-x-1/4 bottom-[8%] h-[36vh] rounded-[100%] ${pal.waveB}`} />
          <div className={`arena-beam-sweep absolute -top-1/2 -bottom-1/2 left-0 w-[32vw] ${pal.beam}`} />
        </>
      )}

      {/* Multi-hue aurora blooms (animated glide on PC, static ambient glow on Android/tablet) */}
      <div
        className={`${
          isStatic ? '' : 'arena-orb-a'
        } absolute -top-24 -left-20 w-[380px] h-[380px] sm:w-[640px] sm:h-[640px] rounded-full ${pal.orbA}`}
      />
      <div
        className={`${
          isStatic ? '' : 'arena-orb-b'
        } absolute -bottom-28 -right-20 w-[400px] h-[400px] sm:w-[660px] sm:h-[660px] rounded-full ${pal.orbB}`}
      />
      <div
        className={`${
          isStatic ? 'hidden sm:block' : 'arena-orb-c'
        } absolute top-[26%] left-1/2 -translate-x-1/2 w-[580px] h-[580px] rounded-full ${pal.orbC}`}
      />

      {/* Corner Orbital Compass Rings (clearly visible around Menu margins on PC) */}
      <svg
        viewBox="0 0 260 260"
        className={`hidden sm:block absolute top-14 -left-14 w-56 h-56 opacity-75 ${
          isStatic ? '' : 'arena-spin-slow'
        }`}
      >
        <circle
          cx="130"
          cy="130"
          r="108"
          fill="none"
          stroke={pal.strokePrimary}
          strokeWidth="1.5"
          strokeDasharray="14 10"
        />
        <circle
          cx="130"
          cy="130"
          r="76"
          fill="none"
          stroke={pal.strokeSecondary}
          strokeWidth="1.2"
          strokeDasharray="4 8"
        />
        <polygon points="130,14 135,22 130,30 125,22" fill={pal.ringGradEnd} fillOpacity="0.58" />
        <polygon points="246,130 238,135 230,130 238,125" fill={pal.ringGradStart} fillOpacity="0.58" />
      </svg>

      <svg
        viewBox="0 0 260 260"
        className={`hidden sm:block absolute -bottom-12 -right-14 w-64 h-64 opacity-75 ${
          isStatic ? '' : 'arena-spin-reverse'
        }`}
      >
        <circle
          cx="130"
          cy="130"
          r="112"
          fill="none"
          stroke={pal.strokeTertiary}
          strokeWidth="1.5"
          strokeDasharray="10 12"
        />
        <polygon
          points="130,34 213,82 213,178 130,226 47,178 47,82"
          fill="none"
          stroke={pal.strokeSecondary}
          strokeWidth="1.2"
        />
      </svg>

      {/* Center Precision Mathematical Astrolabe */}
      <div className="absolute inset-0 flex items-center justify-center opacity-80 sm:opacity-90">
        <svg
          viewBox="0 0 800 800"
          className="w-[132vmin] h-[132vmin] max-w-[960px] max-h-[960px] overflow-visible"
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={pal.ringGradStart} stopOpacity="0.56" />
              <stop offset="50%" stopColor={pal.ringGradMid} stopOpacity="0.34" />
              <stop offset="100%" stopColor={pal.ringGradEnd} stopOpacity="0.56" />
            </linearGradient>
          </defs>

          <line
            x1="70"
            y1="400"
            x2="730"
            y2="400"
            stroke={pal.strokePrimary}
            strokeOpacity="0.45"
            strokeWidth="1"
            strokeDasharray="6 10"
          />
          <line
            x1="400"
            y1="70"
            x2="400"
            y2="730"
            stroke={pal.strokePrimary}
            strokeOpacity="0.45"
            strokeWidth="1"
            strokeDasharray="6 10"
          />

          {/* Outer rotating astrolabe ring */}
          <g className={isStatic ? '' : 'arena-spin-slow'} style={{ transformOrigin: '400px 400px' }}>
            <circle
              cx="400"
              cy="400"
              r="338"
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth="2.2"
              strokeDasharray="20 12"
            />
            <circle cx="400" cy="400" r="292" fill="none" stroke={pal.strokeTertiary} strokeWidth="1.4" />
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 400 400)`}>
                <line
                  x1="400"
                  y1="54"
                  x2="400"
                  y2="78"
                  stroke={pal.strokePrimary}
                  strokeWidth={deg % 90 === 0 ? '2.6' : '1.3'}
                />
                {deg % 90 === 0 && (
                  <polygon
                    points="400,34 407,46 400,58 393,46"
                    fill={pal.ringGradEnd}
                    fillOpacity="0.58"
                  />
                )}
              </g>
            ))}
          </g>

          {/* Counter-rotating inner geometric hexagon / diamond ring */}
          <g className={isStatic ? '' : 'arena-spin-reverse'} style={{ transformOrigin: '400px 400px' }}>
            <circle
              cx="400"
              cy="400"
              r="214"
              fill="none"
              stroke={pal.strokeSecondary}
              strokeWidth="1.6"
              strokeDasharray="6 10"
            />
            <polygon
              points="400,190 582,295 582,505 400,610 218,505 218,295"
              fill="none"
              stroke={pal.strokePrimary}
              strokeWidth="1.5"
            />
            <rect
              x="252"
              y="252"
              width="296"
              height="296"
              rx="18"
              transform="rotate(45 400 400)"
              fill="none"
              stroke={pal.strokeTertiary}
              strokeWidth="1.3"
            />
          </g>

          {/* Center Core Ring */}
          <circle cx="400" cy="400" r="112" fill="none" stroke={pal.strokePrimary} strokeWidth="1.8" />
        </svg>
      </div>

      {/* Animated floating sparks & math glyphs on PC; clean static corner accents on Android/tablet */}
      {isStatic ? (
        STATIC_STARS.map((pt, idx) => (
          <span
            key={idx}
            style={{ left: pt.left, top: pt.top }}
            className={`absolute w-1.5 h-1.5 rotate-45 rounded-[1px] opacity-35 ${
              idx % 2 === 0 ? pal.staticDotA : pal.staticDotB
            }`}
          />
        ))
      ) : (
        <>
          {sparks.map((s, idx) => (
            <span
              key={`sp-${idx}`}
              style={{
                left: s.left,
                top: s.top,
                width: `${s.size}px`,
                height: `${s.size}px`,
                backgroundColor: s.color,
                boxShadow: `0 0 12px ${s.color}`,
                animationDuration: s.dur,
                animationDelay: s.delay,
              }}
              className="arena-spark absolute rotate-45 rounded-[1px]"
            />
          ))}
          {glyphs.map((g, idx) => (
            <span
              key={`gl-${idx}`}
              style={{
                left: g.left,
                top: g.top,
                animationDuration: g.dur,
                animationDelay: g.delay,
              }}
              className={`arena-glyph-float absolute font-mono-num font-bold ${g.size} ${g.color}`}
            >
              {g.sym}
            </span>
          ))}
        </>
      )}

      {/* Subtle corner tactical framing lines for desktop & tablet */}
      <div
        className={`hidden sm:block absolute inset-3 rounded-3xl border pointer-events-none ${pal.frameBorder}`}
      />
    </div>
  );
});

ArenaBackground.displayName = 'ArenaBackground';
