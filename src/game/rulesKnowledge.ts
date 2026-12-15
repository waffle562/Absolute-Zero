import type { GameFormat } from './cards.ts';

export interface FaqItem {
  id: string;
  question: string;
  keywords: string[];
  answer: string;
  followUps: string[];
}

export const OUT_OF_SCOPE_NOTICE =
  'This tutor only covers | Zero | rules, cards, math mechanics, Chaos Mode, Daily Zero, and LAN play. Questions outside the game (general trivia, coding, weather, or unrelated topics) are outside its scope.';

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'card_types',
    question: 'What are all the card types and what does every card do?',
    keywords: [
      'card types',
      'types of cards',
      'all cards',
      'every card',
      'list cards',
      'card categories',
      'numbers',
      'constants',
      'operations',
      'functions',
      'specials',
      'effects',
      'limited set',
      'sets',
    ],
    answer: [
      'All **32 standard card types** are always unlocked in every match (decks scale with player count: **1 set** of each group for 2 players, **2 sets** for 3, **3 sets** for 4, **4 sets** for 5, **5 sets** for 6), plus **11 exclusive Chaos cards** in **Chaos Mode** (43 total). **Only 6 cards can be active in hand** in every match (except Solo & Arcade):',
      '- **Numbers (`1, 2, 3, 5, 8`) & Constants (`√2`, `e`, `π`)**: Numbers add/subtract exact values (doubled by **Δ ×2**). Constants also scale/cleanse exactly: **√2** offers `×√2` & `÷√2` (shrinks `14 → 7√2 ≈ 9.90` cleanly!), **e** offers `×e`, `eˣ` (`0–5`, e.g. `3 → e³`), & `÷e`, and **π** offers `×π`, `×π/2` (sets up `sin`/`cos = 0`!), & `÷π`.',
      '- **Operations (`×2`, `÷2`, `x²`, `√`, `x³`, `∛x`, `x!`, `|x|`, `2ˣ`, `⌊x⌋`)**: Multiply by 2, halve (rounded), square (`x²`), square root (rounded; `√-1 = i`), cube (`x³`), rounded cube root (`∛x`), factorial (`x!` for `0–12`, `0! = 1`), absolute value/modulus (`|x|`), powers of 2 (`2ˣ` for `-12…29`), or floor (`⌊x⌋`, erasing `√2/e/π`).',
      '- **Functions (`ln`, `sin`, `cos`)**: `ln` shrinks `x > 0` (`ln(1)=0`, `ln(e^k)=k`); `sin`/`cos` hit exact `0` at `kπ` / odd `π/2` and round non-zero decimals to `±1` (in Chaos Mode, `sin`/`cos` also add `+3`).',
      '- **Calculus & Complex (`∫`, `d/dx`, `lim`, `∇`, `i`)**: `∫` curses `+e` & blocks `d/dx` finish; `d/dx` zeros `|z| ≤ 10` or lifts `∫`; `lim` nudges `1` closer & shields `×2/x²/x³`; `∇` purges all curses/shields & halves (or zeros `|z| ≤ 5`); `i` plays `+i`, `-i`, `×i (90°)`, `×(−i) (−90°)`, `×2i` (Surge), `×i² (−z)`, or `Re(z)` (drops `i` when a real part exists).',
      '- **Specials (`0`, `Σ`, `Δ`, `∅`, `⊂`, `⇄`)**: `0` sets x⁰=1 (`4` in Chaos Mode); `Σ` adds/subtracts hand integers; `Δ` shifts `±2` & inflicts `Δ×2` curse; `∅` blocks next turn; `⊂` caps hand to 2 cards until next turn; `⇄` swaps Target Numbers & effects (and hands too in Chaos Mode!).',
      '- **Empty-Hand Rule**: Any unfinished player left with **0 cards** immediately draws **3 cards** and skips their turn!',
      '- **Chaos Exclusives (`⚅`, `✹`, `☞`, `☣`, `×3`, `↯`, `☠`, `⊙`, `⏩`, `❖`, `☢`)**: Only in Chaos Mode (`28–42` starts, **6-card max hand** where excess cards trigger on **every player**, random Chaos turn every 4 turns)—Chaos Die (`⚅`), Detonate (`✹`), Pickpocket (`☞`), Plague (`☣`), Overload (`×3`), Storm Caller (`↯`), Blood Pact (`☠`), Event Horizon (`⊙`), Double Turn (`⏩`), Card Morph (`❖`), and Nuclear (`☢`).',
    ].join('\n'),
    followUps: [
      'How does Chaos Mode work?',
      'What is Card Academy and Solo & Arcade?',
      'Explain Special, Calculus, and Complex cards',
    ],
  },
  {
    id: 'effects',
    question: 'How do lim, Δ (Delta), and ∇ (Nabla) effects work?',
    keywords: ['lim', 'limit', 'delta', 'Δ', 'nabla', '∇', 'purge', 'shield', 'curse', 'status', 'effects'],
    answer:
      '**lim** nudges a target 1 closer to `0` and sets a **lim Shield** that blocks **×2** and **x²** until shattered. **Δ** shifts a target `+2` or `-2` and inflicts the **Δ ×2 Curse**, doubling the next **Number** card (`1–8`, `√2`, `e`, `π`) played on them. **∇** purges all active curses & shields (`∫`, `lim`, `Δ`) and halves (`÷2`)—or snaps directly to `0` when `|z| ≤ 5` with no active effects.',
    followUps: [
      'How do you break a lim shield?',
      'What does Δ ×2 double?',
      'How do ∅, ⊂, and ⇄ special cards work?',
    ],
  },
  {
    id: 'integral',
    question: 'Why does +C in ∫ turn into +e?',
    keywords: ['+c', 'integral', '∫', '+e', 'euler', 'constant of integration', 'curse'],
    answer:
      'In calculus, integrating adds an unknown constant **+C**, which cannot be tracked numerically against your Target Number. Absolute Zero uses Euler’s number **+e** (`≈ 2.7183`) as the concrete constant instead, and inflicts an **∫ Curse** on that target so `d/dx` cannot turn it straight to `0` until `d/dx` lifts `∫` first.',
    followUps: [
      'How does the ∫ curse block d/dx?',
      'What happens when d/dx cancels ∫?',
    ],
  },
  {
    id: 'ln',
    question: 'How does Natural Log (ln) work?',
    keywords: ['ln', 'natural log', 'log', 'logarithm', 'ln(1)', 'ln(e)'],
    answer:
      '**ln(x)** requires a **positive real number** (`x > 0`, no imaginary `i`). Exact values apply when possible—`ln(1) = 0` (instant zero!) and `ln(e^k) = k` (so `ln(e) = 1`). Otherwise it takes `⌊ln(x)⌋` (at least `1` for `x ≥ 1`) or `⌈ln(x)⌉` (at most `-1` for `0 < x < 1`).',
    followUps: [
      'When does ln give exact 0 or 1?',
      'Why is ln blocked on negative numbers and i?',
    ],
  },
  {
    id: 'trig',
    question: 'How do Sine (sin) and Cosine (cos) work?',
    keywords: ['sin', 'cos', 'sine', 'cosine', 'trig', 'angle', 'radian', 'snap'],
    answer:
      '**sin(x)** and **cos(x)** work on real numbers (blocked on `i`). On exact multiples of `π`, `sin(kπ) = 0`, and on `cos((2k+1)π/2) = 0`. Any non-zero decimal result rounds cleanly to the nearest integer (`1` or `-1`) so large numbers shrink into `{-1, 0, 1}`.',
    followUps: [
      'Which angles give exact 0 with sin or cos?',
      'What happens on angles that are not π/4 multiples?',
    ],
  },
  {
    id: 'floor',
    question: 'How does Floor ⌊x⌋ work on negatives & π?',
    keywords: ['floor', '⌊', '⌋', 'round down', 'irrational', 'negative'],
    answer:
      '**Floor ⌊x⌋** rounds a real number **down** to the greatest integer `≤ x`—for example `⌊18.14⌋ = 18`, `⌊e⌋ = 2`, and `⌊-1.2⌋ = -2` (not `-1`). It is a fast way to strip irrational `√2`, `e`, and `π` terms all at once, though it is blocked on existing integers and complex numbers with `i`.',
    followUps: [
      'Why is Floor blocked on imaginary numbers?',
      'Does Floor remove √2, e, and π at once?',
    ],
  },
  {
    id: 'deriv',
    question: 'How do d/dx and the last-to-zero rule work?',
    keywords: ['d/dx', 'deriv', 'derivative', 'last to zero', 'lose', 'loser', 'win', 'safe', '10'],
    answer:
      'Every player who reaches **exact 0** immediately becomes **Safe**—the **last player left to reach 0 loses**! **d/dx** turns a target directly to `0` ONLY when its distance from zero is `|z| ≤ 10`, OR lifts an active **∫ Curse** at any distance (stripping irrational `√2`, `e`, and `π` terms).',
    followUps: [
      'When does d/dx turn a target straight to 0?',
      'What happens when the draw pile runs out?',
    ],
  },
  {
    id: 'complex',
    question: 'How do i (i×i = -1) and √ work?',
    keywords: ['imaginary', 'complex', 'sqrt', '√', 'i×i', 'modulus', 'distance', 'operation'],
    answer:
      'The **i** card plays `+i`, `-i`, `×i (90°)`, `×(−i) (−90°)`, **`×2i` (Surge — doubles distance & locks into imaginary)**, `×i² (−z)` (sign negation), or **`Re(z)` (drops `i` whenever a real part exists)** using exact complex arithmetic (`i × i = -1`, modulus `|a + bi| = √(a² + b²)`). **√ (Square Root)**, **x²**, **x³**, **∛x**, **x!**, **|x|**, and **2ˣ** work alongside it—`√(-1) = i` and roots round decimals to the nearest integer!',
    followUps: [
      'How is distance to 0 measured with i?',
      'What does √(-1) turn into?',
    ],
  },
  {
    id: 'special_tactical',
    question: 'How do ∅, ⊂, and ⇄ special cards work?',
    keywords: ['block', 'nullify', '∅', 'cap', 'subset', '⊂', '2 cards', 'swap', '⇄', 'special'],
    answer:
      '**∅ (Nullify Turn)** blocks an opponent’s next turn. **⊂ (Subset Cap)** temporarily seals an opponent’s extra cards down to **2 cards** until they finish their next turn (then restores them). **⇄ (Target Swap)** swaps Target Numbers (along with active `∫`, `lim`, and `Δ` effects) between you and an opponent—and in **Chaos Mode**, `⇄` swaps hands too!',
    followUps: [
      'What does Δ ×2 double?',
      'How do d/dx and the last-to-zero rule work?',
    ],
  },
  {
    id: 'lan',
    question: 'How do we play together in LAN / Wi-Fi Mode?',
    keywords: ['lan', 'wi-fi', 'wifi', 'phone', 'android', 'device', 'multiplayer', 'room', 'invite', 'share'],
    answer:
      'Pick **LAN / Wi-Fi** on the start screen and click **Create LAN Room** to get a 4-character Room Code. Other players on laptops, Android, or iOS enter that Room Code under **Join a Room**—each device sees only its own private hand (up to 6 active cards max) while the table syncs live.',
    followUps: [
      'Can we mix human phones and CPU bots in one room?',
      'What happens if a player disconnects or leaves?',
    ],
  },
  {
    id: 'last_chance',
    question: 'How does the Last Chance Turn work in 2-player games?',
    keywords: ['last chance', 'draw', 'second player', 'equalize', '2-player', 'final turn'],
    answer:
      'In **2-player matches** (including 2-player LAN rooms), if the player who went first reaches exact **0** on their own turn, the game does not end immediately. The second player gets **one Last Chance turn**—even if the draw pile is empty, and ignoring any **∅** turn block. If they also reach exact **0**, it is a **Draw!**; otherwise (including discarding), they lose.',
    followUps: [
      'How does Best of 3 scoring work?',
      'How does Match Replay work?',
    ],
  },
  {
    id: 'best_of_3_and_daily',
    question: 'How do Best of 3, CPU Difficulty, and Daily Zero work?',
    keywords: [
      'best of 3',
      'bo3',
      'bonus point',
      'daily zero',
      'daily',
      'puzzle',
      'cpu difficulty',
      'easy',
      'hard',
      'replay',
      'chart',
    ],
    answer: [
      '- **Best of 3 (Duels)**: Play 3 games alternating who goes first (`1 pt` per win, **+1 bonus point** if the winner hit `0` using `1, 2, 3, 5, 8, √2, e, π`, or `Σ`, and `0 pts` on a draw; tied series play a deciding game).',
      '- **CPU Difficulty**: Choose **Easy** (random from top 3 safe plays), **Normal**, or **Hard** (looks ahead 1 follow-up card without peeking at opponents’ hands). LAN bots always use **Normal**.',
      '- **Match Replay & Daily Zero**: Click **View replay** after any match for a turn-by-turn move list and distance-to-0 chart, or try **Daily Zero**—a seeded daily 6-card solo puzzle solvable in 3–5 cards!',
    ].join('\n'),
    followUps: [
      'How does the Last Chance Turn work in 2-player games?',
      'How does Chaos Mode work?',
    ],
  },
  {
    id: 'chaos_mode',
    question: 'How does Chaos Mode work?',
    keywords: [
      'chaos',
      'chaos mode',
      'world event',
      'storm',
      'tremor',
      'cyclone',
      'curse rain',
      'amnesty',
      'horizon',
      'famine',
      'windfall',
      'die',
      'detonate',
      'pickpocket',
      'plague',
      'overload',
      'blood pact',
    ],
    answer: [
      '**Chaos Mode** starts everyone at **28–42**, caps hands at **6 cards max** (any excess cards are drawn and applied to **every active player**!), makes `sin`/`cos`/`0` add **+3**, makes `⇄` swap **hands too**, triggers a **random Chaos turn every 4 turns**, and adds **11 exclusive Chaos cards**:',
      '- **⚅ Chaos Die**: Target becomes random `±1…15`. **✹ Detonate**: Pushes foe `+3` away from `0` & drops 2 random cards. **☞ Pickpocket**: Steals 1 random card from foe (2+ cards).',
      '- **☣ Plague**: Inflicts both `∫` (`+e`) & `Δ×2`. **×3 Overload**: Multiplies by 3 (or shatters `lim`). **↯ Storm Caller**: Triggers a random Chaos Event immediately.',
      '- **☠ Blood Pact**: Self `÷2`, sacrificing 2 random cards. **⊙ Event Horizon**: Triggers Event Horizon (`÷2` everyone).',
      '- **⏩ Double Turn**: Play **2 cards** on your next turn. **❖ Card Morph**: Replaces all cards in a target’s hand. **☢ Nuclear**: Reduces every player’s hand to **1 card** (0-card players draw 3 & skip!).',
      '- **8 Random Chaos Events** (every 4 turns): **Tremor (`≈`)** `±1…6`, **Cyclone (`⟳`)** rotate hands, **Curse Rain (`☂`)** random `∫/Δ`, **Amnesty (`☮`)** cleanse all effects, **Event Horizon (`⊙`)** halve all, **Famine (`✖`)** lose 1 card, **Windfall (`✦`)** +2 cards, **Chaos Draw (`◈`)** draw a random card from the draw pile and apply its effect to every player.',
    ].join('\n'),
    followUps: [
      'What are all the card types and what does every card do?',
      'How do lim, Δ (Delta), and ∇ (Nabla) effects work?',
    ],
  },
  {
    id: 'new_game_modes',
    question: 'What are Card Academy, Delta Blitz, Chain Rule (2×), Series Sprint, and Overflow Theorem?',
    keywords: [
      'academy',
      'card academy',
      'flash card',
      'flashcard',
      'multiple choice',
      'identification',
      'fun fact',
      'learn',
      'study',
      'blitz',
      'delta blitz',
      'overdrive',
      'chain rule',
      'series sprint',
      'zero rush',
      'rush',
      'overflow',
      'theorem',
      'reflux',
      'roulette',
      'modulo imp',
      'supercritical',
      'game modes',
      'new modes',
      '6 card',
      '6-card',
      'hand limit',
    ],
    answer: [
      '- **Active Hand Limit (6 Cards Max)**: Across all match formats (Duel, Same-Device, LAN — Standard, Blitz, Chain Rule 2×, Chaos), **only 6 cards can be active in hand**. Solo & Arcade modes are exempt from this match limit.',
      '- **Card Academy (Solo & Arcade)**: Interactive study & quiz mode covering **all 43 cards**, real math equations, card interactions, and fun facts — with **Mixed Challenge**, **Flash Cards** (+ Live Equation Tester), **Multiple Choice**, and **Card ID** all in one mode!',
      '- **Linear Standard (Local & LAN)**: **30s** turn clock, targets **16–24**, classic 32-card formula deck, max 6 active cards.',
      '- **Chaos Theorem (Local & LAN)**: **35s** turn clock, starts at **28–42**, 6-card max hand (excess triggers on everyone!), Chaos Shift every 4 turns, plus 11 Chaos cards.',
      '- **Delta Blitz (dt→0) (Local & LAN)**: **10s** shot clock, starts at **10–16**, 4-card hands, draw **2** cards/turn (max 6 active), `d/dx` max distance **6**, no Last Chance draw.',
      '- **Chain Rule (2×) (Local & LAN)**: **25s** per play (**2 cards every turn**), targets **40–64**, 6-card max hand, draw **2** cards/turn, plus `×3`, `⊙` & `⏩` cards.',
      '- **Series Sprint (Solo Arcade)**: 60-second solo survival sprint clearing escalating targets (`+12s` per clear, with `Reroll -5s` and `Skip -8s`).',
      '- **Overflow Theorem (Threshold Duel)**: Permute 3 hidden formula terms against math challengers like **Modulo Imp (`a mod b`)**, **Vector Baron**, **Lady Asymptote**, and **Lady Singularity**! Push the rival past their Critical Limit (`+10` past = **Supercritical** for 2× Credits), raise your Formula Load `Σx` to unlock stronger **Theorem Tricks**, and upgrade your Rank!',
    ].join('\n'),
    followUps: [
      'How does Chaos Mode work?',
      'What are all the card types and what does every card do?',
    ],
  },
];

const FOLLOWUP_ANSWERS: Array<{ keywords: string[]; answer: string; followUps: string[] }> = [
  {
    keywords: [
      'outside',
      'out of scope',
      'scope',
      'off topic',
      'off-topic',
      'unrelated',
      'what can you answer',
    ],
    answer: [
      OUT_OF_SCOPE_NOTICE,
      '- **Covered:** Card effects, Card Academy, Chaos Theorem & world events, Delta Blitz / Chain Rule 2× / Series Sprint / Overflow Theorem, `∫ / Δ / lim / ∇` interactions, `sin / cos / ln / ⌊x⌋ / x!` formulas, complex `i`, 2-player Last Chance, Best of 3, Daily Zero, and LAN / Android setup.',
      '- **Outside Scope:** Unrelated general chat, school homework not tied to a `| Zero |` card, coding help, weather, news, or other games.',
    ].join('\n'),
    followUps: [],
  },
  {
    keywords: ['curse', 'block d/dx', 'cancels ∫', 'cancel ∫', 'lifts ∫'],
    answer:
      'While the **∫ Curse** is active on a player, playing **d/dx** on them cannot instant-zero their number—instead it **lifts ∫** (Fundamental Theorem of Calculus) and strips all irrational terms (`√2`, `e`, `π`). That leaves them open to a second `d/dx` only if their remaining value is within `|z| ≤ 10`.',
    followUps: ['When does d/dx turn a target straight to 0?', 'How does Floor ⌊x⌋ work on negatives & π?'],
  },
  {
    keywords: ['exact 0 or 1', 'ln give', 'ln(1)'],
    answer:
      '`ln(1) = 0` immediately makes a target exact zero (Safe!), and `ln(e^k) = k` gives exact integers like `ln(e) = 1`. Any other real `x > 1` becomes `⌊ln(x)⌋` with a minimum of `1` so numbers like `2` do not accidentally jump straight to `0`.',
    followUps: ['Why is ln blocked on negative numbers and i?', 'How does Zero Power (0 / x⁰) set a target to 1?'],
  },
  {
    keywords: ['blocked on negative', 'negative numbers and i'],
    answer:
      'In real arithmetic, the natural logarithm `ln(x)` is only defined for strictly positive real numbers (`x > 0`), so `0`, negative numbers, and complex targets with `i` are blocked.',
    followUps: ['How do i (i×i = -1) and √ work?', 'How does Natural Log (ln) work?'],
  },
  {
    keywords: ['angles give exact 0', 'π/4', 'not π/4'],
    answer:
      'Exact zeros happen at `sin(0) = 0`, `sin(kπ) = 0`, and `cos((2k+1)π/2) = 0`. Any non-zero decimal result from `sin(x)` or `cos(x)` rounds cleanly to `1` or `-1`.',
    followUps: ['How does Floor ⌊x⌋ work on negatives & π?', 'Why does +C in ∫ turn into +e?'],
  },
  {
    keywords: ['blocked on imaginary', 'remove √2', 'all at once'],
    answer:
      'Complex numbers (`a + bi`) have no standard greater-than/less-than ordering, so `⌊x⌋` is blocked whenever `i` is present. For real numbers, `⌊x⌋` evaluates the total real value and drops straight to the integer below it—erasing `√2`, `e`, and `π` parts in one move!',
    followUps: ['How do i (i×i = -1) and √ work?', 'How do d/dx and the last-to-zero rule work?'],
  },
  {
    keywords: ['straight to 0', 'draw pile runs out'],
    answer:
      '`d/dx` turns a target straight to `0` only if there is no `∫` curse AND the target’s distance from zero is `|z| ≤ 10`. If the draw pile runs out before only 1 player remains, whichever unfinished player is **farthest from 0** (largest `|z|`) loses!',
    followUps: ['Why does +C in ∫ turn into +e?', 'How do we play together in LAN / Wi-Fi Mode?'],
  },
  {
    keywords: ['measured with i', '√(-1)'],
    answer:
      'Distance to zero for `a + bi` is the complex modulus `√(a² + b²)`—so `3 + 4i` has distance `5`. And playing **√** on `-1` yields `i`, while playing `i` (`×i`) on `i` gives `i × i = -1`!',
    followUps: ['How does Zero Power (0 / x⁰) set a target to 1?', 'How does Natural Log (ln) work?'],
  },
  {
    keywords: ['cpu bots in one room', 'disconnects or leaves'],
    answer:
      'Yes! The room host can tap **Add CPU Bot** in the LAN lobby to mix humans on separate phones with AI bots up to 6 seats. If a human leaves mid-match, a CPU takes over their seat automatically so the game keeps going.',
    followUps: ['How do d/dx and the last-to-zero rule work?', 'Why does +C in ∫ turn into +e?'],
  },
  {
    keywords: ['zero power', 'x⁰', '0 card', 'x^0'],
    answer:
      'Playing **0** computes `x⁰ = 1`, resetting any target (except `0` or `1`) straight to `1`. That pairs wonderfully with `-1`, `ln(1) = 0`, or `d/dx` (since `1 ≤ 10`)!',
    followUps: ['How does Natural Log (ln) work?', 'How do d/dx and the last-to-zero rule work?'],
  },
  {
    keywords: ['sigma', 'Σ', 'sum'],
    answer:
      'Playing **Σ** adds or subtracts the sum of all whole-number cards (`1, 2, 3, 5, 8`) currently left in your hand. It is blocked if you hold no whole-number cards.',
    followUps: ['How do d/dx and the last-to-zero rule work?', 'How does Zero Power (0 / x⁰) set a target to 1?'],
  },
  {
    keywords: ['break a lim', 'lim shield', '×2/x²', 'shatter'],
    answer:
      'While **lim Active** is on a player, playing **×2** or **x²** on them cannot multiply or square their target—instead it **shatters the lim shield** (`×2` / `x²` is consumed without changing their number). Alternatively, **∇ (Nabla Purge)** strips `lim`, `∫`, and `Δ` all at once and halves the target.',
    followUps: ['How do lim, Δ (Delta), and ∇ (Nabla) effects work?', 'What does Δ ×2 double?'],
  },
  {
    keywords: ['double', 'delta', 'Δ ×2', 'whole-number', 'constant', '√2', 'pi'],
    answer:
      'When the **Δ ×2 Curse** is active on a target, the very next **Number** card (`1, 2, 3, 5, 8`, or constants `√2, e, π`) played on that target applies **2×** its value (for example, `5` becomes `±10`, and `π` becomes `±2π`), then consumes the curse.',
    followUps: ['How do lim, Δ (Delta), and ∇ (Nabla) effects work?', 'How does the ∫ curse block d/dx?'],
  },
  {
    keywords: ['explain number', 'number and constant', 'constant cards', '1 2 3 5 8'],
    answer:
      '**Number & Constant Cards** include whole numbers (**1, 2, 3, 5, 8**) and exact constants (**√2, e, π**). All of them can `+` or `−` (doubled by **Δ ×2**!). Plus each constant has unique exact plays: **√2** offers `×√2` and `÷√2` (`14 → 7√2 ≈ 9.90`), **e** offers `×e`, `eˣ` (`0–5`, e.g. `3 → e³`), and `÷e`, and **π** offers `×π`, `×π/2` (sets up `sin`/`cos = 0`), and `÷π`.',
    followUps: ['Explain Operation and Function cards', 'Explain Special, Calculus, and Complex cards'],
  },
  {
    keywords: ['explain operation', 'operation and function', 'function cards', 'operator'],
    answer:
      '**Operation Cards** (`×2`, `÷2`, `x²`, `√`, `x³`, `∛x`, `x!`, `|x|`, `2ˣ`, `⌊x⌋`) scale, halve, square/cube, root (`√-1 = i`; decimals round), compute factorials (`0!–12!`), take absolute/modulus (`|z|`), powers of 2 (`2ˣ`), or floor targets. **Function Cards** (`ln`, `sin`, `cos`) shrink large real numbers—`ln(1)=0`, `sin(kπ)=0`, `cos((2k+1)π/2)=0` (in Chaos Mode, `sin`/`cos` also add `+3`).',
    followUps: ['Explain Special, Calculus, and Complex cards', 'Explain Number and Constant cards'],
  },
  {
    keywords: ['explain special', 'calculus, and complex', 'complex cards', 'special cards'],
    answer:
      '**Special Cards**: **0** (`x⁰=1`, `4` in Chaos), **Σ** (± hand integer sum), **Δ** (`±2` & `Δ×2` curse), **∅** (blocks target’s next turn), **⊂** (caps target hand to 2 cards until their next turn), and **⇄** (swaps Target Numbers—and hands too in Chaos Mode!). **Calculus & Complex Cards**: **∫** (`+e` curse blocking `d/dx`), **d/dx** (zeros `|z| ≤ 10` or lifts `∫`), **lim** (nudges 1 closer & shields `×2/x²/x³`), **∇** (purges curses/shields & halves), and **i** (`+i, -i, ×i, ×(-i), ×2i, ×i², Re(z)`).',
    followUps: ['How do ∅, ⊂, and ⇄ special cards work?', 'How do lim, Δ (Delta), and ∇ (Nabla) effects work?'],
  },
  {
    keywords: ['limited set', 'how many cards', 'deck size', 'one set', '1 set'],
    answer:
      'Decks scale with the number of players (**players − 1 sets**): **2 players** get **1 set** of Numbers & Constants, **1 set** of Operations & Functions, and **1 set** of Specials & Effects; **3 players** get **2 sets**, **4 players** get **3 sets**, **5 players** get **4 sets**, and **6 players** get **5 sets**.',
    followUps: ['What are all the card types and what does every card do?', 'What happens when the draw pile runs out?'],
  },
  {
    keywords: ['best of 3', 'scoring', 'bonus', 'deciding game', 'tiebreaker'],
    answer:
      'In a **Best of 3** duel, you play 3 games alternating who goes first. Winning awards **1 point**, plus **+1 bonus point** if you reached `0` using `1, 2, 3, 5, 8, √2, e, π`, or `Σ`. Draws give `0` points. If tied after 3 games, a deciding game is played until someone leads!',
    followUps: ['How does the Last Chance Turn work in 2-player games?', 'How do Best of 3, CPU Difficulty, and Daily Zero work?'],
  },
  {
    keywords: ['replay', 'match replay', 'chart', 'history'],
    answer:
      'After any local or LAN match finishes, click **View replay** on the end screen to see a scrollable turn-by-turn log and an SVG line chart tracking every player’s distance to `0`.',
    followUps: ['How do Best of 3, CPU Difficulty, and Daily Zero work?', 'How do we play together in LAN / Wi-Fi Mode?'],
  },
];

const IN_SCOPE_HINTS = [
  'zero',
  'card',
  'deck',
  'hand',
  'target',
  'turn',
  'play',
  'discard',
  'pass',
  'rule',
  'win',
  'lose',
  'loser',
  'safe',
  'draw',
  'tie',
  'chaos',
  'brutal',
  'storm',
  'tremor',
  'cyclone',
  'amnesty',
  'horizon',
  'famine',
  'windfall',
  'plague',
  'detonate',
  'pickpocket',
  'overload',
  'blood pact',
  'morph',
  'nuclear',
  'nuke',
  'double turn',
  'daily',
  'puzzle',
  'replay',
  'duel',
  'multiplayer',
  'lan',
  'wifi',
  'wi-fi',
  'room',
  'host',
  'join',
  'cpu',
  'bot',
  'android',
  'tablet',
  'mobile',
  'install',
  'voice',
  'sound',
  'handoff',
  'calculus',
  'integral',
  'deriv',
  'limit',
  'lim',
  'delta',
  'nabla',
  'sigma',
  'nullify',
  'subset',
  'swap',
  'floor',
  'sqrt',
  'cbrt',
  'cube',
  'square',
  'halve',
  'factorial',
  'modulus',
  'absolute',
  'power',
  'ln',
  'log',
  'sin',
  'cos',
  'trig',
  'complex',
  'imaginary',
  'euler',
  'irrational',
  'modulus',
  'last chance',
  'best of 3',
  'bo3',
  '∫',
  'Δ',
  '∇',
  'Σ',
  '∅',
  '⊂',
  '⇄',
  '⌊',
  '⌋',
  '√',
  'π',
  '⚅',
  '✹',
  '☞',
  '☣',
  '↯',
  '☠',
  '⊙',
  '⏩',
  '❖',
  '☢',
  '◈',
  'd/dx',
  'x²',
  'x³',
  'x!',
  '2ˣ',
  '|x|',
  'blitz',
  'overdrive',
  'chain rule',
  'series sprint',
  'overflow',
  'supercritical',
  'modulo',
  'asymptote',
  'singularity',
  'rush',
  'reflux',
  'roulette',
  'drunken',
  'goddess',
  'overkill',
  'candle',
  'elixir',
  'spiritum',
  'academy',
  'flashcard',
  'flash card',
  'multiple choice',
  'identification',
  'fun fact',
  '6 cards',
  '6-card',
  'hand cap',
  'hand limit',
];

export function answerRulesFallback(
  rawQuestion: string,
  _context?: { format?: GameFormat | string; playerCount?: number }
): { reply: string; followUps: string[] } {
  const q = rawQuestion.toLowerCase().trim();

  // Exact FAQ match first
  const exactFaq = FAQ_ITEMS.find((item) => item.question.toLowerCase() === q);
  if (exactFaq) {
    return { reply: exactFaq.answer, followUps: exactFaq.followUps };
  }

  // Follow-up keyword match
  let bestScore = 0;
  let bestAnswer = '';
  let bestFollowUps: string[] = [];

  for (const entry of FOLLOWUP_ANSWERS) {
    const hits = entry.keywords.reduce((acc, kw) => (q.includes(kw) ? acc + kw.length : acc), 0);
    if (hits > bestScore) {
      bestScore = hits;
      bestAnswer = entry.answer;
      bestFollowUps = entry.followUps;
    }
  }

  for (const item of FAQ_ITEMS) {
    const hits = item.keywords.reduce((acc, kw) => (q.includes(kw) ? acc + kw.length : acc), 0);
    if (hits > bestScore) {
      bestScore = hits;
      bestAnswer = item.answer;
      bestFollowUps = item.followUps;
    }
  }

  if (bestScore > 0) {
    return { reply: bestAnswer, followUps: bestFollowUps };
  }

  const isGameRelated =
    IN_SCOPE_HINTS.some((kw) => q.includes(kw)) || /\b(i|e|pi|0|1|2|3|5|8)\b/.test(q);

  if (!isGameRelated) {
    return {
      reply: `**Outside Tutor Scope:** ${OUT_OF_SCOPE_NOTICE}`,
      followUps: [],
    };
  }

  return {
    reply: `Every match uses the full **32-card standard deck**: **Numbers & Constants** (\`1–8, √2, e, π\`), **Operations & Functions** (\`×2, ÷2, x², √, x³, ∛x, x!, |x|, 2ˣ, ⌊x⌋, ln, sin, cos\`), **Calculus & Complex** (\`∫, d/dx, lim, ∇, i\`), and **Specials** (\`0, Σ, Δ, ∅, ⊂, ⇄\`), plus **11 Chaos cards** in Chaos Mode (max 6 cards/hand). Reach exact **0** to stay safe—the **last player to zero loses**!`,
    followUps: [
      'What are all the card types and what does every card do?',
      'How do d/dx and the last-to-zero rule work?',
      'How does Chaos Mode work?',
    ],
  };
}
