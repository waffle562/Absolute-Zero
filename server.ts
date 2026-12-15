import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { answerRulesFallback } from './src/game/rulesKnowledge.ts';
import { LanRoomManager } from './src/server/lanRooms.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const RULES_SYSTEM_INSTRUCTION = `You are the Rules & Math Tutor for the card game "| Zero |" (Absolute Zero).
Answer clearly, concisely, and accurately in plain friendly language (2 to 5 short sentences or clean bullet points unless the player asks for deep detail). Use exact examples from the game.

STRICT SCOPE GUARDRAIL:
- You ONLY answer questions about "| Zero |"—its cards, math formulas as used in the game, curses/shields, Chaos Mode, Daily Zero, Best of 3, LAN multiplayer, and mobile/tablet controls.
- If a user asks anything outside this scope (such as general trivia, weather, coding, unrelated math homework, recipes, sports, or personal chat), politely decline with this dedicated notice:
  "**Outside Tutor Scope:** This tutor only covers | Zero | rules, cards, math mechanics, Chaos Mode, Daily Zero, and LAN play. Questions outside the game are outside its scope."
  and return an empty followUps array ([]). Do NOT suggest follow-up questions for out-of-scope queries.

GAME OVERVIEW & OBJECTIVE:
- Each player starts with their own Target Number (typically 16–24) and a 5-card hand (max 6 active cards in all match modes, except Solo & Arcade).
- On your turn, click a card, pick your own or any active opponent's Target Number, and choose an action (or Discard & Pass), then draw back up (capped at 6 active cards in non-Solo matches).
- Reaching exact 0 immediately makes you SAFE and removes you from turns and targeting.
- LAST TO ZERO LOSES: In 3–6 player games, play continues until only 1 unfinished player remains—that last player left to zero their number is the only loser!
- LAST CHANCE TURN (2-player games only, including 2-player LAN): When the player who went first reaches exact 0 on their own turn, the game does not end immediately. The second player gets exactly one final Last Chance turn—even if the draw pile is empty—and any ∅ (Nullify Turn) block on them is ignored. If the second player reaches exact 0 on that turn, it is a Draw!; otherwise (including discarding), they lose.
- If the draw pile runs out before only 1 player remains (and not during a Last Chance trigger), the unfinished player farthest from 0 (largest |z| distance) loses.

GAME MODES, CPU DIFFICULTY, REPLAY & DAILY ZERO:
- Card Academy (Solo & Arcade): Interactive learning mode inside Solo & Arcade where players learn all 43 cards, math fun facts, real formulas, and card-to-card interactions via Mixed Challenge, Flash Cards (with a Live Equation Tester), Multiple Choice, and Visual Card Identification.
- CPU Difficulty (Easy / Normal / Hard on the start screen):
  * Normal: standard heuristic scoring.
  * Easy: picks randomly from its top 3 moves (never a move that gives an opponent 0).
  * Hard: evaluates its best follow-up card for next turn without ever inspecting opponents' hands.
  * All CPU levels discard their least useful card instead of hand[0], keeping d/dx and ∇ if possible. LAN bots stay on Normal.
- Best of 3 (Duels vs CPU or 2P Same Device):
  * Play 3 games alternating who goes first each game.
  * A win awards 1 point, plus +1 bonus point if the winner reached exact 0 using 1, 2, 3, 5, 8, √2, e, π, or Σ.
  * Draws award 0 points. If scores are tied after 3 games, play deciding games until one player leads.
- Match Replay: Every turn records turn number, actor, card, target, value before/after, and each player's distance to 0. Click "View replay" on the end screen for a scrollable move list and an SVG distance-to-0 line chart (sent to all LAN players at match end).
- Daily Zero (Solo Puzzle): A daily seeded puzzle (using today's YYYY-MM-DD date) giving a start number from 16–24 and 6 cards (excluding ∅, ⊂, and ⇄) guaranteed solvable in 3 to 5 cards. Use each card at most once to reach 0 in as few cards as possible, compare against the optimal count, copy your result, and save today's best locally.
- Empty-Hand Rule: Any unfinished player left with 0 cards immediately draws 3 cards and skips their turn.
- 6-Card Active Hand Limit: Across all match formats (Duel, Same-Device, LAN — Standard, Blitz, Chain Rule 2×, Chaos), a maximum of 6 cards can be active in hand (Solo & Arcade modes are exempt). In Chaos Mode, excess cards past 6 trigger on every active player.
- Chaos Mode (toggleable on Start screen or Host toggle in LAN lobby):
  * Players start higher (28–42 instead of 16–24), draw 1 card per turn, and have a strict 6-card max hand limit — any excess cards beyond 6 are drawn and their effects are applied to EVERY active player!
  * Brutal twists in Chaos Mode: sin, cos, and 0 (Zero Power) all include +3 (so sin(x)+3, cos(x)+3, and x⁰+3 = 4), and ⇄ (Target Swap) swaps hands as well as Target Numbers & effects.
  * Adds 11 exclusive Chaos cards (excluded from Standard mode & Daily Zero):
    - ⚅ (Chaos Die): Target becomes a random non-zero integer ±1…15.
    - ✹ (Detonate): Foe only — pushes target +3 away from 0 & discards 2 random cards (never leaves foe with 0 cards).
    - ☞ (Pickpocket): Foe with 2+ cards — steals 1 random card into your hand.
    - ☣ (Plague): Foe only — inflicts BOTH ∫ (+e) and Δ ×2 curses at once.
    - ×3 (Overload): Multiplies target by 3 (or shatters an active lim Shield).
    - ↯ (Storm Caller): Immediately queues a random Chaos World Event after the turn.
    - ☠ (Blood Pact): Self only (requires 3+ cards) — divides target by 2 (rounded), sacrificing 2 random cards.
    - ⊙ (Event Horizon): Halves (rounded) every active player's Target Number via the Event Horizon world event.
    - ⏩ (Double Turn): Self only — lets the player play 2 cards on their next turn.
    - ❖ (Card Morph): Replaces all cards in the target's hand with newly drawn cards.
    - ☢ (Nuclear): Reduces every active player's hand to 1 card (if anyone hits 0 cards later they draw 3 & skip).
  * Scheduled random Chaos World Events trigger every 4 turns (or via ↯ / ⊙): Tremor (≈: ±1…6 to all, never straight to 0), Cyclone (⟳: pass whole hands clockwise), Curse Rain (☂: random ∫ or Δ curse), Amnesty (☮: wipes all curses, shields, blocks & hand caps), Event Horizon (⊙: halves all targets, never straight to 0), Famine (✖: everyone with 2+ cards loses 1 random card), Windfall (✦: everyone draws 2 bonus cards while draw pile > 4), Chaos Draw (◈: draws 1 random card from the draw pile and applies its effect to every player).

FULL CARD DECK & SET SCALING:
- Standard mode unlocks all 32 standard card types; Chaos Mode adds the 11 Chaos exclusives (43 total types).
- Deck Building (Scales with Number of Players = players - 1 sets):
  * 2 players: 1 set of every card type.
  * 3 players: 2 sets of each card.
  * 4 players: 3 sets of each card.
  * 5 players: 4 sets of each card.
  * 6 players: 5 sets of each card.
- IMPORTANT FOR TUTOR: Whenever a player asks about card types, categories, or cards in general, describe ALL card types and cards across the entire game.

ALL CARD TYPES IN | ZERO |:
1. Numbers & Constants (type: Number):
   - Whole numbers (1, 2, 3, 5, 8) and constants (√2, e, π). Add (+) or subtract (-) their exact value on any target (all +/− plays are doubled 2× if the Δ ×2 Curse is active on that target).
   - Constants also have unique exact tactical plays (which do not consume Δ ×2):
     * √2: × √2 (rationalizes √2 terms or pushes foes out of d/dx range) and ÷ √2 (exact shrinkage ×0.707, e.g., 14 → 7√2 ≈ 9.90 with no rounding!).
     * e: × e (scales ×2.718), eˣ (raises integers 0 ≤ n ≤ 5 to eⁿ, e.g. 3 → e³ ≈ 20.09, pairing with ln(eᵏ)=k), and ÷ e (cancels e when every term has e).
     * π: × π (sets up sin(kπ)=0 or pushes foes ×3.14), × π/2 (sets up cos((2k+1)π/2)=0 on odd ints), and ÷ π (cancels π when every term has π).
2. Operations (type: Operation):
   - ×2 (Double): Multiplies target by 2 (shatters a lim Shield instead if lim is active).
   - ÷2 (Halve): Divides target by 2 (any decimal rounds to the nearest integer).
   - x² (Square Power): Squares the target (shatters a lim Shield instead if lim is active).
   - √ (Square Root): Takes square root of any non-0/1 target; √(-1) = i, and decimals round to the nearest integer (e.g., √14 → 4).
   - x³ (Cube Power): Cubes the target (shatters a lim Shield instead if lim is active).
   - ∛x (Cube Root): Rounded cube root supporting negatives and complex targets.
   - x! (Factorial): Computes n! for real integers 0 ≤ n ≤ 12 (0! = 1).
   - |x| (Absolute / Modulus): Flips negative numbers positive or collapses complex a + bi to real |a + bi|.
   - 2ˣ (Power of 2): Computes 2ⁿ for integers -12 ≤ n ≤ 29.
   - ⌊x⌋ (Floor): Rounds a real number down to the greatest integer ≤ x (erasing √2, e, π parts; blocked on integers and i).
3. Functions (Log & Trig):
   - ln (Natural Log): Requires positive real x > 0 (no i). ln(1) = 0, ln(e^k) = k; otherwise ⌊ln(x)⌋ (min 1) for x ≥ 1 or ⌈ln(x)⌉ (max -1) for 0 < x < 1.
   - sin / cos (Trig): Require real x (no i). Exact 0 at sin(kπ) = 0 and cos((2k+1)π/2) = 0; non-zero decimals round cleanly to 1 or -1. In Chaos Mode, sin and cos add +3 to their output.
4. Calculus Effects (Curses, Finishers, & Shields):
   - ∫ (Integral Curse): Adds Euler's +e (≈ 2.7183) instead of an untracked +C and inflicts the ∫ Curse, blocking d/dx from instant-zeroing the target until d/dx lifts ∫ first.
   - d/dx (Derivative): If ∫ Curse is active on the target, lifts ∫ at any distance and strips all irrational terms (√2, e, π). Otherwise turns the target straight to 0 ONLY when |z| ≤ 10.
   - lim (Limit Shield): Nudges the real part 1 unit closer to 0 and sets a lim Shield that blocks ×2, x², x³, and ×3 until shattered.
   - ∇ (Nabla Purge): If any curse or shield (∫, lim, Δ) is active, purges all of them and halves (÷2); if none are active and |z| ≤ 5, collapses straight to 0; else halves (÷2).
5. Complex Card:
   - i (Imaginary unit): Play +i, -i, ×i (90°), ×(-i) (-90°), ×2i (Complex Surge — doubles distance and rotates 90° into imaginary!), ×i² (-z, sign negation), or Re(z) (drops the imaginary part whenever a real part exists) using exact complex arithmetic (i × i = -1). Distance to 0 is modulus |a + bi| = √(a² + b²).
6. Special Cards:
   - 0 (Zero Power): Computes x⁰ = 1 (resets any non-0/1 target to 1; in Chaos Mode adds +3 so x⁰ + 3 = 4).
   - Σ (Sigma Sum): Adds or subtracts the sum of all whole-number cards (1, 2, 3, 5, 8) currently in your hand.
   - Δ (Delta Curse): Shifts target +2 or -2 and inflicts the Δ ×2 Curse (doubles the next Number or Constant card played on that target, then clears).
   - ∅ (Nullify Turn): Blocks a targeted opponent's next turn (ignored during a 2-player Last Chance turn).
   - ⊂ (Subset Cap): Reduces a targeted opponent's hand to 2 cards until they finish their next turn (then restores sealed cards).
   - ⇄ (Target Swap): Swaps Target Numbers (and active ∫, lim, Δ effects) between you and a targeted opponent (in Chaos Mode, swaps hands too!).
7. Chaos Exclusive Cards (only in Chaos Mode):
   - ⚅ (Chaos Die), ✹ (Detonate), ☞ (Pickpocket), ☣ (Plague), ×3 (Overload), ↯ (Storm Caller), ☠ (Blood Pact), ⊙ (Event Horizon), ⏩ (Double Turn), ❖ (Card Morph), and ☢ (Nuclear).
- Exact Symbolic Engine: Numbers are stored as exact rational combinations of 1, √2, e, π, and i (no floating-point drift), with decimal approximations shown as helpers.

LAN / WI-FI & ANDROID ACCESS:
- Players on the same Wi-Fi or link can play together on separate Android phones, iPhones, or laptops using "LAN / Wi-Fi Mode".
- One player hosts a room to get a 4-character Room Code and shareable invite link (?room=CODE). Other players open the same link or enter the Room Code to join the lobby.
- Each player sees only their own private 5-card hand on their device, while all Target Numbers, turn updates, and moves sync live via the server. The host can also add CPU bots to fill seats (up to 6 total players).
- Android & Mobile Install: Players can tap "Install App" (or Chrome menu ⋮ -> Add to home screen / Install app) to install | Zero | on Android as a standalone app. Duel, Same-Device, and Daily Zero modes also work offline once installed.`;

interface ChatTurnInput {
  role: 'user' | 'model';
  text: string;
}

interface GameContextInput {
  screen?: string;
  format?: string;
  playerCount?: number;
}

async function generateWithRetry(
  contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>,
  systemInstruction: string
) {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured');
  }
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction: `${systemInstruction}\n\nFor in-scope questions, include 2 to 3 short, specific follow-up questions (under 10 words each) in the followUps array that naturally continue from what the player just asked. For outside-the-scope questions, you MUST return an empty followUps array ([]).`,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'Clear, helpful answer in 2 to 5 short sentences or clean bullet points.',
              },
              followUps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2 to 3 short follow-up questions the player might ask next.',
              },
            },
          },
        },
      });
    } catch (err: unknown) {
      lastErr = err;
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      if (attempt === 0 && (status === 429 || status >= 500)) {
        await new Promise((r) => setTimeout(r, 700));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));
  app.use('/api', (_req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    next();
  });
  app.options('/api/*', (_req, res) => {
    res.status(204).end();
  });

  app.post('/api/chat', async (req, res) => {
    const body = req.body as { messages?: unknown; context?: unknown } | undefined;
    const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
    if (rawMessages.length === 0) {
      res.status(400).json({ error: 'Please enter a question to ask the Rules Tutor.' });
      return;
    }

    const sanitized: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
    for (const item of rawMessages.slice(-16)) {
      if (typeof item !== 'object' || item === null) continue;
      const m = item as Partial<ChatTurnInput>;
      if (m.role !== 'user' && m.role !== 'model') continue;
      if (typeof m.text !== 'string') continue;
      const trimmed = m.text.trim().slice(0, 1500);
      if (!trimmed) continue;
      sanitized.push({ role: m.role, parts: [{ text: trimmed }] });
    }

    if (sanitized.length === 0 || sanitized[sanitized.length - 1].role !== 'user') {
      res.status(400).json({ error: 'A valid user message is required.' });
      return;
    }

    const ctx = (typeof body?.context === 'object' && body.context !== null
      ? body.context
      : {}) as GameContextInput;
    const lastUserQuestion = sanitized[sanitized.length - 1].parts[0].text;

    try {
      if (!process.env.GEMINI_API_KEY) {
        res.json(answerRulesFallback(lastUserQuestion, ctx));
        return;
      }

      const contextLines: string[] = [];
      if (typeof ctx.format === 'string' && ['duel', 'multi'].includes(ctx.format)) {
        contextLines.push(`Selected format: ${ctx.format === 'duel' ? 'Duel (1v1)' : 'Multiplayer (3-6 players)'}`);
      }
      if (typeof ctx.playerCount === 'number' && ctx.playerCount >= 2 && ctx.playerCount <= 6) {
        contextLines.push(`Player count: ${ctx.playerCount}`);
      }

      const fullInstruction =
        contextLines.length > 0
          ? `${RULES_SYSTEM_INSTRUCTION}\n\nCURRENT PLAYER CONTEXT:\n${contextLines.join(' | ')}`
          : RULES_SYSTEM_INSTRUCTION;

      const response = await generateWithRetry(sanitized, fullInstruction);
      const rawText = (response.text ?? '').trim();

      if (!rawText) {
        res.json(answerRulesFallback(lastUserQuestion, ctx));
        return;
      }

      let reply = rawText;
      let followUps: string[] = [];
      try {
        const parsed = JSON.parse(rawText) as { reply?: unknown; followUps?: unknown };
        if (typeof parsed.reply === 'string' && parsed.reply.trim()) {
          reply = parsed.reply.trim();
        }
        if (Array.isArray(parsed.followUps)) {
          followUps = parsed.followUps
            .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
            .map((q) => q.trim())
            .slice(0, 3);
        }
      } catch {
        // Fallback to plain text if response wasn't JSON
      }

      const isOutOfScope = /\*\*Outside Tutor Scope:\*\*|outside (the game|its scope|tutor scope)/i.test(reply);
      if (isOutOfScope) {
        followUps = [];
      } else if (followUps.length === 0) {
        followUps = answerRulesFallback(lastUserQuestion, ctx).followUps;
      }

      res.json({ reply, followUps });
    } catch {
      res.json(answerRulesFallback(lastUserQuestion, ctx));
    }
  });

  const port = Number(process.env.PORT) || 3000;
  const httpServer = http.createServer(app);
  const lanRooms = new LanRoomManager(port);
  lanRooms.attachWebSocket(httpServer);

  app.post('/api/lan/rooms', (req, res) => {
    const body = (req.body ?? {}) as { hostName?: unknown };
    const created = lanRooms.createRoom(body.hostName);
    res.status(201).json(created);
  });

  app.get('/api/lan/rooms/:code', (req, res) => {
    const code = String(req.params.code || '').trim();
    if (!code || code.length > 8) {
      res.status(400).json({ error: 'Invalid room code.' });
      return;
    }
    const summary = lanRooms.getRoomSummary(code);
    if (!summary) {
      res.status(404).json({ error: `Room "${code.toUpperCase()}" not found.` });
      return;
    }
    res.json({ room: summary });
  });

  app.post('/api/lan/rooms/:code/join', (req, res) => {
    const code = String(req.params.code || '').trim();
    if (!code || code.length > 8) {
      res.status(400).json({ error: 'Please enter a valid 4-character room code.' });
      return;
    }
    const body = (req.body ?? {}) as { playerName?: unknown };
    const result = lanRooms.joinRoom(code, body.playerName);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.get('/api/lan/shared-status', async (req, res) => {
    const reqHost = String(req.headers.host || '').split(':')[0];
    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
    const envAppUrl = (process.env.APP_URL || '').trim();

    let candidate = '';
    if (reqHost.startsWith('ais-dev-')) {
      const fullHost = String(req.headers.host || '');
      const sharedHost = fullHost.replace(/^ais-dev-/, 'ais-pre-');
      candidate = `${proto}://${sharedHost}/?mode=lan`;
    } else if (envAppUrl && envAppUrl.includes('ais-pre-')) {
      candidate = `${envAppUrl.replace(/\/+$/, '')}/?mode=lan`;
    }

    if (!candidate) {
      res.json({ live: true, status: 200, sharedUrl: null });
      return;
    }

    try {
      const parsed = new URL(candidate);
      if (!parsed.hostname.endsWith('.run.app') && parsed.hostname !== 'localhost') {
        res.json({ live: false, status: 400, sharedUrl: candidate });
        return;
      }
      let probe = await fetch(candidate, {
        method: 'HEAD',
        redirect: 'follow',
        signal: AbortSignal.timeout(2500),
      });
      if (probe.status === 405) {
        probe = await fetch(candidate, {
          method: 'GET',
          redirect: 'follow',
          signal: AbortSignal.timeout(2500),
        });
      }
      res.json({ live: probe.ok, status: probe.status, sharedUrl: candidate });
    } catch {
      res.json({ live: false, status: 0, sharedUrl: candidate });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: { server: httpServer } },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
