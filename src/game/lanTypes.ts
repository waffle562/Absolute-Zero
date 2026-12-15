import type { CardInstance } from './cards.ts';
import type { ChaosEventKind } from './chaos.ts';
import type { MathValue } from './mathEngine.ts';
import type { RulesetId } from './rulesets.ts';

export interface LanSeatInfo {
  idx: number;
  playerId: string;
  name: string;
  isHost: boolean;
  isCPU: boolean;
  connected: boolean;
}

export interface LanPublicPlayer {
  idx: number;
  playerId: string;
  name: string;
  isCPU: boolean;
  connected: boolean;
  value: MathValue;
  integralActive: boolean;
  limitActive?: boolean;
  deltaActive?: boolean;
  skipNextTurn?: boolean;
  handCapActive?: boolean;
  doubleTurnNext?: boolean;
  finished: boolean;
  finishOrder: number | null;
  handCount: number;
}

export interface LanLastPlayEvent {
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

export interface ReplayPlayerDistance {
  idx: number;
  name: string;
  dist: number;
  valueStr: string;
  finished: boolean;
}

export interface ReplayEntry {
  turnNumber: number;
  kind: 'play' | 'discard';
  actorIdx: number;
  actorName: string;
  cardId: string;
  cardSym: string;
  cardName: string;
  targetIdx?: number;
  targetName?: string;
  actionDesc?: string;
  beforeStr?: string;
  afterStr?: string;
  swapTargetAfterStr?: string;
  distances: ReplayPlayerDistance[];
}

export interface LanGameSnapshot {
  players: LanPublicPlayer[];
  myIdx: number;
  myHand: CardInstance[];
  turnIdx: number;
  turnNumber: number;
  drawPileCount: number;
  topDiscard: CardInstance | null;
  lastLog: string;
  lastPlay?: LanLastPlayEvent | null;
  lastChanceActive?: boolean;
  gameOver: boolean;
  isDraw?: boolean;
  loserIdx: number | null;
  tiedLoserIdxs: number[];
  winSubtitle: string;
  initialDistances?: ReplayPlayerDistance[];
  replayHistory?: ReplayEntry[];
  ruleset?: RulesetId;
  chaos?: boolean;
  chaosCountdown?: number;
  lastChaosEvent?: { kind: ChaosEventKind; turnNumber: number; detail?: string } | null;
  playsRemaining?: number;
  turnTimerEndsAt?: number | null;
}

export interface LanSharedChatItem {
  id: string;
  senderPlayerId: string;
  senderName: string;
  question: string;
  answer: string;
  createdAt: number;
}

export interface LanRoomView {
  code: string;
  phase: 'lobby' | 'playing';
  myPlayerId: string;
  isHost: boolean;
  seats: LanSeatInfo[];
  lanUrls: string[];
  sharedChat: LanSharedChatItem[];
  ruleset?: RulesetId;
  chaos?: boolean;
  game: LanGameSnapshot | null;
}

export interface LanRoomSummary {
  code: string;
  phase: 'lobby' | 'playing';
  playerCount: number;
  maxPlayers: number;
  seatNames: string[];
}
