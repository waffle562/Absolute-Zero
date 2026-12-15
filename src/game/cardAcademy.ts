import { CARD_META, type CardDef, type CardType } from './cards.ts';
import {
  type MathValue,
  valConst,
  valFromComplexInt,
  valFromInt,
  addVal,
  scaleVal,
} from './mathEngine.ts';
export {
  type CardAcademySave,
  loadCardAcademySave,
  saveCardAcademySave,
} from './cardAcademyStorage.ts';

export type AcademyCategory =
  | 'Numbers & Constants'
  | 'Operations'
  | 'Functions'
  | 'Calculus & Complex'
  | 'Specials'
  | 'Chaos';

export type AcademyActivityMode = 'mixed' | 'flashcards' | 'multiple_choice' | 'identification';

export interface SamplePreset {
  label: string;
  value: MathValue;
}

export interface CardAcademyEntry {
  cardId: string;
  category: AcademyCategory;
  /** How this card works inside | Zero | */
  formula: string;
  /** Example equation showing how it plays in | Zero | */
  gameEquation: string;
  /** Plain explanation of what really happens in the mathematical world (omitted for Chaos action cards) */
  realMathMeaning?: string;
  /** Concrete real-world mathematical equation example (omitted for Chaos action cards) */
  realMathEquation?: string;
  interactions: string[];
  funFact: string;
  samplePresets: SamplePreset[];
}

export const ACADEMY_CATEGORIES: AcademyCategory[] = [
  'Numbers & Constants',
  'Operations',
  'Functions',
  'Calculus & Complex',
  'Specials',
  'Chaos',
];

const DEFAULT_INT_PRESETS: SamplePreset[] = [
  { label: '16', value: valFromInt(16) },
  { label: '5', value: valFromInt(5) },
  { label: '-3', value: valFromInt(-3) },
  { label: '2 + π', value: addVal(valFromInt(2), valConst('pi')) },
];

export const CARD_ACADEMY_ENTRIES: CardAcademyEntry[] = [
  // NUMBERS & CONSTANTS
  {
    cardId: '1',
    category: 'Numbers & Constants',
    formula: 'x → x + 1 or x − 1 (becomes ±2 if Δ×2 curse is active)',
    gameEquation: '1 − 1 = 0 (instant zero!) · With Δ×2 on target 2: 2 − 2(1) = 0',
    realMathMeaning:
      'In real mathematics, 1 is the multiplicative identity: multiplying any number by 1 leaves it unchanged, and adding or subtracting 1 moves to the next or previous integer on the number line.',
    realMathEquation: 'a · 1 = a  (e.g. 7 · 1 = 7)   |   1 + (−1) = 0',
    interactions: [
      'Doubled to ±2 when the target carries a Δ ×2 curse.',
      'Included in your hand sum when playing Σ (Sigma Sum).',
      'Zeroing a target with 1 awards +1 Bonus Point in Best of 3 duels.',
    ],
    funFact:
      '1 is the multiplicative identity (x · 1 = x), yet in prime theory it is excluded from being prime so every integer has a unique prime factorization.',
    samplePresets: [
      { label: '1', value: valFromInt(1) },
      { label: '-1', value: valFromInt(-1) },
      { label: '2 (try Δ×2)', value: valFromInt(2) },
      { label: '18', value: valFromInt(18) },
    ],
  },
  {
    cardId: '2',
    category: 'Numbers & Constants',
    formula: 'x → x + 2 or x − 2 (becomes ±4 if Δ×2 curse is active)',
    gameEquation: '2 − 2 = 0 · On 4 with Δ×2 active: 4 − 2(2) = 0',
    realMathMeaning:
      'In number theory, 2 is the base of the binary system and defines parity: every integer divisible by 2 is even (2k), and every integer one unit away is odd (2k + 1).',
    realMathEquation: 'n = 2k  (e.g. 14 = 2 × 7)   |   2³ = 8',
    interactions: [
      'Amplified to ±4 by a Δ ×2 curse, then clears the curse.',
      'Adds 2 toward Σ (Sigma Sum) while sitting in your hand.',
      'Zeroing a target with 2 earns the +1 Number/Constant finish bonus in Best of 3.',
    ],
    funFact:
      '2 is the smallest and only even prime number — every other even integer is divisible by 2.',
    samplePresets: [
      { label: '2', value: valFromInt(2) },
      { label: '4 (try Δ×2)', value: valFromInt(4) },
      { label: '-2', value: valFromInt(-2) },
      { label: '19', value: valFromInt(19) },
    ],
  },
  {
    cardId: '3',
    category: 'Numbers & Constants',
    formula: 'x → x + 3 or x − 3 (becomes ±6 if Δ×2 curse is active)',
    gameEquation: '3 − 3 = 0 · On −6 with Δ×2 active: −6 + 2(3) = 0',
    realMathMeaning:
      'In modular arithmetic and geometry, 3 is the first odd prime and the minimum number of non-collinear points needed to define a triangle or plane in space.',
    realMathEquation: '3² + 4² = 5²  (9 + 16 = 25)   |   12 ≡ 0 (mod 3)',
    interactions: [
      'Doubled to ±6 under Δ ×2, turning a mild card into a large swing.',
      'Counts +3 inside Σ (Sigma Sum) while held in hand.',
      'Pairs with Zero Power (x⁰ = 1) in Chaos (1 + 3 = 4) or sin/cos snapshots.',
    ],
    funFact:
      'Triangles, the simplest rigid polygons in geometry, require 3 vertices — and any integer whose digits sum to a multiple of 3 is itself divisible by 3.',
    samplePresets: [
      { label: '3', value: valFromInt(3) },
      { label: '-6 (try Δ×2)', value: valFromInt(-6) },
      { label: '21', value: valFromInt(21) },
      { label: '3 + π', value: addVal(valFromInt(3), valConst('pi')) },
    ],
  },
  {
    cardId: '5',
    category: 'Numbers & Constants',
    formula: 'x → x + 5 or x − 5 (becomes ±10 if Δ×2 curse is active)',
    gameEquation: '5 − 5 = 0 · On 10 with Δ×2 active: 10 − 2(5) = 0 (puts d/dx or exact finish in reach!)',
    realMathMeaning:
      'In base-10 arithmetic, 5 is half of the decimal base, so multiples of 5 always end in 0 or 5; it is also the fifth Fibonacci number and hypotenuse of the smallest integer right triangle.',
    realMathEquation: '√(3² + 4²) = 5   |   F₅ = F₃ + F₄ = 2 + 3 = 5',
    interactions: [
      'With Δ ×2, swings a target by ±10 in a single card play.',
      'Contributes 5 to Σ (Sigma Sum) while unplayed in hand.',
      'Great for nudging a foe just above the d/dx ≤ 10 threshold (e.g., 8 + 5 = 13).',
    ],
    funFact:
      '5 is a Fibonacci prime and the number of Platonic solids (tetrahedron, cube, octahedron, dodecahedron, icosahedron) in 3D geometry.',
    samplePresets: [
      { label: '5', value: valFromInt(5) },
      { label: '10 (try Δ×2)', value: valFromInt(10) },
      { label: '8', value: valFromInt(8) },
      { label: '-5', value: valFromInt(-5) },
    ],
  },
  {
    cardId: '8',
    category: 'Numbers & Constants',
    formula: 'x → x + 8 or x − 8 (becomes ±16 if Δ×2 curse is active)',
    gameEquation: '24 − 8 = 16 · With Δ×2 on 16: 16 − 2(8) = 0!',
    realMathMeaning:
      'In algebra, 8 is the third power of 2 (2³) and the sixth Fibonacci number; ratios of consecutive Fibonacci numbers like 8/5 = 1.6 approximate the golden ratio φ.',
    realMathEquation: '2³ = 8   |   F₆ = 3 + 5 = 8   |   8/5 = 1.6 ≈ φ',
    interactions: [
      'Biggest whole-number card in the deck; hits ±16 under Δ ×2 (instantly clearing standard 16 starts!).',
      'Adds +8 to Σ (Sigma Sum) while held in hand.',
      'Can push a target from 8 straight to 16 or drop 18 down to 10 (within d/dx range).',
    ],
    funFact:
      '8 = 2³ is the first non-trivial cube number after 1, and in computing 8 bits form a byte (256 distinct values).',
    samplePresets: [
      { label: '8', value: valFromInt(8) },
      { label: '16 (try Δ×2)', value: valFromInt(16) },
      { label: '18', value: valFromInt(18) },
      { label: '-8', value: valFromInt(-8) },
    ],
  },
  {
    cardId: 'r2',
    category: 'Numbers & Constants',
    formula: 'x ± √2 (doubled under Δ×2), × √2 (rationalizes √2!), or ÷ √2 (exact shrinkage ×0.707)',
    gameEquation: '14 ÷ √2 = 7√2 (≈ 9.90, enters d/dx!) · 8√2 × √2 = 16 · 8√2 ÷ √2 = 8',
    realMathMeaning:
      '√2 is the unique positive real number whose square equals 2, representing the exact diagonal length of a 1×1 unit square. Multiplying or dividing by √2 scales cleanly via rationalizing the denominator: 1/√2 = √2/2.',
    realMathEquation: '1² + 1² = c²  ⟹  c = √2 ≈ 1.41421   |   x / √2 = (x√2) / 2',
    interactions: [
      '÷ √2 shrinks any non-zero target by ~29% cleanly in exact form (14 → 7√2 ≈ 9.90, inside d/dx ≤ 10)!',
      '× √2 pushes foes out of d/dx range (8 → 8√2 ≈ 11.31) OR rationalizes existing √2 terms back to integers.',
      'Doubled to ±2√2 on +/− plays under Δ ×2 curse.',
    ],
    funFact:
      '√2 (Pythagoras’s constant) was the first number proven irrational around 500 BCE — legend says Hippasus was cast into the sea for revealing it could not be written as p/q.',
    samplePresets: [
      { label: '14 (try ÷√2)', value: valFromInt(14) },
      { label: '8√2 (try ×√2 / ÷√2)', value: scaleVal(valConst('r2'), 8, 1) },
      { label: '7 (try ÷√2)', value: valFromInt(7) },
      { label: '√2', value: valConst('r2') },
    ],
  },
  {
    cardId: 'e',
    category: 'Numbers & Constants',
    formula: 'x ± e (doubled under Δ×2), × e, eˣ (for integers 0 ≤ x ≤ 5), or ÷ e (when factorable)',
    gameEquation: '3 → e³ (≈ 20.09) · 5 × e = 5e (≈ 13.59) · 5e ÷ e = 5 · e⁰ = 1',
    realMathMeaning:
      'Euler’s number e (≈ 2.71828) is the natural base of continuous growth and decay. Exponentiating eˣ is the inverse of the natural logarithm ln(x), so ln(eᵏ) = k recovers k exactly.',
    realMathEquation: 'lim_{n→∞} (1 + 1/n)ⁿ = e ≈ 2.71828   |   ln(eᵏ) = k',
    interactions: [
      'eˣ blasts small integer foes (2 → e², 3 → e³ ≈ 20.09, 4 → e⁴ ≈ 54.60) OR converts 1 → e!',
      '× e scales any non-zero target by ≈ 2.718×; ÷ e cancels e factors cleanly (5e → 5).',
      'Pairs naturally with ln(eᵏ) = k and ∫ (+e) curses.',
    ],
    funFact:
      'Leonhard Euler began using the letter e around 1727 for the base of natural logarithms — the unique growth constant where d/dx(eˣ) = eˣ.',
    samplePresets: [
      { label: '3 (try eˣ)', value: valFromInt(3) },
      { label: '5e (try ÷e)', value: scaleVal(valConst('e'), 5, 1) },
      { label: '2 (try eˣ)', value: valFromInt(2) },
      { label: '16 + e', value: addVal(valFromInt(16), valConst('e')) },
    ],
  },
  {
    cardId: 'pi',
    category: 'Numbers & Constants',
    formula: 'x ± π (doubled under Δ×2), × π, × π/2, or ÷ π (when factorable)',
    gameEquation: '5 × π = 5π (≈ 15.71) · 3 × π/2 = (3/2)π (cos=0!) · 5π ÷ π = 5',
    realMathMeaning:
      'π (≈ 3.14159) is the ratio of any circle’s circumference to its diameter and measures 180° in radians. Multiples of π and odd multiples of π/2 are the exact zeros of sine and cosine.',
    realMathEquation: 'C = πd = 2πr   |   sin(kπ) = 0   |   cos((2k+1)π/2) = 0',
    interactions: [
      '× π sets up exact sin(kπ) = 0 wins OR scales foes by 3.14× (5 → 5π ≈ 15.71)!',
      '× π/2 turns odd integers into exact cos((2k+1)π/2) = 0 setups (3 → 3π/2)!',
      '÷ π cleanly cancels π factors when every term carries π (5π → 5).',
    ],
    funFact:
      'Archimedes bounded π between 223/71 and 22/7 using 96-sided polygons; William Jones introduced the symbol π in 1706 and Euler popularized it.',
    samplePresets: [
      { label: '3 (try ×π/2)', value: valFromInt(3) },
      { label: '5π (try ÷π)', value: scaleVal(valConst('pi'), 5, 1) },
      { label: '5 (try ×π)', value: valFromInt(5) },
      { label: '-π', value: scaleVal(valConst('pi'), -1, 1) },
    ],
  },

  // OPERATIONS
  {
    cardId: 'mul2',
    category: 'Operations',
    formula: 'x → 2x (blocked if target is 0; shatters lim Shield instead of doubling)',
    gameEquation: '14 × 2 = 28 · (3 + i) × 2 = 6 + 2i · With lim active: target stays unchanged & lim breaks!',
    realMathMeaning:
      'Scalar multiplication by 2 doubles a number’s signed magnitude (scaling vectors uniformly away from 0 by factor 2). Because 2 · 0 = 0, zero is the unique fixed point of doubling.',
    realMathEquation: 'f(x) = 2x  ⟹  f(7) = 14   |   2(3 + 4i) = 6 + 8i',
    interactions: [
      'Blocked by lim Shield: ×2 shatters lim and is consumed without doubling.',
      'Great attack card to push a leader away from 0 — unless they hold lim!',
      'Doubles irrational and imaginary terms proportionally (e.g., π → 2π).',
    ],
    funFact:
      'Repeatedly doubling by 2 is exponential growth: just 30 doublings of 1 reach 1,073,741,824 (over a billion)!',
    samplePresets: DEFAULT_INT_PRESETS,
  },
  {
    cardId: 'div2',
    category: 'Operations',
    formula: 'x → x ÷ 2 (decimals & fractions round to nearest integer)',
    gameEquation: '16 ÷ 2 = 8 · 15 ÷ 2 = 7.5 → rounds to 8 · −3 ÷ 2 = −1.5 → rounds to −2',
    realMathMeaning:
      'Dividing by 2 (multiplying by the reciprocal 1/2) bisects a quantity into two equal parts, cutting its distance from 0 in half while keeping its sign.',
    realMathEquation: 'f(x) = x / 2   |   15 / 2 = 7.5   |   (6 + 4i) / 2 = 3 + 2i',
    interactions: [
      'Cleanly shrinks big targets into d/dx range (|z| ≤ 10) or ∇ collapse range (|z| ≤ 5).',
      'Rounds odd/irrational halves to clean integers — erasing messy √2, e, π terms!',
      'Blocked on 0 because 0 ÷ 2 is still 0.',
    ],
    funFact:
      'Halving every step is Zeno’s paradox in reverse — in discrete integer arithmetic, rounding ensures every positive target shrinks to 1 or 0.',
    samplePresets: [
      { label: '16', value: valFromInt(16) },
      { label: '15', value: valFromInt(15) },
      { label: '10 + π', value: addVal(valFromInt(10), valConst('pi')) },
      { label: '6 + 4i', value: valFromComplexInt(6, 4) },
    ],
  },
  {
    cardId: 'sq',
    category: 'Operations',
    formula: 'x → x² (blocked on 0 or 1; shatters lim Shield without squaring)',
    gameEquation: '6² = 36 · (√2)² = 2 · i² = −1 · (1 + i)² = 2i',
    realMathMeaning:
      'Squaring multiplies a value by itself (x · x). For real numbers, squaring always gives a non-negative result (x² ≥ 0) and geometrically computes the area of an x × x square; for complex numbers it doubles the angle and squares the radius.',
    realMathEquation: '(−4)² = 16   |   (a + b)² = a² + 2ab + b²   |   (1 + i)² = 2i',
    interactions: [
      'Shatters an active lim Shield instead of squaring the target.',
      'Turns negative real numbers positive and converts √2 → 2 or i → −1.',
      'Devastating attack on opponents sitting around 4–8 (jumps to 16–64).',
    ],
    funFact:
      'The sum of the first n odd numbers is always n² — for example, 1 + 3 + 5 + 7 = 16 = 4².',
    samplePresets: [
      { label: '5', value: valFromInt(5) },
      { label: '-4', value: valFromInt(-4) },
      { label: '√2', value: valConst('r2') },
      { label: 'i', value: valConst('i') },
    ],
  },
  {
    cardId: 'sqrt',
    category: 'Operations',
    formula: 'x → √x (rounds non-exact roots to nearest integer; √−1 = i)',
    gameEquation: '√16 = 4 · √14 ≈ 3.74 → 4 · √(−1) = i · √(−9) = 3i',
    realMathMeaning:
      'The principal square root √x finds the non-negative number whose square equals x (the side length of a square with area x). Extending to negative reals introduces the imaginary unit i since (3i)² = −9.',
    realMathEquation: '√25 = 5  (5² = 25)   |   √(−9) = 3i  ((3i)² = −9)',
    interactions: [
      'Fastest way to shrink huge targets (e.g. 64 → 8, dropping inside d/dx ≤ 10).',
      'On negative numbers, creates pure imaginary results like √(−4) = 2i.',
      'Rounds decimals on non-squares, which can also strip irrationals.',
    ],
    funFact:
      'The radical symbol √ was introduced by Christoph Rudolff in 1525 and later extended with the top bar (vinculum) by René Descartes in 1637.',
    samplePresets: [
      { label: '16', value: valFromInt(16) },
      { label: '14', value: valFromInt(14) },
      { label: '-1', value: valFromInt(-1) },
      { label: '3 + 4i', value: valFromComplexInt(3, 4) },
    ],
  },
  {
    cardId: 'cube',
    category: 'Operations',
    formula: 'x → x³ (blocked on 0, 1, −1; shatters lim Shield without cubing)',
    gameEquation: '3³ = 27 · (−2)³ = −8 · i³ = −i',
    realMathMeaning:
      'Cubing multiplies a number by itself three times (x · x · x), representing the volume of a cube with edge x. Because 3 is odd, f(x) = x³ is an odd function that preserves negative signs: (−x)³ = −(x³).',
    realMathEquation: '(−3)³ = (−3)(−3)(−3) = −27   |   i³ = i² · i = −i',
    interactions: [
      'Preserves negative signs (unlike x²!): (−3)³ = −27.',
      'Shatters an active lim Shield cleanly without changing the target.',
      'Also turns i → −i since i³ = i² · i = −i.',
    ],
    funFact:
      '1729 is famous as the Hardy–Ramanujan taxicab number: the smallest integer expressible as the sum of two positive cubes in two ways (1³+12³ = 9³+10³).',
    samplePresets: [
      { label: '3', value: valFromInt(3) },
      { label: '-2', value: valFromInt(-2) },
      { label: 'i', value: valConst('i') },
      { label: '√2', value: valConst('r2') },
    ],
  },
  {
    cardId: 'cbrt',
    category: 'Operations',
    formula: 'x → ∛x (rounded cube root; works on both negatives and complex numbers)',
    gameEquation: '∛27 = 3 · ∛(−8) = −2 · ∛20 ≈ 2.71 → 3',
    realMathMeaning:
      'The real cube root ∛x finds the unique real number y such that y³ = x (the edge length of a cube with volume x). Unlike square roots, every real number — positive, zero, or negative — has a real cube root.',
    realMathEquation: '∛64 = 4  (4³ = 64)   |   ∛(−27) = −3  ((−3)³ = −27)',
    interactions: [
      'Unlike √, ∛x keeps real negative inputs real (∛−27 = −3 instead of imaginary).',
      'Crushes giant Overdrive/Chaos targets (64 → 4, straight into ∇ or d/dx range!).',
      'Blocked on 0, 1, and −1 since cube root leaves them unchanged.',
    ],
    funFact:
      'Doubling the cube (constructing ∛2 with straightedge and compass) was one of the three classical impossible geometry problems of antiquity.',
    samplePresets: [
      { label: '27', value: valFromInt(27) },
      { label: '-8', value: valFromInt(-8) },
      { label: '20', value: valFromInt(20) },
      { label: '64', value: valFromInt(64) },
    ],
  },
  {
    cardId: 'fact',
    category: 'Operations',
    formula: 'x → n! = 1 · 2 · … · n (requires real integer 0 ≤ n ≤ 12; 0! = 1)',
    gameEquation: '0! = 1 · 3! = 6 · 4! = 24 · 5! = 120 · 6! = 720',
    realMathMeaning:
      'In combinatorics, n! (n factorial) multiplies all positive integers from 1 up to n, counting how many distinct ways n different objects can be arranged in order (permutations). By empty-product convention, 0! = 1.',
    realMathEquation: 'n! = n · (n − 1)!   |   5! = 5 × 4 × 3 × 2 × 1 = 120   |   0! = 1',
    interactions: [
      'Blocked on negatives, fractions, irrationals, i, and integers > 12 (or 1, 2 where n! = n).',
      'Turns 0 → 1 as a risky/clever move, or explodes an opponent’s 5 straight to 120!',
      'Great synergy when an opponent drops to 4 or 5 — launch them to 24 or 120!',
    ],
    funFact:
      'Christian Kramp introduced the exclamation mark notation n! in 1808, and 0! = 1 by convention as the empty product (there is 1 way to arrange 0 objects).',
    samplePresets: [
      { label: '0', value: valFromInt(0) },
      { label: '3', value: valFromInt(3) },
      { label: '4', value: valFromInt(4) },
      { label: '5', value: valFromInt(5) },
    ],
  },
  {
    cardId: 'abs',
    category: 'Operations',
    formula: 'x → |x| (flips negative real numbers positive; collapses a+bi to real |a+bi|)',
    gameEquation: '|−14| = 14 · |3 + 4i| = √(3² + 4²) = 5 · |−π| = π',
    realMathMeaning:
      'Absolute value (and complex modulus) measures a number’s Euclidean distance from zero without direction, so it is always ≥ 0. On the complex plane, |a + bi| gives the hypotenuse length from (0, 0) to (a, b).',
    realMathEquation: '|−7| = 7   |   |a + bi| = √(a² + b²)  ⟹  |3 + 4i| = √(9 + 16) = 5',
    interactions: [
      'Essential counter against i plays: turns complex targets back into real numbers!',
      'Blocked when a target is already real and ≥ 0.',
      'Can turn 3 + 4i → 5, putting your target immediately inside ∇ (|z|≤5) or d/dx (|z|≤10)!',
    ],
    funFact:
      'Karl Weierstrass introduced the vertical bar notation |x| in 1841, and in complex geometry |a + bi| equals the Euclidean distance from the origin.',
    samplePresets: [
      { label: '-14', value: valFromInt(-14) },
      { label: '3 + 4i', value: valFromComplexInt(3, 4) },
      { label: '-π', value: scaleVal(valConst('pi'), -1, 1) },
      { label: '-5', value: valFromInt(-5) },
    ],
  },
  {
    cardId: 'exp2',
    category: 'Operations',
    formula: 'x → 2ˣ (requires real integer −12 ≤ n ≤ 29)',
    gameEquation: '2⁰ = 1 · 2³ = 8 · 2⁴ = 16 · 2⁻² = 1/4',
    realMathMeaning:
      'The exponential function f(x) = 2ˣ uses base 2 raised to exponent x: each +1 step in x doubles the output, each −1 step halves it, and 2⁰ = 1 because dividing equal powers yields 2ⁿ / 2ⁿ = 1.',
    realMathEquation: '2⁵ = 32   |   2⁰ = 1   |   2⁻³ = 1/2³ = 1/8',
    interactions: [
      'Blocked on non-integers, irrationals, or complex numbers with i.',
      'Aggressive weapon: turns a foe at 6 into 64, or 8 into 256!',
      'Can rescue a negative integer like −2 into 1/4, which Floor ⌊1/4⌋ then drops to 0!',
    ],
    funFact:
      'Powers of 2 govern binary computing and wheat-and-chessboard problems: 2⁰ + 2¹ + … + 2⁶³ = 2⁶⁴ − 1 ≈ 1.84 × 10¹⁹.',
    samplePresets: [
      { label: '0', value: valFromInt(0) },
      { label: '4', value: valFromInt(4) },
      { label: '6', value: valFromInt(6) },
      { label: '-2', value: valFromInt(-2) },
    ],
  },
  {
    cardId: 'floor',
    category: 'Operations',
    formula: 'x → ⌊x⌋ (greatest integer ≤ x; blocked on integers & complex i)',
    gameEquation: '⌊π⌋ = 3 · ⌊18 + e⌋ = 20 · ⌊−1.2⌋ = −2 · ⌊0.5⌋ = 0!',
    realMathMeaning:
      'The floor function ⌊x⌋ maps any real number down (to the left on the number line) to the largest integer less than or equal to x — for negative non-integers it rounds away from zero.',
    realMathEquation: '⌊3.9⌋ = 3   |   ⌊π⌋ = 3   |   ⌊−2.1⌋ = −3  (since −3 ≤ −2.1 < −2)',
    interactions: [
      'Strips √2, e, and π all in one move without needing d/dx.',
      'On positive fractions between 0 and 1 (like 1/2), ⌊x⌋ drops straight to 0!',
      'Remember negative rounding goes DOWN: ⌊−0.3⌋ = −1, not 0.',
    ],
    funFact:
      'Kenneth Iverson introduced the crisp ⌊x⌋ floor and ⌈x⌉ ceiling brackets in 1962 for the APL programming language.',
    samplePresets: [
      { label: 'π', value: valConst('pi') },
      { label: '16 + e', value: addVal(valFromInt(16), valConst('e')) },
      { label: '-e', value: scaleVal(valConst('e'), -1, 1) },
      { label: '√2 - 1', value: addVal(valConst('r2'), valFromInt(-1)) },
    ],
  },

  // FUNCTIONS
  {
    cardId: 'ln',
    category: 'Functions',
    formula: 'ln(1) = 0, ln(eᵏ) = k; else ⌊ln(x)⌋ (min 1) for x > 1, ⌈ln(x)⌉ (max −1) for 0 < x < 1',
    gameEquation: 'ln(1) = 0 · ln(e²) = 2 · ln(24) → ⌊3.178⌋ = 3 · ln(1/4) → ⌈−1.386⌉ = −1',
    realMathMeaning:
      'The natural logarithm ln(x) is the inverse of the exponential function eʸ: it asks “to what power must Euler’s number e be raised to get x?” Over the real numbers, ln(x) is only defined for strictly positive x > 0.',
    realMathEquation: 'ln(x) = y ⟺ eʸ = x   |   ln(1) = 0  (e⁰ = 1)   |   ln(e³) = 3',
    interactions: [
      'Requires strictly positive real x > 0 (blocked on ≤ 0 and imaginary i).',
      'Instant win combo: Zero Power (0 → 1) + ln(1) = 0!',
      'Natural counter to Euler’s e or large positives like 64 (drops straight to 4).',
    ],
    funFact:
      'John Napier published logarithms in 1614 to turn slow multiplications into simple additions; Laplace said logarithms "doubled the life of the astronomer."',
    samplePresets: [
      { label: '1', value: valFromInt(1) },
      { label: 'e', value: valConst('e') },
      { label: '24', value: valFromInt(24) },
      { label: '64', value: valFromInt(64) },
    ],
  },
  {
    cardId: 'sin',
    category: 'Functions',
    formula: 'sin(kπ) = 0, sin(0) = 0; non-zero decimals round to +1 or −1 (+3 in Chaos Mode)',
    gameEquation: 'sin(π) = 0 · sin(2π) = 0 · sin(16) ≈ −0.288 → −1 (Chaos: −1 + 3 = 2)',
    realMathMeaning:
      'On the unit circle, sin(θ) returns the vertical y-coordinate of a point rotated by angle θ radians, oscillating periodically between −1 and +1 every 2π radians and crossing 0 at every integer multiple of π.',
    realMathEquation: 'sin(0) = 0   |   sin(π/6) = 1/2   |   sin(π/2) = 1   |   sin(π) = 0',
    interactions: [
      'Hits exact 0 on any integer multiple of π (like π, 2π, −π).',
      'In Chaos Mode, adds +3 to output: sin(x)+3, so sin(π) becomes +3 instead of 0!',
      'Blocked on targets containing imaginary unit i.',
    ],
    funFact:
      'The word "sine" comes from a Latin mistranslation of the Arabic "jiba" (borrowed from Sanskrit "jya", meaning bowstring/chord) as "jaib" (bay/fold, "sinus").',
    samplePresets: [
      { label: 'π', value: valConst('pi') },
      { label: '2π', value: scaleVal(valConst('pi'), 2, 1) },
      { label: '16', value: valFromInt(16) },
      { label: '2', value: valFromInt(2) },
    ],
  },
  {
    cardId: 'cos',
    category: 'Functions',
    formula: 'cos((2k+1)π/2) = 0; non-zero decimals round to +1 or −1 (+3 in Chaos Mode)',
    gameEquation: 'cos(0) = 1 · cos(π/2) = 0 · cos(π) = −1 (Chaos: −1 + 3 = 2)',
    realMathMeaning:
      'On the unit circle, cos(θ) returns the horizontal x-coordinate at angle θ radians, always satisfying sin²(θ) + cos²(θ) = 1. It equals 1 at 0, drops to 0 at π/2, and reaches −1 at π.',
    realMathEquation: 'cos(0) = 1   |   cos(π/3) = 1/2   |   cos(π/2) = 0   |   cos(π) = −1',
    interactions: [
      'Collapses huge real targets straight down into {−1, 0, +1} in Standard.',
      'In Chaos Mode, adds +3: cos(x)+3, making it safe from accidental 0s on foes.',
      'Blocked on complex numbers with i.',
    ],
    funFact:
      'Cosine is short for "complementi sinus" — the sine of the complementary angle: cos(θ) = sin(π/2 − θ).',
    samplePresets: [
      { label: 'π', value: valConst('pi') },
      { label: '20', value: valFromInt(20) },
      { label: '0', value: valFromInt(0) },
      { label: '5', value: valFromInt(5) },
    ],
  },

  // CALCULUS & COMPLEX
  {
    cardId: 'integ',
    category: 'Calculus & Complex',
    formula: 'x → x + e and applies ∫ Curse (blocks d/dx finish until d/dx lifts ∫)',
    gameEquation: '8 → ∫ → 8 + e (≈ 10.7183) with ∫ Curse active',
    realMathMeaning:
      'Integration accumulates continuous change (the signed area under a curve). Because infinitely many antiderivatives share the same derivative (constants vanish when differentiating), an indefinite integral always adds an arbitrary constant +C; a definite integral evaluates net area between two bounds.',
    realMathEquation: '∫ 3x² dx = x³ + C   |   ∫₀² 2x dx = [x²]₀² = 4 − 0 = 4',
    interactions: [
      'Uses Euler’s +e instead of an unnumbered +C constant of integration.',
      'While ∫ Curse is active, playing d/dx CANNOT instant-zero — instead d/dx lifts ∫ and strips irrationals.',
      'Purged cleanly alongside other effects by ∇ (Nabla) or Amnesty (☮).',
    ],
    funFact:
      'Gottfried Wilhelm Leibniz invented the elongated S symbol ∫ in 1675 to stand for "summa" (Latin for sum) of infinitesimal slices.',
    samplePresets: [
      { label: '8', value: valFromInt(8) },
      { label: '16', value: valFromInt(16) },
      { label: '5', value: valFromInt(5) },
      { label: '2 + π', value: addVal(valFromInt(2), valConst('pi')) },
    ],
  },
  {
    cardId: 'deriv',
    category: 'Calculus & Complex',
    formula: 'If ∫ active: lifts ∫ & strips √2, e, π; else turns target to 0 ONLY when |z| ≤ 10 (≤ 6 in Blitz)',
    gameEquation: '9 → d/dx → 0 (|9| ≤ 10) · With ∫ on 9 + e: d/dx lifts ∫ → 9 (does NOT zero yet!)',
    realMathMeaning:
      'Differentiation (d/dx) measures a function’s instantaneous rate of change — the slope of its tangent line at a point. In real calculus, the derivative of any constant number is 0 because a constant never changes, and differentiation is the inverse operation of integration (Fundamental Theorem of Calculus).',
    realMathEquation: 'd/dx (x³ + 5) = 3x²   |   d/dx (9) = 0   |   d/dx ∫ f(t) dt = f(x)',
    interactions: [
      'Fundamental Theorem of Calculus: d/dx cancels ∫ at ANY distance and removes √2, e, π.',
      'Blocked when |z| > 10 (or > 6 in Delta Blitz) unless lifting an ∫ curse.',
      'Does NOT check lim — d/dx bypasses lim Shield directly!',
    ],
    funFact:
      'The derivative of any constant is 0 because a constant never changes; Newton called derivatives "fluxions," while Leibniz coined the d/dx notation.',
    samplePresets: [
      { label: '9', value: valFromInt(9) },
      { label: '10', value: valFromInt(10) },
      { label: '14 (too far!)', value: valFromInt(14) },
      { label: '6 + 8i (|z|=10)', value: valFromComplexInt(6, 8) },
    ],
  },
  {
    cardId: 'lim',
    category: 'Calculus & Complex',
    formula: 'Nudges real part 1 unit toward 0 and grants lim Shield (blocks ×2, x², x³, ×3)',
    gameEquation: '16 → lim → 15 + lim Shield · Opponent plays ×2 → lim Shield shatters, target stays 15!',
    realMathMeaning:
      'A limit describes the value a function f(x) approaches as its input gets arbitrarily close to some point a (or infinity), even if f(a) itself has a hole or cannot be plugged in directly.',
    realMathEquation: 'lim_{x→2} (x² − 4) / (x − 2) = lim_{x→2} (x + 2) = 4',
    interactions: [
      'Absorbs ONE ×2, x², x³, or ×3 attack, destroying the played card with no change to your target.',
      'Cannot be stacked if lim Shield is already active on that target.',
      'Removed simultaneously if hit by ∇ (Nabla Purge) or Amnesty (☮).',
    ],
    funFact:
      'Augustin-Louis Cauchy and Karl Weierstrass gave limits their rigorous ε–δ definition in the 1800s, turning calculus from intuition into airtight algebra.',
    samplePresets: [
      { label: '16', value: valFromInt(16) },
      { label: '-7', value: valFromInt(-7) },
      { label: '1', value: valFromInt(1) },
      { label: '10 + π', value: addVal(valFromInt(10), valConst('pi')) },
    ],
  },
  {
    cardId: 'nabla',
    category: 'Calculus & Complex',
    formula: 'Purges ∫, lim, Δ & halves (÷2); if clean and |z| ≤ 5, collapses directly to 0!',
    gameEquation: 'With ∫/lim/Δ on 10: ∇ purges effects → 5 · Clean 5: ∇ → 0! · Clean 18: ∇ → 9',
    realMathMeaning:
      'In multivariable calculus, the del / nabla operator (∇) packs all partial derivatives of a scalar field into one gradient vector pointing in the direction of steepest ascent; where the gradient vanishes (∇f = 0), you have reached a critical point.',
    realMathEquation: '∇f(x, y) = (∂f/∂x, ∂f/∂y)  ⟹  ∇(x² + 3y²) = (2x, 6y)',
    interactions: [
      'Strips EVERY active status (∫, lim, Δ×2) in one sweep before halving.',
      'Two-step kill or instant finish: if NO curses/shields are active and |z| ≤ 5, ∇ snaps straight to 0.',
      'Halving rounds odd halves and erases irrationals just like ÷2.',
    ],
    funFact:
      'William Rowan Hamilton and Peter Guthrie Tait popularized ∇, named "nabla" after the Greek word for an ancient Phoenician harp shaped like an upside-down triangle.',
    samplePresets: [
      { label: '5 (clean → 0!)', value: valFromInt(5) },
      { label: '10 (with ∫/lim)', value: valFromInt(10) },
      { label: '18', value: valFromInt(18) },
      { label: '3 + 4i (|z|=5)', value: valFromComplexInt(3, 4) },
    ],
  },
  {
    cardId: 'i',
    category: 'Calculus & Complex',
    formula: 'Plays +i, −i, ×i (90°), ×(−i) (−90°), ×2i (Surge), ×i² (−z), or Re(z) (drop imaginary part when real part exists)',
    gameEquation: '8 × 2i = 16i · (6 + 4i) → Re(z) = 6 · (3 + 4i) × i = −4 + 3i · 8i × (−i) = 8',
    realMathMeaning:
      'The imaginary unit i extends the real number line into a 2D complex plane via i² = −1. Multiplying by i rotates counter-clockwise 90°, ×2i scales and rotates, and Re(a + bi) = a = (z + z̄)/2 projects back to the real axis.',
    realMathEquation: 'i² = −1   |   (a + bi) · 2i = −2b + 2ai   |   Re(a + bi) = a',
    interactions: [
      '× 2i Surge doubles a foe’s distance AND locks them onto the imaginary axis (blocking ln, sin, cos, ⌊x⌋, x!, 2ˣ)!',
      'Re(z) cleanses mixed complex targets like 6 + 4i → 6 (blocked on pure imaginary like 8i so use ×i or ×(−i) instead).',
      '× i² (−z) flips −5 → 5 to unlock x! or ln, while ×i / ×(−i) rotates pure imaginary bi back to real.',
    ],
    funFact:
      'Gerolamo Cardano encountered √(−1) in 1545 solving cubics, Descartes mockingly called it "imaginary," and Euler named it i in 1777.',
    samplePresets: [
      { label: '8 (try ×2i)', value: valFromInt(8) },
      { label: '6 + 4i (try Re(z))', value: valFromComplexInt(6, 4) },
      { label: '8i (try ×i / ×-i)', value: scaleVal(valConst('i'), 8, 1) },
      { label: '-5 (try ×i²)', value: valFromInt(-5) },
    ],
  },

  // SPECIALS
  {
    cardId: 'zero',
    category: 'Specials',
    formula: 'x → x⁰ = 1 (blocked on 0 or 1; in Chaos Mode computes x⁰ + 3 = 4)',
    gameEquation: '24 → x⁰ = 1 (Chaos: x⁰ + 3 = 4) · Combo: 1 − 1 = 0 or ln(1) = 0!',
    realMathMeaning:
      'For any non-zero number a, the zero exponent rule states a⁰ = 1. Dividing any power by itself subtracts exponents to zero while giving a quotient of 1; 0⁰ is left indeterminate in analysis.',
    realMathEquation: 'aⁿ / aⁿ = aⁿ⁻ⁿ = a⁰ = 1  (a ≠ 0)   |   7⁰ = 1   |   (−5)⁰ = 1',
    interactions: [
      'Resets an opponent’s hard-won low number like −3 back to 1 (or 4 in Chaos), OR saves yourself from 64!',
      'Blocked on 0 (0⁰ is indeterminate) and on 1 in Standard mode.',
      'Combos instantly with d/dx (since 1 ≤ 10), ∇ (since 1 ≤ 5), −1, or ln(1) = 0.',
    ],
    funFact:
      'Indian astronomer Brahmagupta wrote the earliest rules for computing with zero (śūnya) in 628 CE; x⁰ = 1 preserves the law xᵃ / xᵃ = x⁰ = 1.',
    samplePresets: [
      { label: '24', value: valFromInt(24) },
      { label: '64', value: valFromInt(64) },
      { label: '-3', value: valFromInt(-3) },
      { label: '3 + 4i', value: valFromComplexInt(3, 4) },
    ],
  },
  {
    cardId: 'sigma',
    category: 'Specials',
    formula: 'x → x ± Σ (sum of all whole-number cards 1, 2, 3, 5, 8 remaining in your hand)',
    gameEquation: 'Hand holds {2, 5, 8} → Σ = 15 → Play ±15 on any target!',
    realMathMeaning:
      'Uppercase sigma (Σ) is summation notation: it adds together an indexed sequence of terms from a starting index to an upper bound, compactly representing long additions.',
    realMathEquation: '∑_{k=1}^{4} k² = 1² + 2² + 3² + 4² = 1 + 4 + 9 + 16 = 30',
    interactions: [
      'Blocked if you have zero whole-number cards (1, 2, 3, 5, 8) left in hand.',
      'Does NOT trigger Δ ×2 (only direct Number/Constant cards trigger Δ ×2).',
      'Zeroing a target with Σ earns +1 Bonus Point in Best of 3 duels!',
    ],
    funFact:
      'Euler introduced the uppercase Greek letter Σ (sigma, for "summa") in 1755 as compact notation for adding a series of terms.',
    samplePresets: [
      { label: '15', value: valFromInt(15) },
      { label: '8', value: valFromInt(8) },
      { label: '-15', value: valFromInt(-15) },
      { label: '20', value: valFromInt(20) },
    ],
  },
  {
    cardId: 'delta',
    category: 'Specials',
    formula: 'x → x + 2 or x − 2 AND applies Δ ×2 Curse (doubles the next Number/Constant card)',
    gameEquation: '10 → Δ(−2) → 8 with Δ×2 · Next play of 8 (−) becomes −16 → 8 − 16 = −8',
    realMathMeaning:
      'Uppercase delta (Δ) represents a finite difference — the exact change between two values, Δx = x₂ − x₁. Shrinking Δx toward zero turns finite differences into the calculus derivative dx.',
    realMathEquation: 'Δy = f(x + Δx) − f(x)  ⟹  for f(x)=x², f(5)−f(3) = 25 − 9 = 16',
    interactions: [
      'Affects the VERY NEXT Number or Constant card (1–8, √2, e, π) played on that target, then clears.',
      'Works both offensively (trap a foe with Δ×2) and defensively (set up your own 8 to strike for −16!).',
      'Purged by ∇ (Nabla) or Amnesty (☮).',
    ],
    funFact:
      'Uppercase Δ (delta) stands for finite difference or change (Δy/Δx), bridging discrete steps to continuous calculus.',
    samplePresets: [
      { label: '18', value: valFromInt(18) },
      { label: '10', value: valFromInt(10) },
      { label: '2', value: valFromInt(2) },
      { label: '-4', value: valFromInt(-4) },
    ],
  },
  {
    cardId: 'block',
    category: 'Specials',
    formula: 'Nullifies a targeted opponent’s next turn (cannot target self or already-blocked foes)',
    gameEquation: 'Play ∅ on Rival → Rival’s next turn is skipped automatically',
    realMathMeaning:
      'In set theory, ∅ is the empty set — the unique set containing zero elements (cardinality |∅| = 0). Intersecting two disjoint sets with nothing in common produces ∅, and ∅ is a subset of every set.',
    realMathEquation: '{2, 4, 6} ∩ {1, 3, 5} = ∅   |   |∅| = 0   |   A ∪ ∅ = A',
    interactions: [
      'Blocked during a 2-player Last Chance Turn so the second player always gets their fair final shot.',
      'Does not change the target number directly — buys tempo while you race to 0.',
      'Cleared by Amnesty (☮) in Chaos Mode.',
    ],
    funFact:
      'The symbol ∅ for the empty set (no elements) was introduced by the Bourbaki mathematics group (André Weil) in 1939, inspired by the Norwegian letter Ø.',
    samplePresets: DEFAULT_INT_PRESETS,
  },
  {
    cardId: 'cap2',
    category: 'Specials',
    formula: 'Seals an opponent’s random cards down to 2 active cards until they finish their next turn',
    gameEquation: 'Opponent holds 5 cards → Play ⊂ → 2 active cards + 3 sealed cards restored after their turn',
    realMathMeaning:
      'In set theory, A ⊂ B means A is a proper subset of B: every element inside A also belongs to B, while B still contains strictly more elements outside A (so |A| < |B|).',
    realMathEquation: '{2, 5} ⊂ {1, 2, 5, 8, π}   |   |{2, 5}| = 2 < 5',
    interactions: [
      'Requires target opponent to currently hold more than 2 cards.',
      'Restored cards still respect the 6-card active hand limit (or trigger Chaos overflow in Chaos Mode).',
      'In Chaos Mode, Amnesty (☮) immediately unseals all capped hands.',
    ],
    funFact:
      'The subset symbol ⊂ was popularized by Ernst Schröder and Giuseppe Peano in the 1890s to show every element of A is also contained in B.',
    samplePresets: DEFAULT_INT_PRESETS,
  },
  {
    cardId: 'swap',
    category: 'Specials',
    formula: 'Swaps Target Numbers and active ∫/lim/Δ effects with an opponent (AND swaps hands in Chaos Mode!)',
    gameEquation: 'You: 24 + ∫, Rival: 3 → Play ⇄ → You: 3, Rival: 24 + ∫!',
    realMathMeaning:
      'In algebra and group theory, swapping two elements is a transposition — a bijection that exchanges two coordinates (a, b) ↦ (b, a). Applying the same swap twice returns every element to its original place (an involution, τ² = I).',
    realMathEquation: 'τ(a, b) = (b, a)  ⟹  τ(24, 3) = (3, 24)  and  τ(τ(24, 3)) = (24, 3)',
    interactions: [
      'Transfers active ∫, lim, and Δ×2 statuses along with the swapped numbers!',
      'In Chaos Mode, ⇄ ALSO swaps your entire hand (and sealed cards) with that opponent.',
      'Great comeback play when an opponent is sitting near 0 while you are stranded far away.',
    ],
    funFact:
      'In algebra, swapping two variables corresponds to a transposition — a 2-cycle permutation whose inverse is itself.',
    samplePresets: DEFAULT_INT_PRESETS,
  },

  // CHAOS EXCLUSIVES (Game-only Chaos mechanics — no forced real-math equations)
  {
    cardId: 'die',
    category: 'Chaos',
    formula: 'Target becomes a random non-zero integer from ±1 to ±15',
    gameEquation: '34 → ⚅ → −7 (random non-zero in [−15, +15])',
    interactions: [
      'Never rolls 0 directly, but rolling inside |z| ≤ 10 sets up d/dx or ∇!',
      'Exclusive to Chaos Mode.',
      'Preserves existing ∫, lim, and Δ status effects on the target.',
    ],
    funFact:
      'Opposite faces on a standard 6-sided die always sum to 7 — and probability theory was born from Pascal & Fermat analyzing dice games in 1654.',
    samplePresets: [
      { label: '34', value: valFromInt(34) },
      { label: '5', value: valFromInt(5) },
    ],
  },
  {
    cardId: 'bomb',
    category: 'Chaos',
    formula: 'Opponent only: pushes target +3 away from 0 AND forces 2 random card discards',
    gameEquation: 'Foe at 6 (4 cards) → ✹ → 9 (2 cards left) · Never drops a foe below 1 card',
    interactions: [
      'Can only target opponents (blocked on Self).',
      'Pushes positive numbers +3 and negative numbers −3 away from zero.',
      'Never leaves the opponent with 0 cards (max discards = hand.length − 1).',
    ],
    funFact:
      'Signed radial drift (x + 3·sgn(x)) always strictly increases Euclidean distance |x| by +3 units.',
    samplePresets: [
      { label: '12', value: valFromInt(12) },
      { label: '-8', value: valFromInt(-8) },
    ],
  },
  {
    cardId: 'thief',
    category: 'Chaos',
    formula: 'Opponent with 2+ cards: steals 1 random card into your hand',
    gameEquation: 'Foe has 4 cards, You have 3 → Play ☞ → Foe drops to 3, You hold 4',
    interactions: [
      'Blocked on Self or opponents holding fewer than 2 cards.',
      'Stealing a card when you already hold 6 cards (after discarding ☞) brings you to 6 (or triggers Chaos 6-card overflow if somehow above 6).',
      'Target number does not change — pure card-advantage swing.',
    ],
    funFact:
      'Zero-sum resource transfer leaves the total number of active cards across both players unchanged (+1 − 1 = 0).',
    samplePresets: DEFAULT_INT_PRESETS,
  },
  {
    cardId: 'plague',
    category: 'Chaos',
    formula: 'Opponent only: inflicts BOTH ∫ (+e) and Δ ×2 curses simultaneously',
    gameEquation: 'Foe at 14 → ☣ → 14 + e with BOTH ∫ Curse and Δ×2 Curse active!',
    interactions: [
      'Blocked if opponent already has both ∫ and Δ active.',
      'Doubles down: d/dx cannot zero them until ∫ is lifted, AND their next Number card hits twice as hard.',
      'Both curses can be wiped at once by ∇ (Nabla) or Amnesty (☮).',
    ],
    funFact:
      'Compounding two constraints at once mimics coupled differential equations where variables reinforce one another.',
    samplePresets: [
      { label: '14', value: valFromInt(14) },
      { label: '28', value: valFromInt(28) },
    ],
  },
  {
    cardId: 'triple',
    category: 'Chaos',
    formula: 'x → 3x (appears in Chaos & Chain Rule 2×; shatters lim Shield instead of tripling)',
    gameEquation: '11 × 3 = 33 · With lim Shield: target stays 11 and lim shatters!',
    interactions: [
      'Blocked on 0 (0 × 3 = 0).',
      'Shatters an active lim Shield without multiplying the target.',
      'Available in both Chaos Theorem and Chain Rule (2×) Overdrive decks.',
    ],
    funFact:
      'An integer is divisible by 3 if and only if the sum of its base-10 digits is divisible by 3 — because 10 ≡ 1 (mod 3).',
    samplePresets: [
      { label: '11', value: valFromInt(11) },
      { label: '-6', value: valFromInt(-6) },
    ],
  },
  {
    cardId: 'storm',
    category: 'Chaos',
    formula: 'Queues an immediate random Chaos World Event right after your turn ends',
    gameEquation: 'Play ↯ → Triggers Tremor, Cyclone, Curse Rain, Amnesty, Event Horizon, Famine, Windfall, or Chaos Draw',
    interactions: [
      'Can trigger any of the 8 Chaos World Events immediately without waiting for the 4-turn countdown.',
      'Can turn the entire table upside down with Cyclone (rotate hands) or Event Horizon (halve all).',
      'Exclusive to Chaos Mode.',
    ],
    funFact:
      'Edward Lorenz’s 1963 chaos equations showed how tiny changes in initial conditions amplify into unpredictable weather storms — the Butterfly Effect.',
    samplePresets: DEFAULT_INT_PRESETS,
  },
  {
    cardId: 'pact',
    category: 'Chaos',
    formula: 'Self only (3+ cards): halves your Target Number (÷2 rounded) at the cost of 2 random cards',
    gameEquation: 'Self at 22 (4 cards) → ☠ → Target 11 (1 card left after playing ☠ & sacrificing 2)',
    interactions: [
      'Requires targeting Self and holding at least 3 cards before playing.',
      'If sacrificing leaves you with 0 cards (and not at 0), the Empty-Hand Rule immediately draws 3 cards & skips your next turn.',
      'Halving rounds decimals cleanly.',
    ],
    funFact:
      'In game theory, costly signaling or sacrificial gambits trade future hand flexibility for immediate positional gain.',
    samplePresets: [
      { label: '22', value: valFromInt(22) },
      { label: '11', value: valFromInt(11) },
    ],
  },
  {
    cardId: 'hole',
    category: 'Chaos',
    formula: 'Triggers Event Horizon: EVERY active player’s Target Number is halved (rounded)',
    gameEquation: 'Players at [36, 21, 14] → ⊙ → [18, 11, 7] simultaneously!',
    interactions: [
      'Available in both Chaos Theorem and Chain Rule (2×) Overdrive.',
      'Never drops any player straight to 0 on its own (if ÷2 would round to 0, keeps original value).',
      'Affects all unfinished players equally across the whole table.',
    ],
    funFact:
      'In general relativity, the Schwarzschild radius defines the black hole event horizon — a boundary proportional to mass beyond which escape velocity exceeds c.',
    samplePresets: [
      { label: '36', value: valFromInt(36) },
      { label: '21', value: valFromInt(21) },
    ],
  },
  {
    cardId: 'double',
    category: 'Chaos',
    formula: 'Self only: grants +1 extra card play on your very next turn',
    gameEquation: 'Play ⏩ → Next turn you get 2 card plays (or 3 plays in Chain Rule 2×!)',
    interactions: [
      'Available in both Chaos Theorem and Chain Rule (2×) Overdrive.',
      'Enables explosive 2-card finishers like 0 → ln(1)=0 or d/dx (lift ∫) → d/dx (zero)!',
      'Cannot stack if Double Turn is already queued.',
    ],
    funFact:
      'Function composition (g ∘ f)(x) = g(f(x)) applies two operations in sequence — often producing results neither card could achieve alone.',
    samplePresets: DEFAULT_INT_PRESETS,
  },
  {
    cardId: 'morph',
    category: 'Chaos',
    formula: 'Replaces every card in the target player’s hand with freshly drawn cards',
    gameEquation: 'Target has 4 stuck cards → Play ❖ → Discards all 4 and draws 4 new cards',
    interactions: [
      'Can target Self (to mulligan a bricked hand) OR an opponent (to disrupt a setup like Σ or finisher!).',
      'Recycles from discard pile automatically if the draw pile runs low.',
      'Exclusive to Chaos Mode.',
    ],
    funFact:
      'In combinatorics, sampling without replacement shuffles a finite deck uniformly across all n! permutations.',
    samplePresets: DEFAULT_INT_PRESETS,
  },
  {
    cardId: 'nuke',
    category: 'Chaos',
    formula: 'Reduces EVERY active player’s hand (and sealed cards) down to 1 random card',
    gameEquation: 'All players [5, 6, 4 cards] → ☢ → Everyone drops to 1 card!',
    interactions: [
      'Wipes ⊂ sealed cards into the discard pile too, clearing Subset Caps.',
      'Players reduced to 0 cards (if the caster had 1 card total) trigger Empty-Hand refill (draw 3 & skip) at end of turn.',
      'Resets huge Chaos hands before the 6-card overflow limit can explode.',
    ],
    funFact:
      'Exponential decay and truncation both reset long-running state chains back toward minimal entropy.',
    samplePresets: DEFAULT_INT_PRESETS,
  },
];

export const CARD_ACADEMY_BY_ID: Record<string, CardAcademyEntry> = Object.fromEntries(
  CARD_ACADEMY_ENTRIES.map((e) => [e.cardId, e])
);

export interface AcademyQuestion {
  id: string;
  kind: 'multiple_choice' | 'identification';
  topic: 'Real Math' | 'Equation' | 'Interaction' | 'Rules' | 'Fun Fact';
  prompt: string;
  equationBanner?: string;
  /** For multiple_choice */
  options?: string[];
  correctIndex?: number;
  /** For identification (visual card choices) */
  cardChoices?: string[];
  correctCardId?: string;
  explanation: string;
  relatedCardIds: string[];
}

export const ACADEMY_QUIZ_BANK: AcademyQuestion[] = [
  // REAL MATHEMATICAL WORLD QUESTIONS
  {
    id: 'q_real_deriv',
    kind: 'multiple_choice',
    topic: 'Real Math',
    prompt: 'In real calculus, what does the derivative d/dx actually measure, and what is d/dx(9)?',
    equationBanner: 'd/dx (x³ + 5) = 3x²   |   d/dx (9) = ?',
    options: [
      'Instantaneous rate of change (tangent slope); d/dx(9) = 0 because constants never change',
      'Total area under a curve; d/dx(9) = 9x + C',
      'Distance from zero on a number line; d/dx(9) = 9',
      'Inverse power of e; d/dx(9) = ln(9)',
    ],
    correctIndex: 0,
    explanation:
      'In real mathematics, d/dx measures the instantaneous rate of change (slope of a tangent line). Since a constant never changes, its rate of change is always 0 — which is why d/dx can zero targets in | Zero |!',
    relatedCardIds: ['deriv'],
  },
  {
    id: 'q_real_integ',
    kind: 'multiple_choice',
    topic: 'Real Math',
    prompt: 'In real calculus, what does the indefinite integral ∫ 3x² dx compute, and why does "+ C" appear?',
    equationBanner: '∫ 3x² dx = ?',
    options: [
      'x³ + C — it accumulates continuous area / reverses differentiation, and any constant C vanishes under d/dx',
      '6x — it multiplies by the exponent and drops one degree',
      '3x² + e — integrals always add Euler’s number e in textbooks',
      'x³ / 0 — integration divides by zero',
    ],
    correctIndex: 0,
    explanation:
      'Integration finds antiderivatives and continuous signed area under a curve: ∫ 3x² dx = x³ + C. Because d/dx(C) = 0 for any constant, an arbitrary +C stays attached until differentiation removes it!',
    relatedCardIds: ['integ', 'e'],
  },
  {
    id: 'q_real_lim',
    kind: 'multiple_choice',
    topic: 'Real Math',
    prompt: 'In real calculus, what happens when we evaluate lim_{x→2} (x² − 4)/(x − 2) even though plugging x = 2 gives 0/0?',
    equationBanner: 'lim_{x→2} (x² − 4) / (x − 2) = ?',
    options: [
      'It equals 4, because a limit tracks what f(x) approaches near x = 2 rather than at the hole itself',
      'It equals 0, because 0/0 is always zero',
      'It equals infinity because the denominator hits zero',
      'Limits only apply to whole integers',
    ],
    correctIndex: 0,
    explanation:
      'Since (x² − 4)/(x − 2) = x + 2 for every x ≠ 2, as x gets arbitrarily close to 2, the value approaches 2 + 2 = 4. A limit captures approaching behavior even across a hole!',
    relatedCardIds: ['lim'],
  },
  {
    id: 'q_real_nabla',
    kind: 'multiple_choice',
    topic: 'Real Math',
    prompt: 'In multivariable calculus, what does the del / nabla operator ∇f(x, y) produce?',
    equationBanner: '∇(x² + 3y²) = (∂/∂x, ∂/∂y)(x² + 3y²) = ?',
    options: [
      'The gradient vector (2x, 6y) pointing in the direction of steepest ascent',
      'The single scalar 1/2',
      'The empty set ∅',
      'An imaginary number 2xi + 6yi',
    ],
    correctIndex: 0,
    explanation:
      '∇f packs all partial derivatives into a gradient vector: ∂/∂x(x² + 3y²) = 2x and ∂/∂y(x² + 3y²) = 6y, so ∇f = (2x, 6y), pointing uphill fastest!',
    relatedCardIds: ['nabla'],
  },
  {
    id: 'q_real_i_rotate',
    kind: 'multiple_choice',
    topic: 'Real Math',
    prompt: 'Geometrically in the complex plane, what happens when you multiply (3 + 4i) by i?',
    equationBanner: '(3 + 4i) · i = 3i + 4i² = ?',
    options: [
      '−4 + 3i (a 90° counter-clockwise rotation around the origin)',
      '3 − 4i (a reflection across the x-axis)',
      '5 (its Euclidean distance)',
      '12i (a vertical stretch only)',
    ],
    correctIndex: 0,
    explanation:
      'Since i² = −1, distributing gives 3i + 4(−1) = −4 + 3i. Multiplying any complex number by i rotates its position vector 90° counter-clockwise!',
    relatedCardIds: ['i'],
  },
  {
    id: 'q_real_ln_inverse',
    kind: 'multiple_choice',
    topic: 'Real Math',
    prompt: 'In real mathematics, what equation defines the natural logarithm ln(x) = y?',
    equationBanner: 'ln(e³) = 3   ⟺   ?',
    options: [
      'eʸ = x (so ln is the exact inverse of base-e exponentiation)',
      '10ʸ = x',
      'yᵉ = x',
      'x · e = y',
    ],
    correctIndex: 0,
    explanation:
      'ln(x) = y means eʸ = x. That is why ln(1) = 0 (since e⁰ = 1) and ln(e³) = 3!',
    relatedCardIds: ['ln', 'e'],
  },

  // GAME INTERACTIONS, EQUATIONS & RULES
  {
    id: 'q_deriv_integ',
    kind: 'multiple_choice',
    topic: 'Interaction',
    prompt: 'Your Target is 9 + e with an active ∫ Curse. You play d/dx on yourself. What happens?',
    equationBanner: 'Target: 9 + e  [∫ Curse Active]  +  Play d/dx',
    options: [
      'Your Target lifts ∫ and becomes 9 (not 0 yet)',
      'Your Target immediately becomes 0 and you are Safe',
      'd/dx is completely blocked and discarded',
      'Your Target becomes e',
    ],
    correctIndex: 0,
    explanation:
      'While ∫ Curse is active, d/dx cannot instant-zero you. Instead, it lifts the ∫ curse and strips all irrational terms (√2, e, π), leaving 9.',
    relatedCardIds: ['deriv', 'integ'],
  },
  {
    id: 'q_lim_sq',
    kind: 'multiple_choice',
    topic: 'Interaction',
    prompt: 'An opponent has Target 12 and an active lim Shield. You play x² on them. What is the result?',
    equationBanner: 'Target: 12  [lim Shield Active]  +  Play x²',
    options: [
      'Target stays 12 and the lim Shield shatters',
      'Target becomes 144 and lim stays active',
      'Target becomes 11 and lim shatters',
      'x² is returned to your hand',
    ],
    correctIndex: 0,
    explanation:
      'lim Shield blocks ×2, x², x³, and ×3 attacks. Playing x² shatters the lim Shield without changing the opponent’s Target Number.',
    relatedCardIds: ['lim', 'sq'],
  },
  {
    id: 'q_delta_number',
    kind: 'multiple_choice',
    topic: 'Interaction',
    prompt: 'Your Target is 10 with Δ ×2 Curse active. You play 5 (−) on yourself. What is your new Target?',
    equationBanner: 'Target: 10  [Δ ×2 Active]  +  Play 5 (−)',
    options: ['0 (Safe!)', '5', '-5', '20'],
    correctIndex: 0,
    explanation:
      'Δ ×2 doubles the next Number or Constant card (1–8, √2, e, π) played on that target: 5 becomes 10, so 10 − 10 = 0, then Δ ×2 clears!',
    relatedCardIds: ['delta', '5'],
  },
  {
    id: 'q_nabla_clean_vs_cursed',
    kind: 'multiple_choice',
    topic: 'Equation',
    prompt: 'Target is 5 with NO active curses or shields. You play ∇ (Nabla). What happens?',
    equationBanner: 'Target: 5  [No Effects]  +  Play ∇',
    options: [
      'Collapses directly to 0 (Safe!)',
      'Halves and rounds to 3',
      'Halves to 2.5',
      'Sets target to 1',
    ],
    correctIndex: 0,
    explanation:
      'When no curses or shields (∫, lim, Δ) are active and |z| ≤ 5, ∇ collapses the target straight to 0. If any effect were active, ∇ would purge them and halve instead.',
    relatedCardIds: ['nabla'],
  },
  {
    id: 'q_nabla_purges',
    kind: 'multiple_choice',
    topic: 'Interaction',
    prompt: 'Target is 4 + e with both ∫ Curse and lim Shield active. You play ∇ (Nabla). What happens?',
    equationBanner: 'Target: 4 + e  [∫ + lim Active]  +  Play ∇',
    options: [
      'Purges ∫ & lim and halves (rounds to 3)',
      'Collapses directly to 0 because 4 ≤ 5',
      'Only removes lim and leaves ∫ active',
      'Blocked while ∫ is active',
    ],
    correctIndex: 0,
    explanation:
      'Whenever ANY curse or shield is active, ∇ purges all of them (∫, lim, Δ) and halves the target (rounded: (4 + 2.7183)/2 ≈ 3.36 → 3) rather than snapping to 0.',
    relatedCardIds: ['nabla', 'integ', 'lim'],
  },
  {
    id: 'q_abs_complex',
    kind: 'multiple_choice',
    topic: 'Real Math',
    prompt: 'In the complex plane, what is the modulus |3 + 4i| (distance from the origin 0)?',
    equationBanner: '|3 + 4i| = √(3² + 4²) = ?',
    options: ['5', '7', '1', '3'],
    correctIndex: 0,
    explanation:
      'For complex numbers, |a + bi| computes the Euclidean modulus √(a² + b²): √(3² + 4²) = √25 = 5, collapsing the target back to a real integer!',
    relatedCardIds: ['abs', 'i'],
  },
  {
    id: 'q_floor_neg',
    kind: 'multiple_choice',
    topic: 'Real Math',
    prompt: 'In real mathematics, what does the floor function ⌊−e⌋ (≈ ⌊−2.7183⌋) equal?',
    equationBanner: '⌊−e⌋ ≈ ⌊−2.7183⌋ = ?',
    options: ['-3', '-2', '3', '-1'],
    correctIndex: 0,
    explanation:
      'Floor ⌊x⌋ always maps down to the greatest integer ≤ x. Since −3 ≤ −2.7183 < −2, ⌊−e⌋ = −3 (and in | Zero | it strips the irrational e).',
    relatedCardIds: ['floor', 'e'],
  },
  {
    id: 'q_sqrt_neg1',
    kind: 'multiple_choice',
    topic: 'Real Math',
    prompt: 'In complex numbers, what does √(−1) define?',
    equationBanner: '√(−1) = ?',
    options: ['i (the imaginary unit where i² = −1)', '-1', '0', '1'],
    correctIndex: 0,
    explanation:
      'No real number squared can be negative, so mathematics defines √(−1) = i (where i² = −1), extending the real line to the 2D complex plane!',
    relatedCardIds: ['sqrt', 'i'],
  },
  {
    id: 'q_chaos_trig_zero',
    kind: 'multiple_choice',
    topic: 'Rules',
    prompt: 'In Chaos Mode, your Target is π and you play sin(x). What happens?',
    equationBanner: 'Chaos Mode · Target: π  +  Play sin(x)',
    options: [
      'sin(π) + 3 = 3 (does NOT reach 0!)',
      'sin(π) = 0 (Safe!)',
      'sin(π) = −1',
      'sin(π) is blocked in Chaos Mode',
    ],
    correctIndex: 0,
    explanation:
      'In Chaos Mode, sin, cos, and 0 (Zero Power) all add +3 to their output — so sin(π) + 3 = 0 + 3 = 3!',
    relatedCardIds: ['sin', 'cos', 'zero'],
  },
  {
    id: 'q_hand_limit',
    kind: 'multiple_choice',
    topic: 'Rules',
    prompt: 'In non-Solo matches (Standard, Blitz, Chain Rule, Chaos), how many active cards can a player hold?',
    options: [
      'Up to 6 active cards max',
      'Up to 4 active cards max',
      'Unlimited cards in Standard, 6 only in Chaos',
      'Up to 8 active cards max',
    ],
    correctIndex: 0,
    explanation:
      'Across all match modes (except Solo & Arcade), a maximum of 6 cards can be active in hand. In Chaos Mode, excess cards past 6 trigger Chaos Overflow on every player!',
    relatedCardIds: ['cap2', 'nuke'],
  },
  {
    id: 'q_fact_zero',
    kind: 'multiple_choice',
    topic: 'Real Math',
    prompt: 'In real mathematics, what does 0! equal?',
    equationBanner: '0! = ?',
    options: ['1 (empty product / 1 way to arrange 0 items)', '0', 'Undefined', '2'],
    correctIndex: 0,
    explanation:
      'In mathematics, 0! = 1 by definition of the empty product — there is exactly 1 way to arrange zero objects, and it keeps n! = n·(n−1)! valid at n = 1.',
    relatedCardIds: ['fact'],
  },
  {
    id: 'q_last_chance',
    kind: 'multiple_choice',
    topic: 'Rules',
    prompt: 'In a 2-player Standard match, Player 1 (who went first) hits 0, while Player 2 has ∅ (Nullify Turn) on them. What happens?',
    options: [
      'Player 2 gets 1 Last Chance turn (∅ is ignored) to try for a Draw',
      'Player 2 immediately loses because ∅ skips their turn',
      'Player 1 wins 2 bonus points immediately',
      'Both players draw a new hand of 5 cards',
    ],
    correctIndex: 0,
    explanation:
      'During a 2-player Last Chance turn, any ∅ turn block is ignored so the second player always gets one fair final turn to reach 0 for a Draw.',
    relatedCardIds: ['block'],
  },
  {
    id: 'q_sigma_delta',
    kind: 'multiple_choice',
    topic: 'Interaction',
    prompt: 'Does an active Δ ×2 Curse double the Σ (Sigma Sum) card?',
    options: [
      'No — Δ ×2 only doubles Number & Constant cards (1–8, √2, e, π)',
      'Yes — Δ ×2 doubles every card in the game',
      'Yes, but only in Chaos Mode',
      'No — Δ ×2 only doubles Operations',
    ],
    correctIndex: 0,
    explanation:
      'Δ ×2 specifically amplifies direct Number & Constant cards (1, 2, 3, 5, 8, √2, e, π) and leaves Σ, d/dx, and other specials unaffected.',
    relatedCardIds: ['delta', 'sigma'],
  },
  {
    id: 'q_swap_chaos',
    kind: 'multiple_choice',
    topic: 'Interaction',
    prompt: 'What extra effect does ⇄ (Target Swap) gain when played in Chaos Mode?',
    options: [
      'It swaps hands (and sealed cards) in addition to Target Numbers & effects',
      'It subtracts 3 from both targets',
      'It draws 2 bonus cards for both players',
      'It destroys all active curses',
    ],
    correctIndex: 0,
    explanation:
      'In Standard/Blitz/Overdrive, ⇄ swaps Target Numbers and active ∫/lim/Δ effects. In Chaos Mode, ⇄ swaps whole hands too!',
    relatedCardIds: ['swap'],
  },
  {
    id: 'q_euler_fact',
    kind: 'multiple_choice',
    topic: 'Fun Fact',
    prompt: 'Why does the ∫ (Integral Curse) card add +e instead of "+C"?',
    options: [
      'Because +C is an unknown constant, so | Zero | uses Euler’s concrete constant e (≈ 2.7183)',
      'Because e equals 0 in calculus',
      'Because integrals always divide by e',
      'Because e stands for Empty Set',
    ],
    correctIndex: 0,
    explanation:
      'In calculus, an indefinite integral adds an arbitrary +C. Since a game target needs a computable number, | Zero | uses Euler’s constant +e!',
    relatedCardIds: ['integ', 'e'],
  },

  // IDENTIFICATION CHALLENGES (Pick the matching visual card!)
  {
    id: 'id_nabla_harp',
    kind: 'identification',
    topic: 'Real Math',
    prompt: 'Identify the multivariable calculus operator that produces the gradient vector ∇f(x, y) = (∂f/∂x, ∂f/∂y) and purges curses in the game.',
    equationBanner: '∇(x² + y²) = (2x, 2y)',
    cardChoices: ['nabla', 'integ', 'deriv', 'lim'],
    correctCardId: 'nabla',
    explanation:
      '∇ (Nabla) is the del/gradient operator from vector calculus: ∇(x² + y²) = (2x, 2y). In | Zero |, it purges ∫, lim, and Δ while halving!',
    relatedCardIds: ['nabla'],
  },
  {
    id: 'id_deriv_slope',
    kind: 'identification',
    topic: 'Real Math',
    prompt: 'Which calculus symbol measures instantaneous rate of change (tangent slope) and evaluates d/dx(c) = 0 for any constant?',
    equationBanner: 'd/dx (x³ + 5) = 3x²   |   d/dx (7) = 0',
    cardChoices: ['deriv', 'integ', 'lim', 'nabla'],
    correctCardId: 'deriv',
    explanation:
      'd/dx (Derivative) measures instantaneous rate of change; the derivative of any constant is 0, and it cancels ∫ by the Fundamental Theorem of Calculus.',
    relatedCardIds: ['deriv', 'integ'],
  },
  {
    id: 'id_sigma_sum',
    kind: 'identification',
    topic: 'Real Math',
    prompt: 'Identify the Greek symbol used across mathematics for summing an indexed series of terms.',
    equationBanner: '∑_{k=1}^{4} k = 1 + 2 + 3 + 4 = 10',
    cardChoices: ['sigma', 'delta', 'nabla', 'integ'],
    correctCardId: 'sigma',
    explanation:
      'Σ (Sigma) denotes summation of a sequence in mathematics, and in | Zero | sums the whole-number cards (1, 2, 3, 5, 8) left in your hand!',
    relatedCardIds: ['sigma'],
  },
  {
    id: 'id_sqrt_round',
    kind: 'identification',
    topic: 'Equation',
    prompt: 'Which card computes the principal square root (and turns −1 into imaginary i)?',
    equationBanner: '√25 = 5   |   √(−1) = i',
    cardChoices: ['sqrt', 'cbrt', 'div2', 'floor'],
    correctCardId: 'sqrt',
    explanation:
      '√ (Square Root) finds the principal root of a value (√25 = 5, √(−1) = i), rounding non-exact real roots in | Zero |.',
    relatedCardIds: ['sqrt', 'i'],
  },
  {
    id: 'id_abs_mod',
    kind: 'identification',
    topic: 'Real Math',
    prompt: 'Which operation measures Euclidean distance from zero (turning 3 + 4i into real 5)?',
    equationBanner: '|−7| = 7   |   |3 + 4i| = √(3² + 4²) = 5',
    cardChoices: ['abs', 'floor', 'div2', 'deriv'],
    correctCardId: 'abs',
    explanation:
      '|x| (Absolute Value / Modulus) computes √(a² + b²) in the complex plane, turning 3 + 4i back into real 5!',
    relatedCardIds: ['abs', 'i'],
  },
  {
    id: 'id_lim_shield',
    kind: 'identification',
    topic: 'Real Math',
    prompt: 'Identify the calculus notation that evaluates what f(x) approaches near a point (even across a 0/0 hole) and grants a shield in-game.',
    equationBanner: 'lim_{x→2} (x² − 4)/(x − 2) = 4',
    cardChoices: ['lim', 'integ', 'nabla', 'cap2'],
    correctCardId: 'lim',
    explanation:
      'lim (Limit) tracks what a function approaches near a target input; in | Zero | it nudges 1 step toward 0 and shields against ×2, x², x³, and ×3.',
    relatedCardIds: ['lim'],
  },
  {
    id: 'id_zero_power',
    kind: 'identification',
    topic: 'Real Math',
    prompt: 'Which card represents the zero-exponent law a⁰ = 1 (for any a ≠ 0)?',
    equationBanner: 'aⁿ / aⁿ = a⁰ = 1  ⟹  24⁰ = 1',
    cardChoices: ['zero', 'ln', 'cbrt', 'floor'],
    correctCardId: 'zero',
    explanation:
      '0 (Zero Power) evaluates x⁰ = 1 in real algebra (and x⁰ + 3 = 4 in Chaos Mode).',
    relatedCardIds: ['zero'],
  },
  {
    id: 'id_exp2_power',
    kind: 'identification',
    topic: 'Real Math',
    prompt: 'Identify the exponential base-2 card that turns 6 into 64 and −2 into 1/4.',
    equationBanner: '2⁶ = 64   |   2⁻² = 1/2² = 1/4',
    cardChoices: ['exp2', 'cube', 'fact', 'sq'],
    correctCardId: 'exp2',
    explanation:
      '2ˣ (Power of 2) computes 2⁶ = 64 and negative exponents like 2⁻² = 1/4.',
    relatedCardIds: ['exp2'],
  },
  {
    id: 'id_plague_double_curse',
    kind: 'identification',
    topic: 'Interaction',
    prompt: 'Which Chaos card strikes an opponent with BOTH the ∫ (+e) Curse and Δ ×2 Curse at the same time?',
    cardChoices: ['plague', 'bomb', 'morph', 'storm'],
    correctCardId: 'plague',
    explanation:
      '☣ (Plague) applies +e, sets ∫ Curse, and sets Δ ×2 Curse in a single attack.',
    relatedCardIds: ['plague', 'integ', 'delta'],
  },
  {
    id: 'id_pact_sacrifice',
    kind: 'identification',
    topic: 'Equation',
    prompt: 'Which Chaos card lets you halve your own Target Number by sacrificing 2 random cards from your hand?',
    equationBanner: 'Self 22 (4 cards) → 11 (1 card left)',
    cardChoices: ['pact', 'hole', 'div2', 'nuke'],
    correctCardId: 'pact',
    explanation:
      '☠ (Blood Pact) targets only Self with ≥ 3 cards, halving your target (rounded) in exchange for 2 random discards.',
    relatedCardIds: ['pact'],
  },
  {
    id: 'id_block_bourbaki',
    kind: 'identification',
    topic: 'Real Math',
    prompt: 'Identify the set-theory symbol denoting the Empty Set (|∅| = 0) that skips a rival’s next turn.',
    equationBanner: '{2, 4, 6} ∩ {1, 3, 5} = ∅',
    cardChoices: ['block', 'cap2', 'swap', 'zero'],
    correctCardId: 'block',
    explanation:
      '∅ (Nullify Turn) is the Bourbaki empty-set symbol for a set with zero elements and blocks a targeted opponent’s next turn.',
    relatedCardIds: ['block'],
  },
  {
    id: 'id_r2_hippasus',
    kind: 'identification',
    topic: 'Real Math',
    prompt: 'Which constant represents the diagonal of a 1×1 unit square and was the first number proven irrational?',
    equationBanner: '1² + 1² = c²  ⟹  c = √2 ≈ 1.4142',
    cardChoices: ['r2', 'pi', 'e', 'i'],
    correctCardId: 'r2',
    explanation:
      '√2 (Root Two ≈ 1.4142) is Pythagoras’s constant, famously proven irrational by Hippasus.',
    relatedCardIds: ['r2'],
  },
  {
    id: 'id_cap2_seal',
    kind: 'identification',
    topic: 'Real Math',
    prompt: 'Which set-theory symbol denotes a proper subset (every element of A belongs to B) and seals an opponent to 2 active cards?',
    equationBanner: '{2, 5} ⊂ {1, 2, 5, 8, π}',
    cardChoices: ['cap2', 'block', 'nuke', 'thief'],
    correctCardId: 'cap2',
    explanation:
      '⊂ (Subset Cap) represents proper subset inclusion in set theory and seals excess cards beyond 2 until the target finishes their next turn.',
    relatedCardIds: ['cap2'],
  },
  {
    id: 'id_cbrt_neg',
    kind: 'identification',
    topic: 'Real Math',
    prompt: 'Which root card turns −27 into real −3 cleanly without producing an imaginary i?',
    equationBanner: '∛(−27) = −3  ((−3)³ = −27)',
    cardChoices: ['cbrt', 'sqrt', 'div2', 'abs'],
    correctCardId: 'cbrt',
    explanation:
      '∛x (Cube Root) keeps negative real numbers real (∛−27 = −3), whereas √−27 becomes imaginary.',
    relatedCardIds: ['cbrt', 'sqrt'],
  },
];

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Generates dynamic Identification questions from all 43 card entries,
 * alternating between real-world math concepts + example equations and in-game card rules.
 */
function buildDynamicIdQuestions(): AcademyQuestion[] {
  const allIds = Object.keys(CARD_META);
  return CARD_ACADEMY_ENTRIES.map((entry, idx) => {
    const meta: CardDef = CARD_META[entry.cardId];
    const sameCategoryDistractors = CARD_ACADEMY_ENTRIES.filter(
      (o) => o.cardId !== entry.cardId && o.category === entry.category
    ).map((o) => o.cardId);
    const otherDistractors = allIds.filter(
      (id) => id !== entry.cardId && !sameCategoryDistractors.includes(id)
    );
    const distractors = shuffleArray([
      ...sameCategoryDistractors.slice(0, 2),
      ...shuffleArray(otherDistractors),
    ]).slice(0, 3);
    const choices = shuffleArray([entry.cardId, ...distractors]);

    const askRealMath = idx % 2 === 0 && Boolean(entry.realMathMeaning && entry.realMathEquation);
    return askRealMath
      ? {
          id: `dyn_real_id_${entry.cardId}`,
          kind: 'identification',
          topic: 'Real Math',
          prompt: `Which card represents this concept in real mathematics? ${entry.realMathMeaning}`,
          equationBanner: entry.realMathEquation,
          cardChoices: choices,
          correctCardId: entry.cardId,
          explanation: `${meta.sym} (${meta.name}) — In real math: ${entry.realMathEquation}. In | Zero |: ${entry.gameEquation}.`,
          relatedCardIds: [entry.cardId],
        }
      : {
          id: `dyn_id_${entry.cardId}`,
          kind: 'identification',
          topic: 'Equation',
          prompt: `Which card matches this rule in | Zero |: "${entry.formula}"?`,
          equationBanner: entry.gameEquation.split('·')[0].trim(),
          cardChoices: choices,
          correctCardId: entry.cardId,
          explanation: entry.realMathEquation
            ? `${meta.sym} (${meta.name}): ${entry.gameEquation} | Real math example: ${entry.realMathEquation}`
            : `${meta.sym} (${meta.name}): ${entry.gameEquation}`,
          relatedCardIds: [entry.cardId],
        };
  });
}

export function buildQuizRound(
  mode: Exclude<AcademyActivityMode, 'flashcards'>,
  length = 8
): AcademyQuestion[] {
  const mcPool = ACADEMY_QUIZ_BANK.filter((q) => q.kind === 'multiple_choice');
  const idPool = [...ACADEMY_QUIZ_BANK.filter((q) => q.kind === 'identification'), ...buildDynamicIdQuestions()];

  let pool: AcademyQuestion[];
  if (mode === 'multiple_choice') {
    pool = shuffleArray(mcPool);
  } else if (mode === 'identification') {
    pool = shuffleArray(idPool);
  } else {
    // Mixed Arcade: balanced mix of Multiple Choice and Visual Identification
    const mcPick = shuffleArray(mcPool).slice(0, Math.ceil(length / 2));
    const idPick = shuffleArray(idPool).slice(0, Math.floor(length / 2));
    pool = shuffleArray([...mcPick, ...idPick]);
  }

  return pool.slice(0, Math.min(length, pool.length)).map((q) => {
    if (q.kind === 'multiple_choice' && q.options && q.correctIndex !== undefined) {
      const tagged = q.options.map((opt, idx) => ({ opt, isCorrect: idx === q.correctIndex }));
      const shuffled = shuffleArray(tagged);
      return {
        ...q,
        options: shuffled.map((t) => t.opt),
        correctIndex: shuffled.findIndex((t) => t.isCorrect),
      };
    }
    if (q.kind === 'identification' && q.cardChoices) {
      return {
        ...q,
        cardChoices: shuffleArray(q.cardChoices),
      };
    }
    return q;
  });
}

export function getCardTypeBadgeLabel(type: CardType): string {
  switch (type) {
    case 'operator':
      return 'Operation';
    case 'calculus':
      return 'Calculus';
    case 'complex':
      return 'Complex';
    case 'trig':
      return 'Trigonometry';
    case 'log':
      return 'Logarithm';
    case 'special':
      return 'Special';
    case 'chaos':
      return 'Chaos Exclusive';
    case 'constant':
      return 'Constant';
    default:
      return 'Number';
  }
}
