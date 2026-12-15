export interface PolyTerm {
  num: number;
  den: number;
  r2: 0 | 1;
  e: number;
  pi: number;
  i: 0 | 1;
}

export type MathValue = { kind: 'poly'; terms: PolyTerm[] };

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function makeFrac(num: number, den: number): { num: number; den: number } {
  if (den === 0) throw new Error('Division by zero');
  if (num === 0) return { num: 0, den: 1 };
  let n = num;
  let d = den;
  if (d < 0) {
    n = -n;
    d = -d;
  }
  const g = gcd(n, d);
  return { num: n / g, den: d / g };
}

function termKey(t: PolyTerm): string {
  return `${t.r2}|${t.e}|${t.pi}|${t.i}`;
}

export function normalizeTerms(rawTerms: PolyTerm[]): PolyTerm[] {
  const map = new Map<string, PolyTerm>();
  for (const t of rawTerms) {
    if (t.num === 0) continue;
    const f = makeFrac(t.num, t.den);
    const k = termKey(t);
    const cur = map.get(k);
    if (!cur) {
      map.set(k, { num: f.num, den: f.den, r2: t.r2, e: t.e, pi: t.pi, i: t.i });
    } else {
      const sum = makeFrac(cur.num * f.den + f.num * cur.den, cur.den * f.den);
      if (sum.num === 0) {
        map.delete(k);
      } else {
        cur.num = sum.num;
        cur.den = sum.den;
      }
    }
  }
  const out = Array.from(map.values());
  out.sort((a, b) => {
    if (a.i !== b.i) return a.i - b.i;
    const degA = a.r2 + a.e + a.pi;
    const degB = b.r2 + b.e + b.pi;
    if (degA !== degB) return degA - degB;
    if (a.r2 !== b.r2) return a.r2 - b.r2;
    if (a.e !== b.e) return a.e - b.e;
    return a.pi - b.pi;
  });
  return out;
}

export function valFromInt(n: number): MathValue {
  if (n === 0) return { kind: 'poly', terms: [] };
  return { kind: 'poly', terms: [{ num: n, den: 1, r2: 0, e: 0, pi: 0, i: 0 }] };
}

export function valFromFrac(num: number, den: number): MathValue {
  return { kind: 'poly', terms: normalizeTerms([{ num, den, r2: 0, e: 0, pi: 0, i: 0 }]) };
}

export function valConst(kind: 'r2' | 'e' | 'pi' | 'i'): MathValue {
  if (kind === 'r2') return { kind: 'poly', terms: [{ num: 1, den: 1, r2: 1, e: 0, pi: 0, i: 0 }] };
  if (kind === 'e') return { kind: 'poly', terms: [{ num: 1, den: 1, r2: 0, e: 1, pi: 0, i: 0 }] };
  if (kind === 'pi') return { kind: 'poly', terms: [{ num: 1, den: 1, r2: 0, e: 0, pi: 1, i: 0 }] };
  return { kind: 'poly', terms: [{ num: 1, den: 1, r2: 0, e: 0, pi: 0, i: 1 }] };
}

export function isZero(v: MathValue): boolean {
  return v.terms.length === 0;
}

export function isOne(v: MathValue): boolean {
  if (v.terms.length !== 1) return false;
  const t = v.terms[0];
  return t.num === 1 && t.den === 1 && t.r2 === 0 && t.e === 0 && t.pi === 0 && t.i === 0;
}

export function isInteger(v: MathValue): boolean {
  if (v.terms.length === 0) return true;
  if (v.terms.length > 1) return false;
  const t = v.terms[0];
  return t.den === 1 && t.r2 === 0 && t.e === 0 && t.pi === 0 && t.i === 0;
}

export function roundNearestInt(x: number): number {
  if (!Number.isFinite(x)) return 0;
  const eps = 1e-12;
  if (x >= 0) return Math.floor(x + 0.5 + eps);
  return Math.ceil(x - 0.5 - eps);
}

export function valFromComplexInt(re: number, im: number): MathValue {
  const terms: PolyTerm[] = [];
  if (re !== 0) terms.push({ num: re, den: 1, r2: 0, e: 0, pi: 0, i: 0 });
  if (im !== 0) terms.push({ num: im, den: 1, r2: 0, e: 0, pi: 0, i: 1 });
  return { kind: 'poly', terms: normalizeTerms(terms) };
}

export function valuesEqual(a: MathValue, b: MathValue): boolean {
  if (a.terms.length !== b.terms.length) return false;
  return a.terms.every((t, idx) => {
    const o = b.terms[idx];
    return t.num === o.num && t.den === o.den && t.r2 === o.r2 && t.e === o.e && t.pi === o.pi && t.i === o.i;
  });
}

export function hasImaginary(v: MathValue): boolean {
  return v.terms.some((t) => t.i === 1);
}

export function hasIrrational(v: MathValue): boolean {
  return v.terms.some((t) => t.r2 > 0 || t.e > 0 || t.pi > 0);
}

export function checkSafePoly(v: MathValue): boolean {
  if (v.terms.length > 12) return false;
  for (const t of v.terms) {
    if (Math.abs(t.num) > 1e9 || t.den > 1e6 || t.e + t.pi > 6) return false;
  }
  return true;
}

export function addVal(a: MathValue, b: MathValue): MathValue {
  return { kind: 'poly', terms: normalizeTerms([...a.terms, ...b.terms]) };
}

export function scaleVal(a: MathValue, num: number, den: number): MathValue {
  return {
    kind: 'poly',
    terms: normalizeTerms(a.terms.map((t) => ({ ...t, num: t.num * num, den: t.den * den }))),
  };
}

export function subVal(a: MathValue, b: MathValue): MathValue {
  return addVal(a, scaleVal(b, -1, 1));
}

export function mulVal(a: MathValue, b: MathValue): MathValue {
  const res: PolyTerm[] = [];
  for (const t1 of a.terms) {
    for (const t2 of b.terms) {
      let num = t1.num * t2.num;
      const den = t1.den * t2.den;
      let r2Sum = t1.r2 + t2.r2;
      if (r2Sum >= 2) {
        num *= 2;
        r2Sum -= 2;
      }
      let iSum = t1.i + t2.i;
      if (iSum >= 2) {
        num = -num; // i * i = -1
        iSum -= 2;
      }
      res.push({
        num,
        den,
        r2: r2Sum as 0 | 1,
        e: t1.e + t2.e,
        pi: t1.pi + t2.pi,
        i: iSum as 0 | 1,
      });
    }
  }
  return { kind: 'poly', terms: normalizeTerms(res) };
}

export function stripIrrationals(v: MathValue): MathValue {
  return {
    kind: 'poly',
    terms: v.terms.filter((t) => t.r2 === 0 && t.e === 0 && t.pi === 0),
  };
}

export function realPartVal(v: MathValue): MathValue {
  return {
    kind: 'poly',
    terms: v.terms.filter((t) => t.i === 0),
  };
}

export function divByConstExact(v: MathValue, kind: 'r2' | 'e' | 'pi'): MathValue | null {
  if (isZero(v)) return null;
  if (kind === 'r2') {
    return scaleVal(mulVal(v, valConst('r2')), 1, 2);
  }
  if (kind === 'e') {
    if (!v.terms.every((t) => t.e >= 1)) return null;
    return {
      kind: 'poly',
      terms: normalizeTerms(v.terms.map((t) => ({ ...t, e: t.e - 1 }))),
    };
  }
  if (!v.terms.every((t) => t.pi >= 1)) return null;
  return {
    kind: 'poly',
    terms: normalizeTerms(v.terms.map((t) => ({ ...t, pi: t.pi - 1 }))),
  };
}

export function powEInt(n: number): MathValue | null {
  if (!Number.isInteger(n) || n < 0 || n > 5) return null;
  if (n === 0) return valFromInt(1);
  return {
    kind: 'poly',
    terms: [{ num: 1, den: 1, r2: 0, e: n, pi: 0, i: 0 }],
  };
}

export function tryExactSqrt(v: MathValue): MathValue | null {
  if (v.terms.length !== 1) return null;
  const t = v.terms[0];
  if (t.i !== 0 || t.r2 !== 0 || t.e % 2 !== 0 || t.pi % 2 !== 0) return null;
  const sd = Math.round(Math.sqrt(t.den));
  if (sd * sd !== t.den) return null;

  const absNum = Math.abs(t.num);
  const sn = Math.round(Math.sqrt(absNum));
  let newNum: number;
  let newR2: 0 | 1;
  if (sn * sn === absNum) {
    newNum = sn;
    newR2 = 0;
  } else if (absNum % 2 === 0) {
    const half = absNum / 2;
    const sk = Math.round(Math.sqrt(half));
    if (sk * sk !== half) return null;
    newNum = sk;
    newR2 = 1;
  } else {
    return null;
  }

  return {
    kind: 'poly',
    terms: normalizeTerms([
      {
        num: newNum,
        den: sd,
        r2: newR2,
        e: t.e / 2,
        pi: t.pi / 2,
        i: t.num < 0 ? 1 : 0,
      },
    ]),
  };
}

export function computeSqrtRounded(v: MathValue): MathValue {
  const exact = tryExactSqrt(v);
  if (exact && exact.terms.every((t) => t.den === 1 && t.r2 === 0)) {
    return exact;
  }
  const { re, im } = evalParts(v);
  if (Math.abs(im) < 1e-12) {
    if (re >= 0) {
      return valFromInt(roundNearestInt(Math.sqrt(re)));
    }
    return valFromComplexInt(0, roundNearestInt(Math.sqrt(-re)));
  }
  const r = Math.hypot(re, im);
  const rootRe = Math.sqrt(Math.max(0, (r + re) / 2));
  const rootIm = (im >= 0 ? 1 : -1) * Math.sqrt(Math.max(0, (r - re) / 2));
  return valFromComplexInt(roundNearestInt(rootRe), roundNearestInt(rootIm));
}

export function halveValRounded(v: MathValue): MathValue {
  const halved = scaleVal(v, 1, 2);
  if (halved.terms.every((t) => t.den === 1)) {
    return halved;
  }
  const { re, im } = evalParts(halved);
  return valFromComplexInt(roundNearestInt(re), roundNearestInt(im));
}

export function computeFactorial(n: number): number | null {
  if (!Number.isInteger(n) || n < 0 || n > 12) return null;
  let acc = 1;
  for (let k = 2; k <= n; k++) acc *= k;
  return acc;
}

export function computeCbrtRounded(v: MathValue): MathValue {
  const { re, im } = evalParts(v);
  if (Math.abs(im) < 1e-12) {
    return valFromInt(roundNearestInt(Math.cbrt(re)));
  }
  const r = Math.hypot(re, im);
  const theta = Math.atan2(im, re) / 3;
  const cr = Math.cbrt(r);
  return valFromComplexInt(roundNearestInt(cr * Math.cos(theta)), roundNearestInt(cr * Math.sin(theta)));
}

export function computeAbsVal(v: MathValue): MathValue {
  if (hasImaginary(v)) {
    if (v.terms.length === 1 && v.terms[0].i === 1) {
      const t = v.terms[0];
      return {
        kind: 'poly',
        terms: normalizeTerms([{ ...t, num: Math.abs(t.num), i: 0 }]),
      };
    }
    const { re, im } = evalParts(v);
    return valFromInt(roundNearestInt(Math.hypot(re, im)));
  }
  const { re } = evalParts(v);
  if (re < -1e-12) {
    return scaleVal(v, -1, 1);
  }
  return v;
}

export function computePow2Val(n: number): MathValue | null {
  if (!Number.isInteger(n) || n < -12 || n > 29) return null;
  if (n >= 0) return valFromInt(Math.pow(2, n));
  return valFromFrac(1, Math.pow(2, -n));
}

export function tryExactLn(v: MathValue): MathValue | null {
  if (isOne(v)) return valFromInt(0);
  if (v.terms.length !== 1) return null;
  const t = v.terms[0];
  if (t.num === 1 && t.den === 1 && t.r2 === 0 && t.pi === 0 && t.i === 0 && t.e !== 0) {
    return valFromInt(t.e);
  }
  return null;
}

export function tryExactTrig(fn: 'sin' | 'cos', v: MathValue): MathValue | null {
  if (isZero(v)) return fn === 'sin' ? valFromInt(0) : valFromInt(1);
  if (v.terms.length !== 1) return null;
  const t = v.terms[0];
  if (t.i !== 0 || t.r2 !== 0 || t.e !== 0 || t.pi !== 1) return null;
  if ((t.num * 4) % t.den !== 0) return null;
  const rawSteps = (t.num * 4) / t.den;
  const step = ((rawSteps % 8) + 8) % 8; // 0..7 in units of pi/4
  const shifted = fn === 'sin' ? step : (step + 2) % 8; // cos(x) = sin(x + pi/2)
  switch (shifted) {
    case 0:
    case 4:
      return valFromInt(0);
    case 1:
    case 2:
    case 3:
      return valFromInt(1);
    case 5:
    case 6:
    case 7:
      return valFromInt(-1);
    default:
      return null;
  }
}

export function evalParts(v: MathValue): { re: number; im: number } {
  let re = 0;
  let im = 0;
  for (const t of v.terms) {
    const val =
      (t.num / t.den) *
      (t.r2 ? Math.SQRT2 : 1) *
      Math.pow(Math.E, t.e) *
      Math.pow(Math.PI, t.pi);
    if (t.i === 1) im += val;
    else re += val;
  }
  return { re, im };
}

export function distanceToZero(v: MathValue): number {
  const { re, im } = evalParts(v);
  return Math.hypot(re, im);
}

export function formatValue(v: MathValue): string {
  if (v.terms.length === 0) return '0';
  return v.terms
    .map((t, idx) => {
      const neg = t.num < 0;
      const absN = Math.abs(t.num);
      const prefix = idx === 0 ? (neg ? '-' : '') : neg ? ' - ' : ' + ';

      const syms: string[] = [];
      if (t.r2 === 1) syms.push('√2');
      if (t.e > 0) syms.push(t.e === 1 ? 'e' : `e^${t.e}`);
      if (t.pi > 0) syms.push(t.pi === 1 ? 'π' : `π^${t.pi}`);
      if (t.i === 1) syms.push('i');

      const hasSym = syms.length > 0;
      let coeffStr = '';
      if (!hasSym) {
        coeffStr = t.den === 1 ? String(absN) : `${absN}/${t.den}`;
      } else {
        if (absN === 1 && t.den === 1) coeffStr = '';
        else if (t.den === 1) coeffStr = String(absN);
        else coeffStr = `(${absN}/${t.den})`;
      }
      return prefix + coeffStr + syms.join('·');
    })
    .join('');
}

export function formatApprox(v: MathValue): string {
  if (isInteger(v)) return '';
  const { re, im } = evalParts(v);
  if (Math.abs(im) < 1e-12) {
    return `≈ ${re.toFixed(4)}`;
  }
  const sign = im >= 0 ? '+' : '-';
  const dist = Math.hypot(re, im);
  return `≈ ${re.toFixed(2)} ${sign} ${Math.abs(im).toFixed(2)}i  (|z| ≈ ${dist.toFixed(2)})`;
}
