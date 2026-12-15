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
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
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
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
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
        const match = desc.match(/^(\d+)!\s*=\s*(\d+)/);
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

/* ============================================================================
   PROCEDURAL BGM SEQUENCER (Zero external files, distinct themes per game mode)
   - menu:standard: Calm mathematical lounge prep
   - menu:chaos: Brooding crimson pre-battle omen
 *    - menu:blitz: Crisp 118 BPM F#m shot-clock prep
 *    - menu:overdrive: 112 BPM Am synthwave warm-up
 *    - menu:rush: 94 BPM Eb Lydian cosmic drift
 *    - menu:solo: 108 BPM Cmaj7 arcade puzzle lounge theme (Solo & Arcade menu)
 *    - battle:standard: Tactical mind-game & chess-clock duel
 *    - battle:chaos: High-stakes Phrygian strategy showdown (original Chaos BGM)
 *    - battle:blitz: Urgent 146 BPM F#m 16th-note staccato shot-clock sprint
 *    - battle:overdrive: Driving 134 BPM Am synthwave chain-combo pulse
 *    - battle:rush: Ethereal 116 BPM Eb Lydian harmonic shimmer (Series Sprint)
 *    - battle:overflow: 126 BPM G-minor / F#→G J-Core club-pop groove (Overflow Theorem)
 *    - battle:academy: 104 BPM Fmaj9 scholarly lo-fi study groove (Card Academy)
 *    ============================================================================ */

export type BgmMood = 'standard' | 'chaos' | 'blitz' | 'overdrive' | 'rush' | 'overflow' | 'solo' | 'academy';
export type BgmScene = 'menu' | 'battle';

interface BgmEngineState {
  active: boolean;
  mood: BgmMood;
  scene: BgmScene;
  step: number;
  timerId: number | null;
  masterGain: GainNode | null;
  filterNode: BiquadFilterNode | null;
  noiseBuffer: AudioBuffer | null;
  unlockBound: boolean;
  visibilityBound: boolean;
}

const bgm: BgmEngineState = {
  active: false,
  mood: 'standard',
  scene: 'menu',
  step: 0,
  timerId: null,
  masterGain: null,
  filterNode: null,
  noiseBuffer: null,
  unlockBound: false,
  visibilityBound: false,
};

interface BgmTrackDef {
  stepMs: number;
  cutoffHz: number;
  bass: number[];
  ostinato: number[];
  lead: number[];
  padRoots: number[];
  padThirdRatio: number[];
  padStepMod?: number;
  padDurSec?: number;
  bassDurSec?: number;
  bassVol?: number;
  ostDurSec?: number;
  ostVol?: number;
  ostWave?: OscillatorType;
  leadDurSec?: number;
  leadVol?: number;
  bassWave: OscillatorType;
  leadWave: OscillatorType;
  percMode: 'none' | 'pulse' | 'tactical' | 'storm' | 'club' | 'blitz' | 'rush';
  clubSynth?: boolean;
}

const LEGACY_CHAOS_BASS = [
  164.81, 164.81, 0, 196.0, 164.81, 0, 220.0, 196.0,
  174.61, 174.61, 0, 246.94, 220.0, 196.0, 174.61, 164.81,
];
const LEGACY_CHAOS_ARP = [
  329.63, 349.23, 493.88, 659.25, 493.88, 392.0, 523.25, 440.0,
  349.23, 440.0, 587.33, 659.25, 523.25, 493.88, 392.0, 349.23,
];

type TrackKey =
  | 'menu:standard'
  | 'menu:chaos'
  | 'menu:blitz'
  | 'menu:overdrive'
  | 'menu:rush'
  | 'menu:solo'
  | 'battle:standard'
  | 'battle:chaos'
  | 'battle:blitz'
  | 'battle:overdrive'
  | 'battle:rush'
  | 'battle:overflow'
  | 'battle:academy';

const TRACKS: Record<TrackKey, BgmTrackDef> = {
  // 1. Outside game — Standard (86 BPM, warm contemplative Dm9 -> Bbmaj7 -> G6 -> Asus4)
  'menu:standard': {
    stepMs: 348,
    cutoffHz: 1450,
    bass: [
      146.83, 0, 0, 0, 146.83, 0, 164.81, 0,
      116.54, 0, 0, 0, 116.54, 0, 130.81, 0,
      98.0, 0, 0, 0, 98.0, 0, 123.47, 0,
      110.0, 0, 0, 0, 110.0, 0, 130.81, 0,
    ],
    ostinato: [
      293.66, 0, 440.0, 0, 523.25, 0, 440.0, 0,
      233.08, 0, 349.23, 0, 440.0, 0, 349.23, 0,
      196.0, 0, 293.66, 0, 392.0, 0, 329.63, 0,
      220.0, 0, 329.63, 0, 392.0, 0, 329.63, 0,
    ],
    lead: [
      0, 0, 659.25, 0, 0, 587.33, 0, 440.0,
      0, 0, 587.33, 0, 0, 523.25, 0, 0,
      0, 0, 493.88, 0, 0, 440.0, 0, 392.0,
      0, 0, 440.0, 0, 0, 523.25, 587.33, 0,
    ],
    padRoots: [146.83, 116.54, 98.0, 110.0],
    padThirdRatio: [1.1892, 1.2599, 1.2599, 1.3348],
    bassWave: 'triangle',
    leadWave: 'sine',
    percMode: 'none',
  },

  // 2. Outside game — Chaos (96 BPM, ominous Dm -> Eb/D -> Gm7 -> A7b9)
  'menu:chaos': {
    stepMs: 312,
    cutoffHz: 1350,
    bass: [
      146.83, 0, 0, 146.83, 0, 0, 146.83, 0,
      155.56, 0, 0, 155.56, 0, 0, 146.83, 0,
      98.0, 0, 0, 98.0, 0, 0, 116.54, 0,
      110.0, 0, 0, 110.0, 0, 0, 138.59, 0,
    ],
    ostinato: [
      293.66, 0, 349.23, 0, 440.0, 0, 349.23, 0,
      311.13, 0, 392.0, 0, 466.16, 0, 392.0, 0,
      196.0, 0, 293.66, 0, 349.23, 0, 293.66, 0,
      220.0, 0, 277.18, 0, 329.63, 0, 293.66, 0,
    ],
    lead: [
      0, 0, 0, 659.25, 0, 0, 698.46, 0,
      0, 0, 0, 622.25, 0, 0, 587.33, 0,
      0, 0, 0, 587.33, 0, 0, 466.16, 0,
      0, 0, 0, 554.37, 0, 0, 440.0, 0,
    ],
    padRoots: [146.83, 155.56, 98.0, 110.0],
    padThirdRatio: [1.1892, 1.2599, 1.1892, 1.2599],
    bassWave: 'triangle',
    leadWave: 'triangle',
    percMode: 'pulse',
  },

  // 2b. Outside game — Delta Blitz (118 BPM crisp F#m shot-clock prep)
  'menu:blitz': {
    stepMs: 254,
    cutoffHz: 1800,
    bass: [
      185.0, 0, 185.0, 0, 277.18, 0, 185.0, 0,
      146.83, 0, 146.83, 0, 220.0, 0, 146.83, 0,
      123.47, 0, 123.47, 0, 185.0, 0, 123.47, 0,
      138.59, 0, 138.59, 0, 207.65, 0, 185.0, 0,
    ],
    ostinato: [
      369.99, 0, 554.37, 0, 440.0, 0, 554.37, 0,
      293.66, 0, 440.0, 0, 369.99, 0, 440.0, 0,
      246.94, 0, 369.99, 0, 293.66, 0, 369.99, 0,
      277.18, 0, 415.3, 0, 493.88, 0, 415.3, 0,
    ],
    lead: [
      0, 739.99, 0, 0, 659.25, 0, 554.37, 0,
      0, 587.33, 0, 0, 554.37, 0, 440.0, 0,
      0, 493.88, 0, 0, 587.33, 0, 659.25, 0,
      0, 554.37, 0, 0, 659.25, 0, 830.61, 0,
    ],
    padRoots: [185.0, 146.83, 123.47, 138.59],
    padThirdRatio: [1.1892, 1.2599, 1.1892, 1.2599],
    ostDurSec: 0.14,
    ostVol: 0.06,
    bassWave: 'triangle',
    leadWave: 'triangle',
    percMode: 'tactical',
  },

  // 2c. Outside game — Chain Rule 2× / Overdrive (112 BPM Am synthwave warm-up)
  'menu:overdrive': {
    stepMs: 268,
    cutoffHz: 1650,
    bass: [
      110.0, 0, 220.0, 0, 110.0, 0, 164.81, 0,
      87.31, 0, 174.61, 0, 87.31, 0, 130.81, 0,
      146.83, 0, 293.66, 0, 146.83, 0, 220.0, 0,
      164.81, 0, 329.63, 0, 196.0, 0, 164.81, 0,
    ],
    ostinato: [
      440.0, 0, 523.25, 0, 659.25, 0, 523.25, 0,
      349.23, 0, 440.0, 0, 523.25, 0, 440.0, 0,
      293.66, 0, 349.23, 0, 440.0, 0, 349.23, 0,
      329.63, 0, 415.3, 0, 493.88, 0, 415.3, 0,
    ],
    lead: [
      0, 0, 880.0, 0, 0, 659.25, 0, 523.25,
      0, 0, 698.46, 0, 0, 523.25, 0, 440.0,
      0, 0, 587.33, 0, 0, 659.25, 0, 783.99,
      0, 0, 659.25, 0, 0, 830.61, 0, 0,
    ],
    padRoots: [110.0, 87.31, 146.83, 164.81],
    padThirdRatio: [1.1892, 1.2599, 1.1892, 1.2599],
    bassWave: 'sawtooth',
    leadWave: 'triangle',
    percMode: 'pulse',
  },

  // 2d. Outside game — Series Sprint (94 BPM cosmic Eb Lydian drift)
  'menu:rush': {
    stepMs: 319,
    cutoffHz: 1550,
    bass: [
      155.56, 0, 0, 0, 233.08, 0, 0, 0,
      130.81, 0, 0, 0, 196.0, 0, 0, 0,
      103.83, 0, 0, 0, 155.56, 0, 0, 0,
      116.54, 0, 0, 0, 174.61, 0, 0, 0,
    ],
    ostinato: [
      311.13, 0, 466.16, 0, 587.33, 0, 466.16, 0,
      261.63, 0, 392.0, 0, 587.33, 0, 392.0, 0,
      207.65, 0, 311.13, 0, 466.16, 0, 311.13, 0,
      233.08, 0, 349.23, 0, 523.25, 0, 349.23, 0,
    ],
    lead: [
      0, 0, 622.25, 0, 0, 783.99, 0, 587.33,
      0, 0, 587.33, 0, 0, 698.46, 0, 466.16,
      0, 0, 466.16, 0, 0, 622.25, 0, 392.0,
      0, 0, 523.25, 0, 0, 698.46, 0, 587.33,
    ],
    padRoots: [155.56, 130.81, 103.83, 116.54],
    padThirdRatio: [1.2599, 1.1892, 1.2599, 1.3348],
    ostVol: 0.06,
    bassWave: 'sine',
    leadWave: 'sine',
    percMode: 'none',
  },

  // 2e. Outside game — Solo & Arcade (108 BPM Cmaj7 -> Am7 -> Fmaj7 -> G6 arcade lounge groove)
  'menu:solo': {
    stepMs: 278,
    cutoffHz: 1850,
    bass: [
      130.81, 0, 196.0, 0, 130.81, 0, 164.81, 0,
      110.0, 0, 164.81, 0, 110.0, 0, 146.83, 0,
      87.31, 0, 130.81, 0, 87.31, 0, 130.81, 0,
      98.0, 0, 146.83, 0, 196.0, 0, 146.83, 0,
    ],
    ostinato: [
      523.25, 0, 659.25, 0, 783.99, 0, 987.77, 0,
      440.0, 0, 523.25, 0, 659.25, 0, 783.99, 0,
      349.23, 0, 440.0, 0, 523.25, 0, 659.25, 0,
      392.0, 0, 493.88, 0, 587.33, 0, 659.25, 0,
    ],
    lead: [
      0, 783.99, 0, 659.25, 0, 987.77, 0, 783.99,
      0, 659.25, 0, 523.25, 0, 783.99, 0, 659.25,
      0, 523.25, 0, 659.25, 0, 880.0, 0, 659.25,
      0, 587.33, 0, 659.25, 783.99, 0, 987.77, 0,
    ],
    padRoots: [130.81, 110.0, 87.31, 98.0],
    padThirdRatio: [1.2599, 1.1892, 1.2599, 1.2599],
    ostDurSec: 0.16,
    ostVol: 0.068,
    leadVol: 0.075,
    bassWave: 'triangle',
    leadWave: 'triangle',
    percMode: 'pulse',
  },

  // 3. Inside game — Standard (120 BPM, analytical mind-game duel: Cm -> Ab -> Fm -> G)
  'battle:standard': {
    stepMs: 250,
    cutoffHz: 2150,
    bass: [
      130.81, 0, 130.81, 0, 196.0, 0, 130.81, 146.83,
      103.83, 0, 103.83, 0, 155.56, 0, 103.83, 130.81,
      87.31, 0, 87.31, 0, 130.81, 0, 87.31, 103.83,
      98.0, 0, 98.0, 0, 146.83, 0, 123.47, 146.83,
    ],
    ostinato: [
      261.63, 392.0, 311.13, 392.0, 261.63, 392.0, 311.13, 293.66,
      207.65, 311.13, 261.63, 311.13, 207.65, 311.13, 261.63, 246.94,
      174.61, 261.63, 207.65, 261.63, 174.61, 261.63, 207.65, 196.0,
      196.0, 293.66, 246.94, 293.66, 196.0, 349.23, 329.63, 293.66,
    ],
    lead: [
      392.0, 0, 622.25, 0, 587.33, 523.25, 466.16, 0,
      415.3, 0, 523.25, 0, 466.16, 415.3, 392.0, 0,
      349.23, 0, 523.25, 0, 493.88, 0, 587.33, 0,
      392.0, 0, 587.33, 523.25, 493.88, 0, 392.0, 0,
    ],
    padRoots: [130.81, 103.83, 87.31, 98.0],
    padThirdRatio: [1.1892, 1.2599, 1.1892, 1.2599],
    bassWave: 'triangle',
    leadWave: 'triangle',
    percMode: 'tactical',
  },

  // 4. Inside game — Chaos (Original Chaos Mode 134 BPM driving Phrygian synth groove)
  'battle:chaos': {
    stepMs: 224,
    cutoffHz: 2350,
    bass: [...LEGACY_CHAOS_BASS, ...LEGACY_CHAOS_BASS],
    ostinato: [...LEGACY_CHAOS_ARP, ...LEGACY_CHAOS_ARP],
    lead: Array(32).fill(0),
    padRoots: [164.81, 174.61, 196.0, 146.83],
    padThirdRatio: [0, 0, 0, 0],
    padStepMod: 4,
    padDurSec: 0.85,
    bassDurSec: 0.2,
    ostDurSec: 0.22,
    ostVol: 0.095,
    bassWave: 'sawtooth',
    leadWave: 'triangle',
    percMode: 'none',
  },

  // 5. Inside game — Delta Blitz (146 BPM F#m staccato 16th-note shot-clock sprint)
  'battle:blitz': {
    stepMs: 103,
    cutoffHz: 2950,
    bass: [
      185.0, 0, 185.0, 0, 369.99, 0, 185.0, 220.0, 185.0, 0, 277.18, 0, 369.99, 0, 220.0, 0,
      146.83, 0, 146.83, 0, 293.66, 0, 146.83, 185.0, 146.83, 0, 220.0, 0, 293.66, 0, 185.0, 0,
      123.47, 0, 123.47, 0, 246.94, 0, 123.47, 146.83, 123.47, 0, 185.0, 0, 246.94, 0, 164.81, 0,
      138.59, 0, 138.59, 0, 277.18, 0, 185.0, 0, 207.65, 0, 246.94, 0, 277.18, 0, 329.63, 0,
    ],
    ostinato: [
      369.99, 554.37, 440.0, 554.37, 369.99, 554.37, 659.25, 554.37, 369.99, 554.37, 440.0, 554.37, 739.99, 554.37, 440.0, 554.37,
      293.66, 440.0, 369.99, 440.0, 293.66, 440.0, 554.37, 440.0, 293.66, 440.0, 369.99, 440.0, 587.33, 440.0, 369.99, 440.0,
      246.94, 369.99, 293.66, 369.99, 246.94, 369.99, 440.0, 369.99, 246.94, 369.99, 293.66, 369.99, 493.88, 369.99, 293.66, 369.99,
      277.18, 415.3, 329.63, 415.3, 493.88, 415.3, 329.63, 415.3, 554.37, 415.3, 493.88, 415.3, 622.25, 554.37, 415.3, 277.18,
    ],
    lead: [
      739.99, 0, 0, 659.25, 0, 554.37, 0, 440.0, 554.37, 0, 739.99, 0, 880.0, 0, 739.99, 0,
      587.33, 0, 0, 554.37, 0, 440.0, 0, 369.99, 440.0, 0, 587.33, 0, 739.99, 0, 587.33, 0,
      493.88, 0, 554.37, 0, 587.33, 0, 659.25, 0, 739.99, 0, 659.25, 0, 587.33, 0, 493.88, 0,
      554.37, 0, 622.25, 0, 659.25, 0, 739.99, 0, 830.61, 0, 739.99, 0, 659.25, 830.61, 0,
    ],
    padRoots: [185.0, 146.83, 123.47, 138.59],
    padThirdRatio: [1.1892, 1.2599, 1.1892, 1.2599],
    padStepMod: 16,
    padDurSec: 1.2,
    bassDurSec: 0.1,
    bassVol: 0.15,
    ostDurSec: 0.085,
    ostVol: 0.068,
    ostWave: 'triangle',
    leadDurSec: 0.12,
    leadVol: 0.06,
    bassWave: 'sawtooth',
    leadWave: 'square',
    percMode: 'blitz',
  },

  // 6. Inside game — Chain Rule 2× / Overdrive (134 BPM driving Am synthwave chain-combo pulse)
  'battle:overdrive': {
    stepMs: 112,
    cutoffHz: 2800,
    bass: [
      110.0, 0, 220.0, 0, 110.0, 0, 220.0, 110.0, 0, 220.0, 130.81, 0, 220.0, 0, 164.81, 0,
      87.31, 0, 174.61, 0, 87.31, 0, 174.61, 87.31, 0, 174.61, 110.0, 0, 174.61, 0, 130.81, 0,
      146.83, 0, 293.66, 0, 146.83, 0, 293.66, 146.83, 0, 293.66, 164.81, 0, 293.66, 0, 220.0, 0,
      164.81, 0, 329.63, 0, 164.81, 0, 329.63, 0, 196.0, 0, 246.94, 0, 207.65, 0, 164.81, 0,
    ],
    ostinato: [
      440.0, 523.25, 659.25, 880.0, 659.25, 523.25, 440.0, 659.25, 440.0, 523.25, 659.25, 880.0, 659.25, 523.25, 440.0, 659.25,
      349.23, 440.0, 523.25, 698.46, 523.25, 440.0, 349.23, 523.25, 349.23, 440.0, 523.25, 698.46, 523.25, 440.0, 349.23, 523.25,
      293.66, 349.23, 440.0, 587.33, 440.0, 349.23, 293.66, 440.0, 293.66, 349.23, 440.0, 587.33, 440.0, 349.23, 293.66, 440.0,
      329.63, 415.3, 493.88, 659.25, 493.88, 415.3, 329.63, 493.88, 329.63, 415.3, 493.88, 659.25, 830.61, 659.25, 493.88, 415.3,
    ],
    lead: [
      880.0, 0, 0, 783.99, 659.25, 0, 523.25, 0, 659.25, 0, 880.0, 0, 783.99, 0, 659.25, 0,
      698.46, 0, 0, 659.25, 523.25, 0, 440.0, 0, 523.25, 0, 698.46, 0, 659.25, 0, 523.25, 0,
      587.33, 0, 659.25, 0, 783.99, 0, 659.25, 0, 587.33, 0, 659.25, 0, 783.99, 0, 880.0, 0,
      659.25, 0, 830.61, 0, 987.77, 0, 830.61, 0, 659.25, 0, 830.61, 987.77, 1046.5, 0, 830.61, 0,
    ],
    padRoots: [110.0, 87.31, 146.83, 164.81],
    padThirdRatio: [1.1892, 1.2599, 1.1892, 1.2599],
    padStepMod: 16,
    padDurSec: 1.35,
    bassDurSec: 0.11,
    bassVol: 0.16,
    ostDurSec: 0.09,
    ostVol: 0.065,
    ostWave: 'sawtooth',
    leadDurSec: 0.14,
    leadVol: 0.072,
    bassWave: 'sawtooth',
    leadWave: 'triangle',
    percMode: 'storm',
  },

  // 7. Inside game — Series Sprint (116 BPM cosmic Eb Lydian harmonic shimmer)
  'battle:rush': {
    stepMs: 258,
    cutoffHz: 2350,
    bass: [
      155.56, 0, 233.08, 155.56, 0, 233.08, 196.0, 0,
      130.81, 0, 196.0, 130.81, 0, 196.0, 155.56, 0,
      103.83, 0, 155.56, 103.83, 0, 155.56, 130.81, 0,
      116.54, 0, 174.61, 116.54, 0, 174.61, 146.83, 0,
    ],
    ostinato: [
      311.13, 466.16, 622.25, 587.33, 466.16, 392.0, 587.33, 466.16,
      261.63, 392.0, 587.33, 466.16, 392.0, 311.13, 466.16, 392.0,
      207.65, 311.13, 466.16, 392.0, 311.13, 261.63, 392.0, 311.13,
      233.08, 349.23, 523.25, 466.16, 349.23, 293.66, 466.16, 349.23,
    ],
    lead: [
      0, 622.25, 0, 783.99, 698.46, 0, 587.33, 932.33,
      0, 587.33, 0, 698.46, 622.25, 0, 466.16, 783.99,
      0, 466.16, 0, 622.25, 587.33, 0, 392.0, 698.46,
      0, 523.25, 0, 698.46, 587.33, 0, 466.16, 783.99,
    ],
    padRoots: [155.56, 130.81, 103.83, 116.54],
    padThirdRatio: [1.2599, 1.1892, 1.2599, 1.3348],
    ostVol: 0.075,
    ostWave: 'triangle',
    leadVol: 0.082,
    bassWave: 'sine',
    leadWave: 'sine',
    percMode: 'rush',
  },

  // 8. Inside game — Overflow Theorem (126 BPM F# -> G -> Gm -> G Aiobahn/DEMON'S SHOT club-pop bounce)
  'battle:overflow': {
    stepMs: 119,
    cutoffHz: 4200,
    clubSynth: true,
    // Offbeat future-bounce bass: F# -> G -> Gm -> G/F# turnaround
    bass: [
      185.0, 0, 369.99, 185.0, 0, 0, 369.99, 0, 185.0, 0, 369.99, 185.0, 0, 0, 369.99, 185.0,
      196.0, 0, 392.0, 196.0, 0, 0, 392.0, 0, 196.0, 0, 392.0, 196.0, 0, 0, 392.0, 196.0,
      196.0, 0, 392.0, 196.0, 0, 0, 466.16, 0, 196.0, 0, 392.0, 196.0, 0, 0, 349.23, 0,
      196.0, 0, 392.0, 196.0, 0, 0, 392.0, 0, 185.0, 0, 369.99, 185.0, 0, 369.99, 185.0, 0,
    ],
    // Rhythmic supersaw chord stabs (root frequency; clubSynth expands into full triad!)
    ostinato: [
      369.99, 0, 0, 369.99, 0, 0, 369.99, 0, 0, 0, 369.99, 0, 369.99, 0, 369.99, 0,
      392.0, 0, 0, 392.0, 0, 0, 392.0, 0, 0, 0, 392.0, 0, 392.0, 0, 392.0, 0,
      392.01, 0, 0, 392.01, 0, 0, 392.01, 0, 0, 0, 392.01, 0, 392.01, 0, 392.01, 0,
      392.0, 0, 0, 392.0, 0, 0, 392.0, 0, 369.99, 0, 369.99, 0, 369.99, 0, 369.99, 0,
    ],
    // Catchy syncopated DEMON'S SHOT-style synth lead over F# -> G -> Gm -> G
    lead: [
      554.37, 0, 554.37, 466.16, 0, 369.99, 466.16, 554.37, 0, 739.99, 0, 554.37, 466.16, 0, 554.37, 0,
      587.33, 0, 587.33, 493.88, 0, 392.0, 493.88, 587.33, 0, 783.99, 0, 587.33, 493.88, 0, 587.33, 0,
      587.33, 0, 587.33, 466.16, 0, 392.0, 466.16, 587.33, 0, 783.99, 0, 698.46, 587.33, 0, 466.16, 0,
      493.88, 0, 587.33, 783.99, 0, 739.99, 587.33, 0, 739.99, 739.99, 0, 698.46, 739.99, 0, 783.99, 0,
    ],
    padRoots: [185.0, 196.0, 196.0, 196.0],
    padThirdRatio: [1.2599, 1.2599, 1.1892, 1.2599],
    padStepMod: 16,
    padDurSec: 1.35,
    bassDurSec: 0.12,
    bassVol: 0.19,
    ostDurSec: 0.14,
    ostVol: 0.055,
    ostWave: 'sawtooth',
    leadDurSec: 0.16,
    leadVol: 0.085,
    bassWave: 'sawtooth',
    leadWave: 'sawtooth',
    percMode: 'club',
  },

  // 9. Inside game — Card Academy (104 BPM Fmaj9 -> Dm9 -> Bbmaj7 -> C6/9 warm scholarly study groove)
  'battle:academy': {
    stepMs: 288,
    cutoffHz: 1750,
    bass: [
      174.61, 0, 0, 174.61, 261.63, 0, 174.61, 0,
      146.83, 0, 0, 146.83, 220.0, 0, 146.83, 0,
      116.54, 0, 0, 116.54, 174.61, 0, 116.54, 0,
      130.81, 0, 0, 130.81, 196.0, 0, 164.81, 0,
    ],
    ostinato: [
      349.23, 0, 440.0, 523.25, 0, 659.25, 523.25, 0,
      293.66, 0, 349.23, 440.0, 0, 659.25, 440.0, 0,
      233.08, 0, 349.23, 440.0, 0, 523.25, 440.0, 0,
      261.63, 0, 329.63, 392.0, 0, 587.33, 523.25, 0,
    ],
    lead: [
      0, 698.46, 0, 0, 659.25, 0, 523.25, 0,
      0, 587.33, 0, 0, 523.25, 0, 440.0, 0,
      0, 466.16, 0, 523.25, 0, 587.33, 0, 523.25,
      0, 523.25, 0, 587.33, 0, 659.25, 0, 783.99,
    ],
    padRoots: [174.61, 146.83, 116.54, 130.81],
    padThirdRatio: [1.2599, 1.1892, 1.2599, 1.2599],
    ostDurSec: 0.2,
    ostVol: 0.062,
    ostWave: 'sine',
    leadDurSec: 0.34,
    leadVol: 0.072,
    bassVol: 0.145,
    bassWave: 'triangle',
    leadWave: 'sine',
    percMode: 'rush',
  },
};

function resolveBgmTrack(scene: BgmScene, mood: BgmMood): BgmTrackDef {
  if (scene === 'menu') {
    const menuKey = `menu:${mood}` as TrackKey;
    if (menuKey in TRACKS) {
      return TRACKS[menuKey];
    }
    if (mood === 'academy') return TRACKS['battle:academy'];
    return mood === 'overflow' ? TRACKS['menu:chaos'] : TRACKS['menu:standard'];
  }
  const key = `battle:${mood}` as TrackKey;
  return TRACKS[key] ?? TRACKS['battle:standard'];
}

function ensureBgmNodes(ctx: AudioContext): { gain: GainNode; filter: BiquadFilterNode } {
  if (!bgm.filterNode) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1850;
    filter.Q.value = 0.7;
    bgm.filterNode = filter;
  }
  if (!bgm.masterGain) {
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    bgm.filterNode.connect(gain);
    gain.connect(ctx.destination);
    bgm.masterGain = gain;
  }
  if (!bgm.noiseBuffer) {
    const length = Math.max(1, Math.floor(ctx.sampleRate * 0.07));
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    bgm.noiseBuffer = buf;
  }
  return { gain: bgm.masterGain, filter: bgm.filterNode };
}

function scheduleBgmNote(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  duration: number,
  type: OscillatorType,
  peakVol: number,
  attackSec = 0.018
): void {
  const t0 = ctx.currentTime + 0.02;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(peakVol, t0 + attackSec);
  env.gain.exponentialRampToValueAtTime(0.0005, t0 + duration);
  osc.connect(env);
  env.connect(dest);
  osc.onended = () => {
    try {
      osc.disconnect();
      env.disconnect();
    } catch {
      // Ignore already-disconnected nodes
    }
  };
  osc.start(t0);
  osc.stop(t0 + duration + 0.03);
}

function scheduleSoftKick(ctx: AudioContext, dest: AudioNode, peakVol: number): void {
  const t0 = ctx.currentTime + 0.02;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(118, t0);
  osc.frequency.exponentialRampToValueAtTime(42, t0 + 0.11);
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(peakVol, t0 + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.14);
  osc.connect(env);
  env.connect(dest);
  osc.onended = () => {
    try {
      osc.disconnect();
      env.disconnect();
    } catch {
      // Ignore already-disconnected nodes
    }
  };
  osc.start(t0);
  osc.stop(t0 + 0.16);
}

function scheduleNoiseTick(
  ctx: AudioContext,
  dest: AudioNode,
  filterType: BiquadFilterType,
  freq: number,
  duration: number,
  peakVol: number
): void {
  if (!bgm.noiseBuffer) return;
  const t0 = ctx.currentTime + 0.02;
  const src = ctx.createBufferSource();
  src.buffer = bgm.noiseBuffer;
  const flt = ctx.createBiquadFilter();
  flt.type = filterType;
  flt.frequency.value = freq;
  flt.Q.value = 1.8;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(peakVol, t0 + 0.004);
  env.gain.exponentialRampToValueAtTime(0.0005, t0 + duration);
  src.connect(flt);
  flt.connect(env);
  env.connect(dest);
  src.onended = () => {
    try {
      src.disconnect();
      flt.disconnect();
      env.disconnect();
    } catch {
      // Ignore already-disconnected nodes
    }
  };
  src.start(t0);
  src.stop(t0 + duration + 0.015);
}

function scheduleClubPluck(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  duration: number,
  peakVol: number,
  detuneCents = 8
): void {
  const t0 = ctx.currentTime + 0.02;
  const flt = ctx.createBiquadFilter();
  flt.type = 'lowpass';
  flt.frequency.setValueAtTime(Math.min(7200, freq * 6.5), t0);
  flt.frequency.exponentialRampToValueAtTime(Math.max(550, freq * 1.8), t0 + duration);
  flt.Q.value = 1.6;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(peakVol, t0 + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0005, t0 + duration);
  flt.connect(env);
  env.connect(dest);

  [-detuneCents, detuneCents].forEach((det, i) => {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t0);
    osc.detune.setValueAtTime(det, t0);
    osc.connect(flt);
    osc.onended = () => {
      try {
        osc.disconnect();
        if (i === 0) {
          flt.disconnect();
          env.disconnect();
        }
      } catch {
        // Ignore
      }
    };
    osc.start(t0);
    osc.stop(t0 + duration + 0.03);
  });
}

function scheduleClubChordStab(
  ctx: AudioContext,
  dest: AudioNode,
  rootFreq: number,
  isMinor: boolean,
  duration: number,
  peakVol: number
): void {
  const ratios = isMinor ? [1, 1.1892, 1.4983] : [1, 1.2599, 1.4983];
  for (const r of ratios) {
    scheduleClubPluck(ctx, dest, rootFreq * r, duration, peakVol * 0.48, 7);
  }
}

function tickBgmStep(): void {
  if (!bgm.active) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  if (!sharedCtx || sharedCtx.state !== 'running') return;

  try {
    const { filter } = ensureBgmNodes(sharedCtx);
    const track = resolveBgmTrack(bgm.scene, bgm.mood);
    filter.frequency.setTargetAtTime(track.cutoffHz, sharedCtx.currentTime, 0.16);

    const len = track.bass.length;
    const idx = bgm.step % len;
    const barIdx = Math.floor((bgm.step % 64) / 16) % 4;
    const bassFreq = track.bass[idx];
    const ostFreq = track.ostinato[idx];
    const leadFreq = track.lead[idx];
    const isBattle = bgm.scene === 'battle';
    const isChaos = bgm.mood === 'chaos';

    if (bassFreq > 0) {
      if (track.clubSynth) {
        scheduleBgmNote(sharedCtx, filter, bassFreq * 0.5, 0.13, 'sine', 0.21, 0.006);
        scheduleClubPluck(sharedCtx, filter, bassFreq * 0.5, 0.11, 0.11, 5);
      } else {
        scheduleBgmNote(
          sharedCtx,
          filter,
          bassFreq * 0.5,
          track.bassDurSec ?? (isBattle ? 0.22 : 0.42),
          track.bassWave,
          track.bassVol ?? (isChaos ? 0.14 : 0.16),
          0.012
        );
      }
    }

    if (ostFreq > 0) {
      if (track.clubSynth) {
        const isMinorStab = Math.abs(ostFreq - 392.01) < 0.005;
        scheduleClubChordStab(
          sharedCtx,
          filter,
          ostFreq,
          isMinorStab,
          track.ostDurSec ?? 0.14,
          track.ostVol ?? 0.055
        );
      } else {
        scheduleBgmNote(
          sharedCtx,
          filter,
          ostFreq,
          track.ostDurSec ?? (isBattle ? 0.16 : 0.42),
          track.ostWave ?? (isBattle ? 'triangle' : 'sine'),
          track.ostVol ?? (isBattle ? 0.072 : 0.075),
          0.01
        );
      }
    }

    if (leadFreq > 0) {
      if (track.clubSynth) {
        scheduleClubPluck(
          sharedCtx,
          filter,
          leadFreq,
          track.leadDurSec ?? 0.16,
          track.leadVol ?? 0.085,
          9
        );
      } else {
        scheduleBgmNote(
          sharedCtx,
          filter,
          leadFreq,
          track.leadDurSec ?? (isBattle ? 0.28 : 0.55),
          track.leadWave,
          track.leadVol ?? (isBattle ? 0.088 : 0.072),
          0.014
        );
      }
    }

    const padStepMod = track.padStepMod ?? 8;
    if (idx % padStepMod === 0) {
      const rootIdx = padStepMod === 4 ? barIdx : Math.floor(idx / padStepMod) % track.padRoots.length;
      const root = track.padRoots[rootIdx];
      const thirdRatio = track.padThirdRatio[rootIdx];
      const padDur = track.padDurSec ?? (track.stepMs * 7.5) / 1000;
      if (thirdRatio === 0) {
        // Legacy Chaos pad voicing: triangle root + sine fifth
        scheduleBgmNote(sharedCtx, filter, root, padDur, 'triangle', 0.085, 0.02);
        scheduleBgmNote(sharedCtx, filter, root * 1.5, padDur, 'sine', 0.055, 0.02);
      } else {
        scheduleBgmNote(sharedCtx, filter, root, padDur, 'sine', 0.068, 0.08);
        scheduleBgmNote(sharedCtx, filter, root * thirdRatio, padDur, 'sine', 0.042, 0.1);
        scheduleBgmNote(sharedCtx, filter, root * 1.5, padDur, 'triangle', 0.036, 0.1);
      }
    }

    // Subtle tactical/storm/club percussion cues
    if (track.percMode === 'pulse' && idx % 4 === 0) {
      scheduleSoftKick(sharedCtx, filter, 0.12);
    } else if (track.percMode === 'tactical') {
      if (idx % 4 === 0) {
        scheduleSoftKick(sharedCtx, filter, 0.14);
      }
      if (idx % 4 === 2) {
        scheduleNoiseTick(sharedCtx, filter, 'bandpass', 1800, 0.04, 0.055);
      } else if (idx % 2 === 1) {
        // Chess-clock tick
        scheduleNoiseTick(sharedCtx, filter, 'highpass', 4800, 0.025, 0.032);
      }
    } else if (track.percMode === 'storm') {
      const stepInBar = idx % 16;
      if (len >= 64) {
        if (stepInBar % 4 === 0 || stepInBar === 14) {
          scheduleSoftKick(sharedCtx, filter, 0.18);
        }
        if (stepInBar === 4 || stepInBar === 12) {
          scheduleNoiseTick(sharedCtx, filter, 'bandpass', 1550, 0.055, 0.082);
        } else if (stepInBar % 2 === 0) {
          scheduleNoiseTick(sharedCtx, filter, 'highpass', 4600, 0.03, 0.042);
        }
      } else {
        if (idx % 4 === 0 || idx % 8 === 6) {
          scheduleSoftKick(sharedCtx, filter, 0.17);
        }
        if (idx % 4 === 2) {
          scheduleNoiseTick(sharedCtx, filter, 'bandpass', 1550, 0.055, 0.078);
        } else {
          scheduleNoiseTick(sharedCtx, filter, 'highpass', 4600, 0.03, 0.042);
        }
      }
    } else if (track.percMode === 'blitz') {
      const stepInBar = idx % 16;
      if (stepInBar % 4 === 0) {
        scheduleSoftKick(sharedCtx, filter, 0.17);
      }
      if (stepInBar === 4 || stepInBar === 12) {
        scheduleNoiseTick(sharedCtx, filter, 'bandpass', 2100, 0.04, 0.07);
      } else {
        scheduleNoiseTick(sharedCtx, filter, 'highpass', stepInBar % 2 === 1 ? 6400 : 4800, 0.018, 0.03);
      }
    } else if (track.percMode === 'rush') {
      if (idx % 8 === 0) {
        scheduleSoftKick(sharedCtx, filter, 0.12);
      }
      if (idx % 4 === 2 || idx % 8 === 5) {
        scheduleNoiseTick(sharedCtx, filter, 'highpass', 5800, 0.035, 0.03);
      }
    } else if (track.percMode === 'club') {
      const stepInBar = idx % 16;
      if (stepInBar % 4 === 0 || idx === 62) {
        scheduleSoftKick(sharedCtx, filter, 0.2);
      }
      if (stepInBar === 4 || stepInBar === 12) {
        scheduleNoiseTick(sharedCtx, filter, 'bandpass', 1850, 0.06, 0.095);
      } else if (stepInBar % 4 === 2) {
        scheduleNoiseTick(sharedCtx, filter, 'highpass', 5200, 0.045, 0.052);
      } else if (stepInBar % 2 === 1) {
        scheduleNoiseTick(sharedCtx, filter, 'highpass', 7200, 0.018, 0.024);
      }
    }

    bgm.step = (bgm.step + 1) % 64;
  } catch {
    // Ignore transient Web Audio errors
  }
}

function restartBgmTimer(): void {
  if (bgm.timerId !== null) {
    window.clearInterval(bgm.timerId);
    bgm.timerId = null;
  }
  if (!bgm.active || typeof window === 'undefined') return;
  const track = resolveBgmTrack(bgm.scene, bgm.mood);
  bgm.timerId = window.setInterval(tickBgmStep, track.stepMs);
}

function tryResumeAndFadeIn(): void {
  if (!bgm.active) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const { gain } = ensureBgmNodes(ctx);
  if (ctx.state === 'running') {
    gain.gain.setTargetAtTime(0.32, ctx.currentTime, 0.24);
  } else {
    void ctx
      .resume()
      .then(() => {
        if (bgm.active && bgm.masterGain && sharedCtx) {
          bgm.masterGain.gain.setTargetAtTime(0.32, sharedCtx.currentTime, 0.24);
        }
      })
      .catch(() => {
        // Autoplay still locked until user gesture
      });
  }
}

function ensureLifecycleListeners(): void {
  if (typeof window === 'undefined') return;
  if (!bgm.unlockBound) {
    bgm.unlockBound = true;
    const onGesture = () => {
      if (bgm.active) tryResumeAndFadeIn();
    };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
  }
  if (!bgm.visibilityBound && typeof document !== 'undefined') {
    bgm.visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      if (!sharedCtx || !bgm.masterGain) return;
      if (document.hidden) {
        bgm.masterGain.gain.setTargetAtTime(0.0001, sharedCtx.currentTime, 0.08);
      } else if (bgm.active) {
        tryResumeAndFadeIn();
      }
    });
  }
}

export function syncBgmState(
  enabled: boolean,
  mood: BgmMood,
  scene: BgmScene = 'menu'
): void {
  if (typeof window === 'undefined') return;
  ensureLifecycleListeners();

  const trackChanged = bgm.mood !== mood || bgm.scene !== scene;
  bgm.mood = mood;
  bgm.scene = scene;

  if (!enabled) {
    bgm.active = false;
    if (bgm.timerId !== null) {
      window.clearInterval(bgm.timerId);
      bgm.timerId = null;
    }
    if (sharedCtx && bgm.masterGain) {
      bgm.masterGain.gain.setTargetAtTime(0.0001, sharedCtx.currentTime, 0.12);
    }
    return;
  }

  const wasActive = bgm.active;
  bgm.active = true;
  if (!wasActive || trackChanged) {
    bgm.step = 0;
    restartBgmTimer();
  }
  tryResumeAndFadeIn();
}


