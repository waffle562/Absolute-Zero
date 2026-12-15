import crypto from 'node:crypto';
import type http from 'node:http';
import os from 'node:os';
import { WebSocket, WebSocketServer } from 'ws';
import {
  buildDeck,
  CARD_META,
  chooseCpuMove,
  enforceMaxActiveHand,
  getCardActionsForTarget,
  MAX_ACTIVE_HAND_CARDS,
  pullCardsFromPiles,
  resolveChaosHandOverflow,
  runChaosEvent,
  type ActionOption,
  type CardInstance,
  type PlayerState,
} from '../game/cards.ts';
import type {
  LanGameSnapshot,
  LanLastPlayEvent,
  LanPublicPlayer,
  LanRoomSummary,
  LanRoomView,
  LanSeatInfo,
  LanSharedChatItem,
  ReplayEntry,
  ReplayPlayerDistance,
} from '../game/lanTypes.ts';
import {
  CHAOS_START_MIN,
  CHAOS_START_SPAN,
  type ChaosEventKind,
  type ChaosTrigger,
  makeChaosRng,
  nextChaosCountdown,
  pickRandomIndices,
  randomChaosSeed,
  resolveChaosTrigger,
  rollNonZeroInt,
} from '../game/chaos.ts';
import {
  buildStartValueForRuleset,
  isValidRuleset,
  RULESETS,
  type RulesetId,
} from '../game/rulesets.ts';
import { distanceToZero, formatValue, isZero, valFromInt } from '../game/mathEngine.ts';

interface ServerSeat {
  playerId: string;
  token: string;
  name: string;
  isHost: boolean;
  isCPU: boolean;
  connected: boolean;
  ws: WebSocket | null;
}

interface ServerGameState {
  players: PlayerState[];
  firstPlayerIdx: number;
  lastChanceActive: boolean;
  isDraw: boolean;
  turnIdx: number;
  turnNumber: number;
  playsRemaining: number;
  drawPile: CardInstance[];
  discardPile: CardInstance[];
  lastLog: string;
  lastPlay: LanLastPlayEvent | null;
  playSeq: number;
  gameOver: boolean;
  loserIdx: number | null;
  tiedLoserIdxs: number[];
  winSubtitle: string;
  initialDistances: ReplayPlayerDistance[];
  replayHistory: ReplayEntry[];
  ruleset: RulesetId;
  chaos: boolean;
  chaosSeed: number;
  chaosCountdown: number;
  pendingChaosEvent: ChaosTrigger | null;
  lastChaosEvent: { kind: ChaosEventKind; turnNumber: number; detail?: string } | null;
  turnTimerEndsAt: number | null;
}

interface ServerRoom {
  code: string;
  phase: 'lobby' | 'playing';
  seats: ServerSeat[];
  sharedChat: LanSharedChatItem[];
  ruleset: RulesetId;
  chaos: boolean;
  game: ServerGameState | null;
  aiTimer: ReturnType<typeof setTimeout> | null;
  turnTimer: ReturnType<typeof setTimeout> | null;
  lastActivity: number;
}

interface AuthedSocket extends WebSocket {
  isAlive?: boolean;
  roomCode?: string;
  playerId?: string;
}

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS = 6;
const ROOM_IDLE_TTL_MS = 2 * 60 * 60 * 1000;

function generateRoomCode(existing: Map<string, ServerRoom>): string {
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += ROOM_ALPHABET[crypto.randomInt(0, ROOM_ALPHABET.length)];
    }
    if (!existing.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
}

function sanitizePlayerName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/\s+/g, ' ').trim().slice(0, 20);
  return cleaned || fallback;
}

function makeUniqueName(desired: string, existingNames: string[]): string {
  const lower = new Set(existingNames.map((n) => n.toLowerCase()));
  if (!lower.has(desired.toLowerCase())) return desired;
  for (let suffix = 2; suffix <= 20; suffix++) {
    const candidate = `${desired.slice(0, 15)} (${suffix})`;
    if (!lower.has(candidate.toLowerCase())) return candidate;
  }
  return `${desired.slice(0, 14)}-${crypto.randomInt(10, 99)}`;
}

function randStartTarget(chaos = false): number {
  return chaos ? CHAOS_START_MIN + crypto.randomInt(0, CHAOS_START_SPAN) : 16 + crypto.randomInt(0, 9);
}

function snapshotDistances(players: PlayerState[]): ReplayPlayerDistance[] {
  return players.map((p) => ({
    idx: p.idx,
    name: p.name,
    dist: distanceToZero(p.value),
    valueStr: formatValue(p.value),
    finished: p.finished,
  }));
}

function safeTokenEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getLanUrls(port: number, roomCode: string): string[] {
  const urls: string[] = [];
  const ifaces = os.networkInterfaces();
  for (const entries of Object.values(ifaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === 'IPv4' && !info.internal) {
        urls.push(`http://${info.address}:${port}/?room=${roomCode}`);
      }
    }
  }
  return urls.slice(0, 4);
}

export class LanRoomManager {
  private rooms = new Map<string, ServerRoom>();
  private port: number;
  private wss: WebSocketServer | null = null;
  private cleanupInterval: ReturnType<typeof setInterval> | null = null;
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;

  constructor(port: number) {
    this.port = port;
    this.cleanupInterval = setInterval(() => {
      const now = Date.now();
      for (const [code, room] of this.rooms.entries()) {
        if (now - room.lastActivity > ROOM_IDLE_TTL_MS) {
          this.clearAiTimer(room);
          this.clearTurnTimer(room);
          this.rooms.delete(code);
        }
      }
    }, 5 * 60 * 1000);
  }

  attachWebSocket(httpServer: http.Server): void {
    const wss = new WebSocketServer({ noServer: true });
    this.wss = wss;

    httpServer.on('upgrade', (req, socket, head) => {
      const pathname = (req.url || '').split('?')[0];
      if (pathname !== '/ws') return;
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    });

    wss.on('connection', (rawWs) => {
      const ws = rawWs as AuthedSocket;
      ws.isAlive = true;

      ws.on('pong', () => {
        ws.isAlive = true;
      });

      ws.on('message', (data) => {
        if (typeof data !== 'string' && !Buffer.isBuffer(data)) return;
        const text = data.toString('utf8');
        if (text.length > 16_384) return;

        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(text) as Record<string, unknown>;
        } catch {
          return;
        }
        if (!msg || typeof msg.type !== 'string') return;
        this.handleWsMessage(ws, msg);
      });

      ws.on('close', () => {
        this.handleWsDisconnect(ws);
      });
    });

    this.heartbeatInterval = setInterval(() => {
      if (!this.wss) return;
      for (const client of this.wss.clients) {
        const sock = client as AuthedSocket;
        if (sock.isAlive === false) {
          sock.terminate();
          continue;
        }
        sock.isAlive = false;
        sock.ping();
      }
    }, 25_000);
  }

  dispose(): void {
    if (this.cleanupInterval) clearInterval(this.cleanupInterval);
    if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
    for (const room of this.rooms.values()) {
      this.clearAiTimer(room);
      this.clearTurnTimer(room);
    }
    this.wss?.close();
  }

  createRoom(hostNameInput: unknown): {
    roomCode: string;
    playerId: string;
    token: string;
    room: LanRoomView;
  } {
    const code = generateRoomCode(this.rooms);
    const playerId = crypto.randomUUID();
    const token = crypto.randomBytes(24).toString('hex');
    const name = sanitizePlayerName(hostNameInput, 'Player 1');

    const room: ServerRoom = {
      code,
      phase: 'lobby',
      seats: [
        {
          playerId,
          token,
          name,
          isHost: true,
          isCPU: false,
          connected: false,
          ws: null,
        },
      ],
      sharedChat: [],
      ruleset: 'standard',
      chaos: false,
      game: null,
      aiTimer: null,
      turnTimer: null,
      lastActivity: Date.now(),
    };

    this.rooms.set(code, room);
    return {
      roomCode: code,
      playerId,
      token,
      room: this.buildRoomView(room, playerId),
    };
  }

  getRoomSummary(rawCode: string): LanRoomSummary | null {
    const code = rawCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) return null;
    return {
      code: room.code,
      phase: room.phase,
      playerCount: room.seats.length,
      maxPlayers: MAX_PLAYERS,
      seatNames: room.seats.map((s) => s.name),
    };
  }

  joinRoom(
    rawCode: string,
    playerNameInput: unknown
  ):
    | { ok: true; roomCode: string; playerId: string; token: string; room: LanRoomView }
    | { ok: false; status: number; error: string } {
    const code = rawCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, status: 404, error: `Room "${code}" was not found.` };
    }
    if (room.phase !== 'lobby') {
      return { ok: false, status: 409, error: 'That match has already started. Wait for the next round.' };
    }
    if (room.seats.length >= MAX_PLAYERS) {
      return { ok: false, status: 409, error: 'Room is full (maximum 6 players).' };
    }

    const fallbackName = `Player ${room.seats.length + 1}`;
    const desired = sanitizePlayerName(playerNameInput, fallbackName);
    const uniqueName = makeUniqueName(
      desired,
      room.seats.map((s) => s.name)
    );

    const playerId = crypto.randomUUID();
    const token = crypto.randomBytes(24).toString('hex');

    room.seats.push({
      playerId,
      token,
      name: uniqueName,
      isHost: false,
      isCPU: false,
      connected: false,
      ws: null,
    });
    room.lastActivity = Date.now();
    this.broadcastRoom(room);

    return {
      ok: true,
      roomCode: room.code,
      playerId,
      token,
      room: this.buildRoomView(room, playerId),
    };
  }

  private clearAiTimer(room: ServerRoom): void {
    if (room.aiTimer) {
      clearTimeout(room.aiTimer);
      room.aiTimer = null;
    }
  }

  private clearTurnTimer(room: ServerRoom): void {
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }
  }

  private sendJson(ws: WebSocket | null, payload: unknown): void {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify(payload));
  }

  private sendError(ws: WebSocket | null, message: string): void {
    this.sendJson(ws, { type: 'room:error', message });
  }

  private buildRoomView(room: ServerRoom, viewerPlayerId: string): LanRoomView {
    const viewerSeatIdx = room.seats.findIndex((s) => s.playerId === viewerPlayerId);
    const viewerSeat = viewerSeatIdx >= 0 ? room.seats[viewerSeatIdx] : null;

    const seats: LanSeatInfo[] = room.seats.map((s, idx) => ({
      idx,
      playerId: s.playerId,
      name: s.name,
      isHost: s.isHost,
      isCPU: s.isCPU,
      connected: s.connected,
    }));

    let gameSnapshot: LanGameSnapshot | null = null;
    if (room.phase === 'playing' && room.game) {
      const g = room.game;
      const myIdx = Math.max(
        0,
        room.seats.findIndex((s) => s.playerId === viewerPlayerId)
      );
      const players: LanPublicPlayer[] = g.players.map((p, idx) => {
        const seat = room.seats[idx];
        return {
          idx: p.idx,
          playerId: seat?.playerId ?? `p-${idx}`,
          name: p.name,
          isCPU: p.isCPU,
          connected: seat ? seat.connected : false,
          value: p.value,
          integralActive: p.integralActive,
          limitActive: Boolean(p.limitActive),
          deltaActive: Boolean(p.deltaActive),
          skipNextTurn: Boolean(p.skipNextTurn),
          handCapActive: Boolean(p.handCapActive),
          doubleTurnNext: Boolean(p.doubleTurnNext),
          finished: p.finished,
          finishOrder: p.finishOrder,
          handCount: p.hand.length,
        };
      });

      const myPlayer = g.players[myIdx];
      gameSnapshot = {
        players,
        myIdx,
        myHand: myPlayer ? myPlayer.hand : [],
        turnIdx: g.turnIdx,
        turnNumber: g.turnNumber,
        drawPileCount: g.drawPile.length,
        topDiscard: g.discardPile.length > 0 ? g.discardPile[g.discardPile.length - 1] : null,
        lastLog: g.lastLog,
        lastPlay: g.lastPlay,
        lastChanceActive: g.lastChanceActive,
        gameOver: g.gameOver,
        isDraw: g.isDraw,
        loserIdx: g.loserIdx,
        tiedLoserIdxs: g.tiedLoserIdxs,
        winSubtitle: g.winSubtitle,
        initialDistances: g.gameOver ? g.initialDistances : undefined,
        replayHistory: g.gameOver ? g.replayHistory : undefined,
        ruleset: g.ruleset,
        chaos: g.chaos,
        chaosCountdown: g.chaosCountdown,
        lastChaosEvent: g.lastChaosEvent,
        playsRemaining: g.playsRemaining,
        turnTimerEndsAt: g.turnTimerEndsAt,
      };
    }

    return {
      code: room.code,
      phase: room.phase,
      myPlayerId: viewerPlayerId,
      isHost: Boolean(viewerSeat?.isHost),
      seats,
      lanUrls: getLanUrls(this.port, room.code),
      sharedChat: room.sharedChat,
      ruleset: room.ruleset,
      chaos: room.chaos,
      game: gameSnapshot,
    };
  }

  private broadcastRoom(room: ServerRoom): void {
    for (const seat of room.seats) {
      if (seat.ws && seat.ws.readyState === WebSocket.OPEN) {
        this.sendJson(seat.ws, {
          type: 'room:state',
          room: this.buildRoomView(room, seat.playerId),
        });
      }
    }
  }

  private authenticateSocket(ws: AuthedSocket): { room: ServerRoom; seat: ServerSeat; seatIdx: number } | null {
    if (!ws.roomCode || !ws.playerId) return null;
    const room = this.rooms.get(ws.roomCode);
    if (!room) return null;
    const seatIdx = room.seats.findIndex((s) => s.playerId === ws.playerId);
    if (seatIdx === -1) return null;
    return { room, seat: room.seats[seatIdx], seatIdx };
  }

  private handleWsMessage(ws: AuthedSocket, msg: Record<string, unknown>): void {
    if (msg.type === 'auth') {
      const code = typeof msg.roomCode === 'string' ? msg.roomCode.trim().toUpperCase() : '';
      const playerId = typeof msg.playerId === 'string' ? msg.playerId.trim() : '';
      const token = typeof msg.token === 'string' ? msg.token.trim() : '';

      const room = this.rooms.get(code);
      if (!room) {
        this.sendError(ws, 'Room no longer exists.');
        return;
      }
      const seat = room.seats.find((s) => s.playerId === playerId);
      if (!seat || !token || !safeTokenEquals(seat.token, token)) {
        this.sendError(ws, 'Invalid room session. Please rejoin.');
        return;
      }

      if (seat.ws && seat.ws !== ws && seat.ws.readyState === WebSocket.OPEN) {
        seat.ws.close(4000, 'Replaced by newer connection');
      }

      ws.roomCode = code;
      ws.playerId = playerId;
      seat.ws = ws;
      seat.connected = true;
      room.lastActivity = Date.now();
      this.broadcastRoom(room);
      return;
    }

    const auth = this.authenticateSocket(ws);
    if (!auth) {
      this.sendError(ws, 'Not connected to a room.');
      return;
    }

    const { room, seat, seatIdx } = auth;
    room.lastActivity = Date.now();

    switch (msg.type) {

      case 'room:addCpu': {
        if (!seat.isHost || room.phase !== 'lobby') return;
        if (room.seats.length >= MAX_PLAYERS) {
          this.sendError(ws, 'Room already has 6 players.');
          return;
        }
        const cpuNum = room.seats.filter((s) => s.isCPU).length;
        const cpuPersonas = ['Ada Vector', 'Gauss Prime', 'Euler Spark', 'Noether Guard', 'Hypatia Star', 'Pythagoras Jr.'];
        const chosenPersona = cpuPersonas[cpuNum % cpuPersonas.length];
        const cpuName = makeUniqueName(
          chosenPersona,
          room.seats.map((s) => s.name)
        );
        room.seats.push({
          playerId: `cpu-${crypto.randomUUID()}`,
          token: crypto.randomBytes(16).toString('hex'),
          name: cpuName,
          isHost: false,
          isCPU: true,
          connected: true,
          ws: null,
        });
        this.broadcastRoom(room);
        break;
      }

      case 'room:removeSeat': {
        if (!seat.isHost || room.phase !== 'lobby') return;
        const targetId = typeof msg.targetPlayerId === 'string' ? msg.targetPlayerId : '';
        if (!targetId || targetId === seat.playerId) return;
        const idx = room.seats.findIndex((s) => s.playerId === targetId);
        if (idx === -1) return;
        const [removed] = room.seats.splice(idx, 1);
        if (removed.ws && removed.ws.readyState === WebSocket.OPEN) {
          this.sendJson(removed.ws, { type: 'room:kicked', message: 'You were removed from the room by the host.' });
          removed.ws.close();
        }
        this.broadcastRoom(room);
        break;
      }

      case 'room:setChaos':
      case 'room:setChaotic': {
        if (!seat.isHost || room.phase !== 'lobby') return;
        const enabled = Boolean(msg.chaos ?? msg.chaoticMode);
        room.chaos = enabled;
        room.ruleset = enabled ? 'chaos' : 'standard';
        this.broadcastRoom(room);
        break;
      }

      case 'room:setRuleset': {
        if (!seat.isHost || room.phase !== 'lobby') return;
        if (!isValidRuleset(msg.ruleset)) return;
        room.ruleset = msg.ruleset;
        room.chaos = msg.ruleset === 'chaos';
        this.broadcastRoom(room);
        break;
      }

      case 'room:start': {
        if (!seat.isHost || room.phase !== 'lobby') return;
        if (room.seats.length < 2) {
          this.sendError(ws, 'At least 2 players are needed to start.');
          return;
        }
        this.startMatch(room);
        break;
      }

      case 'game:play': {
        if (room.phase !== 'playing' || !room.game || room.game.gameOver) return;
        if (seatIdx !== room.game.turnIdx) {
          this.sendError(ws, 'Wait for your turn.');
          return;
        }
        const cardUid = Number(msg.cardUid);
        const targetIdx = Number(msg.targetIdx);
        const actionIdx = Number(msg.actionIdx);
        if (!Number.isInteger(cardUid) || !Number.isInteger(targetIdx) || !Number.isInteger(actionIdx)) {
          this.sendError(ws, 'Invalid move parameters.');
          return;
        }
        this.handlePlayerMove(room, seatIdx, cardUid, targetIdx, actionIdx, ws);
        break;
      }

      case 'game:discard': {
        if (room.phase !== 'playing' || !room.game || room.game.gameOver) return;
        if (seatIdx !== room.game.turnIdx) {
          this.sendError(ws, 'Wait for your turn.');
          return;
        }
        const cardUid = Number(msg.cardUid);
        if (!Number.isInteger(cardUid)) {
          this.sendError(ws, 'Invalid card.');
          return;
        }
        this.handleDiscardPass(room, seatIdx, cardUid, ws);
        break;
      }

      case 'game:restart': {
        if (!seat.isHost || !room.game || !room.game.gameOver) return;
        this.startMatch(room);
        break;
      }

      case 'game:returnLobby': {
        if (!seat.isHost || room.phase !== 'playing') return;
        this.clearAiTimer(room);
        this.clearTurnTimer(room);
        room.phase = 'lobby';
        room.game = null;
        this.broadcastRoom(room);
        break;
      }

      case 'room:shareChat': {
        const question =
          typeof msg.question === 'string' ? msg.question.replace(/\s+/g, ' ').trim().slice(0, 300) : '';
        const answer = typeof msg.answer === 'string' ? msg.answer.trim().slice(0, 1500) : '';
        if (!question || !answer) return;
        room.sharedChat.push({
          id: crypto.randomUUID(),
          senderPlayerId: seat.playerId,
          senderName: seat.name,
          question,
          answer,
          createdAt: Date.now(),
        });
        if (room.sharedChat.length > 25) {
          room.sharedChat.splice(0, room.sharedChat.length - 25);
        }
        this.broadcastRoom(room);
        break;
      }

      case 'room:leave': {
        this.handleLeaveRoom(room, seatIdx, ws);
        break;
      }

      default:
        break;
    }
  }

  private handleWsDisconnect(ws: AuthedSocket): void {
    const auth = this.authenticateSocket(ws);
    if (!auth) return;
    const { room, seat } = auth;
    if (seat.ws === ws) {
      seat.ws = null;
      seat.connected = false;
      this.broadcastRoom(room);
    }
  }

  private handleLeaveRoom(room: ServerRoom, seatIdx: number, ws: AuthedSocket): void {
    const leaving = room.seats[seatIdx];
    if (!leaving) return;
    ws.roomCode = undefined;
    ws.playerId = undefined;
    leaving.ws = null;
    leaving.connected = false;

    if (room.phase === 'lobby') {
      room.seats.splice(seatIdx, 1);
      if (leaving.isHost) {
        const nextHuman = room.seats.find((s) => !s.isCPU);
        if (nextHuman) nextHuman.isHost = true;
      }
      const hasHumans = room.seats.some((s) => !s.isCPU);
      if (!hasHumans) {
        this.clearAiTimer(room);
        this.rooms.delete(room.code);
        return;
      }
      this.broadcastRoom(room);
      return;
    }

    // During an active game: hand leaving player's seat over to CPU so remaining friends aren't stuck
    leaving.isCPU = true;
    leaving.connected = true;
    if (!leaving.name.endsWith('(CPU)')) {
      leaving.name = `${leaving.name} (CPU)`;
    }
    if (leaving.isHost) {
      leaving.isHost = false;
      const nextHuman = room.seats.find((s) => !s.isCPU);
      if (nextHuman) nextHuman.isHost = true;
    }

    if (room.game && room.game.players[seatIdx]) {
      room.game.players[seatIdx].isCPU = true;
      room.game.players[seatIdx].name = leaving.name;
      room.game.lastLog = `${leaving.name} took over after player left the room.`;
      if (!room.game.gameOver && room.game.turnIdx === seatIdx) {
        this.scheduleCpuIfNeeded(room);
      }
    }

    const hasRemainingHumans = room.seats.some((s) => !s.isCPU);
    if (!hasRemainingHumans) {
      this.clearAiTimer(room);
      this.clearTurnTimer(room);
      this.rooms.delete(room.code);
      return;
    }

    this.broadcastRoom(room);
  }

  private startMatch(room: ServerRoom): void {
    this.clearAiTimer(room);
    this.clearTurnTimer(room);
    const count = room.seats.length;
    const ruleset = room.ruleset ?? (room.chaos ? 'chaos' : 'standard');
    const ruleMeta = RULESETS[ruleset];
    const chaos = ruleset === 'chaos';
    const deck = buildDeck(count, ruleset);
    const startVal = buildStartValueForRuleset(ruleset, (min, span) => min + crypto.randomInt(0, span));
    const chaosSeed = randomChaosSeed();

    const players: PlayerState[] = room.seats.map((seat, idx) => ({
      idx,
      name: seat.name,
      isCPU: seat.isCPU,
      value: startVal,
      hand: deck.splice(0, ruleMeta.startingHandSize),
      sealedCards: [],
      integralActive: false,
      limitActive: false,
      deltaActive: false,
      skipNextTurn: false,
      handCapActive: false,
      doubleTurnNext: false,
      finished: false,
      finishOrder: null,
    }));

    room.phase = 'playing';
    room.game = {
      players,
      firstPlayerIdx: 0,
      lastChanceActive: false,
      isDraw: false,
      turnIdx: 0,
      turnNumber: 1,
      playsRemaining: ruleMeta.playsPerTurn,
      drawPile: deck,
      discardPile: [],
      lastLog: `${ruleMeta.name} LAN Match started (${count} players)! Everyone starts at ${formatValue(startVal)}. ${ruleMeta.tagline}.`,
      lastPlay: null,
      playSeq: 0,
      gameOver: false,
      loserIdx: null,
      tiedLoserIdxs: [],
      winSubtitle: '',
      initialDistances: snapshotDistances(players),
      replayHistory: [],
      ruleset,
      chaos,
      chaosSeed,
      chaosCountdown: nextChaosCountdown(makeChaosRng(chaosSeed, 0)),
      pendingChaosEvent: null,
      lastChaosEvent: null,
      turnTimerEndsAt: null,
    };
    room.lastActivity = Date.now();
    this.scheduleTurnTimerIfNeeded(room);
    this.broadcastRoom(room);
    this.scheduleCpuIfNeeded(room);
  }

  private handlePlayerMove(
    room: ServerRoom,
    actedIdx: number,
    cardUid: number,
    targetIdx: number,
    actionIdx: number,
    ws: WebSocket | null
  ): void {
    const game = room.game;
    if (!game || game.gameOver) return;
    const active = game.players[actedIdx];
    const target = game.players[targetIdx];
    if (!active || active.finished || !target || target.finished) {
      this.sendError(ws, 'Invalid target player.');
      return;
    }

    const cIdx = active.hand.findIndex((c) => c.uid === cardUid);
    if (cIdx === -1) {
      this.sendError(ws, 'Card is not in your hand.');
      return;
    }

    const card = active.hand[cIdx];
    const ruleMeta = RULESETS[game.ruleset ?? (game.chaos ? 'chaos' : 'standard')];
    const actions: ActionOption[] = getCardActionsForTarget(
      card.id,
      active,
      target,
      targetIdx === actedIdx,
      game.chaos,
      ruleMeta.derivMaxDist
    );
    const action = actions[actionIdx];
    if (!action || !action.legal || !action.nextVal) {
      this.sendError(ws, action?.reason || 'Illegal play.');
      return;
    }

    active.hand.splice(cIdx, 1);
    game.discardPile.push(card);

    const hadIntegral = target.integralActive;
    const hadLimit = Boolean(target.limitActive);
    const hadDelta = Boolean(target.deltaActive);
    const isSwap = Boolean(action.isSwapTargets);
    const targetLabel = targetIdx === actedIdx ? 'Self' : target.name;

    let beforeDisplayStr: string;
    let afterDisplayStr: string;
    let swapTargetAfterStr: string | undefined;
    let log: string;

    let resolvedNextVal = action.nextVal;
    let resolvedDesc = action.desc;
    if (action.chaosRoll) {
      const rollRng = makeChaosRng(game.chaosSeed, game.turnNumber, cardUid, 7);
      const rolled = rollNonZeroInt(rollRng, action.chaosRoll.max);
      resolvedNextVal = valFromInt(rolled);
      resolvedDesc = `⚅ rolled ${rolled > 0 ? `+${rolled}` : `−${Math.abs(rolled)}`}`;
    }

    if (isSwap) {
      const actorOldVal = active.value;
      const actorOldInteg = active.integralActive;
      const actorOldLimit = Boolean(active.limitActive);
      const actorOldDelta = Boolean(active.deltaActive);

      const targetOldVal = target.value;
      const targetOldInteg = target.integralActive;
      const targetOldLimit = Boolean(target.limitActive);
      const targetOldDelta = Boolean(target.deltaActive);

      active.value = targetOldVal;
      active.integralActive = targetOldInteg;
      active.limitActive = targetOldLimit;
      active.deltaActive = targetOldDelta;

      target.value = actorOldVal;
      target.integralActive = actorOldInteg;
      target.limitActive = actorOldLimit;
      target.deltaActive = actorOldDelta;

      if (action.isSwapHands) {
        const actorHand = active.hand;
        const actorSealed = active.sealedCards ?? [];
        const actorCap = Boolean(active.handCapActive);

        active.hand = target.hand;
        active.sealedCards = target.sealedCards ?? [];
        active.handCapActive = Boolean(target.handCapActive);

        target.hand = actorHand;
        target.sealedCards = actorSealed;
        target.handCapActive = actorCap;
      }

      beforeDisplayStr = formatValue(actorOldVal);
      afterDisplayStr = formatValue(targetOldVal);
      swapTargetAfterStr = formatValue(actorOldVal);
      log = action.isSwapHands
        ? `${active.name} played ⇄ (Target & Hand Swap) with ${target.name}: ${beforeDisplayStr} ⇄ ${afterDisplayStr}!`
        : `${active.name} played ⇄ (Target Swap) with ${target.name}: ${beforeDisplayStr} ⇄ ${afterDisplayStr}!`;
    } else {
      beforeDisplayStr = formatValue(target.value);
      target.value = resolvedNextVal;
      target.integralActive = action.nextInteg ?? target.integralActive;
      target.limitActive = action.nextLimit ?? Boolean(target.limitActive);
      target.deltaActive = action.nextDelta ?? Boolean(target.deltaActive);

      if (action.nextSkipTurn !== undefined) {
        target.skipNextTurn = action.nextSkipTurn;
      }

      if (action.nextDoubleTurn !== undefined) {
        target.doubleTurnNext = action.nextDoubleTurn;
      }

      if (action.nextHandCap && target.hand.length > 2) {
        const shuffled = [...target.hand];
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = crypto.randomInt(0, i + 1);
          const tmp = shuffled[i];
          shuffled[i] = shuffled[j];
          shuffled[j] = tmp;
        }
        target.hand = shuffled.slice(0, 2);
        target.sealedCards = [...(target.sealedCards ?? []), ...shuffled.slice(2)];
        target.handCapActive = true;
      }

      if (action.discardRandom && action.discardRandom > 0) {
        const dRng = makeChaosRng(game.chaosSeed, game.turnNumber, cardUid, 13);
        const maxLoss =
          targetIdx === actedIdx
            ? Math.min(action.discardRandom, target.hand.length)
            : Math.min(action.discardRandom, Math.max(0, target.hand.length - 1));
        if (maxLoss > 0) {
          const dropSet = new Set(pickRandomIndices(target.hand.length, maxLoss, dRng));
          const kept: CardInstance[] = [];
          target.hand.forEach((c, idx) => {
            if (dropSet.has(idx)) game.discardPile.push(c);
            else kept.push(c);
          });
          target.hand = kept;
        }
      }

      if (action.stealRandom && action.stealRandom > 0 && targetIdx !== actedIdx) {
        const sRng = makeChaosRng(game.chaosSeed, game.turnNumber, cardUid, 29);
        const stealCount = Math.min(action.stealRandom, Math.max(0, target.hand.length - 1));
        if (stealCount > 0) {
          const stealSet = new Set(pickRandomIndices(target.hand.length, stealCount, sRng));
          const kept: CardInstance[] = [];
          target.hand.forEach((c, idx) => {
            if (stealSet.has(idx)) active.hand.push(c);
            else kept.push(c);
          });
          target.hand = kept;
        }
      }

      if (action.morphHand && target.hand.length > 0) {
        const mRng = makeChaosRng(game.chaosSeed, game.turnNumber, cardUid, 43);
        const countNeeded = target.hand.length;
        const oldCards = [...target.hand];
        const firstPull = pullCardsFromPiles(game.drawPile, game.discardPile, countNeeded, mRng);
        game.drawPile = firstPull.drawPile;
        game.discardPile = [...firstPull.discardPile, ...oldCards];
        const morphed = [...firstPull.drawn];
        if (morphed.length < countNeeded) {
          const secondPull = pullCardsFromPiles(
            game.drawPile,
            game.discardPile,
            countNeeded - morphed.length,
            mRng
          );
          game.drawPile = secondPull.drawPile;
          game.discardPile = secondPull.discardPile;
          morphed.push(...secondPull.drawn);
        }
        target.hand = morphed;
      }

      if (action.reduceAllHandsTo !== undefined) {
        const keepCount = Math.max(0, action.reduceAllHandsTo);
        for (let pi = 0; pi < game.players.length; pi++) {
          const pl = game.players[pi];
          if (pl.finished) continue;
          if (pl.sealedCards && pl.sealedCards.length > 0) {
            game.discardPile.push(...pl.sealedCards);
            pl.sealedCards = [];
          }
          pl.handCapActive = false;
          if (pl.hand.length > keepCount) {
            const nRng = makeChaosRng(game.chaosSeed, game.turnNumber, cardUid, 51 + pi);
            const keepIdxs = new Set(pickRandomIndices(pl.hand.length, keepCount, nRng));
            const kept: CardInstance[] = [];
            pl.hand.forEach((c, idx) => {
              if (keepIdxs.has(idx)) kept.push(c);
              else game.discardPile.push(c);
            });
            pl.hand = kept;
          }
        }
      }

      if (action.triggerEvent) {
        game.pendingChaosEvent = action.triggerEvent;
      }

      afterDisplayStr = formatValue(target.value);
      log = action.reduceAllHandsTo !== undefined
        ? `${active.name} dropped ☢ Nuclear! Every active player's hand was reduced to 1 card.`
        : `${active.name} played ${CARD_META[card.id].sym} (${resolvedDesc}) on ${targetLabel}: ${beforeDisplayStr} → ${afterDisplayStr}.`;
    }

    game.playsRemaining = Math.max(0, game.playsRemaining - 1);
    game.playSeq += 1;
    game.lastPlay = {
      uid: game.playSeq,
      kind: 'play',
      cardId: card.id,
      actorIdx: actedIdx,
      actorName: active.name,
      targetIdx,
      targetName: targetLabel,
      actionDesc: resolvedDesc,
      beforeStr: beforeDisplayStr,
      afterStr: afterDisplayStr,
      isAttack: targetIdx !== actedIdx,
      activatedIntegral: !isSwap && !hadIntegral && target.integralActive,
      canceledIntegral: !isSwap && hadIntegral && !target.integralActive && card.id === 'deriv',
      activatedLimit: !isSwap && !hadLimit && Boolean(target.limitActive),
      canceledLimit:
        !isSwap && hadLimit && !target.limitActive && (card.id === 'mul2' || card.id === 'sq' || card.id === 'cube' || card.id === 'triple'),
      activatedDelta: !isSwap && !hadDelta && Boolean(target.deltaActive),
      triggeredDelta:
        !isSwap && hadDelta && !target.deltaActive && CARD_META[card.id]?.type === 'number',
      purgedEffects: !isSwap && card.id === 'nabla' && (hadIntegral || hadLimit || hadDelta),
      blockedTurn: card.id === 'block',
      cappedHand: card.id === 'cap2',
      swappedTargets: isSwap,
      swappedHands: Boolean(action.isSwapHands),
      swapTargetAfterStr,
      hitZero: isZero(resolvedNextVal),
    };

    const pendingReplay: Omit<ReplayEntry, 'distances'> = {
      turnNumber: game.turnNumber,
      kind: 'play',
      actorIdx: actedIdx,
      actorName: active.name,
      cardId: card.id,
      cardSym: CARD_META[card.id].sym,
      cardName: CARD_META[card.id].name,
      targetIdx,
      targetName: targetLabel,
      actionDesc: resolvedDesc,
      beforeStr: beforeDisplayStr,
      afterStr: afterDisplayStr,
      swapTargetAfterStr,
    };

    this.finalizeTurn(room, actedIdx, log, pendingReplay);
  }

  private handleDiscardPass(
    room: ServerRoom,
    actedIdx: number,
    cardUid: number,
    ws: WebSocket | null
  ): void {
    const game = room.game;
    if (!game || game.gameOver) return;
    const active = game.players[actedIdx];
    if (!active || active.finished) return;

    const cIdx = active.hand.findIndex((c) => c.uid === cardUid);
    if (cIdx === -1) {
      this.sendError(ws, 'Card is not in your hand.');
      return;
    }

    const [discarded] = active.hand.splice(cIdx, 1);
    game.discardPile.push(discarded);
    game.playsRemaining = 0;
    const log = `${active.name} discarded ${CARD_META[discarded.id].sym} and passed.`;
    game.playSeq += 1;
    game.lastPlay = {
      uid: game.playSeq,
      kind: 'discard',
      cardId: discarded.id,
      actorIdx: actedIdx,
      actorName: active.name,
    };
    const pendingReplay: Omit<ReplayEntry, 'distances'> = {
      turnNumber: game.turnNumber,
      kind: 'discard',
      actorIdx: actedIdx,
      actorName: active.name,
      cardId: discarded.id,
      cardSym: CARD_META[discarded.id].sym,
      cardName: CARD_META[discarded.id].name,
    };
    this.finalizeTurn(room, actedIdx, log, pendingReplay);
  }

  private finalizeTurn(
    room: ServerRoom,
    actedIdx: number,
    initialLog: string,
    pendingReplay?: Omit<ReplayEntry, 'distances'>
  ): void {
    const game = room.game;
    if (!game) return;
    this.clearTurnTimer(room);
    game.turnTimerEndsAt = null;
    const ruleMeta = RULESETS[game.ruleset ?? (game.chaos ? 'chaos' : 'standard')];
    let nextLog = initialLog;

    for (let i = 0; i < game.players.length; i++) {
      const p = game.players[i];
      if (!p.finished && isZero(p.value)) {
        const order = game.players.filter((pl) => pl.finished).length + 1;
        p.finished = true;
        p.finishOrder = order;
        p.integralActive = false;
        p.limitActive = false;
        p.deltaActive = false;
        p.skipNextTurn = false;
        p.handCapActive = false;
        p.doubleTurnNext = false;
        p.sealedCards = [];
        nextLog += ` ${p.name} reached exact 0 and is safe (#${order})!`;
      }
    }

    if (pendingReplay) {
      game.replayHistory.push({
        ...pendingReplay,
        distances: snapshotDistances(game.players),
      });
    }

    // 2-player Last Chance Turn resolution
    if (game.players.length === 2 && game.lastChanceActive) {
      const secondIdx = 1 - game.firstPlayerIdx;
      const secondPlayer = game.players[secondIdx];
      const firstPlayer = game.players[game.firstPlayerIdx];

      if (secondPlayer && secondPlayer.finished) {
        game.lastLog = `${nextLog} Draw! Both players reached exact 0.`;
        game.gameOver = true;
        game.isDraw = true;
        game.lastChanceActive = false;
        game.loserIdx = null;
        game.tiedLoserIdxs = [];
        game.winSubtitle = `${firstPlayer.name} reached 0 first, and ${secondPlayer.name} equalized on their Last Chance turn — Draw!`;
      } else {
        game.lastLog = nextLog;
        game.gameOver = true;
        game.isDraw = false;
        game.lastChanceActive = false;
        game.loserIdx = secondPlayer ? secondPlayer.idx : secondIdx;
        game.tiedLoserIdxs = secondPlayer ? [secondPlayer.idx] : [secondIdx];
        game.winSubtitle = `${firstPlayer.name} reached exact 0 first — ${secondPlayer.name} missed on their Last Chance turn and loses!`;
      }
      this.clearAiTimer(room);
      this.broadcastRoom(room);
      return;
    }

    // Trigger 2-player Last Chance Turn when player who went first hits 0 on their own turn
    if (
      ruleMeta.hasLastChance &&
      game.players.length === 2 &&
      !game.lastChanceActive &&
      actedIdx === game.firstPlayerIdx &&
      game.players[game.firstPlayerIdx].finished &&
      !game.players[1 - game.firstPlayerIdx].finished
    ) {
      const secondIdx = 1 - game.firstPlayerIdx;
      const secondPlayer = game.players[secondIdx];
      // Ignore any ∅ block for the Last Chance turn
      secondPlayer.skipNextTurn = false;
      game.lastChanceActive = true;
      game.turnIdx = secondIdx;
      game.turnNumber += 1;
      game.lastLog = `${nextLog} Last chance! ${secondPlayer.name} gets one final turn to reach 0 for a draw.`;
      this.broadcastRoom(room);
      this.scheduleCpuIfNeeded(room);
      return;
    }

    const buildSubtitle = (loserPlayer: PlayerState | null): string => {
      if (!loserPlayer) return 'Every player reached exact 0.';
      const safeNames = game.players
        .filter((p) => p.finished)
        .sort((a, b) => (a.finishOrder ?? 99) - (b.finishOrder ?? 99))
        .map((p) => p.name);
      if (game.players.length === 2 && safeNames.length === 1) {
        return `${safeNames[0]} reached exact 0 first — ${loserPlayer.name} was last to zero and loses!`;
      }
      return `${loserPlayer.name} was the last player left to zero their number! Everyone else (${safeNames.join(', ')}) is safe.`;
    };

    const remaining = game.players.filter((p) => !p.finished);
    if (remaining.length <= 1) {
      const onlyLoser = remaining.length === 1 ? remaining[0] : null;
      game.lastLog = nextLog;
      game.gameOver = true;
      game.isDraw = false;
      game.loserIdx = onlyLoser ? onlyLoser.idx : null;
      game.tiedLoserIdxs = onlyLoser ? [onlyLoser.idx] : [];
      game.winSubtitle = buildSubtitle(onlyLoser);
      this.clearAiTimer(room);
      this.broadcastRoom(room);
      return;
    }

    const actedMid = game.players[actedIdx];
    if (
      game.playsRemaining > 0 &&
      actedMid &&
      !actedMid.finished &&
      actedMid.hand.length > 0 &&
      !game.lastChanceActive
    ) {
      game.turnIdx = actedIdx;
      game.lastLog = `${nextLog} (${actedMid.name} has ${game.playsRemaining} card play left!)`;
      this.scheduleTurnTimerIfNeeded(room);
      this.broadcastRoom(room);
      this.scheduleCpuIfNeeded(room);
      return;
    }

    if (game.drawPile.length === 0) {
      let worstDist = -1;
      let tiedLosers: PlayerState[] = [];
      for (const p of game.players) {
        if (p.finished) continue;
        const d = distanceToZero(p.value);
        if (d > worstDist + 1e-9) {
          worstDist = d;
          tiedLosers = [p];
        } else if (Math.abs(d - worstDist) <= 1e-9) {
          tiedLosers.push(p);
        }
      }
      const soleLoser = tiedLosers.length === 1 ? tiedLosers[0] : null;
      const distText = worstDist.toFixed(4);
      game.lastLog = nextLog;
      game.gameOver = true;
      game.isDraw = false;
      game.loserIdx = soleLoser ? soleLoser.idx : null;
      game.tiedLoserIdxs = tiedLosers.map((p) => p.idx);
      game.winSubtitle = soleLoser
        ? `The draw pile ran out! ${soleLoser.name} finished farthest from 0 (${distText}) and is the sole loser.`
        : `The draw pile ran out! ${tiedLosers.map((p) => p.name).join(' & ')} tied farthest from 0 (${distText}).`;
      this.clearAiTimer(room);
      this.broadcastRoom(room);
      return;
    }

    if (!game.players[actedIdx].finished) {
      const actedPlayer = game.players[actedIdx];
      if (actedPlayer.sealedCards && actedPlayer.sealedCards.length > 0) {
        actedPlayer.hand.push(...actedPlayer.sealedCards);
        actedPlayer.sealedCards = [];
      }
      if (actedPlayer.handCapActive) {
        actedPlayer.handCapActive = false;
        nextLog += ` ${actedPlayer.name}'s ⊂ hand cap expired (${actedPlayer.hand.length} cards restored).`;
      }
      if (actedPlayer.hand.length === 0) {
        const refillRng = makeChaosRng(game.chaosSeed, game.turnNumber, actedIdx, 71);
        const pulled = pullCardsFromPiles(game.drawPile, game.discardPile, 3, refillRng);
        game.drawPile = pulled.drawPile;
        game.discardPile = pulled.discardPile;
        actedPlayer.hand.push(...pulled.drawn);
        actedPlayer.skipNextTurn = true;
        nextLog += ` ${actedPlayer.name} has no cards left — drew ${pulled.drawn.length} cards and skips their next turn!`;
      } else {
        const drawTarget = game.chaos
          ? ruleMeta.drawPerTurn
          : Math.min(ruleMeta.drawPerTurn, Math.max(0, MAX_ACTIVE_HAND_CARDS - actedPlayer.hand.length));
        if (drawTarget > 0) {
          const drawRng = makeChaosRng(game.chaosSeed, game.turnNumber, actedIdx, 79);
          const pulled = pullCardsFromPiles(
            game.drawPile,
            game.discardPile,
            drawTarget,
            drawRng
          );
          game.drawPile = pulled.drawPile;
          game.discardPile = pulled.discardPile;
          actedPlayer.hand.push(...pulled.drawn);
        }
        if (!game.chaos && drawTarget < ruleMeta.drawPerTurn) {
          nextLog += ` (${actedPlayer.name} at ${MAX_ACTIVE_HAND_CARDS}-card active hand cap.)`;
        }
      }
      if (!game.chaos && actedPlayer.hand.length > MAX_ACTIVE_HAND_CARDS) {
        const clamped = enforceMaxActiveHand(actedPlayer.hand, game.discardPile, MAX_ACTIVE_HAND_CARDS);
        actedPlayer.hand = clamped.hand;
        game.discardPile = clamped.discardPile;
        if (clamped.trimmed.length > 0) {
          nextLog += ` (${actedPlayer.name} trimmed ${clamped.trimmed.length} excess card(s) to stay at ${MAX_ACTIVE_HAND_CARDS} active.)`;
        }
      }
    }

    if (game.chaos) {
      game.chaosCountdown -= 1;
      const trig: ChaosTrigger | null =
        game.pendingChaosEvent ?? (game.chaosCountdown <= 0 ? 'random' : null);
      if (trig) {
        const evRng = makeChaosRng(game.chaosSeed, game.turnNumber, 99);
        const evKind = resolveChaosTrigger(trig, evRng, game.lastChaosEvent?.kind ?? null);
        const res = runChaosEvent(evKind, game.players, game.drawPile, game.discardPile, evRng);
        game.players = res.players;
        game.drawPile = res.drawPile;
        game.discardPile = res.discardPile;
        game.lastChaosEvent = { kind: evKind, turnNumber: game.turnNumber, detail: res.detail };
        game.pendingChaosEvent = null;
        if (game.chaosCountdown <= 0) {
          game.chaosCountdown = nextChaosCountdown(evRng);
        }
        nextLog += ` ${res.log}`;
      }

      const ovRng = makeChaosRng(game.chaosSeed, game.turnNumber, 137);
      const ovRes = resolveChaosHandOverflow(
        game.players,
        game.drawPile,
        game.discardPile,
        ovRng
      );
      game.players = ovRes.players;
      game.drawPile = ovRes.drawPile;
      game.discardPile = ovRes.discardPile;
      if (ovRes.logs.length > 0) {
        nextLog += ` ${ovRes.logs.join(' ')}`;
      }

      for (let i = 0; i < game.players.length; i++) {
        const p = game.players[i];
        if (!p.finished && isZero(p.value)) {
          const order = game.players.filter((pl) => pl.finished).length + 1;
          p.finished = true;
          p.finishOrder = order;
          p.integralActive = false;
          p.limitActive = false;
          p.deltaActive = false;
          p.skipNextTurn = false;
          p.handCapActive = false;
          p.doubleTurnNext = false;
          p.sealedCards = [];
          nextLog += ` ${p.name} reached exact 0 and is safe (#${order})!`;
        }
      }

      const remAfterChaos = game.players.filter((p) => !p.finished);
      if (remAfterChaos.length <= 1) {
        const onlyLoser = remAfterChaos.length === 1 ? remAfterChaos[0] : null;
        game.lastLog = nextLog;
        game.gameOver = true;
        game.isDraw = false;
        game.loserIdx = onlyLoser ? onlyLoser.idx : null;
        game.tiedLoserIdxs = onlyLoser ? [onlyLoser.idx] : [];
        game.winSubtitle = buildSubtitle(onlyLoser);
        this.clearAiTimer(room);
        this.broadcastRoom(room);
        return;
      }
    } else {
      for (const p of game.players) {
        if (!p.finished && p.hand.length > MAX_ACTIVE_HAND_CARDS) {
          const clamped = enforceMaxActiveHand(p.hand, game.discardPile, MAX_ACTIVE_HAND_CARDS);
          p.hand = clamped.hand;
          game.discardPile = clamped.discardPile;
        }
      }
    }

    let nextTurnIdx = (actedIdx + 1) % game.players.length;
    for (let safety = 0; safety < game.players.length * 3; safety++) {
      const cand = game.players[nextTurnIdx];
      if (!cand.finished) {
        if (cand.skipNextTurn) {
          cand.skipNextTurn = false;
          nextLog += ` ${cand.name}'s turn was skipped!`;
        } else if (cand.hand.length === 0) {
          const refillRng = makeChaosRng(game.chaosSeed, game.turnNumber, nextTurnIdx, 73);
          const pulled = pullCardsFromPiles(game.drawPile, game.discardPile, 3, refillRng);
          game.drawPile = pulled.drawPile;
          game.discardPile = pulled.discardPile;
          cand.hand.push(...pulled.drawn);
          nextLog += ` ${cand.name} had no cards left — drew ${pulled.drawn.length} cards and skipped their turn!`;
        } else {
          break;
        }
      }
      nextTurnIdx = (nextTurnIdx + 1) % game.players.length;
    }

    let nextPlaysRemaining = ruleMeta.playsPerTurn;
    if (game.players[nextTurnIdx]?.doubleTurnNext) {
      game.players[nextTurnIdx].doubleTurnNext = false;
      nextPlaysRemaining += 1;
      nextLog += ` ${game.players[nextTurnIdx].name} activates Double Turn (+1 play)!`;
    }

    game.turnIdx = nextTurnIdx;
    game.turnNumber += 1;
    game.playsRemaining = nextPlaysRemaining;
    game.lastLog = nextLog;
    this.scheduleTurnTimerIfNeeded(room);
    this.broadcastRoom(room);
    this.scheduleCpuIfNeeded(room);
  }

  private scheduleTurnTimerIfNeeded(room: ServerRoom): void {
    this.clearTurnTimer(room);
    const game = room.game;
    if (!game || game.gameOver || room.phase !== 'playing') {
      if (game) game.turnTimerEndsAt = null;
      return;
    }
    const ruleMeta = RULESETS[game.ruleset ?? (game.chaos ? 'chaos' : 'standard')];
    const active = game.players[game.turnIdx];
    if (!ruleMeta.turnTimerSec || !active || active.isCPU || active.finished || active.hand.length === 0) {
      game.turnTimerEndsAt = null;
      return;
    }
    const fxPadMs = game.lastPlay?.kind === 'play' ? 4500 : 0;
    const waitMs = ruleMeta.turnTimerSec * 1000 + fxPadMs;
    game.turnTimerEndsAt = Date.now() + waitMs;
    const expectedTurn = game.turnNumber;
    const expectedIdx = game.turnIdx;
    room.turnTimer = setTimeout(() => {
      room.turnTimer = null;
      const cur = room.game;
      if (!cur || cur.gameOver || room.phase !== 'playing') return;
      if (cur.turnNumber !== expectedTurn || cur.turnIdx !== expectedIdx) return;
      const p = cur.players[cur.turnIdx];
      if (!p || p.isCPU || p.finished || p.hand.length === 0) return;
      const randCard = p.hand[crypto.randomInt(0, p.hand.length)];
      this.handleDiscardPass(
        room,
        p.idx,
        randCard.uid,
        null
      );
      if (room.game) {
        room.game.lastLog = `⏱ Time's up! ${room.game.lastLog}`;
        this.broadcastRoom(room);
      }
    }, waitMs);
  }

  private scheduleCpuIfNeeded(room: ServerRoom): void {
    this.clearAiTimer(room);
    const game = room.game;
    if (!game || game.gameOver || room.phase !== 'playing') return;
    const active = game.players[game.turnIdx];
    if (!active || !active.isCPU || active.finished) return;

    const ruleMeta = RULESETS[game.ruleset ?? (game.chaos ? 'chaos' : 'standard')];
    const delayMs = game.lastPlay?.kind === 'play' ? 4700 : 650;
    room.aiTimer = setTimeout(() => {
      room.aiTimer = null;
      const cur = room.game;
      if (!cur || cur.gameOver || room.phase !== 'playing') return;
      const cpu = cur.players[cur.turnIdx];
      if (!cpu || !cpu.isCPU || cpu.finished) return;

      const decision = chooseCpuMove(cpu, cur.players, 'normal', cur.chaos, ruleMeta.derivMaxDist);
      if (decision.kind === 'discard' && decision.cardUid !== undefined) {
        this.handleDiscardPass(room, cpu.idx, decision.cardUid, null);
        return;
      }
      if (
        decision.kind === 'play' &&
        decision.cardUid !== undefined &&
        decision.targetIdx !== undefined &&
        decision.action
      ) {
        const target = cur.players[decision.targetIdx];
        const actions = getCardActionsForTarget(
          cpu.hand.find((c) => c.uid === decision.cardUid)?.id ?? '',
          cpu,
          target,
          decision.targetIdx === cpu.idx,
          cur.chaos,
          ruleMeta.derivMaxDist
        );
        const actionIdx = actions.findIndex(
          (a) => a.legal && a.label === decision.action?.label && a.desc === decision.action?.desc
        );
        if (actionIdx !== -1) {
          this.handlePlayerMove(room, cpu.idx, decision.cardUid, decision.targetIdx, actionIdx, null);
          return;
        }
      }
      if (cpu.hand.length > 0) {
        this.handleDiscardPass(room, cpu.idx, cpu.hand[0].uid, null);
      }
    }, delayMs);
  }
}
