import { CardType } from './cards';

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    sharedCtx = new Ctx();
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume();
  }
  return sharedCtx;
}

export function playTone(
  enabled: boolean,
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  vol = 0.07,
  delaySec = 0
): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const t0 = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  } catch {
    // Ignore browser autoplay restrictions
  }
}

export function playSweep(
  enabled: boolean,
  startFreq: number,
  endFreq: number,
  duration: number,
  type: OscillatorType = 'triangle',
  vol = 0.07,
  delaySec = 0
): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const t0 = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + duration);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  } catch {
    // Ignore audio restrictions
  }
}

export interface ActivationAudioMeta {
  kind: 'play' | 'discard';
  cardId?: string;
  cardType?: CardType;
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
  hitZero?: boolean;
}

export function playDuelCardFx(enabled: boolean, meta: ActivationAudioMeta): void {
  if (!enabled) return;

  if (meta.kind === 'discard') {
    playSweep(true, 420, 200, 0.16, 'triangle', 0.045);
    return;
  }

  // Grand Finisher: Exact Zero!
  if (meta.hitZero) {
    playSweep(true, 260, 1046, 0.25, 'triangle', 0.07, 0);
    playTone(true, 523.25, 0.28, 'sine', 0.075, 0.05);
    playTone(true, 659.25, 0.28, 'sine', 0.075, 0.14);
    playTone(true, 783.99, 0.34, 'sine', 0.08, 0.23);
    playTone(true, 1046.5, 0.65, 'triangle', 0.09, 0.34);
    playTone(true, 1318.5, 0.55, 'sine', 0.05, 0.48);
    return;
  }

  // Shield Shatter: d/dx breaks Integral or ×2/x² breaks lim or ∇ purges shields
  if (meta.canceledIntegral || meta.canceledLimit || meta.purgedEffects) {
    playSweep(true, 1350, 160, 0.28, 'sawtooth', 0.06, 0);
    playTone(true, 932.33, 0.14, 'square', 0.03, 0.05);
    playTone(true, 622.25, 0.24, 'triangle', 0.06, 0.16);
    playTone(true, 440, 0.38, 'sine', 0.06, 0.28);
    return;
  }

  // Integral Barrier Set
  if (meta.activatedIntegral) {
    playTone(true, 392.0, 0.34, 'sine', 0.06, 0);
    playTone(true, 587.33, 0.38, 'triangle', 0.055, 0.1);
    playTone(true, 783.99, 0.45, 'sine', 0.065, 0.22);
    playTone(true, 1174.66, 0.5, 'sine', 0.045, 0.38);
    return;
  }

  if (meta.triggeredDelta) {
    playTone(true, 1046.5, 0.22, 'triangle', 0.05, 0.04);
    playTone(true, 1318.51, 0.28, 'sine', 0.045, 0.18);
  }

  // Per-card bespoke sound signatures
  switch (meta.cardId) {
    case '1':
      playTone(true, 587.33, 0.24, 'triangle', 0.065, 0);
      playTone(true, 880, 0.3, 'sine', 0.055, 0.12);
      break;
    case '2':
      playTone(true, 440, 0.18, 'triangle', 0.06, 0);
      playTone(true, 659.25, 0.28, 'triangle', 0.06, 0.14);
      break;
    case '3':
      playTone(true, 440, 0.2, 'sine', 0.055, 0);
      playTone(true, 554.37, 0.2, 'sine', 0.055, 0.1);
      playTone(true, 659.25, 0.32, 'triangle', 0.06, 0.2);
      break;
    case '5':
      [440, 523.25, 659.25, 783.99, 880].forEach((f, idx) =>
        playTone(true, f, 0.22, 'sine', 0.05, idx * 0.07)
      );
      break;
    case '8':
      playSweep(true, 220, 660, 0.28, 'triangle', 0.07, 0);
      playTone(true, 440, 0.35, 'sine', 0.06, 0.16);
      playTone(true, 880, 0.4, 'sine', 0.055, 0.28);
      break;
    case 'mul2':
      playSweep(true, 330, 660, 0.24, 'triangle', 0.065, 0);
      playSweep(true, 660, 1320, 0.28, 'sine', 0.055, 0.18);
      break;
    case 'div2':
      playSweep(true, 1100, 320, 0.22, 'sawtooth', 0.04, 0);
      playTone(true, 523.25, 0.26, 'sine', 0.06, 0.14);
      playTone(true, 261.63, 0.3, 'sine', 0.055, 0.26);
      break;
    case 'sq':
      playSweep(true, 240, 960, 0.35, 'triangle', 0.07, 0);
      playTone(true, 480, 0.3, 'sine', 0.06, 0.18);
      playTone(true, 960, 0.45, 'sine', 0.055, 0.32);
      break;
    case 'cube':
      playSweep(true, 220, 1180, 0.38, 'triangle', 0.072, 0);
      playTone(true, 440, 0.25, 'sine', 0.06, 0.14);
      playTone(true, 660, 0.28, 'sine', 0.06, 0.26);
      playTone(true, 1320, 0.44, 'sine', 0.055, 0.38);
      break;
    case 'floor':
      playSweep(true, 620, 140, 0.2, 'triangle', 0.07, 0);
      playTone(true, 130, 0.28, 'sine', 0.085, 0.16);
      playTone(true, 260, 0.3, 'triangle', 0.05, 0.28);
      break;
    case 'sqrt':
      playSweep(true, 880, 440, 0.22, 'sine', 0.06, 0);
      playTone(true, 587.33, 0.28, 'triangle', 0.06, 0.16);
      playTone(true, 880, 0.35, 'sine', 0.05, 0.3);
      break;
    case 'cbrt':
      playSweep(true, 987.77, 392, 0.26, 'sine', 0.06, 0);
      playTone(true, 523.25, 0.28, 'triangle', 0.06, 0.16);
      playTone(true, 783.99, 0.36, 'sine', 0.05, 0.3);
      break;
    case 'fact':
      [392, 493.88, 587.33, 783.99, 987.77].forEach((f, idx) =>
        playTone(true, f, 0.2, 'triangle', 0.055, idx * 0.065)
      );
      break;
    case 'abs':
      playSweep(true, 330, 660, 0.22, 'sine', 0.06, 0);
      playTone(true, 659.25, 0.32, 'triangle', 0.06, 0.16);
      break;
    case 'exp2':
      [261.63, 392, 523.25, 783.99, 1046.5].forEach((f, idx) =>
        playTone(true, f, 0.22, 'sine', 0.052, idx * 0.07)
      );
      break;
    case 'r2':
      playTone(true, 440, 0.26, 'sine', 0.055, 0);
      playTone(true, 622.25, 0.34, 'triangle', 0.06, 0.14);
      playTone(true, 880, 0.4, 'sine', 0.05, 0.28);
      break;
    case 'e':
      playSweep(true, 280, 920, 0.42, 'sine', 0.06, 0);
      playTone(true, 587.33, 0.32, 'triangle', 0.055, 0.2);
      playTone(true, 880, 0.42, 'sine', 0.05, 0.38);
      break;
    case 'pi':
      playTone(true, 392, 0.26, 'sine', 0.055, 0);
      playTone(true, 493.88, 0.28, 'sine', 0.055, 0.12);
      playTone(true, 587.33, 0.32, 'sine', 0.055, 0.24);
      playTone(true, 783.99, 0.45, 'triangle', 0.06, 0.36);
      break;
    case 'zero':
      playSweep(true, 960, 110, 0.38, 'triangle', 0.07, 0);
      playTone(true, 523.25, 0.45, 'sine', 0.075, 0.34);
      playTone(true, 1046.5, 0.5, 'sine', 0.05, 0.46);
      break;
    case 'sigma':
      [392, 440, 523.25, 659.25, 783.99].forEach((f, idx) =>
        playTone(true, f, 0.22, 'triangle', 0.05, idx * 0.065)
      );
      break;
    case 'ln':
      playSweep(true, 980, 260, 0.38, 'sine', 0.065, 0);
      playTone(true, 392, 0.35, 'triangle', 0.06, 0.28);
      break;
    case 'sin':
      playSweep(true, 440, 660, 0.24, 'sine', 0.06, 0);
      playSweep(true, 660, 440, 0.28, 'sine', 0.055, 0.22);
      playTone(true, 523.25, 0.35, 'sine', 0.05, 0.48);
      break;
    case 'cos':
      playSweep(true, 660, 440, 0.24, 'sine', 0.06, 0);
      playSweep(true, 440, 660, 0.28, 'sine', 0.055, 0.22);
      playTone(true, 659.25, 0.35, 'sine', 0.05, 0.48);
      break;
    case 'i':
      playTone(true, 466.16, 0.26, 'triangle', 0.06, 0);
      playTone(true, 659.25, 0.3, 'sine', 0.06, 0.14);
      playTone(true, 932.33, 0.42, 'triangle', 0.055, 0.28);
      break;
    case 'deriv':
      playSweep(true, 1040, 240, 0.24, 'sawtooth', 0.045, 0);
      playTone(true, 587.33, 0.32, 'triangle', 0.06, 0.18);
      playTone(true, 880, 0.42, 'sine', 0.055, 0.32);
      break;
    case 'lim':
      playSweep(true, 780, 392, 0.28, 'sine', 0.06, 0);
      playTone(true, 523.25, 0.3, 'triangle', 0.055, 0.14);
      playTone(true, 783.99, 0.38, 'sine', 0.05, 0.28);
      break;
    case 'delta':
      playTone(true, 587.33, 0.18, 'triangle', 0.065, 0);
      playTone(true, 880, 0.2, 'sawtooth', 0.04, 0.1);
      playTone(true, 1174.66, 0.38, 'triangle', 0.06, 0.22);
      break;
    case 'nabla':
      playSweep(true, 920, 180, 0.34, 'triangle', 0.065, 0);
      playTone(true, 311.13, 0.32, 'sine', 0.06, 0.16);
      playTone(true, 622.25, 0.4, 'triangle', 0.05, 0.3);
      break;
    case 'block':
      playSweep(true, 520, 130, 0.26, 'sawtooth', 0.045, 0);
      playTone(true, 220, 0.32, 'triangle', 0.07, 0.12);
      playTone(true, 164.81, 0.4, 'sine', 0.065, 0.26);
      break;
    case 'cap2':
      playSweep(true, 980, 340, 0.2, 'triangle', 0.06, 0);
      playTone(true, 440, 0.16, 'square', 0.03, 0.14);
      playTone(true, 329.63, 0.26, 'sine', 0.055, 0.24);
      break;
    case 'swap':
      playSweep(true, 330, 880, 0.22, 'sine', 0.06, 0);
      playSweep(true, 880, 440, 0.22, 'triangle', 0.06, 0.18);
      playTone(true, 659.25, 0.34, 'sine', 0.06, 0.34);
      break;
    case 'die':
      playTone(true, 392, 0.12, 'triangle', 0.055, 0);
      playTone(true, 523.25, 0.12, 'triangle', 0.055, 0.08);
      playTone(true, 659.25, 0.14, 'triangle', 0.06, 0.16);
      playTone(true, 880, 0.28, 'sine', 0.065, 0.25);
      break;
    case 'bomb':
      playSweep(true, 540, 65, 0.42, 'sawtooth', 0.075, 0);
      playTone(true, 110, 0.38, 'triangle', 0.085, 0.08);
      playTone(true, 82.41, 0.45, 'sine', 0.08, 0.2);
      break;
    case 'thief':
      playSweep(true, 620, 1240, 0.14, 'sine', 0.055, 0);
      playTone(true, 987.77, 0.16, 'triangle', 0.055, 0.12);
      playSweep(true, 880, 440, 0.2, 'sine', 0.05, 0.22);
      break;
    case 'plague':
      playSweep(true, 680, 140, 0.34, 'sawtooth', 0.055, 0);
      playTone(true, 233.08, 0.3, 'triangle', 0.07, 0.12);
      playTone(true, 466.16, 0.42, 'sine', 0.055, 0.26);
      break;
    case 'triple':
      playSweep(true, 260, 1180, 0.28, 'sawtooth', 0.05, 0);
      playTone(true, 587.33, 0.28, 'triangle', 0.06, 0.14);
      playTone(true, 1174.66, 0.38, 'sine', 0.055, 0.26);
      break;
    case 'storm':
      playSweep(true, 320, 1420, 0.22, 'sawtooth', 0.055, 0);
      playSweep(true, 1320, 220, 0.32, 'triangle', 0.065, 0.16);
      playTone(true, 196, 0.4, 'sine', 0.065, 0.32);
      break;
    case 'pact':
      playSweep(true, 440, 165, 0.32, 'triangle', 0.065, 0);
      playTone(true, 220, 0.36, 'sine', 0.07, 0.18);
      playTone(true, 329.63, 0.38, 'triangle', 0.05, 0.3);
      break;
    case 'hole':
      playSweep(true, 960, 95, 0.48, 'sine', 0.075, 0);
      playTone(true, 146.83, 0.44, 'triangle', 0.065, 0.22);
      break;
    case 'double':
      playTone(true, 587.33, 0.15, 'triangle', 0.06, 0);
      playTone(true, 783.99, 0.16, 'triangle', 0.06, 0.1);
      playTone(true, 1174.66, 0.28, 'sine', 0.065, 0.2);
      break;
    case 'morph':
      playSweep(true, 440, 987.77, 0.24, 'sine', 0.06, 0);
      playSweep(true, 987.77, 523.25, 0.26, 'triangle', 0.055, 0.18);
      break;
    case 'nuke':
      playSweep(true, 620, 55, 0.52, 'sawtooth', 0.08, 0);
      playTone(true, 92.5, 0.48, 'triangle', 0.085, 0.08);
      playTone(true, 65.41, 0.55, 'sine', 0.08, 0.22);
      break;
    default:
      if (meta.isAttack) {
        playSweep(true, 760, 140, 0.22, 'sawtooth', 0.045, 0);
        playTone(true, 130, 0.22, 'triangle', 0.08, 0.08);
      } else {
        playSweep(true, 420, 680, 0.16, 'triangle', 0.055, 0);
        playTone(true, 783.99, 0.24, 'sine', 0.06, 0.08);
      }
      break;
  }
}

export function playErrorBuzz(enabled: boolean): void {
  playTone(enabled, 190, 0.14, 'sawtooth', 0.05);
}

export function playWinFanfare(enabled: boolean): void {
  playTone(enabled, 523.25, 0.14, 'sine', 0.08, 0);
  playTone(enabled, 659.25, 0.14, 'sine', 0.08, 0.11);
  playTone(enabled, 783.99, 0.26, 'sine', 0.09, 0.22);
}

export interface SpeakCardMeta {
  kind: 'play' | 'discard';
  cardId?: string;
  actionDesc?: string;
  canceledIntegral?: boolean;
  canceledLimit?: boolean;
  purgedEffects?: boolean;
  triggeredDelta?: boolean;
  swappedHands?: boolean;
  hitZero?: boolean;
}

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const TEENS = [
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

function intToWords(n: number): string {
  const abs = Math.abs(Math.trunc(n));
  if (abs < 10) return ONES[abs];
  if (abs < 20) return TEENS[abs - 10];
  if (abs < 100) {
    const t = Math.floor(abs / 10);
    const o = abs % 10;
    return o === 0 ? TENS[t] : `${TENS[t]} ${ONES[o]}`;
  }
  return String(abs);
}

export function formatSpokenCardPhrase(meta: SpeakCardMeta): string | null {
  if (meta.kind === 'discard' || !meta.cardId) return null;

  const desc = (meta.actionDesc ?? '').trim();
  let phrase = '';

  if (meta.canceledIntegral) {
    phrase = 'Derivative lifts integral curse';
  } else if (meta.canceledLimit) {
    phrase =
      meta.cardId === 'sq'
        ? 'Square shatters limit shield'
        : meta.cardId === 'cube'
        ? 'Cube shatters limit shield'
        : meta.cardId === 'triple'
        ? 'Overload shatters limit shield'
        : 'Times two shatters limit shield';
  } else if (meta.purgedEffects) {
    phrase = 'Nabla purges effects, divided by two';
  } else {
    switch (meta.cardId) {
      case '1':
      case '2':
      case '3':
      case '5':
      case '8': {
        const clean = desc.replace(/\s*\(Δ×2\)/gi, '').trim();
        const isMinus = clean.startsWith('-') || clean.startsWith('−');
        const digits = Number.parseInt(clean.replace(/[^\d]/g, ''), 10);
        const word = Number.isFinite(digits) ? intToWords(digits) : clean.replace(/^[+-]/, '');
        phrase = `${isMinus ? 'Minus' : 'Plus'} ${word}`;
        if (/\(Δ×2\)/i.test(desc) || meta.triggeredDelta) {
          phrase += ', delta doubled';
        }
        break;
      }
      case 'r2':
      case 'e':
      case 'pi': {
        const clean = desc.replace(/\s*\(Δ×2\)/gi, '').trim();
        const isMinus = clean.startsWith('-') || clean.startsWith('−');
        const hasTwo = /2(√2|e|π)/.test(clean);
        const symName =
          meta.cardId === 'r2' ? 'root two' : meta.cardId === 'e' ? 'e' : 'pi';
        phrase = `${isMinus ? 'Minus' : 'Plus'} ${hasTwo ? 'two ' : ''}${symName}`;
        if (/\(Δ×2\)/i.test(desc) || meta.triggeredDelta) {
          phrase += ', delta doubled';
        }
        break;
      }
      case 'i': {
        if (desc.includes('i²')) phrase = 'Times i squared, negated';
        else if (desc.includes('×(-i)')) phrase = 'Times negative i';
        else if (desc.includes('×')) phrase = 'Times i';
        else if (desc.startsWith('-') || desc.startsWith('−')) phrase = 'Minus i';
        else phrase = 'Plus i';
        break;
      }
      case 'mul2':
        phrase = 'Times two';
        break;
      case 'triple':
        phrase = 'Overload, times three';
        break;
      case 'div2':
        phrase = 'Divided by two';
        break;
      case 'sq':
        phrase = 'Squared';
        break;
      case 'sqrt':
        phrase = 'Square root';
        break;
      case 'cube':
        phrase = 'Cubed';
        break;
      case 'cbrt':
        phrase = 'Cube root';
        break;
      case 'fact': {
        const match = desc.match(/^(\d+)!=(\d+)/);
        phrase = match
          ? `${intToWords(Number(match[1]))} factorial equals ${match[2]}`
          : 'Factorial';
        break;
      }
      case 'abs':
        phrase = desc === '|z|' ? 'Modulus, collapsed to real' : 'Absolute value';
        break;
      case 'exp2': {
        const match = desc.match(/^2\^(-?\d+)$/);
        if (match) {
          const exp = Number(match[1]);
          phrase = exp < 0 ? `Two to the negative ${intToWords(Math.abs(exp))}` : `Two to the ${intToWords(exp)}`;
        } else {
          phrase = 'Two to the x';
        }
        break;
      }
      case 'floor':
        phrase = 'Floor';
        break;
      case 'zero':
        phrase = desc.includes('+3')
          ? 'Zero power plus three, equals four'
          : 'Zero power, equals one';
        break;
      case 'sigma': {
        const isMinus = desc.startsWith('-') || desc.startsWith('−');
        const match = desc.match(/\((\d+)\)/);
        const numWord = match ? ` ${intToWords(Number(match[1]))}` : '';
        phrase = `${isMinus ? 'Minus' : 'Plus'} sigma${numWord}`;
        break;
      }
      case 'delta': {
        const isMinus = desc.startsWith('-') || desc.startsWith('−');
        phrase = `${isMinus ? 'Minus' : 'Plus'} two, delta curse`;
        break;
      }
      case 'ln':
        if (desc.includes('ln(1)=0')) phrase = 'Natural log of one, zero';
        else if (desc.includes('ln(e')) phrase = 'Natural log';
        else if (desc.includes('⌈')) phrase = 'Ceiling natural log';
        else phrase = 'Floor natural log';
        break;
      case 'sin':
        phrase = desc.includes('+3')
          ? 'Sine plus three'
          : meta.hitZero
          ? 'Sine, zero'
          : 'Sine';
        break;
      case 'cos':
        phrase = desc.includes('+3')
          ? 'Cosine plus three'
          : meta.hitZero
          ? 'Cosine, zero'
          : 'Cosine';
        break;
      case 'integ':
        phrase = 'Integral curse, plus e';
        break;
      case 'deriv':
        phrase = 'Derivative, zero';
        break;
      case 'lim':
        if (desc.includes('-1')) phrase = 'Limit shield, minus one';
        else if (desc.includes('+1')) phrase = 'Limit shield, plus one';
        else phrase = 'Limit shield';
        break;
      case 'nabla':
        phrase = meta.hitZero ? 'Nabla collapse, zero' : 'Nabla, divided by two';
        break;
      case 'block':
        phrase = 'Turn nullified';
        break;
      case 'cap2':
        phrase = 'Subset cap, two cards';
        break;
      case 'swap':
        phrase = meta.swappedHands || /hands/i.test(desc)
          ? 'Targets and hands swapped'
          : 'Targets swapped';
        break;
      case 'die': {
        const clean = desc.replace(/^⚅\s*rolled\s*/i, '').trim();
        const isMinus = clean.startsWith('-') || clean.startsWith('−');
        const digits = Number.parseInt(clean.replace(/[^\d]/g, ''), 10);
        phrase = Number.isFinite(digits)
          ? `Chaos die, ${isMinus ? 'negative' : 'positive'} ${intToWords(digits)}`
          : 'Chaos die rolled';
        break;
      }
      case 'bomb':
        phrase = 'Detonate, plus three away, two cards lost';
        break;
      case 'thief':
        phrase = 'Pickpocket, stole one card';
        break;
      case 'plague':
        phrase = 'Plague, integral and delta curses';
        break;
      case 'storm':
        phrase = 'Storm caller, chaos event triggered';
        break;
      case 'pact':
        phrase = 'Blood pact, divided by two';
        break;
      case 'hole':
        phrase = 'Event horizon, everyone halved';
        break;
      case 'double':
        phrase = 'Double turn, two cards next turn';
        break;
      case 'morph':
        phrase = 'Card morph, hand replaced';
        break;
      case 'nuke':
        phrase = 'Nuclear, all hands reduced to one';
        break;
      default:
        phrase = desc || 'Card played';
        break;
    }
  }

  if (meta.hitZero && !/\bzero\b/i.test(phrase)) {
    phrase += ', absolute zero';
  }

  return phrase;
}

export function speakCardAction(enabled: boolean, meta: SpeakCardMeta): void {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const phrase = formatSpokenCardPhrase(meta);
  if (!phrase) return;

  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(phrase);
    utter.lang = 'en-US';
    utter.rate = 1.06;
    utter.pitch = 1.0;
    utter.volume = 0.92;
    const voices = synth.getVoices();
    const preferred =
      voices.find((v) => /^en[-_]?US/i.test(v.lang) && v.localService) ??
      voices.find((v) => /^en/i.test(v.lang));
    if (preferred) utter.voice = preferred;
    synth.speak(utter);
  } catch {
    // Ignore browser speech synthesis restrictions
  }
}

