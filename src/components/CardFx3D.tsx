import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { CARD_META } from '../game/cards';
import type { CardPlayEvent } from './CardPlayEffects';

export interface CardFx3DProps {
  event: CardPlayEvent;
  accent: string;
  secondary: string;
  durationSec: number;
  reducedMotion?: boolean;
  lite3d?: boolean;
}

const MAX_CONCURRENT_WEBGL = 2;
let activeWebglCount = 0;

let cachedCompactGpu: boolean | null = null;
function detectCompactGpu(): boolean {
  if (cachedCompactGpu !== null) return cachedCompactGpu;
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  const ua = nav?.userAgent || '';
  const isTouchUa =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Kindle|Silk|Tablet/i.test(ua) ||
    (nav?.platform === 'MacIntel' && typeof nav.maxTouchPoints === 'number' && nav.maxTouchPoints > 1);
  const isCoarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  const lowCores = typeof nav?.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 4;
  const lowMem = typeof nav?.deviceMemory === 'number' && nav.deviceMemory <= 4;
  const saveData = Boolean(nav?.connection?.saveData);
  cachedCompactGpu = isTouchUa || isCoarsePointer || lowCores || lowMem || saveData;
  return cachedCompactGpu;
}

/* ============================================================================
   SOFTWARE WEBGL PROBE (CACHED ONCE)
   ============================================================================ */

let cachedSoftwareGl: boolean | null = null;
function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

/* ============================================================================
   EXACT MATHEMATICAL SYMBOL & NUMBER EXTRACTION
   ============================================================================ */

interface EffectSymbols {
  main: string;
  sub?: string;
}

function formatEffectSymbols(event: CardPlayEvent): EffectSymbols {
  const meta = CARD_META[event.cardId];
  const rawDesc = (event.actionDesc ?? '').trim();

  if (event.canceledIntegral) {
    return { main: 'd/dx', sub: '∫ CURSE LIFTED' };
  }
  if (event.canceledLimit) {
    return {
      main:
        event.cardId === 'sq'
          ? 'x²'
          : event.cardId === 'cube'
          ? 'x³'
          : event.cardId === 'triple'
          ? '×3'
          : '×2',
      sub: 'lim BROKEN',
    };
  }

  let main = meta?.sym ?? event.cardId;
  let sub: string | undefined;

  if (event.cardId === 'block') {
    main = '∅';
    sub = 'TURN BLOCKED';
  } else if (event.cardId === 'cap2') {
    main = '⊂ 2';
    sub = 'HAND → 2';
  } else if (event.cardId === 'swap') {
    main = '⇄';
    sub = event.swappedHands ? 'SWAP TARGETS & HANDS' : 'SWAP TARGETS';
  } else if (event.cardId === 'zero') {
    main = rawDesc.includes('+3') ? 'x⁰+3 → 4' : 'x⁰ → 1';
  } else if (event.cardId === 'integ') {
    main = '∫ +e';
    sub = 'CURSE · NO d/dx';
  } else if (event.cardId === 'deriv') {
    main = 'd/dx → 0';
  } else if (event.cardId === 'lim') {
    main = rawDesc || 'lim';
    sub = 'SHIELD';
  } else if (event.cardId === 'delta') {
    const cleaned = rawDesc ? rawDesc.replace(/\s*&\s*Δ×2/i, '').trim() : 'Δ×2';
    main = cleaned.startsWith('-') ? `−${cleaned.slice(1)}` : cleaned;
    sub = 'CURSE · Δ×2';
  } else if (event.cardId === 'nabla') {
    if (event.purgedEffects) {
      main = '∇ ÷2';
      sub = 'PURGED';
    } else if (rawDesc.includes('0')) {
      main = '∇ → 0';
    } else {
      main = '∇ ÷2';
    }
  } else if (event.cardId === 'sigma') {
    const cleaned = rawDesc || 'Σ';
    main = cleaned.startsWith('-') ? `−${cleaned.slice(1)}` : cleaned;
  } else if (event.cardId === 'mul2') {
    main = '×2';
  } else if (event.cardId === 'div2') {
    main = '÷2';
  } else if (event.cardId === 'sq') {
    main = 'x²';
  } else if (event.cardId === 'sqrt') {
    main = '√';
  } else if (event.cardId === 'cube') {
    main = 'x³';
  } else if (event.cardId === 'cbrt') {
    main = '∛x';
  } else if (event.cardId === 'fact') {
    main = rawDesc ? rawDesc.replace(/!=/g, '! = ') : 'x!';
    sub = 'FACTORIAL';
  } else if (event.cardId === 'abs') {
    main = rawDesc || '|x|';
    sub = rawDesc === '|z|' ? 'MODULUS → REAL' : 'ABSOLUTE';
  } else if (event.cardId === 'exp2') {
    main = rawDesc || '2ˣ';
    sub = 'POWER OF 2';
  } else if (event.cardId === 'floor') {
    main = '⌊x⌋';
  } else if (event.cardId === 'ln') {
    main = rawDesc || 'ln(x)';
  } else if (event.cardId === 'sin') {
    main = rawDesc.includes('+3') ? 'sin(x)+3' : 'sin(x)';
  } else if (event.cardId === 'cos') {
    main = rawDesc.includes('+3') ? 'cos(x)+3' : 'cos(x)';
  } else if (event.cardId === 'i') {
    main = rawDesc ? rawDesc.replace(/-/g, '−') : '+i';
  } else if (event.cardId === 'die') {
    const rolled = rawDesc ? rawDesc.replace(/^⚅\s*rolled\s*/i, '').trim() : '⚅';
    main = rolled || '⚅';
    sub = 'CHAOS ROLL';
  } else if (event.cardId === 'bomb') {
    main = '✹ BOOM';
    sub = '+3 AWAY · -2 CARDS';
  } else if (event.cardId === 'thief') {
    main = '☞ STOLEN';
    sub = 'STOLE 1 CARD';
  } else if (event.cardId === 'plague') {
    main = '☣ ∫ + Δ';
    sub = 'DUAL PLAGUE';
  } else if (event.cardId === 'triple') {
    main = '×3';
    sub = 'OVERLOAD';
  } else if (event.cardId === 'storm') {
    main = '↯ STORM';
    sub = 'CHAOS EVENT';
  } else if (event.cardId === 'pact') {
    main = '☠ ÷2';
    sub = 'SACRIFICED 2 CARDS';
  } else if (event.cardId === 'hole') {
    main = '⊙ ÷2';
    sub = 'EVENT HORIZON';
  } else if (event.cardId === 'double') {
    main = '⏩ ×2 TURN';
    sub = '2 CARDS NEXT TURN';
  } else if (event.cardId === 'morph') {
    main = '❖ MORPH';
    sub = 'HAND REPLACED';
  } else if (event.cardId === 'nuke') {
    main = '☢ NUCLEAR';
    sub = 'ALL HANDS → 1';
  } else if (rawDesc) {
    // Number & constant plays: "+2", "-5", "+4 (Δ×2)", "-√2", "+2π (Δ×2)"
    const hasDeltaNote = /\(Δ×2\)/i.test(rawDesc);
    const cleaned = rawDesc.replace(/\s*\(Δ×2\)/gi, '').trim();
    main = cleaned.startsWith('-') ? `−${cleaned.slice(1)}` : cleaned;
    if (hasDeltaNote || event.triggeredDelta) {
      sub = 'Δ×2 CURSE';
    }
  }

  if (event.hitZero && !sub) {
    sub = '= 0 · SAFE';
  } else if (event.hitZero && sub) {
    sub = `${sub} · = 0 · SAFE`;
  }

  return { main, sub };
}

/* ============================================================================
   HIGH-DPI CANVAS TEXTURE GENERATORS FOR 3D EXTRUDED GLYPHS
   ============================================================================ */

function fitSymbolFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidthPx: number,
  startPx: number
): number {
  let size = startPx;
  ctx.font = `800 ${size}px "JetBrains Mono", "Plus Jakarta Sans", system-ui, sans-serif`;
  const measured = ctx.measureText(text).width;
  if (measured > maxWidthPx && measured > 0) {
    size = Math.max(96, Math.floor(size * (maxWidthPx / measured)));
  }
  return size;
}

function createSymbolCanvasTexture(
  text: string,
  fillTop: string,
  fillBottom: string,
  strokeColor: string,
  glowColor: string,
  mode: 'front' | 'depth' | 'flash',
  anisotropy = 4,
  lowMemory = false
): THREE.CanvasTexture {
  const width = lowMemory ? 512 : 768;
  const height = lowMemory ? 256 : 384;
  const scaleRatio = width / 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, width, height);
    const fontSize = fitSymbolFontSize(ctx, text, width - Math.round(64 * scaleRatio), Math.round(372 * scaleRatio));
    ctx.font = `800 ${fontSize}px "JetBrains Mono", "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const cx = width / 2;
    const cy = height / 2 + 6;

    if (mode === 'depth') {
      ctx.lineJoin = 'round';
      ctx.lineWidth = 20;
      ctx.strokeStyle = strokeColor;
      ctx.strokeText(text, cx, cy);
      ctx.fillStyle = strokeColor;
      ctx.fillText(text, cx, cy);
    } else if (mode === 'flash') {
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 40;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(text, cx, cy);
    } else {
      ctx.save();
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 28;
      ctx.lineJoin = 'round';
      ctx.lineWidth = 20;
      ctx.strokeStyle = strokeColor;
      ctx.strokeText(text, cx, cy);
      ctx.restore();

      const grad = ctx.createLinearGradient(0, cy - fontSize * 0.52, 0, cy + fontSize * 0.52);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.26, fillTop);
      grad.addColorStop(1, fillBottom);

      ctx.fillStyle = grad;
      ctx.fillText(text, cx, cy);

      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(255,255,255,0.78)';
      ctx.strokeText(text, cx, cy);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createSubLabelCanvasTexture(
  text: string,
  accentHex: string,
  secondaryHex: string,
  anisotropy = 4
): THREE.CanvasTexture {
  const width = 512;
  const height = 112;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, width, height);
    let subFontSize = 46;
    ctx.font = `800 ${subFontSize}px "JetBrains Mono", "Plus Jakarta Sans", system-ui, sans-serif`;
    const m = ctx.measureText(text).width;
    if (m > width - 36 && m > 0) {
      subFontSize = Math.max(22, Math.floor(subFontSize * ((width - 36) / m)));
      ctx.font = `800 ${subFontSize}px "JetBrains Mono", "Plus Jakarta Sans", system-ui, sans-serif`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const cx = width / 2;
    const cy = height / 2;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(4, 8, 15, 0.96)';
    ctx.strokeText(text, cx, cy);

    ctx.shadowColor = accentHex;
    ctx.shadowBlur = 10;
    ctx.fillStyle = secondaryHex;
    ctx.fillText(text, cx, cy);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function darkenHex(hex: string, factor: number): string {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return `#${c.getHexString()}`;
}

function easeOutExpo(x: number): number {
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

function easeOutCubic(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - t, 3);
}

type CardMotionMode =
  | 'slash'
  | 'orbital'
  | 'surge'
  | 'cleave'
  | 'vortex'
  | 'anvil'
  | 'clamp'
  | 'harmonic'
  | 'quarter'
  | 'implosion'
  | 'curse'
  | 'seal'
  | 'pulse'
  | 'converge'
  | 'flip'
  | 'morph'
  | 'tumble'
  | 'detonate'
  | 'storm'
  | 'snatch'
  | 'ritual'
  | 'speed';

interface CardMotionProfile {
  mode: CardMotionMode;
  heavy: boolean;
  angleRad: number;
  phaseOffset: number;
}

function getCardMotionProfile(cardId: string, isAttack?: boolean): CardMotionProfile {
  switch (cardId) {
    case '1':
      return { mode: 'slash', heavy: Boolean(isAttack), angleRad: -0.45, phaseOffset: 0 };
    case '2':
      return { mode: 'slash', heavy: Boolean(isAttack), angleRad: 0.45, phaseOffset: 0.4 };
    case '3':
      return { mode: 'slash', heavy: true, angleRad: -0.62, phaseOffset: 0.8 };
    case '5':
      return { mode: 'slash', heavy: true, angleRad: 0.55, phaseOffset: 1.2 };
    case '8':
      return { mode: 'slash', heavy: true, angleRad: 0.0, phaseOffset: 1.8 };
    case 'r2':
      return { mode: 'orbital', heavy: Boolean(isAttack), angleRad: 0.785, phaseOffset: 0 };
    case 'e':
      return { mode: 'orbital', heavy: Boolean(isAttack), angleRad: 0.35, phaseOffset: 1.1 };
    case 'pi':
      return { mode: 'orbital', heavy: Boolean(isAttack), angleRad: -0.35, phaseOffset: 2.2 };
    case 'mul2':
    case 'triple':
    case 'sq':
    case 'cube':
    case 'exp2':
    case 'fact':
      return { mode: 'surge', heavy: true, angleRad: 0, phaseOffset: cardId === 'triple' || cardId === 'cube' ? 0.5 : 0 };
    case 'div2':
    case 'deriv':
      return { mode: 'cleave', heavy: cardId === 'deriv', angleRad: cardId === 'div2' ? 0 : -0.35, phaseOffset: 0 };
    case 'sqrt':
    case 'cbrt':
    case 'ln':
      return { mode: 'vortex', heavy: cardId === 'ln', angleRad: cardId === 'cbrt' ? 2.1 : 1.0, phaseOffset: 0 };
    case 'floor':
      return { mode: 'anvil', heavy: true, angleRad: 0, phaseOffset: 0 };
    case 'abs':
      return { mode: 'clamp', heavy: Boolean(isAttack), angleRad: 0, phaseOffset: 0 };
    case 'sin':
      return { mode: 'harmonic', heavy: Boolean(isAttack), angleRad: 0, phaseOffset: 0 };
    case 'cos':
      return { mode: 'harmonic', heavy: Boolean(isAttack), angleRad: 0, phaseOffset: Math.PI * 0.5 };
    case 'i':
      return { mode: 'quarter', heavy: Boolean(isAttack), angleRad: Math.PI * 0.5, phaseOffset: 0 };
    case 'zero':
    case 'hole':
      return { mode: 'implosion', heavy: true, angleRad: 0, phaseOffset: cardId === 'hole' ? 0.5 : 0 };
    case 'integ':
    case 'plague':
      return { mode: 'curse', heavy: true, angleRad: 0, phaseOffset: cardId === 'plague' ? 0.8 : 0 };
    case 'lim':
    case 'cap2':
    case 'block':
      return { mode: 'seal', heavy: cardId === 'block', angleRad: 0, phaseOffset: 0 };
    case 'delta':
    case 'nabla':
      return { mode: 'pulse', heavy: true, angleRad: cardId === 'nabla' ? Math.PI : 0, phaseOffset: 0 };
    case 'sigma':
      return { mode: 'converge', heavy: Boolean(isAttack), angleRad: 0, phaseOffset: 0 };
    case 'swap':
      return { mode: 'flip', heavy: Boolean(isAttack), angleRad: 0, phaseOffset: 0 };
    case 'morph':
      return { mode: 'morph', heavy: Boolean(isAttack), angleRad: 0, phaseOffset: 0 };
    case 'die':
      return { mode: 'tumble', heavy: Boolean(isAttack), angleRad: 0, phaseOffset: 0 };
    case 'bomb':
    case 'nuke':
      return { mode: 'detonate', heavy: true, angleRad: 0, phaseOffset: cardId === 'nuke' ? 0.6 : 0 };
    case 'storm':
      return { mode: 'storm', heavy: true, angleRad: 0, phaseOffset: 0 };
    case 'thief':
      return { mode: 'snatch', heavy: true, angleRad: -0.22, phaseOffset: 0 };
    case 'pact':
      return { mode: 'ritual', heavy: true, angleRad: 0, phaseOffset: 0 };
    case 'double':
      return { mode: 'speed', heavy: Boolean(isAttack), angleRad: 0, phaseOffset: 0 };
    default:
      return { mode: 'slash', heavy: Boolean(isAttack), angleRad: -0.35, phaseOffset: 0 };
  }
}

let cachedSparkCanvas: HTMLCanvasElement | null = null;
function getSparkCanvas(): HTMLCanvasElement {
  if (cachedSparkCanvas) return cachedSparkCanvas;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.85)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  cachedSparkCanvas = canvas;
  return canvas;
}

function createSparkTexture(): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(getSparkCanvas());
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/* ============================================================================
   3D EXTRUDED SYMBOL STACK BUILDER
   ============================================================================ */

function createExtrudedSymbolGroup(
  text: string,
  accent: string,
  secondary: string,
  anisotropy: number,
  lowMemory: boolean
): { group: THREE.Group; flashMat: THREE.MeshBasicMaterial; flashTex: THREE.CanvasTexture } {
  const group = new THREE.Group();
  const planeGeo = new THREE.PlaneGeometry(4.4, 2.2);

  const frontTex = createSymbolCanvasTexture(
    text,
    secondary,
    accent,
    darkenHex(accent, 0.24),
    accent,
    'front',
    anisotropy,
    lowMemory
  );
  const depthTex = createSymbolCanvasTexture(
    text,
    secondary,
    accent,
    darkenHex(accent, 0.36),
    accent,
    'depth',
    anisotropy,
    lowMemory
  );
  const flashTex = createSymbolCanvasTexture(
    text,
    '#ffffff',
    secondary,
    accent,
    accent,
    'flash',
    anisotropy,
    lowMemory
  );

  const frontMat = new THREE.MeshBasicMaterial({
    map: frontTex,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // 7 crisp extruded 3D thickness slices behind the face (42% fewer draw calls)
  const sliceCount = 7;
  const totalDepth = 0.24;
  for (let i = 0; i < sliceCount; i++) {
    const frac = i / sliceCount;
    const shade = 0.28 + frac * 0.5;
    const sliceMat = new THREE.MeshBasicMaterial({
      map: depthTex,
      color: new THREE.Color(accent).multiplyScalar(shade),
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const slice = new THREE.Mesh(planeGeo, sliceMat);
    slice.position.z = -totalDepth * 0.5 + frac * totalDepth;
    group.add(slice);
  }

  const frontMesh = new THREE.Mesh(planeGeo, frontMat);
  frontMesh.position.z = totalDepth * 0.5 + 0.015;
  group.add(frontMesh);

  const flashMat = new THREE.MeshBasicMaterial({
    map: flashTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const flashMesh = new THREE.Mesh(planeGeo, flashMat);
  flashMesh.position.z = totalDepth * 0.5 + 0.028;
  group.add(flashMesh);

  return { group, flashMat, flashTex };
}

/* ============================================================================
   CANVAS 2D 3D-PROJECTED SYMBOL FALLBACK (IF WEBGL IS UNAVAILABLE)
   ============================================================================ */

function Canvas3DSymbolFallback({
  symbols,
  accent,
  secondary,
  reducedMotion,
}: {
  symbols: EffectSymbols;
  accent: string;
  secondary: string;
  reducedMotion: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) return;

    let rafId = 0;
    const start = performance.now();

    const draw = () => {
      const w = canvas.clientWidth || 340;
      const h = canvas.clientHeight || 160;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const targetW = Math.round(w * dpr);
      const targetH = Math.round(h * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const t = reducedMotion ? 0.3 : (performance.now() - start) / 1000;
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx2d.clearRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * (symbols.sub ? 0.44 : 0.5);
      const slam = reducedMotion ? 1 : easeOutExpo(Math.min(1, t / 0.16));
      const scalePop = reducedMotion ? 1 : 1.75 - 0.75 * slam;
      let fontSize = Math.max(64, Math.min(148, h * 0.68));

      ctx2d.save();
      ctx2d.translate(cx, cy);
      ctx2d.scale(scalePop, scalePop);
      ctx2d.font = `800 ${fontSize}px "JetBrains Mono", "Plus Jakarta Sans", system-ui, sans-serif`;
      const measuredW = ctx2d.measureText(symbols.main).width;
      if (measuredW > w * 0.84 && measuredW > 0) {
        fontSize = Math.max(36, Math.floor(fontSize * ((w * 0.84) / measuredW)));
        ctx2d.font = `800 ${fontSize}px "JetBrains Mono", "Plus Jakarta Sans", system-ui, sans-serif`;
      }
      ctx2d.textAlign = 'center';
      ctx2d.textBaseline = 'middle';

      const depthColor = darkenHex(accent, 0.3);
      for (let d = 8; d >= 1; d--) {
        ctx2d.fillStyle = depthColor;
        ctx2d.fillText(symbols.main, -d * 0.7, d * 1.2);
      }

      ctx2d.shadowColor = accent;
      ctx2d.shadowBlur = 18;
      ctx2d.lineWidth = 6;
      ctx2d.strokeStyle = darkenHex(accent, 0.2);
      ctx2d.strokeText(symbols.main, 0, 0);

      const grad = ctx2d.createLinearGradient(0, -fontSize * 0.5, 0, fontSize * 0.5);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.32, secondary);
      grad.addColorStop(1, accent);
      ctx2d.fillStyle = grad;
      ctx2d.fillText(symbols.main, 0, 0);
      ctx2d.restore();

      if (symbols.sub) {
        ctx2d.save();
        ctx2d.globalAlpha = slam;
        ctx2d.font = `800 ${Math.max(15, Math.round(h * 0.14))}px "JetBrains Mono", "Plus Jakarta Sans", sans-serif`;
        ctx2d.textAlign = 'center';
        ctx2d.textBaseline = 'middle';
        ctx2d.fillStyle = secondary;
        ctx2d.fillText(symbols.sub, cx, h * 0.82);
        ctx2d.restore();
      }

      if (!reducedMotion && t < 0.6) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();
    return () => window.cancelAnimationFrame(rafId);
  }, [accent, reducedMotion, secondary, symbols.main, symbols.sub]);

  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-10 w-full h-full" />;
}

/* ============================================================================
   THREE.JS COMPETITIVE 3D SYMBOL & NUMBER STAGE COMPONENT
   ============================================================================ */

export function CardFx3D({
  event,
  accent,
  secondary,
  durationSec,
  reducedMotion = false,
  lite3d = false,
}: CardFx3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallbackMode, setFallbackMode] = useState(lite3d);
  const symbols = formatEffectSymbols(event);

  useEffect(() => {
    if (lite3d) {
      setFallbackMode(true);
      return;
    }
    const container = mountRef.current;
    if (!container) return;
    const isCompactGpu = detectCompactGpu();
    const maxConcurrent = isCompactGpu ? 1 : MAX_CONCURRENT_WEBGL;
    if (activeWebglCount >= maxConcurrent) {
      setFallbackMode(true);
      return;
    }

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl && !isCompactGpu,
        alpha: true,
        powerPreference: isCompactGpu ? 'default' : 'high-performance',
      });
    } catch {
      setFallbackMode(true);
      return;
    }

    activeWebglCount += 1;
    let slotReleased = false;
    const releaseSlot = () => {
      if (!slotReleased) {
        slotReleased = true;
        activeWebglCount = Math.max(0, activeWebglCount - 1);
      }
    };

    let rafId = 0;
    let pollTimeoutId = 0;
    let disposed = false;

    try {
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isCompactGpu ? 1.25 : 1.75)
      );
      renderer.setClearColor(0x000000, 0);

      const canvas = renderer.domElement;
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      container.appendChild(canvas);

      const scene = new THREE.Scene();
      const width0 = Math.max(160, container.clientWidth || 380);
      const height0 = Math.max(100, container.clientHeight || 160);
      const getBaseCamZ = (aspect: number) =>
        aspect < 1.9 ? 2.85 * (1.9 / Math.max(1.25, aspect)) : 2.85;
      let baseCamZ = getBaseCamZ(width0 / height0);
      const camera = new THREE.PerspectiveCamera(42, width0 / height0, 0.1, 30);
      camera.position.set(0, 0, baseCamZ);
      renderer.setSize(width0, height0, false);

      const maxAniso =
        isSoftwareGl || isCompactGpu ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy?.() || 2);

      // Hero 3D Extruded Symbol & Number Assembly
      const { group: heroGroup, flashMat, flashTex } = createExtrudedSymbolGroup(
        symbols.main,
        accent,
        secondary,
        maxAniso,
        isSoftwareGl
      );
      const baseY = symbols.sub ? 0.2 : 0;
      heroGroup.position.y = baseY;
      scene.add(heroGroup);

      // Reuse flashTex for impact echo mesh (eliminates duplicate 768x384 texture upload)
      const echoMat = new THREE.MeshBasicMaterial({
        map: flashTex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const echoMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.2), echoMat);
      echoMesh.position.set(0, baseY, 0.16);
      scene.add(echoMesh);

      // Sub-label ("CURSE · NO d/dx", "TURN BLOCKED", "= 0 · SAFE", etc.)
      let subMesh: THREE.Mesh | null = null;
      let subMat: THREE.MeshBasicMaterial | null = null;
      if (symbols.sub) {
        const subTex = createSubLabelCanvasTexture(symbols.sub, accent, secondary, maxAniso);
        subMat = new THREE.MeshBasicMaterial({
          map: subTex,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        subMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 0.68), subMat);
        subMesh.position.set(0, -0.68, 0.22);
        scene.add(subMesh);
      }

      // 3D Energy Halo Ring behind the extruded glyph
      const haloMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(accent),
        transparent: true,
        opacity: 0.25,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ringSegs = isCompactGpu ? 28 : 48;
      const haloMesh = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.06, ringSegs, 1, 0, Math.PI * 1.65), haloMat);
      haloMesh.position.set(0, baseY, -0.22);
      scene.add(haloMesh);

      // Dual 3D Impact Shockwave Rings
      const wave1Mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(secondary),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const wave1Mesh = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.82, ringSegs), wave1Mat);
      wave1Mesh.position.set(0, baseY, 0.05);
      scene.add(wave1Mesh);

      const wave2Mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(accent),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const wave2Mesh = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, ringSegs), wave2Mat);
      wave2Mesh.position.set(0, baseY, -0.05);
      scene.add(wave2Mesh);

      // 3D Impact Spark Burst Particles tailored to the card's attack physics
      const cardId = event.cardId;
      const profile = getCardMotionProfile(cardId, event.isAttack);
      const isExplosive = profile.mode === 'detonate' || profile.mode === 'storm';
      const sparkCount = isCompactGpu ? (isExplosive ? 28 : 22) : isExplosive ? 56 : 42;
      const sparkPositions = new Float32Array(sparkCount * 3);
      const sparkVel: Array<{ vx: number; vy: number; vz: number; sx: number; sy: number }> = [];
      for (let i = 0; i < sparkCount; i++) {
        const baseAngle = (i / sparkCount) * Math.PI * 2 + (i % 3) * 0.17;
        const speed = 1.6 + ((i * 37) % 10) * 0.24;
        let vx = Math.cos(baseAngle) * speed;
        let vy = Math.sin(baseAngle) * speed * 0.72;
        const vz = ((i % 5) - 2) * 0.28;
        let sx = 0;
        let sy = baseY;

        if (profile.mode === 'slash') {
          const dir = i % 2 === 0 ? 1 : -1;
          const jitter = ((i % 7) - 3) * 0.14;
          const sliceAng = profile.angleRad + jitter;
          vx = Math.cos(sliceAng) * dir * (2.1 + (i % 5) * 0.35);
          vy = Math.sin(sliceAng) * dir * (2.1 + (i % 5) * 0.35);
        } else if (profile.mode === 'surge') {
          vx = ((i % 9) - 4) * 0.42;
          vy = 1.15 + ((i * 19) % 10) * 0.24;
          sy = baseY - 0.55;
        } else if (profile.mode === 'cleave') {
          vx = (i % 2 === 0 ? 1 : -1) * (1.2 + (i % 6) * 0.36);
          vy = ((i % 7) - 3) * 0.24;
        } else if (profile.mode === 'anvil') {
          vx = (i % 2 === 0 ? 1 : -1) * (1.5 + (i % 8) * 0.28);
          vy = 0.25 + (i % 4) * 0.22;
          sy = baseY - 0.48;
        } else if (profile.mode === 'clamp') {
          sx = (i % 2 === 0 ? -1 : 1) * 1.4;
          vx = -Math.sign(sx) * (1.8 + (i % 5) * 0.25);
          vy = ((i % 7) - 3) * 0.3;
        } else if (profile.mode === 'implosion' || profile.mode === 'converge') {
          const r = 1.7 + (i % 4) * 0.25;
          sx = Math.cos(baseAngle) * r;
          sy = baseY + Math.sin(baseAngle) * r * 0.7;
          vx = -sx * 1.35;
          vy = -(sy - baseY) * 1.35;
        } else if (profile.mode === 'harmonic') {
          vx = (i / sparkCount - 0.5) * 3.8;
          vy = Math.sin(i * 0.7 + profile.phaseOffset) * 1.1;
        } else if (profile.mode === 'detonate') {
          const burst = 2.1 + ((i * 29) % 10) * 0.32;
          vx = Math.cos(baseAngle) * burst;
          vy = Math.sin(baseAngle) * burst * 0.85;
        }

        sparkPositions[i * 3] = sx;
        sparkPositions[i * 3 + 1] = sy;
        sparkPositions[i * 3 + 2] = 0.1;
        sparkVel.push({ vx, vy, vz, sx, sy });
      }
      const sparkGeo = new THREE.BufferGeometry();
      sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
      const sparkMat = new THREE.PointsMaterial({
        map: createSparkTexture(),
        color: new THREE.Color(secondary),
        size: profile.mode === 'detonate' || profile.mode === 'storm' ? 0.32 : 0.26,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
      scene.add(sparkPoints);

      const syncSize = () => {
        if (!container || disposed) return;
        const w = Math.max(160, container.clientWidth || 380);
        const h = Math.max(100, container.clientHeight || 160);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        baseCamZ = getBaseCamZ(camera.aspect);
        camera.updateProjectionMatrix();
      };
      const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null;
      ro?.observe(container);

      let contextLost = false;
      const onContextLost = (e: Event) => {
        e.preventDefault();
        contextLost = true;
      };
      const onContextRestored = () => {
        contextLost = false;
      };
      canvas.addEventListener('webglcontextlost', onContextLost);
      canvas.addEventListener('webglcontextrestored', onContextRestored);

      const startMs = performance.now();
      const speedScale = Math.max(0.3, durationSec / 4.5);
      const isHeavySlam = profile.heavy;

      const gl = renderer.getContext() as WebGL2RenderingContext;
      const afterDraw = (cb: () => void) => {
        if (disposed) return;
        if (!isSoftwareGl || typeof gl.fenceSync !== 'function') {
          rafId = window.requestAnimationFrame(cb);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (!sync) {
          rafId = window.requestAnimationFrame(cb);
          return;
        }
        gl.flush();
        let polls = 0;
        const poll = () => {
          if (disposed) {
            gl.deleteSync(sync);
            return;
          }
          polls += 1;
          const status = gl.clientWaitSync(sync, 0, 0);
          if (
            status === gl.ALREADY_SIGNALED ||
            status === gl.CONDITION_SATISFIED ||
            status === gl.WAIT_FAILED ||
            polls >= 4
          ) {
            gl.deleteSync(sync);
            rafId = window.requestAnimationFrame(cb);
          } else {
            pollTimeoutId = window.setTimeout(poll, 16);
          }
        };
        pollTimeoutId = window.setTimeout(poll, 16);
      };

      const tick = () => {
        if (disposed || contextLost) return;
        const nowMs = performance.now();
        const elapsedRaw = (nowMs - startMs) / 1000;
        const t = reducedMotion ? 0.35 : elapsedRaw;
        const sT = t / speedScale;

        const slamP = Math.min(1, sT / 0.16);
        const slamEase = easeOutExpo(slamP);

        const settleElapsed = Math.max(0, sT - 0.16);
        const settleP = Math.min(1, settleElapsed / 0.22);
        const recoil = settleP < 1 ? Math.sin(settleP * Math.PI) * (isHeavySlam ? -0.08 : -0.04) : 0;

        const startScale = isHeavySlam ? 2.15 : 1.65;
        let heroScale = startScale - (startScale - 1.0) * slamEase + recoil;
        let heroX = 0;
        let heroY = baseY;
        let heroZ = (isHeavySlam ? 1.8 : 1.05) * (1 - slamEase);
        let rotX = (1 - slamEase) * (isHeavySlam ? -0.38 : -0.18);
        let rotY = 0;
        let rotZ = 0;
        let camOffsetX = 0;
        let camOffsetY = 0;

        // Card-family specific 3D kinetic choreography
        if (profile.mode === 'flip') {
          const flipP = easeOutCubic(Math.min(1, sT / 0.34));
          rotY = Math.PI * (1 - flipP);
          heroScale = 0.8 + 0.2 * flipP + recoil;
          heroZ = 0.45 * Math.sin(flipP * Math.PI);
        } else if (profile.mode === 'morph') {
          const spinP = easeOutCubic(Math.min(1, sT / 0.38));
          rotY = Math.PI * 2 * (1 - spinP);
          rotX = Math.PI * 0.4 * (1 - spinP);
          heroScale = 0.72 + 0.28 * spinP + recoil;
        } else if (profile.mode === 'tumble') {
          const rollP = easeOutCubic(Math.min(1, sT / 0.42));
          rotX = Math.PI * 2.2 * (1 - rollP);
          rotY = Math.PI * 1.5 * (1 - rollP);
          rotZ = Math.PI * (1 - rollP);
          heroY = baseY + Math.sin(rollP * Math.PI) * 0.45;
          heroScale = 0.85 + 0.15 * rollP + recoil;
        } else if (profile.mode === 'quarter') {
          const qP = easeOutExpo(Math.min(1, sT / 0.28));
          rotZ = (Math.PI / 2) * (1 - qP);
          rotY = -0.35 * (1 - qP);
          heroScale = 1.45 - 0.45 * qP + recoil;
        } else if (profile.mode === 'anvil') {
          const dropP = easeOutExpo(Math.min(1, sT / 0.17));
          heroY = baseY + (1 - dropP) * 1.35 + (settleP < 1 ? Math.abs(Math.sin(settleP * Math.PI)) * 0.08 : 0);
          heroZ = (1 - dropP) * 0.45;
          heroScale = 1.2 - 0.2 * dropP;
        } else if (profile.mode === 'slash') {
          const slashP = easeOutExpo(Math.min(1, sT / 0.15));
          const sweep = 1 - slashP;
          heroX = Math.cos(profile.angleRad) * sweep * 1.15;
          heroY = baseY + Math.sin(profile.angleRad) * sweep * 0.85;
          rotZ = profile.angleRad * 0.22 * sweep;
        } else if (profile.mode === 'surge') {
          const surgeP = easeOutExpo(Math.min(1, sT / 0.18));
          heroY = baseY - (1 - surgeP) * 0.75;
          heroScale = 0.7 + 0.3 * surgeP + (settleP < 1 ? Math.sin(settleP * Math.PI) * 0.12 : 0);
        } else if (profile.mode === 'cleave') {
          const cleaveP = easeOutExpo(Math.min(1, sT / 0.15));
          heroY = baseY + (1 - cleaveP) * 0.9;
          rotZ = (profile.angleRad || 0.18) * (1 - cleaveP);
        } else if (profile.mode === 'vortex') {
          const vortexP = easeOutCubic(Math.min(1, sT / 0.32));
          rotZ = (1 - vortexP) * Math.PI * 1.4;
          heroScale = 1.65 - 0.65 * vortexP + recoil;
        } else if (profile.mode === 'implosion') {
          const impP = easeOutExpo(Math.min(1, sT / 0.24));
          heroScale = sT < 0.1 ? 0.28 + 0.72 * (sT / 0.1) : 1.38 - 0.38 * impP + recoil;
          rotZ = (1 - impP) * 0.6;
        } else if (profile.mode === 'harmonic') {
          const waveP = easeOutCubic(Math.min(1, sT / 0.36));
          heroX = -(1 - waveP) * 0.9;
          heroY = baseY + Math.sin(sT * 18 + profile.phaseOffset) * 0.22 * (1 - waveP);
          rotZ = Math.cos(sT * 16 + profile.phaseOffset) * 0.14 * (1 - waveP);
        } else if (profile.mode === 'snatch') {
          const dartP = easeOutExpo(Math.min(1, sT / 0.18));
          heroX = (1 - dartP) * -1.35 + (settleP < 1 ? Math.sin(settleP * Math.PI) * 0.18 : 0);
          rotZ = -0.18 * (1 - dartP);
        } else if (profile.mode === 'speed') {
          const kick1 = Math.min(1, sT / 0.1);
          const kick2 = Math.min(1, Math.max(0, sT - 0.1) / 0.12);
          heroX = (1 - easeOutExpo(kick1)) * -0.9 + (kick2 > 0 && kick2 < 1 ? Math.sin(kick2 * Math.PI) * 0.25 : 0);
          heroScale = 1.15 - 0.15 * kick2 + recoil;
        } else if (profile.mode === 'detonate' || profile.mode === 'storm') {
          if (!reducedMotion && sT >= 0.1 && sT <= 0.45) {
            const decay = 1 - (sT - 0.1) / 0.35;
            camOffsetX = Math.sin(sT * 85) * 0.085 * decay;
            camOffsetY = Math.cos(sT * 98) * 0.065 * decay;
          }
        }

        if (
          sT > 0.22 &&
          profile.mode !== 'flip' &&
          profile.mode !== 'morph' &&
          profile.mode !== 'tumble'
        ) {
          const holdT = sT - 0.22;
          const driftRamp = Math.min(1, holdT / 0.6);
          rotY = Math.sin(holdT * 0.85 + profile.phaseOffset) * 0.11 * driftRamp;
          rotX = -0.04 + Math.cos(holdT * 0.65) * 0.03 * driftRamp;
        }

        // Clean fade-out compression in the final 0.45s
        const remaining = durationSec - elapsedRaw;
        if (!reducedMotion && remaining < 0.45) {
          const outP = Math.max(0, remaining / 0.45);
          heroScale *= 0.92 + 0.08 * outP;
        }

        heroGroup.scale.setScalar(heroScale);
        heroGroup.position.set(heroX, heroY, heroZ);
        heroGroup.rotation.set(rotX, rotY, rotZ);

        // Specular impact flash peaks right as the symbol locks at sT = 0.16s
        const flashWindow = Math.max(0, sT - 0.13);
        const flashAlpha =
          sT < 0.13
            ? 0
            : Math.max(0, 1 - flashWindow / 0.28) * (isHeavySlam ? 0.88 : 0.62);
        flashMat.opacity = reducedMotion ? 0 : flashAlpha;

        // Single clean symbol echo pulse on impact (no circling!)
        if (!reducedMotion && sT >= 0.14 && sT <= 0.56) {
          const echoP = (sT - 0.14) / 0.42;
          const echoEase = easeOutCubic(echoP);
          echoMesh.scale.setScalar(1.0 + echoEase * (profile.mode === 'detonate' ? 0.64 : 0.48));
          echoMesh.position.set(0, baseY, 0.18 + echoEase * 0.22);
          echoMat.opacity = (1 - echoEase) * 0.48;
        } else {
          echoMat.opacity = 0;
        }

        // Crisp sub-label lock-in right at impact
        if (subMesh && subMat) {
          const subP = easeOutCubic(Math.min(1, Math.max(0, (sT - 0.1) / 0.18)));
          subMat.opacity = reducedMotion ? 1 : subP;
          subMesh.position.y = -0.68 - (1 - subP) * 0.14;
          subMesh.rotation.y = rotY * 0.55;
        }

        // Tight camera Z-punch on slam + seismic shake on heavy explosive cards
        const camPunch =
          !reducedMotion && sT >= 0.12 && sT <= 0.42
            ? Math.sin(((sT - 0.12) / 0.3) * Math.PI) * (isHeavySlam ? 0.24 : 0.12)
            : 0;
        camera.position.set(camOffsetX, camOffsetY, baseCamZ - camPunch);
        camera.lookAt(0, 0, 0);

        // Animate 3D Energy Halo & Dual Shockwave Rings
        haloMesh.rotation.z = sT * (profile.mode === 'vortex' ? -2.2 : 1.15);
        haloMesh.rotation.x = Math.sin(sT * 0.9) * 0.22;
        haloMat.opacity = reducedMotion
          ? 0.18
          : Math.max(0, 0.28 - (remaining < 0.45 ? (0.45 - remaining) * 0.6 : 0));

        if (!reducedMotion && sT >= 0.13 && sT <= 0.85) {
          const w1 = easeOutCubic((sT - 0.13) / 0.65);
          if (profile.mode === 'implosion') {
            wave1Mesh.scale.setScalar(2.6 - w1 * 2.1);
          } else if (profile.mode === 'anvil') {
            wave1Mesh.scale.set(0.7 + w1 * 3.1, 0.35 + w1 * 0.6, 1);
            wave1Mesh.position.y = baseY - 0.35;
          } else {
            wave1Mesh.scale.setScalar(0.5 + w1 * (profile.mode === 'detonate' ? 3.3 : 2.8));
            wave1Mesh.position.y = baseY;
          }
          wave1Mesh.rotation.x = 0.22;
          wave1Mat.opacity = (1 - w1) * 0.72;
        } else {
          wave1Mat.opacity = 0;
        }

        if (!reducedMotion && sT >= 0.18 && sT <= 0.98) {
          const w2 = easeOutCubic((sT - 0.18) / 0.72);
          wave2Mesh.scale.setScalar(0.4 + w2 * 3.1);
          wave2Mesh.rotation.y = -0.25;
          wave2Mat.opacity = (1 - w2) * 0.55;
        } else {
          wave2Mat.opacity = 0;
        }

        if (!reducedMotion && sT >= 0.14 && sT <= 0.92) {
          const spT = sT - 0.14;
          const spNorm = Math.min(1, spT / 0.78);
          const posAttr = sparkGeo.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 0; i < sparkCount; i++) {
            const v = sparkVel[i];
            posAttr.setXYZ(
              i,
              v.sx + v.vx * spT * 0.95,
              v.sy + v.vy * spT * 0.95,
              0.1 + v.vz * spT
            );
          }
          posAttr.needsUpdate = true;
          sparkMat.opacity = (1 - spNorm) * 0.9;
        } else {
          sparkMat.opacity = 0;
        }

        if (!document.hidden) {
          renderer.render(scene, camera);
        }

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          rafId = window.requestAnimationFrame(tick);
        }
      };

      tick();

      return () => {
        disposed = true;
        releaseSlot();
        window.cancelAnimationFrame(rafId);
        if (pollTimeoutId) window.clearTimeout(pollTimeoutId);
        ro?.disconnect();
        canvas.removeEventListener('webglcontextlost', onContextLost);
        canvas.removeEventListener('webglcontextrestored', onContextRestored);

        scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          if (mesh.material) {
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            mats.forEach((m) => {
              const bMat = m as THREE.MeshBasicMaterial;
              if (bMat.map) bMat.map.dispose();
              m.dispose();
            });
          }
        });

        renderer.dispose();
        if (canvas.parentElement === container) {
          container.removeChild(canvas);
        }
      };
    } catch {
      releaseSlot();
      renderer.dispose();
      setFallbackMode(true);
    }
  }, [accent, durationSec, event.cardId, event.isAttack, lite3d, reducedMotion, secondary, symbols.main, symbols.sub]);

  if (fallbackMode) {
    return (
      <Canvas3DSymbolFallback
        symbols={symbols}
        accent={accent}
        secondary={secondary}
        reducedMotion={reducedMotion}
      />
    );
  }

  return <div ref={mountRef} className="pointer-events-none absolute inset-0 z-10 w-full h-full" />;
}

export default CardFx3D;
