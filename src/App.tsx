import React, { Component, Suspense, lazy, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Atom,
  BookOpen,
  Calendar,
  Clock,
  Flame,
  Menu,
  MessageCircleQuestion,
  Music,
  RotateCcw,
  Sparkles,
  Target,
  Timer,
  Volume2,
  VolumeX,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { ArenaBackground } from './components/ArenaBackground';
import { CharacterAvatar } from './components/CharacterAvatar';
import {
  CardActivationOverlay,
  CardPlayEvent,
  DuelCard,
  FxSpeed,
  getFxDurationMs,
  isPlayerAffectedByEvent,
  preloadCardFx3D,
  TargetImpactBadge,
} from './components/CardPlayEffects';
import DailyZeroView from './components/DailyZeroView';
import LanTable from './components/LanTable';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import RefluxRouletteView from './components/RefluxRouletteView';
import { SharedAppNotice } from './components/SharedAppNotice';
import ZeroRushView from './components/ZeroRushView';

const MatchReplayModal = lazy(() => import('./components/MatchReplayModal'));
const RulesChatbot = lazy(() => import('./components/RulesChatbot'));

class ModalErrorBoundary extends Component<{ children: ReactNode; onReset?: () => void }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-[70] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-xs rounded-2xl bg-[#0d3528] border border-white/20 p-5 text-center space-y-3">
            <p className="text-sm text-slate-200">Panel failed to load. Please reload to refresh cached files.</p>
            <div className="flex gap-2 justify-center">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs"
              >
                Reload
              </button>
              {this.props.onReset && (
                <button
                  type="button"
                  onClick={() => {
                    this.setState({ hasError: false });
                    this.props.onReset?.();
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-white/10 text-white font-semibold text-xs"
                >
                  Close
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
import { getActionTones } from './game/actionTone';
import {
  ActionOption,
  BONUS_ZERO_CARD_IDS,
  buildDeck,
  CARD_META,
  CardInstance,
  chooseCpuMove,
  CpuDifficulty,
  DuelMode,
  GameFormat,
  getCardActionsForTarget,
  PlayerState,
  pullCardsFromPiles,
  resolveChaosHandOverflow,
  runChaosEvent,
  TargetState,
} from './game/cards';
import {
  CHAOS_EVENTS,
  ChaosEventKind,
  ChaosTrigger,
  makeChaosRng,
  nextChaosCountdown,
  pickRandomIndices,
  randomChaosSeed,
  resolveChaosTrigger,
  rollNonZeroInt,
} from './game/chaos';
import { getTodayDateKey, loadDailyZeroBest } from './game/dailyZero';
import { loadZeroRushBest, ZeroRushBest } from './game/zeroRush';
import { loadRefluxSave, RefluxSaveData } from './game/refluxMode';
import {
  CHARACTERS,
  type CharacterId,
  DUEL_OPPONENT_IDS,
  getDuelCpuCharacter,
  getMultiCpuCharacter,
} from './game/characters';
import {
  buildStartValueForRuleset,
  RULESETS,
  RULESET_LIST,
  RulesetId,
} from './game/rulesets';
import {
  LanRoomSummary,
  LanRoomView,
  ReplayEntry,
  ReplayPlayerDistance,
} from './game/lanTypes';
import {
  distanceToZero,
  formatApprox,
  formatValue,
  isZero,
  valFromInt,
} from './game/mathEngine';
import {
  type BgmMood,
  playDuelCardFx,
  playErrorBuzz,
  playTone,
  playWinFanfare,
  speakCardAction,
  syncBgmState,
} from './game/soundFx';

type StartFormat = GameFormat | 'lan';

interface LanSession {
  roomCode: string;
  playerId: string;
  token: string;
}

interface SeatSetup {
  name: string;
  isCPU: boolean;
}

interface SeriesState {
  enabled: boolean;
  gameNumber: number;
  scores: [number, number];
  seriesOver: boolean;
  seriesWinnerIdx: number | null;
  lastRoundAward: string | null;
}

interface GameState {
  format: GameFormat;
  duelMode: DuelMode;
  cpuDiff: CpuDifficulty;
  cpuCharId?: CharacterId | 'auto';
  ruleset: RulesetId;
  chaos: boolean;
  chaosSeed: number;
  chaosCountdown: number;
  pendingChaosEvent: ChaosTrigger | null;
  lastChaosEvent: { kind: ChaosEventKind; turnNumber: number } | null;
  players: PlayerState[];
  firstPlayerIdx: number;
  lastChanceActive: boolean;
  isDraw: boolean;
  turnIdx: number;
  turnNumber: number;
  playsRemaining: number;
  drawPile: CardInstance[];
  discardPile: CardInstance[];
  selectedCardUid: number | null;
  selectedTargetIdx: number;
  lastLog: string;
  toast: string | null;
  awaitingHandoff: boolean;
  isResolvingTurn: boolean;
  gameOver: boolean;
  loser: PlayerState | null;
  tiedLoserIdxs: number[];
  winSubtitle: string;
  lastPlayedCardId: string | null;
  zeroedByCardId: Record<number, string>;
  initialDistances: ReplayPlayerDistance[];
  replayHistory: ReplayEntry[];
  pendingReplay: Omit<ReplayEntry, 'distances'> | null;
  series: SeriesState;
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

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function formatStatusTags(t: TargetState): string {
  const tags: string[] = [];
  if (t.skipNextTurn) tags.push('∅ Turn Blocked');
  if (t.handCapActive) tags.push('⊂ Hand Capped (2)');
  if (t.doubleTurnNext) tags.push('⏩ 2-Card Turn Next');
  if (t.integralActive) tags.push('∫ Curse (+e · blocks d/dx)');
  if (t.limitActive) tags.push('lim Shield (blocks ×2/x²)');
  if (t.deltaActive) tags.push('Δ ×2 Curse (2× next number)');
  return tags.length > 0 ? tags.join(' · ') : 'No active effects';
}

function getStatusAccentClass(t: TargetState): string {
  if (t.skipNextTurn) return 'border-rose-400/70 shadow-[0_0_20px_rgba(251,113,133,0.24)]';
  if (t.handCapActive) return 'border-emerald-400/70 shadow-[0_0_20px_rgba(52,211,153,0.22)]';
  if (t.doubleTurnNext) return 'border-red-400/65 shadow-[0_0_20px_rgba(248,113,113,0.22)]';
  if (t.integralActive) return 'border-violet-400/65 shadow-[0_0_20px_rgba(167,139,250,0.22)]';
  if (t.limitActive) return 'border-teal-400/65 shadow-[0_0_20px_rgba(45,212,191,0.22)]';
  if (t.deltaActive) return 'border-fuchsia-400/65 shadow-[0_0_20px_rgba(232,121,249,0.22)]';
  return '';
}

function getStatusTextClass(t: TargetState): string {
  if (t.skipNextTurn) return 'text-rose-200 font-semibold';
  if (t.handCapActive) return 'text-emerald-200 font-semibold';
  if (t.doubleTurnNext) return 'text-red-200 font-semibold';
  if (t.integralActive) return 'text-violet-200 font-semibold';
  if (t.limitActive) return 'text-teal-200 font-semibold';
  if (t.deltaActive) return 'text-fuchsia-200 font-semibold';
  return 'text-slate-300';
}

const DEFAULT_SEATS: SeatSetup[] = [
  { name: 'Player 1', isCPU: false },
  { name: 'Player 2', isCPU: true },
  { name: 'Player 3', isCPU: true },
  { name: 'Player 4', isCPU: true },
  { name: 'Player 5', isCPU: true },
  { name: 'Player 6', isCPU: true },
];

export default function App() {
  const [screen, setScreen] = useState<'start' | 'game' | 'lan' | 'daily' | 'rush' | 'reflux'>('start');
  const [format, setFormat] = useState<StartFormat>('duel');
  const [duelMode, setDuelMode] = useState<DuelMode>('cpu');
  const [duelMatchType, setDuelMatchType] = useState<'single' | 'bo3'>('single');
  const [cpuDiff, setCpuDiff] = useState<CpuDifficulty>('normal');
  const [duelCpuCharId, setDuelCpuCharId] = useState<CharacterId | 'auto'>('auto');
  const [ruleset, setRuleset] = useState<RulesetId>('standard');
  const chaosMode = ruleset === 'chaos';
  const [playerCount, setPlayerCount] = useState<number>(4);
  const [seats, setSeats] = useState<SeatSetup[]>(DEFAULT_SEATS);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [bgmEnabled, setBgmEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('az_bgm_enabled');
      if (saved === 'false') return false;
    } catch {
      // Ignore storage restrictions
    }
    return true;
  });
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('az_voice_enabled');
      if (saved === 'false') return false;
    } catch {
      // Ignore storage restrictions
    }
    return true;
  });
  const [fxSpeed, setFxSpeed] = useState<FxSpeed>(() => {
    try {
      const saved = window.localStorage.getItem('az_fx_speed');
      if (saved === 'normal' || saved === 'fast' || saved === 'off') return saved;
    } catch {
      // Ignore storage restrictions
    }
    return 'normal';
  });
  const [showHowTo, setShowHowTo] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatEverOpened, setChatEverOpened] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [duelTargetSide, setDuelTargetSide] = useState<'self' | 'opp'>('self');
  const [showReplay, setShowReplay] = useState(false);
  const [skipHandoff, setSkipHandoff] = useState(false);
  const [dailyBest, setDailyBest] = useState<number | null>(() => loadDailyZeroBest(getTodayDateKey()));
  const [rushBest, setRushBest] = useState<ZeroRushBest | null>(() => loadZeroRushBest());
  const [refluxSave, setRefluxSave] = useState<RefluxSaveData>(() => loadRefluxSave());
  const [turnSecLeft, setTurnSecLeft] = useState<number | null>(null);
  const [game, setGame] = useState<GameState | null>(null);
  const fxDurationMs = getFxDurationMs(fxSpeed);

  const cycleFxSpeed = useCallback(() => {
    setFxSpeed((prev) => {
      const next: FxSpeed = prev === 'normal' ? 'fast' : prev === 'fast' ? 'off' : 'normal';
      try {
        window.localStorage.setItem('az_fx_speed', next);
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  }, []);

  // LAN / Wi-Fi room state (token kept strictly in React memory)
  const [lanSession, setLanSession] = useState<LanSession | null>(null);
  const [lanRoom, setLanRoom] = useState<LanRoomView | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [lanSelectedCardUid, setLanSelectedCardUid] = useState<number | null>(null);
  const [lanSelectedTargetIdx, setLanSelectedTargetIdx] = useState(0);
  const [lanToast, setLanToast] = useState<string | null>(null);
  const [lanHostName, setLanHostName] = useState('Player 1');
  const [lanJoinName, setLanJoinName] = useState('');
  const [lanJoinCode, setLanJoinCode] = useState('');
  const [lanBusy, setLanBusy] = useState(false);
  const [lanFormError, setLanFormError] = useState<string | null>(null);
  const [lanPreview, setLanPreview] = useState<LanRoomSummary | null>(null);

  const [activeFx, setActiveFx] = useState<CardPlayEvent | null>(null);

  useEffect(() => {
    setShowMobileMenu(false);
  }, [screen]);

  useEffect(() => {
    if (showChat) setChatEverOpened(true);
  }, [showChat]);

  useEffect(() => {
    if (screen !== 'start' && fxSpeed !== 'off') {
      preloadCardFx3D();
    }
  }, [screen, fxSpeed]);

  const toggleBgm = useCallback(() => {
    setBgmEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('az_bgm_enabled', String(next));
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  }, []);

  const aiTimerRef = useRef<number | null>(null);
  const fxTimerRef = useRef<number | null>(null);
  const resolveTimerRef = useRef<number | null>(null);
  const fxSeqRef = useRef(0);
  const wsRef = useRef<WebSocket | null>(null);
  const prevLanStateRef = useRef<{ turnIdx: number; turnNumber: number; gameOver: boolean } | null>(null);

  const triggerTone = useCallback(
    (freq: number, duration: number, type: OscillatorType = 'sine', vol = 0.07) => {
      playTone(soundEnabled, freq, duration, type, vol);
    },
    [soundEnabled]
  );

  const triggerWinFanfare = useCallback(() => {
    playWinFanfare(soundEnabled);
  }, [soundEnabled]);

  const triggerCardFx = useCallback(
    (ev: Omit<CardPlayEvent, 'uid'>) => {
      const meta = CARD_META[ev.cardId];
      playDuelCardFx(soundEnabled, {
        kind: ev.kind,
        cardId: ev.cardId,
        cardType: meta?.type,
        isAttack: ev.isAttack,
        activatedIntegral: ev.activatedIntegral,
        canceledIntegral: ev.canceledIntegral,
        activatedLimit: ev.activatedLimit,
        canceledLimit: ev.canceledLimit,
        activatedDelta: ev.activatedDelta,
        triggeredDelta: ev.triggeredDelta,
        purgedEffects: ev.purgedEffects,
        hitZero: ev.hitZero,
      });

      speakCardAction(soundEnabled && voiceEnabled, {
        kind: ev.kind,
        cardId: ev.cardId,
        actionDesc: ev.actionDesc,
        canceledIntegral: ev.canceledIntegral,
        canceledLimit: ev.canceledLimit,
        purgedEffects: ev.purgedEffects,
        triggeredDelta: ev.triggeredDelta,
        swappedHands: ev.swappedHands,
        hitZero: ev.hitZero,
      });

      if (ev.kind !== 'play' || fxDurationMs <= 0) return;
      const uid = ++fxSeqRef.current;
      setActiveFx({ ...ev, uid });
      if (fxTimerRef.current !== null) window.clearTimeout(fxTimerRef.current);
      fxTimerRef.current = window.setTimeout(() => {
        setActiveFx(null);
      }, fxDurationMs);
    },
    [fxDurationMs, soundEnabled, voiceEnabled]
  );

  const clearPendingAI = useCallback(() => {
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
  }, []);

  const clearPendingResolve = useCallback(() => {
    if (resolveTimerRef.current !== null) {
      window.clearTimeout(resolveTimerRef.current);
      resolveTimerRef.current = null;
    }
    if (fxTimerRef.current !== null) {
      window.clearTimeout(fxTimerRef.current);
      fxTimerRef.current = null;
    }
    setActiveFx(null);
  }, []);

  useEffect(() => () => {
    clearPendingAI();
    if (resolveTimerRef.current !== null) window.clearTimeout(resolveTimerRef.current);
    if (fxTimerRef.current !== null) window.clearTimeout(fxTimerRef.current);
  }, [clearPendingAI]);

  // Detect ?room=CODE, /room/CODE, or ?mode=lan invite link on load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get('mode');
    const pathMatch = window.location.pathname.match(/^\/room\/([A-Za-z0-9]{2,8})\/?$/i);
    const rawCode = params.get('room') ?? (pathMatch ? pathMatch[1] : null);
    if (modeParam === 'lan' && !rawCode) {
      setFormat('lan');
      return;
    }
    if (!rawCode) return;
    const cleaned = rawCode.trim().toUpperCase().slice(0, 8);
    if (!cleaned) return;
    setFormat('lan');
    setLanJoinCode(cleaned);
    fetch(`/api/lan/rooms/${encodeURIComponent(cleaned)}`)
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as { room?: LanRoomSummary };
        return data.room ?? null;
      })
      .then((summary) => {
        if (summary) setLanPreview(summary);
      })
      .catch(() => {
        // Ignore preview fetch errors
      });
  }, []);

  // Live WebSocket connection for LAN room
  useEffect(() => {
    if (!lanSession) {
      setWsConnected(false);
      return;
    }

    let cancelled = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (cancelled) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.addEventListener('open', () => {
        if (cancelled) {
          ws.close();
          return;
        }
        setWsConnected(true);
        ws.send(
          JSON.stringify({
            type: 'auth',
            roomCode: lanSession.roomCode,
            playerId: lanSession.playerId,
            token: lanSession.token,
          })
        );
      });

      ws.addEventListener('message', (ev) => {
        if (typeof ev.data !== 'string') return;
        let payload: { type?: string; room?: LanRoomView; message?: string };
        try {
          payload = JSON.parse(ev.data) as { type?: string; room?: LanRoomView; message?: string };
        } catch {
          return;
        }

        if (payload.type === 'room:state' && payload.room) {
          const nextRoom = payload.room;
          setLanRoom(nextRoom);
          setLanToast(null);
          if (nextRoom.game) {
            const g = nextRoom.game;
            const prev = prevLanStateRef.current;
            if (!prev || prev.turnNumber !== g.turnNumber || prev.turnIdx !== g.turnIdx) {
              setLanSelectedCardUid(null);
              if (g.players[g.turnIdx] && !g.players[g.turnIdx].finished) {
                setLanSelectedTargetIdx(g.turnIdx);
              }
              if (prev && g.turnIdx === g.myIdx && !g.gameOver) {
                triggerTone(587.33, 0.09, 'sine', 0.05);
              }
            }
            if ((!prev || !prev.gameOver) && g.gameOver) {
              triggerWinFanfare();
            }
            prevLanStateRef.current = {
              turnIdx: g.turnIdx,
              turnNumber: g.turnNumber,
              gameOver: g.gameOver,
            };
          } else {
            prevLanStateRef.current = null;
            setLanSelectedCardUid(null);
          }
        } else if (payload.type === 'room:error' && payload.message) {
          playErrorBuzz(soundEnabled);
          setLanToast(payload.message);
        } else if (payload.type === 'room:kicked') {
          cancelled = true;
          ws.close();
          wsRef.current = null;
          setLanSession(null);
          setLanRoom(null);
          setScreen('start');
          setFormat('lan');
          setLanFormError(payload.message || 'You were removed from the room.');
          window.history.replaceState(null, '', window.location.pathname);
        }
      });

      ws.addEventListener('close', () => {
        setWsConnected(false);
        if (!cancelled) {
          reconnectTimer = window.setTimeout(connect, 1500);
        }
      });
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setWsConnected(false);
    };
  }, [lanSession, soundEnabled, triggerTone, triggerWinFanfare]);

  const sendLanMessage = useCallback((msg: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      setLanToast('Reconnecting to room… please try again in a second.');
      return;
    }
    setLanToast(null);
    ws.send(JSON.stringify(msg));
  }, []);

  const leaveLanRoom = useCallback(() => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'room:leave' }));
      ws.close();
    }
    wsRef.current = null;
    prevLanStateRef.current = null;
    setLanSession(null);
    setLanRoom(null);
    setLanToast(null);
    setLanSelectedCardUid(null);
    setScreen('start');
    window.history.replaceState(null, '', window.location.pathname);
  }, []);

  const createLanRoom = useCallback(async () => {
    if (lanBusy) return;
    setLanBusy(true);
    setLanFormError(null);
    try {
      const res = await fetch('/api/lan/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostName: lanHostName }),
      });
      const data = (await res.json()) as {
        roomCode?: string;
        playerId?: string;
        token?: string;
        room?: LanRoomView;
        error?: string;
      };
      if (!res.ok || !data.roomCode || !data.playerId || !data.token || !data.room) {
        throw new Error(data.error || 'Could not create LAN room.');
      }
      setGame(null);
      setLanRoom(data.room);
      setLanSession({ roomCode: data.roomCode, playerId: data.playerId, token: data.token });
      setScreen('lan');
      window.history.replaceState(null, '', `?room=${encodeURIComponent(data.roomCode)}`);
    } catch (err: unknown) {
      setLanFormError(err instanceof Error ? err.message : 'Could not create LAN room.');
    } finally {
      setLanBusy(false);
    }
  }, [lanBusy, lanHostName]);

  const joinLanRoom = useCallback(async () => {
    if (lanBusy) return;
    const code = lanJoinCode.trim().toUpperCase();
    if (!code) {
      setLanFormError('Enter a 4-character room code.');
      return;
    }
    setLanBusy(true);
    setLanFormError(null);
    try {
      const res = await fetch(`/api/lan/rooms/${encodeURIComponent(code)}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerName: lanJoinName }),
      });
      const data = (await res.json()) as {
        roomCode?: string;
        playerId?: string;
        token?: string;
        room?: LanRoomView;
        error?: string;
      };
      if (!res.ok || !data.roomCode || !data.playerId || !data.token || !data.room) {
        throw new Error(data.error || 'Could not join LAN room.');
      }
      setGame(null);
      setLanRoom(data.room);
      setLanSession({ roomCode: data.roomCode, playerId: data.playerId, token: data.token });
      setScreen('lan');
      window.history.replaceState(null, '', `?room=${encodeURIComponent(data.roomCode)}`);
    } catch (err: unknown) {
      setLanFormError(err instanceof Error ? err.message : 'Could not join LAN room.');
    } finally {
      setLanBusy(false);
    }
  }, [lanBusy, lanJoinCode, lanJoinName]);

  const countActiveHumanPlayers = (players: PlayerState[]) =>
    players.filter((p) => !p.isCPU && !p.finished).length;

  const launchMatch = useCallback(
    (
      matchFormat: GameFormat,
      matchDuelMode: DuelMode,
      matchCount: number,
      matchSeats: SeatSetup[],
      matchCpuDiff: CpuDifficulty,
      seriesConfig?: SeriesState,
      rulesetOverride?: RulesetId,
      cpuCharIdOverride?: CharacterId | 'auto'
    ) => {
      clearPendingAI();
      clearPendingResolve();
      setShowReplay(false);
      const count = matchFormat === 'duel' ? 2 : Math.min(6, Math.max(3, matchCount));
      const activeRuleset = rulesetOverride ?? ruleset;
      const activeCpuCharId = cpuCharIdOverride ?? duelCpuCharId;
      const ruleMeta = RULESETS[activeRuleset];
      const chaos = activeRuleset === 'chaos';
      const deck = buildDeck(count, activeRuleset);
      const startVal = buildStartValueForRuleset(activeRuleset);
      const chaosSeed = randomChaosSeed();

      const series: SeriesState =
        seriesConfig ?? {
          enabled: matchFormat === 'duel' && duelMatchType === 'bo3',
          gameNumber: 1,
          scores: [0, 0],
          seriesOver: false,
          seriesWinnerIdx: null,
          lastRoundAward: null,
        };

      const firstPlayerIdx =
        matchFormat === 'duel' && series.enabled ? (series.gameNumber - 1) % 2 : 0;

      const players: PlayerState[] = [];
      if (matchFormat === 'duel') {
        players.push({
          idx: 0,
          name: 'Player 1',
          isCPU: false,
          value: startVal,
          hand: deck.splice(0, ruleMeta.startingHandSize),
          sealedCards: [],
          integralActive: false,
          limitActive: false,
          deltaActive: false,
          skipNextTurn: false,
          handCapActive: false,
          finished: false,
          finishOrder: null,
        });
        players.push({
          idx: 1,
          name:
            matchDuelMode === 'cpu'
              ? getDuelCpuCharacter(matchCpuDiff, activeCpuCharId).name
              : 'Player 2',
          isCPU: matchDuelMode === 'cpu',
          value: startVal,
          hand: deck.splice(0, ruleMeta.startingHandSize),
          sealedCards: [],
          integralActive: false,
          limitActive: false,
          deltaActive: false,
          skipNextTurn: false,
          handCapActive: false,
          finished: false,
          finishOrder: null,
        });
      } else {
        for (let i = 0; i < count; i++) {
          const s = matchSeats[i];
          const cpuProfile = getMultiCpuCharacter(i);
          players.push({
            idx: i,
            name: s.isCPU ? cpuProfile.name : s.name,
            isCPU: s.isCPU,
            value: startVal,
            hand: deck.splice(0, ruleMeta.startingHandSize),
            sealedCards: [],
            integralActive: false,
            limitActive: false,
            deltaActive: false,
            skipNextTurn: false,
            handCapActive: false,
            finished: false,
            finishOrder: null,
          });
        }
      }

      const firstName = players[firstPlayerIdx].name;
      const modeTag = activeRuleset === 'standard' ? '' : `${ruleMeta.name} `;
      const initLog =
        matchFormat === 'duel'
          ? series.enabled
            ? `${modeTag}Best of 3 (Game ${series.gameNumber}): Both begin at ${formatValue(startVal)}. ${firstName} goes first!`
            : `${modeTag}Duel started! Both players begin at ${formatValue(startVal)}. First to 0 stays safe—last to zero loses.`
          : `${modeTag}Multiplayer started (${count} players)! Everyone begins at ${formatValue(startVal)}. Reach 0 to stay safe—only the last player to zero loses!`;

      const needInitialHandoff =
        matchFormat === 'duel' &&
        matchDuelMode === 'pvp' &&
        !skipHandoff &&
        series.enabled &&
        series.gameNumber > 1 &&
        !players[firstPlayerIdx].isCPU;

      setGame({
        format: matchFormat,
        duelMode: matchDuelMode,
        cpuDiff: matchCpuDiff,
        cpuCharId: activeCpuCharId,
        ruleset: activeRuleset,
        chaos,
        chaosSeed,
        chaosCountdown: nextChaosCountdown(makeChaosRng(chaosSeed, 0)),
        pendingChaosEvent: null,
        lastChaosEvent: null,
        players,
        firstPlayerIdx,
        lastChanceActive: false,
        isDraw: false,
        turnIdx: firstPlayerIdx,
        turnNumber: 1,
        playsRemaining: ruleMeta.playsPerTurn,
        drawPile: deck,
        discardPile: [],
        selectedCardUid: null,
        selectedTargetIdx: firstPlayerIdx,
        lastLog: initLog,
        toast: null,
        awaitingHandoff: needInitialHandoff,
        isResolvingTurn: false,
        gameOver: false,
        loser: null,
        tiedLoserIdxs: [],
        winSubtitle: '',
        lastPlayedCardId: null,
        zeroedByCardId: {},
        initialDistances: snapshotDistances(players),
        replayHistory: [],
        pendingReplay: null,
        series,
      });
      setScreen('game');
    },
    [clearPendingAI, clearPendingResolve, duelCpuCharId, duelMatchType, ruleset, skipHandoff]
  );

  const startNewGame = useCallback(() => {
    if (format === 'lan') return;
    launchMatch(format, duelMode, playerCount, seats, cpuDiff, undefined, ruleset, duelCpuCharId);
  }, [cpuDiff, duelCpuCharId, duelMode, format, launchMatch, playerCount, ruleset, seats]);

  const restartPreviousGame = useCallback(() => {
    if (!game) {
      startNewGame();
      return;
    }
    const prevSeats: SeatSetup[] = game.players.map((p, idx) => ({
      name: seats[idx]?.name ?? `Player ${idx + 1}`,
      isCPU: p.isCPU,
    }));
    const freshSeries: SeriesState = {
      enabled: game.series.enabled,
      gameNumber: 1,
      scores: [0, 0],
      seriesOver: false,
      seriesWinnerIdx: null,
      lastRoundAward: null,
    };
    launchMatch(
      game.format,
      game.duelMode,
      game.players.length,
      prevSeats,
      game.cpuDiff,
      freshSeries,
      game.ruleset,
      game.cpuCharId
    );
  }, [game, launchMatch, seats, startNewGame]);

  const startNextSeriesGame = useCallback(() => {
    if (!game || !game.series.enabled || game.series.seriesOver) return;
    const prevSeats: SeatSetup[] = game.players.map((p, idx) => ({
      name: seats[idx]?.name ?? `Player ${idx + 1}`,
      isCPU: p.isCPU,
    }));
    const nextSeries: SeriesState = {
      enabled: true,
      gameNumber: game.series.gameNumber + 1,
      scores: [...game.series.scores] as [number, number],
      seriesOver: false,
      seriesWinnerIdx: null,
      lastRoundAward: null,
    };
    launchMatch(
      game.format,
      game.duelMode,
      2,
      prevSeats,
      game.cpuDiff,
      nextSeries,
      game.ruleset,
      game.cpuCharId
    );
  }, [game, launchMatch, seats]);

  const finalizeTurn = useCallback(
    (prev: GameState): GameState => {
      const ruleMeta = RULESETS[prev.ruleset];
      let nextLog = prev.lastLog;
      const updatedPlayers = prev.players.map((p) => ({ ...p }));
      const nextZeroedByCardId: Record<number, string> = { ...prev.zeroedByCardId };

      // 1. Mark any newly zeroed players as safe/finished
      for (let i = 0; i < updatedPlayers.length; i++) {
        const p = updatedPlayers[i];
        if (!p.finished && isZero(p.value)) {
          const order = updatedPlayers.filter((pl) => pl.finished).length + 1;
          updatedPlayers[i] = {
            ...p,
            finished: true,
            finishOrder: order,
            integralActive: false,
            limitActive: false,
            deltaActive: false,
            skipNextTurn: false,
            handCapActive: false,
            doubleTurnNext: false,
            sealedCards: [],
          };
          if (prev.lastPlayedCardId) {
            nextZeroedByCardId[p.idx] = prev.lastPlayedCardId;
          }
          nextLog += ` ${p.name} reached exact 0 and is safe (#${order})!`;
        }
      }

      const nextReplayHistory: ReplayEntry[] = prev.pendingReplay
        ? [
            ...prev.replayHistory,
            {
              ...prev.pendingReplay,
              distances: snapshotDistances(updatedPlayers),
            },
          ]
        : prev.replayHistory;

      const applySeriesResult = (
        isDraw: boolean,
        onlyLoser: PlayerState | null
      ): SeriesState => {
        if (!prev.series.enabled || prev.format !== 'duel') {
          return prev.series;
        }
        const nextScores: [number, number] = [...prev.series.scores] as [number, number];
        let awardNote: string;

        if (isDraw || !onlyLoser) {
          awardNote = 'Draw — 0 points awarded.';
        } else {
          const winnerIdx = 1 - onlyLoser.idx;
          const winner = updatedPlayers[winnerIdx];
          const zeroCardId = nextZeroedByCardId[winnerIdx];
          const earnedBonus =
            Boolean(winner?.finished) &&
            zeroCardId !== undefined &&
            BONUS_ZERO_CARD_IDS.has(zeroCardId);
          const pts = 1 + (earnedBonus ? 1 : 0);
          nextScores[winnerIdx] += pts;
          awardNote = earnedBonus
            ? `${winner.name} earned 1 win pt + 1 bonus pt (reached 0 with ${CARD_META[zeroCardId].sym})!`
            : `${winner.name} earned 1 win pt.`;
        }

        const playedEnough = prev.series.gameNumber >= 3;
        const tied = nextScores[0] === nextScores[1];
        const seriesOver = playedEnough && !tied;
        const seriesWinnerIdx = seriesOver ? (nextScores[0] > nextScores[1] ? 0 : 1) : null;

        return {
          enabled: true,
          gameNumber: prev.series.gameNumber,
          scores: nextScores,
          seriesOver,
          seriesWinnerIdx,
          lastRoundAward: awardNote,
        };
      };

      // 2. 2-player Last Chance Turn resolution
      if (ruleMeta.hasLastChance && updatedPlayers.length === 2 && prev.lastChanceActive) {
        const secondIdx = 1 - prev.firstPlayerIdx;
        const secondPlayer = updatedPlayers[secondIdx];
        const firstPlayer = updatedPlayers[prev.firstPlayerIdx];
        triggerWinFanfare();

        if (secondPlayer && secondPlayer.finished) {
          const nextSeries = applySeriesResult(true, null);
          return {
            ...prev,
            players: updatedPlayers,
            lastChanceActive: false,
            isDraw: true,
            selectedCardUid: null,
            selectedTargetIdx: prev.turnIdx,
            lastLog: `${nextLog} Draw! Both players reached exact 0.`,
            toast: null,
            awaitingHandoff: false,
            isResolvingTurn: false,
            gameOver: true,
            loser: null,
            tiedLoserIdxs: [],
            winSubtitle: `${firstPlayer.name} reached 0 first, and ${secondPlayer.name} equalized on their Last Chance turn — Draw!`,
            lastPlayedCardId: null,
            zeroedByCardId: nextZeroedByCardId,
            replayHistory: nextReplayHistory,
            pendingReplay: null,
            series: nextSeries,
          };
        }

        const loserPlayer = secondPlayer ?? updatedPlayers[secondIdx];
        const nextSeries = applySeriesResult(false, loserPlayer);
        return {
          ...prev,
          players: updatedPlayers,
          lastChanceActive: false,
          isDraw: false,
          selectedCardUid: null,
          selectedTargetIdx: prev.turnIdx,
          lastLog: nextLog,
          toast: null,
          awaitingHandoff: false,
          isResolvingTurn: false,
          gameOver: true,
          loser: loserPlayer,
          tiedLoserIdxs: [loserPlayer.idx],
          winSubtitle: `${firstPlayer.name} reached exact 0 first — ${loserPlayer.name} missed on their Last Chance turn and loses!`,
          lastPlayedCardId: null,
          zeroedByCardId: nextZeroedByCardId,
          replayHistory: nextReplayHistory,
          pendingReplay: null,
          series: nextSeries,
        };
      }

      // 3. Trigger 2-player Last Chance Turn when the player who went first hits 0 on their own turn
      if (
        ruleMeta.hasLastChance &&
        updatedPlayers.length === 2 &&
        !prev.lastChanceActive &&
        prev.turnIdx === prev.firstPlayerIdx &&
        updatedPlayers[prev.firstPlayerIdx].finished &&
        !updatedPlayers[1 - prev.firstPlayerIdx].finished
      ) {
        const secondIdx = 1 - prev.firstPlayerIdx;
        updatedPlayers[secondIdx] = {
          ...updatedPlayers[secondIdx],
          skipNextTurn: false, // Ignore any ∅ block on the Last Chance turn
        };
        const secondPlayer = updatedPlayers[secondIdx];
        const multipleHumans = countActiveHumanPlayers(updatedPlayers) >= 2;
        const needHandoff =
          multipleHumans &&
          !skipHandoff &&
          !secondPlayer.isCPU &&
          secondIdx !== prev.turnIdx &&
          (prev.format === 'multi' || prev.duelMode === 'pvp');

        return {
          ...prev,
          players: updatedPlayers,
          lastChanceActive: true,
          isDraw: false,
          turnIdx: secondIdx,
          turnNumber: prev.turnNumber + 1,
          selectedCardUid: null,
          selectedTargetIdx: secondIdx,
          lastLog: `${nextLog} Last chance! ${secondPlayer.name} gets one final turn to reach 0 for a draw.`,
          toast: null,
          awaitingHandoff: needHandoff,
          isResolvingTurn: false,
          gameOver: false,
          loser: null,
          tiedLoserIdxs: [],
          winSubtitle: '',
          lastPlayedCardId: null,
          zeroedByCardId: nextZeroedByCardId,
          replayHistory: nextReplayHistory,
          pendingReplay: null,
        };
      }

      const buildLastLoserSubtitle = (loserPlayer: PlayerState | null, allPlayers: PlayerState[]): string => {
        if (!loserPlayer) return 'Every player reached exact 0.';
        const safeNames = allPlayers
          .filter((p) => p.finished)
          .sort((a, b) => (a.finishOrder ?? 99) - (b.finishOrder ?? 99))
          .map((p) => p.name);
        if (prev.format === 'duel' && safeNames.length === 1) {
          return `${safeNames[0]} reached exact 0 first — ${loserPlayer.name} was last to zero and loses!`;
        }
        return `${loserPlayer.name} was the last player left to zero their number! Everyone else (${safeNames.join(', ')}) is safe.`;
      };

      const remainingAfterPlay = updatedPlayers.filter((p) => !p.finished);
      if (remainingAfterPlay.length <= 1) {
        const onlyLoser = remainingAfterPlay.length === 1 ? remainingAfterPlay[0] : null;
        const nextSeries = applySeriesResult(false, onlyLoser);
        triggerWinFanfare();
        return {
          ...prev,
          players: updatedPlayers,
          lastChanceActive: false,
          isDraw: false,
          selectedCardUid: null,
          selectedTargetIdx: prev.turnIdx,
          lastLog: nextLog,
          toast: null,
          awaitingHandoff: false,
          isResolvingTurn: false,
          gameOver: true,
          loser: onlyLoser,
          tiedLoserIdxs: onlyLoser ? [onlyLoser.idx] : [],
          winSubtitle: buildLastLoserSubtitle(onlyLoser, updatedPlayers),
          lastPlayedCardId: null,
          zeroedByCardId: nextZeroedByCardId,
          replayHistory: nextReplayHistory,
          pendingReplay: null,
          series: nextSeries,
        };
      }

      // 3b. Mid-Double-Turn continuation (player still has an extra card play remaining)
      const actedIdx = prev.turnIdx;
      const actedMid = updatedPlayers[actedIdx];
      if (
        prev.playsRemaining > 0 &&
        actedMid &&
        !actedMid.finished &&
        actedMid.hand.length > 0 &&
        !prev.lastChanceActive
      ) {
        return {
          ...prev,
          players: updatedPlayers,
          turnIdx: actedIdx,
          selectedCardUid: null,
          selectedTargetIdx: actedIdx,
          lastLog: `${nextLog} (${actedMid.name} has ${prev.playsRemaining} card play left!)`,
          toast: null,
          awaitingHandoff: false,
          isResolvingTurn: false,
          gameOver: false,
          loser: null,
          tiedLoserIdxs: [],
          winSubtitle: '',
          lastPlayedCardId: null,
          zeroedByCardId: nextZeroedByCardId,
          replayHistory: nextReplayHistory,
          pendingReplay: null,
        };
      }

      // 4. Deck-out check before drawing — unfinished player farthest from 0 loses
      if (prev.drawPile.length === 0) {
        let worstDist = -1;
        let tiedLosers: PlayerState[] = [];
        for (const p of updatedPlayers) {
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
        const isDraw = updatedPlayers.length === 2 && soleLoser === null;
        const nextSeries = applySeriesResult(isDraw, soleLoser);
        triggerWinFanfare();
        return {
          ...prev,
          players: updatedPlayers,
          lastChanceActive: false,
          isDraw,
          selectedCardUid: null,
          selectedTargetIdx: prev.turnIdx,
          lastLog: nextLog,
          toast: null,
          awaitingHandoff: false,
          isResolvingTurn: false,
          gameOver: true,
          loser: soleLoser,
          tiedLoserIdxs: isDraw ? [] : tiedLosers.map((p) => p.idx),
          winSubtitle: soleLoser
            ? `The draw pile ran out! ${soleLoser.name} finished farthest from 0 (${distText}) and is the sole loser.`
            : isDraw
            ? `The draw pile ran out! Both players tied at distance ${distText} — Draw!`
            : `The draw pile ran out! ${tiedLosers.map((p) => p.name).join(' & ')} tied farthest from 0 (${distText}).`,
          lastPlayedCardId: null,
          zeroedByCardId: nextZeroedByCardId,
          replayHistory: nextReplayHistory,
          pendingReplay: null,
          series: nextSeries,
        };
      }

      // 5. Restore any Subset Cap (⊂) sealed cards after acted player finishes their turn, then draw or refill 3 + skip
      let nextDraw = [...prev.drawPile];
      let nextDiscard = [...prev.discardPile];
      if (!updatedPlayers[actedIdx].finished) {
        const sealed = updatedPlayers[actedIdx].sealedCards ?? [];
        const restoredHand =
          sealed.length > 0 ? [...updatedPlayers[actedIdx].hand, ...sealed] : [...updatedPlayers[actedIdx].hand];
        if (updatedPlayers[actedIdx].handCapActive) {
          nextLog += ` ${updatedPlayers[actedIdx].name}'s ⊂ hand cap expired (${restoredHand.length} cards restored).`;
        }
        let emptySkip = Boolean(updatedPlayers[actedIdx].skipNextTurn);
        if (restoredHand.length === 0) {
          const refillRng = makeChaosRng(prev.chaosSeed, prev.turnNumber, actedIdx, 71);
          const pulled = pullCardsFromPiles(nextDraw, nextDiscard, 3, refillRng);
          nextDraw = pulled.drawPile;
          nextDiscard = pulled.discardPile;
          restoredHand.push(...pulled.drawn);
          emptySkip = true;
          nextLog += ` ${updatedPlayers[actedIdx].name} has no cards left — drew ${pulled.drawn.length} cards and skips their next turn!`;
        } else {
          for (let d = 0; d < ruleMeta.drawPerTurn; d++) {
            const drawn = nextDraw.pop();
            if (drawn) restoredHand.push(drawn);
          }
        }
        updatedPlayers[actedIdx] = {
          ...updatedPlayers[actedIdx],
          hand: restoredHand,
          sealedCards: [],
          handCapActive: false,
          skipNextTurn: emptySkip,
        };
      }

      // 5b. Chaos Mode: resolve queued event or countdown storm
      let nextPlayersAfterChaos = updatedPlayers;
      let nextChaosCountdownVal = prev.chaosCountdown;
      let nextLastChaosEvent = prev.lastChaosEvent;

      if (prev.chaos) {
        nextChaosCountdownVal = prev.chaosCountdown - 1;
        const trig: ChaosTrigger | null =
          prev.pendingChaosEvent ?? (nextChaosCountdownVal <= 0 ? 'random' : null);

        if (trig) {
          const evRng = makeChaosRng(prev.chaosSeed, prev.turnNumber, 99);
          const evKind = resolveChaosTrigger(trig, evRng, prev.lastChaosEvent?.kind ?? null);
          const res = runChaosEvent(evKind, nextPlayersAfterChaos, nextDraw, nextDiscard, evRng);
          nextPlayersAfterChaos = res.players;
          nextDraw = res.drawPile;
          nextDiscard = res.discardPile;
          nextLastChaosEvent = { kind: evKind, turnNumber: prev.turnNumber };
          if (nextChaosCountdownVal <= 0) {
            nextChaosCountdownVal = nextChaosCountdown(evRng);
          }
          nextLog += ` ${res.log}`;
        }

        const ovRng = makeChaosRng(prev.chaosSeed, prev.turnNumber, 137);
        const ovRes = resolveChaosHandOverflow(
          nextPlayersAfterChaos,
          nextDraw,
          nextDiscard,
          ovRng
        );
        nextPlayersAfterChaos = ovRes.players;
        nextDraw = ovRes.drawPile;
        nextDiscard = ovRes.discardPile;
        if (ovRes.logs.length > 0) {
          nextLog += ` ${ovRes.logs.join(' ')}`;
        }

        for (let pi = 0; pi < nextPlayersAfterChaos.length; pi++) {
          const pl = nextPlayersAfterChaos[pi];
          if (!pl.finished && isZero(pl.value)) {
            const order = nextPlayersAfterChaos.filter((x) => x.finished).length + 1;
            nextPlayersAfterChaos[pi] = {
              ...pl,
              finished: true,
              finishOrder: order,
              integralActive: false,
              limitActive: false,
              deltaActive: false,
              skipNextTurn: false,
              handCapActive: false,
              doubleTurnNext: false,
              sealedCards: [],
            };
            nextLog += ` ${pl.name} reached exact 0 and is safe (#${order})!`;
          }
        }

        const remAfterChaos = nextPlayersAfterChaos.filter((p) => !p.finished);
        if (remAfterChaos.length <= 1) {
          const onlyLoser = remAfterChaos.length === 1 ? remAfterChaos[0] : null;
          const nextSeries = applySeriesResult(false, onlyLoser);
          triggerWinFanfare();
          return {
            ...prev,
            players: nextPlayersAfterChaos,
            lastChanceActive: false,
            isDraw: false,
            drawPile: nextDraw,
            discardPile: nextDiscard,
            chaosCountdown: nextChaosCountdownVal,
            pendingChaosEvent: null,
            lastChaosEvent: nextLastChaosEvent,
            selectedCardUid: null,
            selectedTargetIdx: prev.turnIdx,
            lastLog: nextLog,
            toast: null,
            awaitingHandoff: false,
            isResolvingTurn: false,
            gameOver: true,
            loser: onlyLoser,
            tiedLoserIdxs: onlyLoser ? [onlyLoser.idx] : [],
            winSubtitle: buildLastLoserSubtitle(onlyLoser, nextPlayersAfterChaos),
            lastPlayedCardId: null,
            zeroedByCardId: nextZeroedByCardId,
            replayHistory: nextReplayHistory,
            pendingReplay: null,
            series: nextSeries,
          };
        }
      }

      // 6. Advance clockwise to next unfinished & unblocked player (empty-hand players draw 3 & skip)
      let nextTurnIdx = (actedIdx + 1) % nextPlayersAfterChaos.length;
      let safety = 0;
      while (safety < nextPlayersAfterChaos.length * 3) {
        safety++;
        const cand = nextPlayersAfterChaos[nextTurnIdx];
        if (!cand.finished) {
          if (cand.skipNextTurn) {
            nextPlayersAfterChaos[nextTurnIdx] = { ...cand, skipNextTurn: false };
            nextLog += ` ${cand.name}'s turn was skipped!`;
          } else if (cand.hand.length === 0) {
            const refillRng = makeChaosRng(prev.chaosSeed, prev.turnNumber, nextTurnIdx, 73);
            const pulled = pullCardsFromPiles(nextDraw, nextDiscard, 3, refillRng);
            nextDraw = pulled.drawPile;
            nextDiscard = pulled.discardPile;
            nextPlayersAfterChaos[nextTurnIdx] = {
              ...cand,
              hand: [...cand.hand, ...pulled.drawn],
            };
            nextLog += ` ${cand.name} had no cards left — drew ${pulled.drawn.length} cards and skipped their turn!`;
          } else {
            break;
          }
        }
        nextTurnIdx = (nextTurnIdx + 1) % nextPlayersAfterChaos.length;
      }

      let nextPlaysRemaining = ruleMeta.playsPerTurn;
      if (nextPlayersAfterChaos[nextTurnIdx]?.doubleTurnNext) {
        nextPlayersAfterChaos[nextTurnIdx] = {
          ...nextPlayersAfterChaos[nextTurnIdx],
          doubleTurnNext: false,
        };
        nextPlaysRemaining = ruleMeta.playsPerTurn + 1;
        nextLog += ` ${nextPlayersAfterChaos[nextTurnIdx].name} activates Double Turn (${nextPlaysRemaining} plays)!`;
      }

      const nextPlayer = nextPlayersAfterChaos[nextTurnIdx];
      const multipleHumans = countActiveHumanPlayers(nextPlayersAfterChaos) >= 2;
      const needHandoff =
        multipleHumans &&
        !skipHandoff &&
        !nextPlayer.isCPU &&
        nextTurnIdx !== actedIdx &&
        (prev.format === 'multi' || prev.duelMode === 'pvp');

      return {
        ...prev,
        players: nextPlayersAfterChaos,
        turnIdx: nextTurnIdx,
        turnNumber: prev.turnNumber + 1,
        playsRemaining: nextPlaysRemaining,
        drawPile: nextDraw,
        discardPile: nextDiscard,
        chaosCountdown: nextChaosCountdownVal,
        pendingChaosEvent: null,
        lastChaosEvent: nextLastChaosEvent,
        selectedCardUid: null,
        selectedTargetIdx: nextTurnIdx,
        lastLog: nextLog,
        toast: null,
        awaitingHandoff: needHandoff,
        isResolvingTurn: false,
        gameOver: false,
        loser: null,
        tiedLoserIdxs: [],
        winSubtitle: '',
        lastPlayedCardId: null,
        zeroedByCardId: nextZeroedByCardId,
        replayHistory: nextReplayHistory,
        pendingReplay: null,
      };
    },
    [skipHandoff, triggerWinFanfare]
  );

  const executePlay = useCallback(
    (cardUid: number, targetIdx: number, action: ActionOption) => {
      if (!game || game.gameOver || game.isResolvingTurn) return;

      if (!action.legal || !action.nextVal) {
        playErrorBuzz(soundEnabled);
        setGame((prev) => (prev ? { ...prev, toast: action.reason || 'Illegal play.' } : prev));
        return;
      }

      const active = game.players[game.turnIdx];
      const playedCard = active?.hand.find((c) => c.uid === cardUid);
      const targetBefore = game.players[targetIdx];
      if (!active || !playedCard || !targetBefore) return;

      const hadIntegral = targetBefore.integralActive;
      const hadLimit = Boolean(targetBefore.limitActive);
      const hadDelta = Boolean(targetBefore.deltaActive);
      const nextIntegral = action.nextInteg ?? hadIntegral;
      const nextLimit = action.nextLimit ?? hadLimit;
      const nextDelta = action.nextDelta ?? hadDelta;

      const isSwap = Boolean(action.isSwapTargets);
      let resolvedNextVal = action.nextVal;
      let resolvedDesc = action.desc;
      if (action.chaosRoll) {
        const rollRng = makeChaosRng(game.chaosSeed, game.turnNumber, cardUid, 7);
        const rolled = rollNonZeroInt(rollRng, action.chaosRoll.max);
        resolvedNextVal = valFromInt(rolled);
        resolvedDesc = `⚅ rolled ${rolled > 0 ? `+${rolled}` : `−${Math.abs(rolled)}`}`;
      }

      const beforeDisplayStr = isSwap ? formatValue(active.value) : formatValue(targetBefore.value);
      const afterDisplayStr = formatValue(resolvedNextVal);

      setGame((prev) => {
        if (!prev || prev.gameOver || prev.isResolvingTurn) return prev;
        const curActive = prev.players[prev.turnIdx];
        const cIdx = curActive.hand.findIndex((c) => c.uid === cardUid);
        if (cIdx === -1) return prev;

        const nextHand = [...curActive.hand];
        const [removedCard] = nextHand.splice(cIdx, 1);
        let nextDrawPile = [...prev.drawPile];
        let nextDiscard = [...prev.discardPile, removedCard];

        const nextPlayers = prev.players.map((p, idx) =>
          idx === prev.turnIdx ? { ...p, hand: nextHand } : { ...p }
        );

        const curTarget = prev.players[targetIdx];
        let log: string;
        let swapTargetAfterStr: string | undefined;
        const targetLabel = targetIdx === prev.turnIdx ? 'Self' : curTarget.name;

        if (action.isSwapTargets) {
          const actorOldVal = curActive.value;
          const actorOldInteg = curActive.integralActive;
          const actorOldLimit = Boolean(curActive.limitActive);
          const actorOldDelta = Boolean(curActive.deltaActive);

          const targetOldVal = curTarget.value;
          const targetOldInteg = curTarget.integralActive;
          const targetOldLimit = Boolean(curTarget.limitActive);
          const targetOldDelta = Boolean(curTarget.deltaActive);

          const actorSwapHand = nextPlayers[prev.turnIdx].hand;
          const actorSwapSealed = nextPlayers[prev.turnIdx].sealedCards ?? [];
          const actorSwapCap = Boolean(nextPlayers[prev.turnIdx].handCapActive);

          const targetSwapHand = nextPlayers[targetIdx].hand;
          const targetSwapSealed = nextPlayers[targetIdx].sealedCards ?? [];
          const targetSwapCap = Boolean(nextPlayers[targetIdx].handCapActive);

          nextPlayers[prev.turnIdx] = {
            ...nextPlayers[prev.turnIdx],
            value: targetOldVal,
            integralActive: targetOldInteg,
            limitActive: targetOldLimit,
            deltaActive: targetOldDelta,
            ...(action.isSwapHands
              ? {
                  hand: targetSwapHand,
                  sealedCards: targetSwapSealed,
                  handCapActive: targetSwapCap,
                }
              : {}),
          };
          nextPlayers[targetIdx] = {
            ...nextPlayers[targetIdx],
            value: actorOldVal,
            integralActive: actorOldInteg,
            limitActive: actorOldLimit,
            deltaActive: actorOldDelta,
            ...(action.isSwapHands
              ? {
                  hand: actorSwapHand,
                  sealedCards: actorSwapSealed,
                  handCapActive: actorSwapCap,
                }
              : {}),
          };

          swapTargetAfterStr = formatValue(actorOldVal);
          log = action.isSwapHands
            ? `${curActive.name} played ⇄ (Target & Hand Swap) with ${curTarget.name}: ${formatValue(actorOldVal)} ⇄ ${formatValue(targetOldVal)}!`
            : `${curActive.name} played ⇄ (Target Swap) with ${curTarget.name}: ${formatValue(actorOldVal)} ⇄ ${formatValue(targetOldVal)}!`;
        } else {
          const beforeStr = formatValue(curTarget.value);
          let targetHand = [...nextPlayers[targetIdx].hand];
          let targetSealed = nextPlayers[targetIdx].sealedCards ?? [];
          let targetHandCap = Boolean(nextPlayers[targetIdx].handCapActive);

          if (action.nextHandCap && targetHand.length > 2) {
            const shuffled = [...targetHand];
            for (let i = shuffled.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              const tmp = shuffled[i];
              shuffled[i] = shuffled[j];
              shuffled[j] = tmp;
            }
            targetHand = shuffled.slice(0, 2);
            targetSealed = [...targetSealed, ...shuffled.slice(2)];
            targetHandCap = true;
          }

          if (action.discardRandom && action.discardRandom > 0) {
            const dRng = makeChaosRng(prev.chaosSeed, prev.turnNumber, cardUid, 13);
            const maxLoss =
              targetIdx === prev.turnIdx
                ? Math.min(action.discardRandom, targetHand.length)
                : Math.min(action.discardRandom, Math.max(0, targetHand.length - 1));
            if (maxLoss > 0) {
              const dropSet = new Set(pickRandomIndices(targetHand.length, maxLoss, dRng));
              const kept: CardInstance[] = [];
              targetHand.forEach((c, idx) => {
                if (dropSet.has(idx)) nextDiscard.push(c);
                else kept.push(c);
              });
              targetHand = kept;
            }
          }

          if (action.stealRandom && action.stealRandom > 0 && targetIdx !== prev.turnIdx) {
            const sRng = makeChaosRng(prev.chaosSeed, prev.turnNumber, cardUid, 29);
            const stealCount = Math.min(action.stealRandom, Math.max(0, targetHand.length - 1));
            if (stealCount > 0) {
              const stealSet = new Set(pickRandomIndices(targetHand.length, stealCount, sRng));
              const kept: CardInstance[] = [];
              const stolen: CardInstance[] = [];
              targetHand.forEach((c, idx) => {
                if (stealSet.has(idx)) stolen.push(c);
                else kept.push(c);
              });
              targetHand = kept;
              nextPlayers[prev.turnIdx] = {
                ...nextPlayers[prev.turnIdx],
                hand: [...nextPlayers[prev.turnIdx].hand, ...stolen],
              };
            }
          }

          if (action.morphHand && targetHand.length > 0) {
            const mRng = makeChaosRng(prev.chaosSeed, prev.turnNumber, cardUid, 43);
            const countNeeded = targetHand.length;
            const oldCards = [...targetHand];
            const firstPull = pullCardsFromPiles(nextDrawPile, nextDiscard, countNeeded, mRng);
            nextDrawPile = firstPull.drawPile;
            nextDiscard = [...firstPull.discardPile, ...oldCards];
            const morphed = [...firstPull.drawn];
            if (morphed.length < countNeeded) {
              const secondPull = pullCardsFromPiles(
                nextDrawPile,
                nextDiscard,
                countNeeded - morphed.length,
                mRng
              );
              nextDrawPile = secondPull.drawPile;
              nextDiscard = secondPull.discardPile;
              morphed.push(...secondPull.drawn);
            }
            targetHand = morphed;
          }

          nextPlayers[targetIdx] = {
            ...nextPlayers[targetIdx],
            value: resolvedNextVal,
            hand: targetHand,
            sealedCards: targetSealed,
            integralActive: action.nextInteg ?? curTarget.integralActive,
            limitActive: action.nextLimit ?? Boolean(curTarget.limitActive),
            deltaActive: action.nextDelta ?? Boolean(curTarget.deltaActive),
            skipNextTurn: action.nextSkipTurn ?? Boolean(curTarget.skipNextTurn),
            handCapActive: action.nextHandCap !== undefined ? targetHandCap : Boolean(curTarget.handCapActive),
            doubleTurnNext: action.nextDoubleTurn ?? Boolean(curTarget.doubleTurnNext),
          };

          if (action.reduceAllHandsTo !== undefined) {
            const keepCount = Math.max(0, action.reduceAllHandsTo);
            for (let pi = 0; pi < nextPlayers.length; pi++) {
              const pl = nextPlayers[pi];
              if (pl.finished) continue;
              const sealed = pl.sealedCards ?? [];
              if (sealed.length > 0) {
                nextDiscard.push(...sealed);
              }
              let curHand = [...pl.hand];
              if (curHand.length > keepCount) {
                const nRng = makeChaosRng(prev.chaosSeed, prev.turnNumber, cardUid, 51 + pi);
                const keepIdxs = new Set(pickRandomIndices(curHand.length, keepCount, nRng));
                const kept: CardInstance[] = [];
                curHand.forEach((c, idx) => {
                  if (keepIdxs.has(idx)) kept.push(c);
                  else nextDiscard.push(c);
                });
                curHand = kept;
              }
              nextPlayers[pi] = {
                ...pl,
                hand: curHand,
                sealedCards: [],
                handCapActive: false,
              };
            }
          }

          const afterStr = formatValue(resolvedNextVal);
          log = action.reduceAllHandsTo !== undefined
            ? `${curActive.name} dropped ☢ Nuclear! Every active player's hand was reduced to 1 card.`
            : `${curActive.name} played ${CARD_META[removedCard.id].sym} (${resolvedDesc}) on ${targetLabel}: ${beforeStr} → ${afterStr}.`;
        }

        const pendingReplay: Omit<ReplayEntry, 'distances'> = {
          turnNumber: prev.turnNumber,
          kind: 'play',
          actorIdx: prev.turnIdx,
          actorName: curActive.name,
          cardId: removedCard.id,
          cardSym: CARD_META[removedCard.id].sym,
          cardName: CARD_META[removedCard.id].name,
          targetIdx,
          targetName: targetLabel,
          actionDesc: resolvedDesc,
          beforeStr: beforeDisplayStr,
          afterStr: afterDisplayStr,
          swapTargetAfterStr,
        };

        return {
          ...prev,
          players: nextPlayers,
          playsRemaining: Math.max(0, prev.playsRemaining - 1),
          drawPile: nextDrawPile,
          discardPile: nextDiscard,
          selectedCardUid: null,
          lastLog: log,
          toast: null,
          isResolvingTurn: true,
          lastPlayedCardId: removedCard.id,
          pendingChaosEvent: action.triggerEvent ?? prev.pendingChaosEvent,
          pendingReplay,
        };
      });

      triggerCardFx({
        kind: 'play',
        cardId: playedCard.id,
        actorIdx: game.turnIdx,
        actorName: active.name,
        targetIdx,
        targetName: targetIdx === game.turnIdx ? 'Self' : targetBefore.name,
        actionDesc: resolvedDesc,
        beforeStr: beforeDisplayStr,
        afterStr: afterDisplayStr,
        isAttack: targetIdx !== game.turnIdx,
        activatedIntegral: !isSwap && !hadIntegral && nextIntegral,
        canceledIntegral: !isSwap && hadIntegral && !nextIntegral && playedCard.id === 'deriv',
        activatedLimit: !isSwap && !hadLimit && nextLimit,
        canceledLimit:
          !isSwap && hadLimit && !nextLimit && (playedCard.id === 'mul2' || playedCard.id === 'sq' || playedCard.id === 'cube' || playedCard.id === 'triple'),
        activatedDelta: !isSwap && !hadDelta && nextDelta,
        triggeredDelta:
          !isSwap && hadDelta && !nextDelta && CARD_META[playedCard.id]?.type === 'number',
        purgedEffects: !isSwap && playedCard.id === 'nabla' && (hadIntegral || hadLimit || hadDelta),
        blockedTurn: playedCard.id === 'block',
        cappedHand: playedCard.id === 'cap2',
        swappedTargets: isSwap,
        swappedHands: Boolean(action.isSwapHands),
        swapTargetAfterStr: isSwap ? formatValue(active.value) : undefined,
        hitZero: isZero(resolvedNextVal),
      });

      if (resolveTimerRef.current !== null) {
        window.clearTimeout(resolveTimerRef.current);
        resolveTimerRef.current = null;
      }

      if (fxDurationMs <= 0) {
        setActiveFx(null);
        setGame((prev) => {
          if (!prev || prev.gameOver) return prev;
          return finalizeTurn(prev);
        });
        return;
      }

      resolveTimerRef.current = window.setTimeout(() => {
        resolveTimerRef.current = null;
        setActiveFx(null);
        setGame((prev) => {
          if (!prev || prev.gameOver) return prev;
          return finalizeTurn(prev);
        });
      }, fxDurationMs);
    },
    [finalizeTurn, fxDurationMs, game, soundEnabled, triggerCardFx]
  );

  const dismissActiveFx = useCallback(() => {
    if (fxTimerRef.current !== null) {
      window.clearTimeout(fxTimerRef.current);
      fxTimerRef.current = null;
    }
    if (resolveTimerRef.current !== null) {
      window.clearTimeout(resolveTimerRef.current);
      resolveTimerRef.current = null;
    }
    setActiveFx(null);
    setGame((prev) => {
      if (!prev || prev.gameOver || !prev.isResolvingTurn) return prev;
      return finalizeTurn(prev);
    });
  }, [finalizeTurn]);

  const executeDiscardPass = useCallback(
    (cardUid: number) => {
      if (!game || game.gameOver || game.isResolvingTurn) return;

      const active = game.players[game.turnIdx];
      const discarded = active?.hand.find((c) => c.uid === cardUid);
      if (active && discarded) {
        triggerCardFx({
          kind: 'discard',
          cardId: discarded.id,
          actorIdx: game.turnIdx,
          actorName: active.name,
        });
      }

      setGame((prev) => {
        if (!prev || prev.gameOver || prev.isResolvingTurn) return prev;
        const curActive = prev.players[prev.turnIdx];
        const cIdx = curActive.hand.findIndex((c) => c.uid === cardUid);
        if (cIdx === -1) return prev;

        const nextHand = [...curActive.hand];
        const [removedCard] = nextHand.splice(cIdx, 1);
        const nextDiscard = [...prev.discardPile, removedCard];
        const nextPlayers = prev.players.map((p, idx) =>
          idx === prev.turnIdx ? { ...p, hand: nextHand } : { ...p }
        );

        const log = `${curActive.name} discarded ${CARD_META[removedCard.id].sym} and passed.`;
        const pendingReplay: Omit<ReplayEntry, 'distances'> = {
          turnNumber: prev.turnNumber,
          kind: 'discard',
          actorIdx: prev.turnIdx,
          actorName: curActive.name,
          cardId: removedCard.id,
          cardSym: CARD_META[removedCard.id].sym,
          cardName: CARD_META[removedCard.id].name,
        };
        return finalizeTurn({
          ...prev,
          players: nextPlayers,
          playsRemaining: 0,
          discardPile: nextDiscard,
          lastLog: log,
          lastPlayedCardId: removedCard.id,
          pendingReplay,
        });
      });
    },
    [finalizeTurn, game, triggerCardFx]
  );

  // Computer opponent turn effect (waits for active card animation & turn resolution to complete)
  useEffect(() => {
    if (!game || game.gameOver || game.awaitingHandoff || game.isResolvingTurn || activeFx !== null) return;
    const active = game.players[game.turnIdx];
    if (!active.isCPU) return;

    clearPendingAI();
    aiTimerRef.current = window.setTimeout(() => {
      const decision = chooseCpuMove(
        active,
        game.players,
        game.cpuDiff,
        game.chaos,
        RULESETS[game.ruleset].derivMaxDist
      );
      if (decision.kind === 'discard' && decision.cardUid !== undefined) {
        executeDiscardPass(decision.cardUid);
      } else if (
        decision.kind === 'play' &&
        decision.cardUid !== undefined &&
        decision.targetIdx !== undefined &&
        decision.action
      ) {
        executePlay(decision.cardUid, decision.targetIdx, decision.action);
      }
    }, 550);

    return () => clearPendingAI();
  }, [game, activeFx, clearPendingAI, executeDiscardPass, executePlay]);

  const curActiveIsHuman = Boolean(
    game &&
      !game.gameOver &&
      !game.awaitingHandoff &&
      game.players[game.turnIdx] &&
      !game.players[game.turnIdx].isCPU &&
      !game.players[game.turnIdx].finished
  );

  // Per-Turn Shot Clock across all rulesets (reset on new human turn/play; pause during animations/handoff/modals)
  useEffect(() => {
    if (screen !== 'game' || !game || game.gameOver) {
      setTurnSecLeft(null);
      return;
    }
    const cur = game.players[game.turnIdx];
    if (!cur || cur.isCPU || cur.finished || game.awaitingHandoff) {
      setTurnSecLeft(null);
      return;
    }
    setTurnSecLeft(RULESETS[game.ruleset].turnTimerSec);
  }, [
    screen,
    game?.ruleset,
    game?.turnNumber,
    game?.turnIdx,
    game?.playsRemaining,
    game?.awaitingHandoff,
    game?.gameOver,
  ]);

  useEffect(() => {
    if (
      screen !== 'game' ||
      !game ||
      !curActiveIsHuman ||
      game.isResolvingTurn ||
      activeFx !== null ||
      showHowTo ||
      showChat
    ) {
      return;
    }

    const id = window.setInterval(() => {
      setTurnSecLeft((prev) => (prev === null ? null : Math.max(0, prev - 1)));
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    screen,
    curActiveIsHuman,
    game?.ruleset,
    game?.turnNumber,
    game?.turnIdx,
    game?.playsRemaining,
    game?.isResolvingTurn,
    activeFx,
    showHowTo,
    showChat,
  ]);

  useEffect(() => {
    if (
      turnSecLeft !== 0 ||
      screen !== 'game' ||
      !game ||
      game.gameOver ||
      game.awaitingHandoff ||
      game.isResolvingTurn ||
      activeFx !== null
    ) {
      return;
    }
    const cur = game.players[game.turnIdx];
    if (!cur || cur.isCPU || cur.finished || cur.hand.length === 0) return;
    setTurnSecLeft(null);
    const randCard = cur.hand[Math.floor(Math.random() * cur.hand.length)];
    if (randCard) {
      executeDiscardPass(randCard.uid);
    }
  }, [activeFx, turnSecLeft, executeDiscardPass, game, screen]);

  const handleSelectCardUid = useCallback(
    (uid: number) => {
      triggerTone(520, 0.06, 'triangle', 0.05);
      setGame((prev) =>
        prev
          ? {
              ...prev,
              selectedCardUid: prev.selectedCardUid === uid ? null : uid,
              toast: null,
            }
          : prev
      );
    },
    [triggerTone]
  );

  const renderCard = (card: CardInstance, selectable: boolean, isSelected: boolean, compact = false) => (
    <DuelCard
      key={card.uid}
      card={card}
      selectable={selectable}
      isSelected={isSelected}
      compact={compact}
      onSelectUid={handleSelectCardUid}
    />
  );

  const renderActionsBar = (
    activePlayer: PlayerState,
    targetPlayer: PlayerState,
    prefix: string,
    isOppStyle: boolean
  ) => {
    if (!game || game.gameOver || game.isResolvingTurn || activePlayer.isCPU || game.selectedCardUid === null) return null;
    const card = activePlayer.hand.find((c) => c.uid === game.selectedCardUid);
    if (!card) return null;

    const isSelfTarget = !isOppStyle && targetPlayer.idx === activePlayer.idx;
    const actions = getCardActionsForTarget(
      card.id,
      activePlayer,
      targetPlayer,
      isSelfTarget,
      game.chaos,
      RULESETS[game.ruleset].derivMaxDist
    );
    const tones = getActionTones(
      actions,
      targetPlayer.value,
      targetPlayer.integralActive,
      isSelfTarget,
      Boolean(targetPlayer.limitActive),
      Boolean(targetPlayer.deltaActive),
      activePlayer.value
    );

    return (
      <div className="flex flex-col gap-2 pt-1">
        <span className="text-xs font-semibold text-slate-300">{prefix}</span>
        <div className="flex flex-wrap items-stretch sm:items-center gap-2">
          {actions.map((act, i) => {
            const preview = act.legal && act.nextVal ? formatValue(act.nextVal) : 'Blocked';
            const toneInfo = tones[i];
            return (
              <button
                key={`${card.uid}-${targetPlayer.idx}-${i}`}
                type="button"
                title={toneInfo.hint}
                onClick={() => executePlay(card.uid, targetPlayer.idx, act)}
                className={`btn-game-play min-h-[48px] flex-1 sm:flex-initial min-w-[144px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border whitespace-nowrap ${toneInfo.className}`}
              >
                <span>{act.label}</span>
                <span className="font-mono-num text-xs opacity-90">
                  {act.isSwapTargets ? '⇄' : '→'} {preview}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const getDisplayedMultiSeatIdx = (g: GameState): number => {
    const active = g.players[g.turnIdx];
    if (!active.isCPU && !active.finished) return g.turnIdx;
    const firstActiveHuman = g.players.findIndex((p) => !p.isCPU && !p.finished);
    if (firstActiveHuman !== -1) return firstActiveHuman;
    const firstHuman = g.players.findIndex((p) => !p.isCPU);
    if (firstHuman !== -1) return firstHuman;
    const firstActive = g.players.findIndex((p) => !p.finished);
    return firstActive !== -1 ? firstActive : 0;
  };

  const bottomIdx = game
    ? game.format === 'duel'
      ? game.duelMode === 'cpu'
        ? 0
        : game.turnIdx
      : getDisplayedMultiSeatIdx(game)
    : 0;
  const topIdx = 1 - bottomIdx;
  const bottomPlayer = game ? game.players[bottomIdx] : null;
  const topPlayer = game && game.format === 'duel' ? game.players[topIdx] : null;
  const activePlayer = game ? game.players[game.turnIdx] : null;
  const canInteract = Boolean(
    game &&
      !game.gameOver &&
      !game.isResolvingTurn &&
      activePlayer &&
      !activePlayer.isCPU &&
      !activePlayer.finished &&
      game.turnIdx === bottomIdx &&
      !game.awaitingHandoff
  );

  const toggleSeatType = (seatIdx: number) => {
    setSeats((prev) =>
      prev.map((s, idx) => (idx === seatIdx ? { ...s, isCPU: !s.isCPU } : s))
    );
  };

  const hasMultipleHumans = game ? countActiveHumanPlayers(game.players) >= 2 : false;
  const isHandoffCurtainOpen = Boolean(
    screen === 'game' && game && game.awaitingHandoff && !game.gameOver
  );
  const multiTargetPlayer =
    game && game.format === 'multi'
      ? game.players[game.selectedTargetIdx] ?? game.players[game.turnIdx]
      : null;

  const activeArenaRuleset: RulesetId =
    screen === 'game' && game
      ? game.ruleset
      : screen === 'lan' && lanRoom
      ? (lanRoom.game?.ruleset ?? lanRoom.ruleset ?? (lanRoom.game?.chaos ?? lanRoom.chaos ? 'chaos' : 'standard'))
      : screen === 'rush'
      ? 'rift'
      : screen === 'reflux'
      ? 'chaos'
      : screen === 'daily'
      ? 'standard'
      : format === 'lan'
      ? 'standard'
      : ruleset;

  const isChaosArena = activeArenaRuleset === 'chaos';

  const isInBattleScene =
    (screen === 'game' && Boolean(game)) ||
    (screen === 'lan' && lanRoom?.phase === 'playing' && Boolean(lanRoom?.game)) ||
    screen === 'daily' ||
    screen === 'rush' ||
    screen === 'reflux';

  const battleBgmVariant: BgmMood =
    screen === 'reflux'
      ? 'overflow'
      : screen === 'rush'
      ? 'rift'
      : activeArenaRuleset;

  useEffect(() => {
    syncBgmState(
      soundEnabled && bgmEnabled && !isHandoffCurtainOpen,
      battleBgmVariant,
      isInBattleScene ? 'battle' : 'menu'
    );
  }, [battleBgmVariant, bgmEnabled, isHandoffCurtainOpen, isInBattleScene, soundEnabled]);

  useEffect(() => {
    return () => {
      syncBgmState(false, 'standard', 'menu');
    };
  }, []);

  const duelTargetPlayer =
    game && game.format === 'duel' && topPlayer && bottomPlayer
      ? duelTargetSide === 'opp'
        ? topPlayer
        : bottomPlayer
      : null;

  const renderChaosBanner = (g: GameState) => {
    if (!g.chaos || g.gameOver) return null;
    const lastEv = g.lastChaosEvent ? CHAOS_EVENTS[g.lastChaosEvent.kind] : null;
    return (
      <div className="rounded-xl arena-panel-chaos border border-red-400/45 px-3.5 py-2 text-xs sm:text-sm text-red-100 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 font-bold">
          <Flame className="w-4 h-4 text-red-400 shrink-0" />
          <span>
            Chaos Turn in{' '}
            <span className="font-mono-num text-amber-300">
              {g.chaosCountdown} {g.chaosCountdown === 1 ? 'turn' : 'turns'}
            </span>
          </span>
          <span className="hidden sm:inline text-red-200/75 font-normal">
            · Every 2 turns · 6-card limit
          </span>
        </div>
        {lastEv && g.lastChaosEvent && (
          <div className="text-[11px] sm:text-xs text-red-100/90 truncate max-w-full">
            Last T{g.lastChaosEvent.turnNumber}:{' '}
            <strong className="text-amber-200">
              {lastEv.sym} {lastEv.name}
            </strong>{' '}
            <span className="hidden md:inline">— {lastEv.blurb}</span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className={`relative min-h-[100dvh] text-slate-50 flex flex-col overflow-x-hidden ${
        isChaosArena ? 'chaos-arena-surface' : 'felt-surface'
      }`}
    >
      <ArenaBackground chaos={isChaosArena} ruleset={activeArenaRuleset} />

      {/* Compact Single-Row Arena Top Bar */}
      <header
        className={`sticky top-0 z-30 min-h-12 sm:min-h-14 py-1.5 pt-[max(0.375rem,env(safe-area-inset-top))] px-3 sm:px-6 border-b flex items-center justify-between gap-2.5 sm:gap-6 ${
          isChaosArena
            ? 'bg-[#17040a]/95 border-red-400/25'
            : 'bg-[#061812]/95 border-white/10'
        }`}
      >
        <span className="font-display text-lg sm:text-xl font-extrabold tracking-tight whitespace-nowrap shrink-0 text-white">
          | Zero |
        </span>

        <div className="min-w-0 flex-1 text-xs sm:text-sm text-slate-300 truncate flex items-center gap-1.5">
          <span className="truncate">
            {screen === 'lan' && lanRoom
              ? `Room ${lanRoom.code}${
                  lanRoom.phase === 'playing' && lanRoom.game
                    ? ` · T${lanRoom.game.turnNumber}`
                    : ` · ${lanRoom.seats.length}P`
                }`
              : screen === 'daily'
              ? 'Daily Zero'
              : screen === 'rush'
              ? 'Series Sprint · Time Trial'
              : screen === 'reflux'
              ? `Overflow Theorem · Rank ${refluxSave.level}`
              : screen === 'game' && game
              ? `${
                  game.format === 'duel'
                    ? game.duelMode === 'cpu'
                      ? `Duel · ${capitalize(game.cpuDiff)}${
                          game.series.enabled ? ` · G${game.series.gameNumber}` : ''
                        }`
                      : `2P Duel${game.series.enabled ? ` · G${game.series.gameNumber}` : ''}`
                    : `${game.players.length}P Arena`
                } · T${game.turnNumber}`
              : 'Math Arena · Reach Zero'}
          </span>
          {((screen === 'game' && game && game.ruleset !== 'standard') ||
            (screen === 'lan' && lanRoom?.game && (lanRoom.game.ruleset ?? (lanRoom.game.chaos ? 'chaos' : 'standard')) !== 'standard')) && (() => {
            const rid: RulesetId =
              screen === 'game' && game
                ? game.ruleset
                : lanRoom?.game?.ruleset ?? (lanRoom?.game?.chaos ? 'chaos' : 'standard');
            const meta = RULESETS[rid];
            return (
              <span
                className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 ${
                  rid === 'chaos'
                    ? 'text-red-300'
                    : rid === 'blitz'
                    ? 'text-amber-300'
                    : rid === 'overdrive'
                    ? 'text-violet-300'
                    : 'text-cyan-300'
                }`}
              >
                <span aria-hidden="true">·</span>
                {rid === 'chaos' ? (
                  <Flame className="w-3.5 h-3.5 text-red-400" />
                ) : rid === 'blitz' ? (
                  <Timer className="w-3.5 h-3.5 text-amber-300" />
                ) : rid === 'overdrive' ? (
                  <Zap className="w-3.5 h-3.5 text-violet-300" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                )}
                <span>{meta.shortName}</span>
              </span>
            );
          })()}
        </div>

        {/* Desktop Controls */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          <PWAInstallButton variant="header" />
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            className="btn-game-play min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold bg-white/8 border border-white/15 hover:bg-white/15 whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-amber-300" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
            <span>Sound: {soundEnabled ? 'On' : 'Off'}</span>
          </button>
          <button
            type="button"
            onClick={toggleBgm}
            title="Toggle background music"
            className="btn-game-play min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold bg-white/8 border border-white/15 hover:bg-white/15 whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
          >
            <Music className={`w-3.5 h-3.5 ${soundEnabled && bgmEnabled ? 'text-emerald-300' : 'text-slate-400'}`} />
            <span>BGM: {bgmEnabled ? 'On' : 'Off'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setVoiceEnabled((v) => {
                const next = !v;
                try {
                  window.localStorage.setItem('az_voice_enabled', String(next));
                } catch {
                  // Ignore storage restrictions
                }
                return next;
              });
            }}
            title="Toggle spoken voice announcements when cards are applied"
            className="btn-game-play min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold bg-white/8 border border-white/15 hover:bg-white/15 whitespace-nowrap shrink-0"
          >
            Voice: {voiceEnabled ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={cycleFxSpeed}
            title="Adjust card animation speed"
            className="btn-game-play min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold bg-white/8 border border-white/15 hover:bg-white/15 whitespace-nowrap shrink-0"
          >
            FX: {capitalize(fxSpeed)}
          </button>
          <button
            type="button"
            onClick={() => setShowHowTo(true)}
            className="btn-game-play min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold bg-white/8 border border-white/15 hover:bg-white/15 whitespace-nowrap shrink-0"
          >
            How to Play
          </button>
          <button
            type="button"
            onClick={() => setShowChat((c) => !c)}
            className={`btn-game-play min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
              showChat
                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                : 'bg-white/8 border-white/15 hover:bg-white/15'
            }`}
          >
            <MessageCircleQuestion className="w-3.5 h-3.5" />
            <span>Tutor</span>
            {screen === 'lan' && lanRoom && lanRoom.sharedChat.length > 0 && (
              <span className="font-mono-num text-[11px] text-amber-300 font-bold">
                ({lanRoom.sharedChat.length})
              </span>
            )}
          </button>
          {screen === 'game' && (
            <button
              type="button"
              onClick={() => {
                clearPendingAI();
                clearPendingResolve();
                setGame(null);
                setScreen('start');
              }}
              className="btn-game-cta min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0"
            >
              New Game
            </button>
          )}
        </div>

        {/* Mobile / Tablet Compact Controls (44px+ hit targets, single-row) */}
        <div className="flex lg:hidden items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-white/8 border border-white/15 active:scale-95 flex items-center justify-center"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-amber-300" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowMobileMenu(false);
              setShowChat((c) => !c);
            }}
            aria-label="Open Rules Tutor"
            className={`min-h-[44px] px-3 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 active:scale-95 whitespace-nowrap ${
              showChat
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-white/8 border-white/15 text-slate-100'
            }`}
          >
            <MessageCircleQuestion className="w-4 h-4" />
            <span>Tutor</span>
          </button>
          <button
            type="button"
            onClick={() => setShowMobileMenu((m) => !m)}
            aria-label={showMobileMenu ? 'Close game menu' : 'Open game menu'}
            className={`min-w-[44px] min-h-[44px] rounded-xl border active:scale-95 flex items-center justify-center ${
              showMobileMenu
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-white/8 border-white/15 text-slate-100'
            }`}
          >
            {showMobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile / Tablet Dropdown Control Sheet + Backdrop */}
      {showMobileMenu && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setShowMobileMenu(false)}
            className="lg:hidden fixed inset-0 top-[calc(3rem+env(safe-area-inset-top))] sm:top-[calc(3.5rem+env(safe-area-inset-top))] z-35 bg-black/55"
          />
          <div
            className={`lg:hidden fixed inset-x-0 top-[calc(3rem+env(safe-area-inset-top))] sm:top-[calc(3.5rem+env(safe-area-inset-top))] z-40 max-h-[calc(100dvh-3.5rem-env(safe-area-inset-top))] overflow-y-auto overscroll-contain px-3.5 pt-2.5 pb-4 border-b border-white/15 shadow-2xl space-y-2.5 animate-sheet-down ${
              isChaosArena ? 'bg-[#1a050b]/97' : 'bg-[#071a14]/97'
            }`}
            role="dialog"
            aria-label="Game controls menu"
          >
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={toggleBgm}
                className="min-h-[46px] px-3.5 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 active:scale-[0.98] border border-white/15 text-left flex items-center justify-between transition-all"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Music className={`w-3.5 h-3.5 ${soundEnabled && bgmEnabled ? 'text-emerald-300' : 'text-slate-400'}`} />
                  <span>BGM Music</span>
                </span>
                <span className={bgmEnabled ? 'text-emerald-300' : 'text-slate-400'}>
                  {bgmEnabled ? 'On' : 'Off'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setVoiceEnabled((v) => {
                    const next = !v;
                    try {
                      window.localStorage.setItem('az_voice_enabled', String(next));
                    } catch {
                      // Ignore storage restrictions
                    }
                    return next;
                  });
                }}
                className="min-h-[46px] px-3.5 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 active:scale-[0.98] border border-white/15 text-left flex items-center justify-between transition-all"
              >
                <span>Voice Cards</span>
                <span className={voiceEnabled ? 'text-amber-300' : 'text-slate-400'}>
                  {voiceEnabled ? 'On' : 'Off'}
                </span>
              </button>
              <button
                type="button"
                onClick={cycleFxSpeed}
                className="min-h-[46px] px-3.5 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 active:scale-[0.98] border border-white/15 text-left flex items-center justify-between transition-all"
              >
                <span>FX Speed</span>
                <span className="text-amber-300">{capitalize(fxSpeed)}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMobileMenu(false);
                  setShowHowTo(true);
                }}
                className="min-h-[46px] px-3.5 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 active:scale-[0.98] border border-white/15 inline-flex items-center gap-2 transition-all"
              >
                <BookOpen className="w-4 h-4 text-amber-300" />
                <span>How to Play</span>
              </button>
              {screen === 'game' ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileMenu(false);
                    clearPendingAI();
                    clearPendingResolve();
                    setGame(null);
                    setScreen('start');
                  }}
                  className="min-h-[46px] px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 inline-flex items-center justify-center gap-1.5 transition-all"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Exit to Menu</span>
                </button>
              ) : (
                <PWAInstallButton variant="header" />
              )}
              {screen === 'game' && <PWAInstallButton variant="header" />}
            </div>
          </div>
        </>
      )}

      {/* Start Screen */}
      {screen === 'start' && (
        <main className="relative z-10 flex-1 flex items-center justify-center px-2.5 sm:px-6 py-3 sm:py-6 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <section className={`w-full max-w-5xl rounded-2xl border p-3.5 sm:p-6 lg:p-7 shadow-2xl animate-panel-in ${
            isChaosArena ? 'arena-panel-chaos border-red-400/35' : 'arena-panel border-white/15'
          }`}>
            <div className="mb-4 sm:mb-5">
              <div className="text-[11px] sm:text-xs font-semibold text-amber-300 tracking-wide mb-1">
                Mathematical Formula Duel · Δ Blitz · Chain Rule 2× · Complex Plane · Chaos · Overflow Theorem
              </div>
              <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white text-balance">
                | Zero |
              </h1>
              <p className="text-slate-300 text-xs sm:text-base leading-relaxed max-w-2xl mt-1.5 sm:mt-2">
                Play numbers, constants, and calculus cards to steer your Target Number to exact{' '}
                <strong className="text-white">0</strong>. Players who reach 0 are safe—only the{' '}
                <strong className="text-white">last player left to zero loses</strong> (or the farthest from 0 if the draw pile empties).
              </p>
            </div>

            {/* Format Selector: Duel vs Pass-and-Play Multiplayer vs LAN / Wi-Fi */}
            <div className="mb-4 sm:mb-5">
              <span className="block text-xs font-semibold text-slate-300 mb-2">Choose Game Format</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setFormat('duel')}
                  className={`btn-game-choice min-h-[58px] text-left p-3 sm:p-4 rounded-xl border ${
                    format === 'duel'
                      ? 'bg-amber-500/15 border-amber-400 text-white shadow-[0_0_20px_rgba(245,158,11,0.16)]'
                      : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <span className="block font-display font-bold text-base mb-0.5">Duel Mode (1v1)</span>
                  <span className="block text-xs text-slate-300">
                    2 players vs CPU or pass-and-play on one device.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('multi')}
                  className={`btn-game-choice min-h-[58px] text-left p-3 sm:p-4 rounded-xl border ${
                    format === 'multi'
                      ? 'bg-amber-500/15 border-amber-400 text-white shadow-[0_0_20px_rgba(245,158,11,0.16)]'
                      : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <span className="block font-display font-bold text-base mb-0.5">Same-Device (3–6)</span>
                  <span className="block text-xs text-slate-300">
                    Pass-and-play or CPU bots on one screen.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('lan')}
                  className={`btn-game-choice min-h-[58px] text-left p-3 sm:p-4 rounded-xl border ${
                    format === 'lan'
                      ? 'bg-amber-500/15 border-amber-400 text-white shadow-[0_0_20px_rgba(245,158,11,0.16)]'
                      : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <span className="flex items-center gap-1.5 font-display font-bold text-base mb-0.5">
                    <Wifi className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>LAN / Wi-Fi (2–6)</span>
                  </span>
                  <span className="block text-xs text-slate-300">
                    Play across phones &amp; laptops using one room link.
                  </span>
                </button>
              </div>
            </div>

            {/* Duel Mode Options */}
            {format === 'duel' && (
              <div className="mb-4 sm:mb-5 space-y-3 sm:space-y-4">
                <div>
                  <span className="block text-xs font-semibold text-slate-300 mb-2">Choose Opponent</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
                    <button
                      type="button"
                      onClick={() => setDuelMode('cpu')}
                      className={`btn-game-choice min-h-[54px] text-left p-3 sm:p-4 rounded-xl border ${
                        duelMode === 'cpu'
                          ? 'bg-amber-500/15 border-amber-400 text-white'
                          : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <span className="block font-bold text-sm sm:text-base mb-0.5">1 Player vs Computer</span>
                      <span className="block text-xs text-slate-300">
                        Face an automated opponent with all cards unlocked.
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDuelMode('pvp')}
                      className={`btn-game-choice min-h-[54px] text-left p-3 sm:p-4 rounded-xl border ${
                        duelMode === 'pvp'
                          ? 'bg-amber-500/15 border-amber-400 text-white'
                          : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <span className="block font-bold text-sm sm:text-base mb-0.5">2 Players (Same Device)</span>
                      <span className="block text-xs text-slate-300">
                        Pass-and-play with optional turn handoff privacy curtain.
                      </span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <span className="block text-xs font-semibold text-slate-300 mb-2">Match Length</span>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'single', label: 'Single Game' },
                          { id: 'bo3', label: 'Best of 3' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDuelMatchType(opt.id)}
                          className={`btn-game-choice min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold border whitespace-nowrap ${
                            duelMatchType === opt.id
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {duelMode === 'cpu' && (
                    <div className="space-y-3">
                      <div>
                        <span className="block text-xs font-semibold text-slate-300 mb-2">CPU Difficulty</span>
                        <div className="grid grid-cols-3 gap-2">
                          {(['easy', 'normal', 'hard'] as const).map((lvl) => (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => setCpuDiff(lvl)}
                              className={`btn-game-choice min-h-[44px] px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold border whitespace-nowrap ${
                                cpuDiff === lvl
                                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                                  : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                              }`}
                            >
                              {capitalize(lvl)}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <span className="block text-xs font-semibold text-slate-300 mb-2">
                          CPU Opponent Avatar
                        </span>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setDuelCpuCharId('auto')}
                            className={`btn-game-choice min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold border ${
                              duelCpuCharId === 'auto'
                                ? 'bg-amber-500 text-slate-950 border-amber-400'
                                : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                            }`}
                          >
                            Auto ({getDuelCpuCharacter(cpuDiff).name.split(' ')[0]})
                          </button>
                          {DUEL_OPPONENT_IDS.map((id) => {
                            const ch = CHARACTERS[id];
                            const selected = duelCpuCharId === id;
                            return (
                              <button
                                key={id}
                                type="button"
                                onClick={() => setDuelCpuCharId(id)}
                                className={`btn-game-choice min-h-[44px] pl-1.5 pr-3 py-1 rounded-xl text-xs font-bold border inline-flex items-center gap-2 ${
                                  selected
                                    ? 'bg-sky-400/20 text-white border-sky-300 ring-1 ring-sky-300/60'
                                    : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                                }`}
                              >
                                <CharacterAvatar
                                  characterId={id}
                                  size="sm"
                                  mood={selected ? 'acting' : 'idle'}
                                />
                                <span>{ch.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Multiplayer Options (3-6 players) */}
            {format === 'multi' && (
              <div className="mb-6 space-y-4">
                <div>
                  <span className="block text-xs font-semibold text-slate-300 mb-2">
                    Number of Players (3–6) · {playerCount - 1} card sets
                  </span>
                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                    {[3, 4, 5, 6].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setPlayerCount(n)}
                        className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold border transition-all active:scale-[0.98] whitespace-nowrap ${
                          playerCount === n
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        {n} Players
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-300 mb-2">
                    Player Seats (tap seat to toggle Human / CPU)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {seats.slice(0, playerCount).map((seat, idx) => {
                      const cpuChar = seat.isCPU ? getMultiCpuCharacter(idx) : null;
                      return (
                        <button
                          key={seat.name}
                          type="button"
                          onClick={() => toggleSeatType(idx)}
                          className="min-h-[54px] flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-left active:scale-[0.98] transition-all"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {cpuChar && <CharacterAvatar characterId={cpuChar.id} size="sm" />}
                            <div className="min-w-0">
                              <span className="block text-sm font-semibold text-white truncate">
                                {cpuChar ? cpuChar.name : seat.name}
                              </span>
                              {cpuChar && (
                                <span className="block text-[10px] text-slate-300 truncate">
                                  {cpuChar.title}
                                </span>
                              )}
                            </div>
                          </div>
                          <span className={`text-xs font-bold shrink-0 ${seat.isCPU ? 'text-sky-300' : 'text-amber-300'}`}>
                            {seat.isCPU ? 'COM' : 'Human'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {seats.slice(0, playerCount).some((s) => s.isCPU) && (
                  <div>
                    <span className="block text-xs font-semibold text-slate-300 mb-2">CPU Difficulty</span>
                    <div className="grid grid-cols-3 gap-2 max-w-sm">
                      {(['easy', 'normal', 'hard'] as const).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setCpuDiff(lvl)}
                          className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-all active:scale-[0.98] whitespace-nowrap ${
                            cpuDiff === lvl
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                          }`}
                        >
                          {capitalize(lvl)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Ruleset Selector (Standard, Blitz, Overdrive, Complex Rift, Chaos) */}
            {format !== 'lan' && (
              <div className="mb-4 sm:mb-5">
                <span className="block text-xs font-semibold text-slate-300 mb-2">Choose Ruleset</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
                  {RULESET_LIST.map((mode) => {
                    const selected = ruleset === mode.id;
                    const activeClasses =
                      mode.id === 'chaos'
                        ? 'bg-red-500/20 border-red-400 text-white shadow-[0_0_24px_rgba(239,68,68,0.24)]'
                        : mode.id === 'blitz'
                        ? 'bg-amber-500/20 border-amber-400 text-white shadow-[0_0_20px_rgba(245,158,11,0.2)]'
                        : mode.id === 'overdrive'
                        ? 'bg-violet-500/20 border-violet-400 text-white shadow-[0_0_20px_rgba(167,139,250,0.2)]'
                        : mode.id === 'rift'
                        ? 'bg-cyan-500/20 border-cyan-400 text-white shadow-[0_0_20px_rgba(34,211,238,0.2)]'
                        : 'bg-amber-500/15 border-amber-400 text-white';

                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setRuleset(mode.id)}
                        className={`btn-game-choice min-h-[64px] text-left p-3 sm:p-3.5 rounded-xl border ${
                          selected
                            ? activeClasses
                            : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        <span className="flex items-center justify-between gap-2 mb-1">
                          <span className="flex items-center gap-1.5 font-display font-bold text-sm sm:text-base min-w-0">
                            {mode.id === 'chaos' && <Flame className="w-4 h-4 text-red-400 shrink-0" />}
                            {mode.id === 'blitz' && <Timer className="w-4 h-4 text-amber-300 shrink-0" />}
                            {mode.id === 'overdrive' && <Zap className="w-4 h-4 text-violet-300 shrink-0" />}
                            {mode.id === 'rift' && <Sparkles className="w-4 h-4 text-cyan-300 shrink-0" />}
                            <span className="truncate">{mode.name}</span>
                          </span>
                          <span className="text-[11px] font-mono-num font-bold text-amber-200/90 inline-flex items-center gap-1 shrink-0">
                            <Timer className="w-3 h-3" />
                            <span>
                              {mode.turnTimerSec}s{mode.playsPerTurn > 1 ? '/play' : ''}
                            </span>
                          </span>
                        </span>
                        <span className="block text-xs text-slate-300 leading-snug">
                          {mode.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* LAN / Wi-Fi Mode Panel */}
            {format === 'lan' && (
              <div className="mb-6 space-y-4">
                <SharedAppNotice />

                {lanPreview && (
                  <div className="rounded-xl bg-emerald-950/60 border border-emerald-400/45 px-4 py-3 text-xs text-emerald-100">
                    Invite detected for Room <strong className="font-mono-num">{lanPreview.code}</strong> ·{' '}
                    {lanPreview.playerCount}/{lanPreview.maxPlayers} players (
                    {lanPreview.seatNames.join(', ')})
                  </div>
                )}

                {lanFormError && (
                  <div className="rounded-xl bg-red-500/20 border border-red-400/55 px-4 py-2.5 text-sm font-semibold text-red-100">
                    {lanFormError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  {/* Host a Room */}
                  <div className="rounded-xl bg-white/5 border border-white/15 p-4 space-y-3">
                    <div>
                      <h2 className="font-display font-bold text-base text-white">Host a Room</h2>
                      <p className="text-xs text-slate-300">
                        Create a room and share the link or code with players on your Wi-Fi.
                      </p>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">Your Name</label>
                      <input
                        type="text"
                        value={lanHostName}
                        onChange={(e) => setLanHostName(e.target.value)}
                        maxLength={20}
                        placeholder="Player 1"
                        className="w-full min-h-[46px] px-3.5 py-2 rounded-xl bg-black/35 border border-white/15 text-base sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={lanBusy}
                      onClick={() => void createLanRoom()}
                      className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 text-slate-950 font-bold text-sm transition-all"
                    >
                      {lanBusy ? 'Creating…' : 'Create LAN Room'}
                    </button>
                  </div>

                  {/* Join a Room */}
                  <div className="rounded-xl bg-white/5 border border-white/15 p-4 space-y-3">
                    <div>
                      <h2 className="font-display font-bold text-base text-white">Join a Room</h2>
                      <p className="text-xs text-slate-300">
                        Enter the 4-character Room Code from your host&apos;s screen.
                      </p>
                    </div>
                    <div className="grid grid-cols-[1fr_108px] gap-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">Your Name</label>
                        <input
                          type="text"
                          value={lanJoinName}
                          onChange={(e) => setLanJoinName(e.target.value)}
                          maxLength={20}
                          placeholder="Your Name"
                          className="w-full min-h-[46px] px-3.5 py-2 rounded-xl bg-black/35 border border-white/15 text-base sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">Code</label>
                        <input
                          type="text"
                          value={lanJoinCode}
                          onChange={(e) => setLanJoinCode(e.target.value.toUpperCase())}
                          maxLength={6}
                          placeholder="K7M2"
                          className="w-full min-h-[46px] px-3 py-2 rounded-xl bg-black/35 border border-white/15 text-base sm:text-sm font-mono-num uppercase text-amber-200 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={lanBusy}
                      onClick={() => void joinLanRoom()}
                      className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 active:scale-[0.98] disabled:opacity-50 text-white font-bold text-sm transition-all"
                    >
                      {lanBusy ? 'Joining…' : 'Join Room'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3 pt-3 border-t border-white/10">
              {format !== 'lan' && (
                <button
                  type="button"
                  onClick={startNewGame}
                  className={`btn-game-cta w-full sm:w-auto min-h-[52px] sm:min-h-[48px] px-7 py-3 rounded-xl font-display font-extrabold text-base ${
                    ruleset === 'chaos'
                      ? 'bg-red-500 hover:bg-red-400 text-white shadow-[0_8px_24px_rgba(239,68,68,0.38)]'
                      : ruleset === 'overdrive'
                      ? 'bg-violet-500 hover:bg-violet-400 text-white shadow-[0_8px_24px_rgba(167,139,250,0.32)]'
                      : ruleset === 'rift'
                      ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 shadow-[0_8px_24px_rgba(34,211,238,0.32)]'
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-[0_8px_24px_rgba(245,158,11,0.3)]'
                  }`}
                >
                  {ruleset === 'standard' ? 'Start Match' : `Start ${RULESETS[ruleset].shortName} Match`}
                </button>
              )}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setScreen('reflux')}
                  className="btn-game-cta min-h-[44px] px-4 sm:px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm inline-flex items-center gap-2 whitespace-nowrap shadow-[0_6px_18px_rgba(244,63,94,0.28)]"
                >
                  <Atom className="w-4 h-4 shrink-0" />
                  <span>Overflow Theorem</span>
                  <span className="font-mono-num text-xs text-rose-100">
                    · Rank {refluxSave.level}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setScreen('rush')}
                  className="btn-game-cta min-h-[44px] px-4 sm:px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-sm inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>Series Sprint</span>
                  {rushBest && rushBest.bestScore > 0 && (
                    <span className="font-mono-num text-xs text-cyan-100">
                      · {rushBest.bestScore}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setScreen('daily')}
                  className="btn-game-cta min-h-[44px] px-4 sm:px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-sm inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>Daily Zero</span>
                  {dailyBest !== null && (
                    <span className="font-mono-num text-xs text-emerald-200">
                      · Best {dailyBest}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowHowTo(true)}
                  className="btn-game-play min-h-[44px] px-4 sm:px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 font-semibold text-sm whitespace-nowrap"
                >
                  How to Play
                </button>
                <PWAInstallButton variant="start" />
                <a
                  href="/absolute-zero.html"
                  download="absolute-zero.html"
                  title="Classic 32-card Duel & Same-Device standalone HTML; install app for all modes"
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 font-semibold text-xs sm:text-sm text-slate-200 inline-flex items-center whitespace-nowrap"
                >
                  Classic Offline HTML
                </a>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* ==================== DAILY ZERO PUZZLE ==================== */}
      {screen === 'daily' && (
        <DailyZeroView
          soundEnabled={soundEnabled}
          voiceEnabled={voiceEnabled}
          fxSpeed={fxSpeed}
          onBack={() => setScreen('start')}
          onBestUpdated={(_dateKey, bestUsed) => setDailyBest(bestUsed)}
        />
      )}

      {/* ==================== ZERO RUSH SOLO SURVIVAL ==================== */}
      {screen === 'rush' && (
        <ZeroRushView
          soundEnabled={soundEnabled}
          voiceEnabled={voiceEnabled}
          fxSpeed={fxSpeed}
          onBack={() => setScreen('start')}
          onBestUpdated={(nextBest) => setRushBest(nextBest)}
        />
      )}

      {/* ==================== OVERFLOW THEOREM ==================== */}
      {screen === 'reflux' && (
        <RefluxRouletteView
          soundEnabled={soundEnabled}
          voiceEnabled={voiceEnabled}
          fxSpeed={fxSpeed}
          onBack={() => setScreen('start')}
          onSaveUpdated={(nextSave) => setRefluxSave(nextSave)}
        />
      )}

      {/* ==================== LAN / WI-FI LOBBY & TABLE ==================== */}
      {screen === 'lan' && lanRoom && (
        <LanTable
          room={lanRoom}
          wsConnected={wsConnected}
          soundEnabled={soundEnabled}
          voiceEnabled={voiceEnabled}
          fxSpeed={fxSpeed}
          toast={lanToast}
          selectedCardUid={lanSelectedCardUid}
          selectedTargetIdx={lanSelectedTargetIdx}
          onSelectCard={setLanSelectedCardUid}
          onSelectTarget={setLanSelectedTargetIdx}
          onSend={sendLanMessage}
          onLeave={leaveLanRoom}
          onCardClickTone={() => triggerTone(520, 0.06, 'triangle', 0.05)}
        />
      )}

      {/* ==================== DUEL MODE TABLE ==================== */}
      {screen === 'game' && game && game.format === 'duel' && topPlayer && bottomPlayer && activePlayer && duelTargetPlayer && (
        <main className="relative z-10 flex-1 w-full max-w-[1180px] mx-auto px-2.5 sm:px-6 py-2 sm:py-3.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex flex-col gap-2 sm:gap-3">
          {renderChaosBanner(game)}
          {game.series.enabled && (
            <div className="rounded-xl arena-panel border border-white/15 px-3.5 py-2 flex items-center justify-between gap-2.5 flex-wrap text-xs sm:text-sm">
              <div className="font-display font-bold text-amber-300">
                {game.series.gameNumber > 3
                  ? `Bo3 · Deciding Game #${game.series.gameNumber}`
                  : `Bo3 · Game ${game.series.gameNumber} of 3`}
              </div>
              <div className="flex items-center gap-3 font-mono-num font-bold text-white">
                <span>
                  {game.players[0].name}: <span className="text-amber-300">{game.series.scores[0]}</span>
                </span>
                <span className="text-slate-400">vs</span>
                <span>
                  {game.players[1].name}: <span className="text-emerald-300">{game.series.scores[1]}</span>
                </span>
              </div>
              <div className="hidden sm:block text-xs text-slate-300">
                First: <strong className="text-white">{game.players[game.firstPlayerIdx].name}</strong>
              </div>
            </div>
          )}

          {game.lastChanceActive && !game.gameOver && (
            <div className="rounded-xl bg-amber-500/20 border border-amber-400/70 px-3.5 py-2 text-xs sm:text-sm font-bold text-amber-100 flex items-center justify-between gap-2 flex-wrap">
              <span>
                Last chance! {activePlayer.name} gets 1 final turn to hit 0 for a draw.
              </span>
              <span className="text-xs font-semibold text-amber-300">∅ block ignored</span>
            </div>
          )}

          {/* Opponent Arena Strip (Tap to target opponent) */}
          <section
            onClick={() => {
              if (canInteract) setDuelTargetSide('opp');
            }}
            className={`relative rounded-2xl border p-2.5 sm:p-3.5 flex flex-col gap-2 transition-all duration-200 ${
              canInteract ? 'cursor-pointer' : ''
            } ${
              activeFx && isPlayerAffectedByEvent(activeFx, topIdx, topPlayer.finished)
                ? activeFx.hitZero
                  ? 'z-[35] bg-[#030b08]/95 border-emerald-300 ring-4 ring-emerald-400/40 scale-[1.01]'
                  : activeFx.isAttack
                  ? 'z-[35] bg-[#030b08]/95 border-rose-400 ring-4 ring-rose-400/40 scale-[1.01]'
                  : 'z-[35] bg-[#030b08]/95 border-amber-300 ring-4 ring-amber-400/40 scale-[1.01]'
                : canInteract && game.selectedCardUid !== null && duelTargetSide === 'opp'
                ? 'arena-panel border-rose-400 ring-2 ring-rose-400/35'
                : getStatusAccentClass(topPlayer)
                ? `arena-panel ${getStatusAccentClass(topPlayer)}`
                : game.turnIdx === topIdx
                ? 'arena-panel border-amber-400/70 ring-1 ring-amber-400/25'
                : 'arena-panel border-white/15'
            }`}
          >
            <TargetImpactBadge event={activeFx} playerIdx={topIdx} finished={topPlayer.finished} durationMs={fxDurationMs} />
            <div
              className={`flex flex-col gap-2.5 transition-opacity duration-150 ${
                activeFx && isPlayerAffectedByEvent(activeFx, topIdx, topPlayer.finished)
                  ? 'opacity-0 pointer-events-none select-none'
                  : 'opacity-100'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {topPlayer.isCPU && (
                    <CharacterAvatar
                      characterId={getDuelCpuCharacter(game.cpuDiff, game.cpuCharId).id}
                      size="lg"
                      mood={game.turnIdx === topIdx ? 'acting' : 'idle'}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display font-bold text-base sm:text-lg text-white truncate">
                        {topPlayer.name}
                      </span>
                      <span className="text-xs font-semibold text-amber-300">
                        {game.isResolvingTurn && game.turnIdx === topIdx
                          ? 'Resolving…'
                          : game.turnIdx === topIdx
                          ? 'Thinking…'
                          : `${topPlayer.hand.length} cards`}
                      </span>
                      {canInteract && game.selectedCardUid !== null && duelTargetSide === 'opp' && (
                        <span className="text-xs font-bold text-rose-300">· Targeted</span>
                      )}
                    </div>
                    <div className={`text-xs mt-0.5 truncate ${getStatusTextClass(topPlayer)}`}>
                      {topPlayer.isCPU
                        ? `${getDuelCpuCharacter(game.cpuDiff, game.cpuCharId).title} · ${formatStatusTags(topPlayer)}`
                        : formatStatusTags(topPlayer)}
                    </div>
                  </div>
                </div>
                <div className="flex items-baseline gap-2 bg-black/40 border border-white/15 rounded-xl px-3 sm:px-4 py-1.5 sm:py-2 shrink-0">
                  <span className="hidden sm:inline text-xs font-semibold text-slate-300">Target</span>
                  <span className="font-display font-extrabold text-2xl sm:text-3xl text-white font-mono-num">
                    {formatValue(topPlayer.value)}
                  </span>
                  {formatApprox(topPlayer.value) && (
                    <span className="font-mono-num text-[11px] text-slate-300">{formatApprox(topPlayer.value)}</span>
                  )}
                </div>
              </div>

              <div className="hidden sm:flex flex-wrap gap-2">
                {topPlayer.hand.map((c) => (
                  <div
                    key={c.uid}
                    aria-hidden="true"
                    className="w-[46px] h-[64px] rounded-lg border border-white/20 bg-slate-900/90 flex items-center justify-center font-display text-sm text-amber-400/70"
                  >
                    ∑
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Compact Center Piles & Move Log */}
          <section className="rounded-2xl bg-black/30 border border-white/12 p-2 sm:p-3 grid grid-cols-[auto_auto_1fr] gap-2 sm:gap-4 items-center">
            <div className="flex flex-col items-center gap-1">
              <span className="text-[10px] sm:text-xs font-semibold text-slate-300">Deck</span>
              <div className="w-[48px] h-[66px] sm:w-[68px] sm:h-[92px] rounded-xl bg-slate-900 border-2 border-amber-400/45 flex flex-col items-center justify-center shadow-[2px_2px_0_#091410,4px_4px_0_rgba(255,255,255,0.12)]">
                <span className="font-mono-num text-base sm:text-2xl font-extrabold text-amber-400 leading-none">
                  {game.drawPile.length}
                </span>
                <span className="text-[9px] sm:text-[11px] text-slate-300 mt-0.5">cards</span>
              </div>
            </div>

            <div className="flex flex-col items-center gap-1">
              <span className="text-[10px] sm:text-xs font-semibold text-slate-300">Discard</span>
              <div className="w-[48px] h-[66px] sm:w-[68px] sm:h-[92px] rounded-xl border border-dashed border-white/25 bg-white/5 flex items-center justify-center overflow-hidden">
                {game.discardPile.length === 0 ? (
                  <span className="text-[10px] sm:text-xs text-slate-400">Empty</span>
                ) : (
                  renderCard(game.discardPile[game.discardPile.length - 1], false, false, true)
                )}
              </div>
            </div>

            <div className="min-w-0 flex flex-col gap-1.5">
              <div className="text-xs sm:text-sm text-slate-100 leading-snug line-clamp-3">{game.lastLog}</div>
              {game.toast && (
                <div className="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold bg-red-500/20 border border-red-400/55 text-red-100">
                  {game.toast}
                </div>
              )}
            </div>
          </section>

          {/* Active Player HUD + Thumb Command Dock */}
          <section
            className={`relative mt-auto rounded-2xl border p-2.5 sm:p-3.5 flex flex-col gap-2 sm:gap-2.5 transition-all duration-200 ${
              activeFx && isPlayerAffectedByEvent(activeFx, bottomIdx, bottomPlayer.finished)
                ? activeFx.hitZero
                  ? 'z-[35] bg-[#030b08]/95 border-emerald-300 ring-4 ring-emerald-400/40 scale-[1.01]'
                  : activeFx.isAttack
                  ? 'z-[35] bg-[#030b08]/95 border-rose-400 ring-4 ring-rose-400/40 scale-[1.01]'
                  : 'z-[35] bg-[#030b08]/95 border-amber-300 ring-4 ring-amber-400/40 scale-[1.01]'
                : getStatusAccentClass(bottomPlayer)
                ? `arena-panel ${getStatusAccentClass(bottomPlayer)}`
                : game.turnIdx === bottomIdx
                ? 'arena-panel border-amber-400/75 ring-1 ring-amber-400/30'
                : 'arena-panel border-white/15'
            }`}
          >
            <TargetImpactBadge event={activeFx} playerIdx={bottomIdx} finished={bottomPlayer.finished} durationMs={fxDurationMs} />
            <div
              className={`flex flex-col gap-2.5 sm:gap-3 transition-opacity duration-150 ${
                activeFx && isPlayerAffectedByEvent(activeFx, bottomIdx, bottomPlayer.finished)
                  ? 'opacity-0 pointer-events-none select-none'
                  : 'opacity-100'
              }`}
            >
              <div
                onClick={() => {
                  if (canInteract) setDuelTargetSide('self');
                }}
                className="flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-display font-bold text-base sm:text-lg text-white truncate">
                      {bottomPlayer.name}
                    </span>
                    <span className="text-xs font-bold text-amber-300">
                      {game.isResolvingTurn
                        ? 'Resolving…'
                        : game.turnIdx === bottomIdx
                        ? game.playsRemaining > 1
                          ? `${game.ruleset === 'overdrive' ? 'Overdrive' : 'Double Turn'} (${game.playsRemaining} left)`
                          : 'Your Turn'
                        : "Opponent's Turn"}
                    </span>
                    {turnSecLeft !== null && game.turnIdx === bottomIdx && (
                      <span
                        className={`font-mono-num text-xs font-extrabold inline-flex items-center gap-1 ${
                          turnSecLeft <= 5 ? 'text-rose-300 animate-pulse' : 'text-amber-200'
                        }`}
                      >
                        <Timer className="w-3.5 h-3.5" />
                        <span>{turnSecLeft}s</span>
                      </span>
                    )}
                  </div>
                  <div className={`text-xs mt-0.5 truncate ${getStatusTextClass(bottomPlayer)}`}>
                    {formatStatusTags(bottomPlayer)}
                  </div>
                </div>
                <div className="flex items-baseline gap-2 bg-black/40 border border-white/15 rounded-xl px-3 sm:px-4 py-1.5 sm:py-2 shrink-0">
                  <span className="hidden sm:inline text-xs font-semibold text-slate-300">Your Target</span>
                  <span className="font-display font-extrabold text-2xl sm:text-3xl text-white font-mono-num">
                    {formatValue(bottomPlayer.value)}
                  </span>
                  {formatApprox(bottomPlayer.value) && (
                    <span className="font-mono-num text-[11px] text-slate-300">{formatApprox(bottomPlayer.value)}</span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300/90 px-0.5">
                <span>
                  {canInteract
                    ? game.selectedCardUid !== null
                      ? 'Pick Self or Opponent below, then choose an action'
                      : 'Tap any card to play or discard'
                    : 'Waiting for opponent move…'}
                </span>
                {bottomPlayer.hand.length > 3 && (
                  <span className="sm:hidden text-amber-300/90 font-semibold shrink-0">Swipe cards →</span>
                )}
              </div>

              {/* Swipeable Hand Rail on Mobile / Wrap on Tablet & Desktop */}
              <div className="flex flex-nowrap sm:flex-wrap overflow-x-auto sm:overflow-visible snap-x snap-mandatory touch-pan-x gap-2 sm:gap-2.5 pt-2.5 pb-1 px-1 -mx-1 no-scrollbar">
                {game.awaitingHandoff
                  ? bottomPlayer.hand.map((c) => (
                      <div
                        key={c.uid}
                        aria-hidden="true"
                        className="shrink-0 w-[88px] sm:w-[108px] md:w-[116px] lg:w-[128px] h-[120px] sm:h-[144px] md:h-[154px] lg:h-[170px] rounded-xl border border-white/20 bg-slate-900 flex items-center justify-center font-display text-2xl text-amber-400/60"
                      >
                        ∑
                      </div>
                    ))
                  : bottomPlayer.hand.map((c) => renderCard(c, canInteract, c.uid === game.selectedCardUid))}
              </div>

              {/* Thumb Action & Target Command Bar */}
              {canInteract && game.selectedCardUid !== null && (
                <div className="rounded-xl bg-black/40 border border-white/15 p-3 space-y-2.5 animate-panel-in">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-amber-300">
                      1. Choose Target · 2. Play Card
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setGame((prev) => (prev ? { ...prev, selectedCardUid: null, toast: null } : prev))
                      }
                      className="min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/10 inline-flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Clear</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDuelTargetSide('self')}
                      className={`btn-game-choice min-h-[46px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                        duelTargetSide === 'self'
                          ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-sm'
                          : 'bg-white/8 text-slate-200 border-white/15 hover:bg-white/15'
                      }`}
                    >
                      <Target className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Self ({formatValue(bottomPlayer.value)})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDuelTargetSide('opp')}
                      className={`btn-game-choice min-h-[46px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                        duelTargetSide === 'opp'
                          ? 'bg-rose-500 text-white border-rose-400 shadow-sm'
                          : 'bg-white/8 text-slate-200 border-white/15 hover:bg-white/15'
                      }`}
                    >
                      <Target className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Attack {topPlayer.name} ({formatValue(topPlayer.value)})</span>
                    </button>
                  </div>

                  {renderActionsBar(
                    activePlayer,
                    duelTargetPlayer,
                    duelTargetSide === 'opp'
                      ? `Play on ${topPlayer.name}:`
                      : 'Play on Your Target:',
                    duelTargetSide === 'opp'
                  )}
                </div>
              )}

              <div className="flex items-center justify-between gap-2.5 flex-wrap pt-2 border-t border-white/10">
                <button
                  type="button"
                  disabled={!canInteract || game.selectedCardUid === null}
                  onClick={() => {
                    if (game.selectedCardUid !== null) executeDiscardPass(game.selectedCardUid);
                  }}
                  className="btn-game-play min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 border border-white/15 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Discard Selected &amp; Pass
                </button>

                {game.duelMode === 'pvp' && (
                  <label className="min-h-[44px] inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer px-1">
                    <input
                      type="checkbox"
                      checked={skipHandoff}
                      onChange={(e) => setSkipHandoff(e.target.checked)}
                      className="w-4 h-4 accent-amber-500"
                    />
                    <span>Open-hand play</span>
                  </label>
                )}
              </div>
            </div>
          </section>
        </main>
      )}

      {/* ==================== MULTIPLAYER MODE (3–6 PLAYERS, OWN TARGETS) ==================== */}
      {screen === 'game' && game && game.format === 'multi' && bottomPlayer && activePlayer && multiTargetPlayer && (
        <main className="relative z-10 flex-1 w-full max-w-[1180px] mx-auto px-2.5 sm:px-6 py-2 sm:py-3.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex flex-col gap-2 sm:gap-3">
          {renderChaosBanner(game)}
          {/* Compact Player Targets Arena (2 cols on mobile, 3 cols on tablet & desktop) */}
          <section className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-slate-300">
              Players&apos; Target Numbers{' '}
              {canInteract && game.selectedCardUid !== null
                ? '— Tap any active player to target'
                : '— Reach 0 to stay safe'}
            </span>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2 sm:gap-3">
              {game.players.map((p) => {
                const isTurn = p.idx === game.turnIdx && !p.finished;
                const isSelectedTarget = game.selectedTargetIdx === p.idx && !p.finished;
                const isImpacted = isPlayerAffectedByEvent(activeFx, p.idx, p.finished);
                const approx = formatApprox(p.value);
                return (
                  <button
                    key={p.idx}
                    type="button"
                    disabled={p.finished}
                    onClick={() => {
                      if (!canInteract || p.finished) return;
                      setGame((prev) => (prev ? { ...prev, selectedTargetIdx: p.idx, toast: null } : prev));
                    }}
                    className={`relative min-h-[72px] sm:min-h-[82px] text-left rounded-2xl p-2 sm:p-3.5 border transition-all duration-200 active:scale-[0.98] ${
                      isImpacted
                        ? activeFx?.hitZero
                          ? 'z-[35] bg-[#030b08]/95 border-emerald-300 ring-4 ring-emerald-400/40 scale-[1.01]'
                          : activeFx?.isAttack
                          ? 'z-[35] bg-[#030b08]/95 border-rose-400 ring-4 ring-rose-400/40 scale-[1.01]'
                          : 'z-[35] bg-[#030b08]/95 border-amber-300 ring-4 ring-amber-400/40 scale-[1.01]'
                        : p.finished
                        ? 'bg-emerald-950/45 border-emerald-400/40 opacity-85 cursor-default'
                        : isSelectedTarget && canInteract && game.selectedCardUid !== null
                        ? 'bg-emerald-950/75 border-emerald-400 ring-2 ring-emerald-400/35'
                        : getStatusAccentClass(p)
                        ? `arena-panel ${getStatusAccentClass(p)}`
                        : isTurn
                        ? 'bg-amber-500/15 border-amber-400 ring-1 ring-amber-400/25'
                        : 'arena-panel border-white/15 hover:bg-white/10'
                    }`}
                  >
                    <TargetImpactBadge event={activeFx} playerIdx={p.idx} finished={p.finished} durationMs={fxDurationMs} />
                    <div
                      className={`flex flex-col gap-1.5 transition-opacity duration-150 ${
                        isImpacted ? 'opacity-0 pointer-events-none select-none' : 'opacity-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          {p.isCPU && (
                            <CharacterAvatar
                              characterId={getMultiCpuCharacter(p.idx, p.name).id}
                              size="sm"
                              mood={isTurn ? 'acting' : 'idle'}
                            />
                          )}
                          <span className="font-display font-bold text-xs sm:text-sm text-white truncate">
                            {p.name}
                          </span>
                        </div>
                        <span
                          className={`text-[10px] sm:text-xs font-semibold shrink-0 ${
                            p.finished ? 'text-emerald-300' : 'text-amber-300'
                          }`}
                        >
                          {p.finished
                            ? `Safe #${p.finishOrder}`
                            : isTurn
                            ? game.isResolvingTurn
                              ? 'Resolving…'
                              : p.isCPU
                              ? 'Thinking…'
                              : game.playsRemaining > 1
                              ? `2× (${game.playsRemaining})`
                              : 'Active'
                            : `${p.hand.length}c`}
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between gap-1.5 bg-black/35 border border-white/10 rounded-xl px-2.5 sm:px-3.5 py-1.5 sm:py-2">
                        <span className="font-display font-extrabold text-xl sm:text-3xl text-white font-mono-num">
                          {formatValue(p.value)}
                        </span>
                        {approx && <span className="font-mono-num text-[10px] sm:text-[11px] text-slate-300">{approx}</span>}
                      </div>

                      <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px] text-slate-300">
                        <span className={`truncate ${!p.finished ? getStatusTextClass(p) : ''}`}>
                          {p.finished ? 'Zeroed' : formatStatusTags(p)}
                        </span>
                        {!p.finished && canInteract && game.selectedCardUid !== null && isSelectedTarget && (
                          <span className="font-bold text-emerald-300 shrink-0">Targeted</span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Compact Center Piles & Move Log */}
          <section className="rounded-2xl bg-black/30 border border-white/12 p-2 sm:p-3 grid grid-cols-[auto_auto_1fr] gap-2 sm:gap-4 items-center">
            <div className="flex flex-col items-center gap-1">
              <span className="text-[10px] sm:text-xs font-semibold text-slate-300">Deck</span>
              <div className="w-[48px] h-[66px] sm:w-[68px] sm:h-[92px] rounded-xl bg-slate-900 border-2 border-amber-400/45 flex flex-col items-center justify-center shadow-[2px_2px_0_#091410,4px_4px_0_rgba(255,255,255,0.12)]">
                <span className="font-mono-num text-base sm:text-2xl font-extrabold text-amber-400 leading-none">
                  {game.drawPile.length}
                </span>
                <span className="text-[9px] sm:text-[11px] text-slate-300 mt-0.5">cards</span>
              </div>
            </div>

            <div className="flex flex-col items-center gap-1">
              <span className="text-[10px] sm:text-xs font-semibold text-slate-300">Discard</span>
              <div className="w-[48px] h-[66px] sm:w-[68px] sm:h-[92px] rounded-xl border border-dashed border-white/25 bg-white/5 flex items-center justify-center overflow-hidden">
                {game.discardPile.length === 0 ? (
                  <span className="text-[10px] sm:text-xs text-slate-400">Empty</span>
                ) : (
                  renderCard(game.discardPile[game.discardPile.length - 1], false, false, true)
                )}
              </div>
            </div>

            <div className="min-w-0 flex flex-col gap-1.5">
              <div className="text-xs sm:text-sm text-slate-100 leading-snug line-clamp-3">{game.lastLog}</div>
              {game.toast && (
                <div className="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold bg-red-500/20 border border-red-400/55 text-red-100">
                  {game.toast}
                </div>
              )}
            </div>
          </section>

          {/* Active Player's Hand + Thumb Target & Action Dock */}
          <section
            className={`mt-auto rounded-2xl border p-2.5 sm:p-3.5 flex flex-col gap-2 sm:gap-2.5 ${
              game.turnIdx === bottomIdx ? 'arena-panel border-amber-400/75 ring-1 ring-amber-400/30' : 'arena-panel border-white/15'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex items-center gap-2 flex-wrap">
                <span className="font-display font-bold text-base sm:text-lg text-white truncate">
                  {bottomPlayer.name}&apos;s Hand
                </span>
                <span className="text-xs font-bold text-amber-300">
                  {game.isResolvingTurn
                    ? 'Resolving…'
                    : game.turnIdx === bottomIdx
                    ? game.playsRemaining > 1
                      ? `${game.ruleset === 'overdrive' ? 'Overdrive' : 'Double Turn'} (${game.playsRemaining} left)`
                      : 'Your Turn'
                    : `${activePlayer.name} acting…`}
                </span>
                {turnSecLeft !== null && game.turnIdx === bottomIdx && (
                  <span
                    className={`font-mono-num text-xs font-extrabold inline-flex items-center gap-1 ${
                      turnSecLeft <= 5 ? 'text-rose-300 animate-pulse' : 'text-amber-200'
                    }`}
                  >
                    <Timer className="w-3.5 h-3.5" />
                    <span>{turnSecLeft}s</span>
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-300 shrink-0">
                Target: <strong className="font-mono-num text-white">{formatValue(bottomPlayer.value)}</strong>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300/90 px-0.5">
              <span>
                {canInteract
                  ? game.selectedCardUid !== null
                    ? 'Pick a target below or tap a seat above, then play'
                    : 'Tap any card to play or discard'
                  : `Waiting for ${activePlayer.name}…`}
              </span>
              {bottomPlayer.hand.length > 3 && (
                <span className="sm:hidden text-amber-300/90 font-semibold shrink-0">Swipe cards →</span>
              )}
            </div>

            <div className="flex flex-nowrap sm:flex-wrap overflow-x-auto sm:overflow-visible snap-x snap-mandatory touch-pan-x gap-2 sm:gap-2.5 pt-2.5 pb-1 px-1 -mx-1 no-scrollbar">
              {game.awaitingHandoff || (hasMultipleHumans && !skipHandoff && activePlayer.isCPU)
                ? bottomPlayer.hand.map((c) => (
                    <div
                      key={c.uid}
                      aria-hidden="true"
                      className="shrink-0 w-[88px] sm:w-[108px] md:w-[116px] lg:w-[128px] h-[120px] sm:h-[144px] md:h-[154px] lg:h-[170px] rounded-xl border border-white/20 bg-slate-900 flex items-center justify-center font-display text-2xl text-amber-400/60"
                    >
                      ∑
                    </div>
                  ))
                : bottomPlayer.hand.map((c) => renderCard(c, canInteract, c.uid === game.selectedCardUid))}
            </div>

            {canInteract && game.selectedCardUid !== null && (
              <div className="rounded-xl bg-black/40 border border-white/15 p-3 space-y-2.5 animate-panel-in">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-amber-300">
                    1. Choose Target · 2. Play Card
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setGame((prev) => (prev ? { ...prev, selectedCardUid: null, toast: null } : prev))
                    }
                    className="min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/10 inline-flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto touch-pan-x pb-1 no-scrollbar">
                  <span className="text-[11px] font-semibold text-slate-400 shrink-0 pr-1">Target:</span>
                  {game.players
                    .filter((p) => !p.finished)
                    .map((p) => {
                      const isSel = multiTargetPlayer.idx === p.idx;
                      const isSelf = p.idx === activePlayer.idx;
                      return (
                        <button
                          key={p.idx}
                          type="button"
                          onClick={() =>
                            setGame((prev) =>
                              prev ? { ...prev, selectedTargetIdx: p.idx, toast: null } : prev
                            )
                          }
                          className={`btn-game-choice min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs font-bold border shrink-0 whitespace-nowrap ${
                            isSel
                              ? isSelf
                                ? 'bg-amber-500 text-slate-950 border-amber-400'
                                : 'bg-rose-500 text-white border-rose-400'
                              : 'bg-white/8 text-slate-200 border-white/15 hover:bg-white/15'
                          }`}
                        >
                          {isSelf ? 'Self' : p.name} ({formatValue(p.value)})
                        </button>
                      );
                    })}
                </div>

                {renderActionsBar(
                  activePlayer,
                  multiTargetPlayer,
                  multiTargetPlayer.idx === activePlayer.idx
                    ? `On Your Target (${multiTargetPlayer.name}):`
                    : `On ${multiTargetPlayer.name}'s Target:`,
                  multiTargetPlayer.idx !== activePlayer.idx
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2.5 flex-wrap pt-2 border-t border-white/10">
              <button
                type="button"
                disabled={!canInteract || game.selectedCardUid === null}
                onClick={() => {
                  if (game.selectedCardUid !== null) executeDiscardPass(game.selectedCardUid);
                }}
                className="btn-game-play min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 border border-white/15 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Discard Selected &amp; Pass
              </button>

              {hasMultipleHumans && (
                <label className="min-h-[44px] inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer px-1">
                  <input
                    type="checkbox"
                    checked={skipHandoff}
                    onChange={(e) => setSkipHandoff(e.target.checked)}
                    className="w-4 h-4 accent-amber-500"
                  />
                  <span>Open-hand play</span>
                </label>
              )}
            </div>
          </section>
        </main>
      )}

      {/* How to Play Modal */}
      {showHowTo && (
        <div
          onClick={() => setShowHowTo(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-5"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-[#0d3528] border border-white/20 p-5 sm:p-7 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl animate-panel-in"
          >
            <h2 className="font-display text-2xl font-bold mb-3">How to Play</h2>
            <div className="text-sm text-slate-200 leading-relaxed space-y-2.5 mb-6">
              <p>
                <strong>Objective:</strong> Every player starts with their own Target Number. Reach{' '}
                <strong>exact 0</strong> to become safe. Play continues until one player remains—the{' '}
                <strong>last player to zero loses</strong>! If the draw pile empties first, the unfinished player
                farthest from 0 loses.
              </p>
              <p>
                <strong>Your Turn:</strong> Click a card, select <strong>your own</strong> or{' '}
                <strong>any active opponent&apos;s</strong> Target Number, and pick an action (or{' '}
                <strong>Discard &amp; Pass</strong>), then draw 1 card.
              </p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  <strong>Numbers (1–8, √2, e, π):</strong> Add or subtract (all doubled by <strong>Δ ×2</strong>).
                </li>
                <li>
                  <strong>Operations &amp; Formulas (×2, ÷2, x², √, x³, ∛x, x!, |x|, 2ˣ, ⌊x⌋, ln, sin, cos):</strong>{' '}
                  Scale, square/cube, take square or cube roots, factorials (<strong>x!</strong> for 0–12, 0! = 1),
                  absolute value/modulus (<strong>|x|</strong>), powers of 2 (<strong>2ˣ</strong>), floor, or ln.
                </li>
                <li>
                  <strong>Specials &amp; Effects (0, Σ, i, ∫, d/dx, lim, Δ, ∇, ∅, ⊂, ⇄):</strong> <strong>0</strong>{' '}
                  sets x⁰=1; <strong>i</strong> plays +i, −i, ×i, ×(−i), or ×i² (−z); <strong>∅</strong> blocks an
                  opponent&apos;s next turn; <strong>⊂</strong> reduces their hand to 2 until their next turn;{' '}
                  <strong>⇄</strong> swaps Target Numbers! <strong>∫</strong> curses with +e &amp; blocks{' '}
                  <strong>d/dx</strong>; <strong>Δ</strong> applies a 2× next-number curse; <strong>lim</strong>{' '}
                  shields against ×2/x²/x³; <strong>∇</strong> purges curses/shields &amp; halves.
                </li>
                <li>
                  <strong>Empty Hand Rule:</strong> Any player left with <strong>0 cards</strong> immediately draws{' '}
                  <strong>3 cards</strong> and skips their turn!
                </li>
                <li>
                  <strong>Last Chance Turn (2 Players):</strong> If the first player reaches exact 0 on their own turn,
                  the second player gets one final turn (even with an empty draw pile, ignoring <strong>∅</strong>).
                  Reaching 0 makes it a <strong>Draw!</strong>; otherwise they lose.
                </li>
                <li>
                  <strong>Modes, Replay &amp; Daily Zero:</strong> Choose <strong>Easy / Normal / Hard</strong> CPU,
                  play a <strong>Best of 3</strong> duel (1 pt per win, +1 bonus when zeroing with{' '}
                  <strong>1, 2, 3, 5, 8, √2, e, π, Σ</strong>, alternating first turn, deciding game on ties), inspect
                  turn-by-turn charts via <strong>View replay</strong>, or solve today&apos;s seeded{' '}
                  <strong>Daily Zero</strong> puzzle!
                </li>
                <li>
                  <strong>Game Modes (Linear Standard, Delta Blitz, Chain Rule 2×, Complex Plane, Chaos Theorem, Series Sprint, Overflow Theorem):</strong>
                  <ul className="list-disc pl-5 mt-1 space-y-1">
                    <li>
                      <strong>Linear Standard:</strong> 30s turn clock, targets 16–24, classic 32-card formula deck!
                    </li>
                    <li>
                      <strong>Delta Blitz (dt→0):</strong> 10s turn shot clock, targets 10–16, draw 2/turn, d/dx max 6, no Last Chance!
                    </li>
                    <li>
                      <strong>Chain Rule (2×):</strong> 25s per play, play <strong>2 cards every turn</strong>, targets 40–64, 6-card hand, draw 2, plus <strong>×3</strong>, <strong>⊙</strong> &amp; <strong>⏩</strong> cards!
                    </li>
                    <li>
                      <strong>Complex Plane (ℂ):</strong> 35s turn clock, start on the complex plane <code>(a + bi)</code> with doubled <strong>i, |x|, x², √, ∇</strong> cards!
                    </li>
                    <li>
                      <strong>Series Sprint (Solo):</strong> Clear escalating targets within 60 seconds (+12s per clear) using Reroll or Skip!
                    </li>
                    <li>
                      <strong>Overflow Theorem:</strong> High-stakes equation duel vs math challengers like <strong>Modulo Imp</strong>! Permute 3 formula terms, push your rival past their Critical Limit (+10 over = Supercritical 2× Credits!), and raise your Formula Load Σx to unlock stronger Theorem Tricks!
                    </li>
                  </ul>
                </li>
                <li>
                  <strong>Chaos Mode:</strong> Optional ruleset (local &amp; LAN) with <strong>28–42</strong> starts,{' '}
                  <strong>6-card max hand</strong> (excess cards are drawn and applied to <strong>every player</strong>!),{' '}
                  <strong>sin/cos/0</strong> formulas adding <strong>+3</strong>, <strong>⇄</strong> swapping hands too,{' '}
                  <strong>11 Chaos cards</strong> (<strong>⚅</strong> Chaos Die, <strong>✹</strong> Detonate,{' '}
                  <strong>☞</strong> Pickpocket, <strong>☣</strong> Plague, <strong>×3</strong> Overload,{' '}
                  <strong>↯</strong> Storm Caller, <strong>☠</strong> Blood Pact, <strong>⊙</strong> Event Horizon,{' '}
                  <strong>⏩</strong> Double Turn, <strong>❖</strong> Card Morph, <strong>☢</strong> Nuclear), and a
                  random <strong>Chaos World Event</strong> every 2 turns (including <strong>◈ Chaos Draw</strong> — draws a random card from the draw pile and applies it to every player)!
                </li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => setShowHowTo(false)}
              className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-bold text-sm transition-all"
            >
              Got It
            </button>
          </div>
        </div>
      )}

      {/* Same-Device Blackout Curtain (only Reveal action visible) */}
      {isHandoffCurtainOpen && game && (
        <div
          className="fixed inset-0 z-[70] bg-black flex flex-col items-center justify-center p-6 text-center select-none"
          role="dialog"
          aria-modal="true"
          aria-label={`Reveal ${game.players[game.turnIdx].name}'s cards`}
        >
          <div className="w-full max-w-sm flex flex-col items-center gap-6">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
                Cards Hidden
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
                {game.players[game.turnIdx].name}&apos;s Turn
              </h2>
              <p className="text-sm text-slate-400">
                Pass the device to {game.players[game.turnIdx].name}.
              </p>
            </div>
            <button
              type="button"
              autoFocus
              onClick={() => setGame((prev) => (prev ? { ...prev, awaitingHandoff: false } : prev))}
              className="w-full sm:w-auto min-h-[52px] px-7 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-bold text-base shadow-lg shadow-amber-500/20 transition-all"
            >
              Reveal {game.players[game.turnIdx].name}&apos;s Cards
            </button>
          </div>
        </div>
      )}

      {/* End-of-Match Screen */}
      {screen === 'game' && game && game.gameOver && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 sm:p-5" role="dialog" aria-modal="true">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-[#0d3528] border border-white/20 p-5 sm:p-7 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl">
            <h2 className="font-display text-3xl font-bold mb-2">
              {game.isDraw
                ? 'Draw!'
                : game.loser
                ? `${game.loser.name} Loses!`
                : 'Shared Last Place!'}
            </h2>
            <p className="text-sm text-slate-300 mb-4">{game.winSubtitle}</p>

            {game.series.enabled && (
              <div className="rounded-xl bg-amber-500/15 border border-amber-400/45 p-3.5 text-xs sm:text-sm space-y-1.5 mb-4">
                <div className="flex items-center justify-between gap-2 font-bold text-amber-200">
                  <span>
                    {game.series.seriesOver
                      ? 'Best of 3 Complete!'
                      : game.series.gameNumber >= 3 && game.series.scores[0] === game.series.scores[1]
                      ? 'Series Tied — Deciding Game Next!'
                      : `Best of 3 · After Game ${game.series.gameNumber}`}
                  </span>
                  <span className="font-mono-num text-white">
                    {game.series.scores[0]} – {game.series.scores[1]}
                  </span>
                </div>
                {game.series.lastRoundAward && (
                  <p className="text-xs text-slate-200">{game.series.lastRoundAward}</p>
                )}
                {game.series.seriesOver && game.series.seriesWinnerIdx !== null && (
                  <p className="text-sm font-bold text-emerald-300">
                    {game.players[game.series.seriesWinnerIdx].name} wins the series!
                  </p>
                )}
              </div>
            )}

            <div className="rounded-xl bg-black/25 border border-white/15 p-4 text-sm space-y-1.5 mb-6">
              {game.players.map((p) => {
                const dist = distanceToZero(p.value);
                const isLoser = game.loser?.idx === p.idx || game.tiedLoserIdxs.includes(p.idx);
                return (
                  <div key={p.idx} className="flex items-center justify-between gap-2">
                    <div>
                      <strong>{p.name}:</strong>{' '}
                      <span className="font-mono-num">{formatValue(p.value)}</span>{' '}
                      {!p.finished && (
                        <span className="text-slate-300">
                          (dist: <span className="font-mono-num">{dist.toFixed(4)}</span>)
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-xs font-bold shrink-0 ${
                        p.finished ? 'text-emerald-300' : isLoser ? 'text-rose-300' : 'text-slate-300'
                      }`}
                    >
                      {p.finished ? `Safe (#${p.finishOrder})` : isLoser ? 'Loser' : 'Unfinished'}
                    </span>
                  </div>
                );
              })}
              <div className="pt-1 border-t border-white/10">
                <strong>Turns Played:</strong> <span className="font-mono-num">{game.turnNumber}</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {game.series.enabled && !game.series.seriesOver ? (
                <button
                  type="button"
                  onClick={startNextSeriesGame}
                  className="btn-game-cta min-h-[46px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
                >
                  {game.series.gameNumber >= 3 && game.series.scores[0] === game.series.scores[1]
                    ? 'Play Deciding Game'
                    : `Next Game (Game ${game.series.gameNumber + 1})`}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={restartPreviousGame}
                  className="btn-game-cta min-h-[46px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
                >
                  {game.series.enabled ? 'New Series' : 'Play Again'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowReplay(true)}
                className="btn-game-cta min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-sm"
              >
                View Replay
              </button>
              <button
                type="button"
                onClick={() => {
                  clearPendingAI();
                  clearPendingResolve();
                  setShowReplay(false);
                  setGame(null);
                  setScreen('start');
                }}
                className="btn-game-play min-h-[46px] px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 font-semibold text-sm"
              >
                Change Mode
              </button>
            </div>
          </div>
        </div>
      )}
      {screen === 'game' && game && game.gameOver && showReplay && (
        <ModalErrorBoundary onReset={() => setShowReplay(false)}>
          <Suspense fallback={null}>
            <MatchReplayModal
              open={showReplay}
              onClose={() => setShowReplay(false)}
              players={game.players.map((p) => ({ idx: p.idx, name: p.name }))}
              initialDistances={game.initialDistances}
              history={game.replayHistory}
            />
          </Suspense>
        </ModalErrorBoundary>
      )}
      <OfflineIndicator />
      {!isHandoffCurtainOpen && (
        <footer
          className={`relative z-10 mt-auto px-4 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] text-center text-[11px] font-medium tracking-wide text-white/45 select-none ${
            screen === 'start' ? '' : 'hidden sm:block'
          }`}
        >
          made by Mark Jeve
        </footer>
      )}
      {!showChat && !isHandoffCurtainOpen && screen === 'start' && (
        <button
          type="button"
          onClick={() => setShowChat(true)}
          aria-label="Open Rules and Math Tutor"
          className="hidden sm:inline-flex fixed bottom-4 right-4 z-[55] min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-xl items-center gap-2 transition-transform hover:-translate-y-0.5"
        >
          <MessageCircleQuestion className="w-4 h-4" />
          Rules Tutor
        </button>
      )}

      {chatEverOpened && (
        <ModalErrorBoundary onReset={() => setShowChat(false)}>
          <Suspense fallback={null}>
            <RulesChatbot
              open={showChat && !isHandoffCurtainOpen}
              onClose={() => setShowChat(false)}
              context={{
                screen:
                  screen === 'lan'
                    ? lanRoom?.phase === 'playing'
                      ? 'game'
                      : 'start'
                    : screen === 'daily' || screen === 'rush' || screen === 'reflux'
                    ? 'game'
                    : screen,
                format: screen === 'lan' ? 'multi' : game?.format ?? (format === 'lan' ? 'multi' : format),
                playerCount:
                  screen === 'lan' && lanRoom
                    ? lanRoom.seats.length
                    : game
                    ? game.players.length
                    : format === 'duel'
                    ? 2
                    : playerCount,
              }}
              lanRoom={
                screen === 'lan' && lanRoom
                  ? {
                      code: lanRoom.code,
                      myPlayerId: lanRoom.myPlayerId,
                      sharedChat: lanRoom.sharedChat,
                      onShareToRoom: (question, answer) =>
                        sendLanMessage({ type: 'room:shareChat', question, answer }),
                    }
                  : null
              }
            />
          </Suspense>
        </ModalErrorBoundary>
      )}
      {screen === 'game' && (
        <CardActivationOverlay
          event={activeFx}
          durationMs={fxDurationMs}
          onDismiss={dismissActiveFx}
          placement={
            game?.format === 'duel'
              ? activeFx?.targetIdx === bottomIdx
                ? 'top'
                : 'bottom'
              : activeFx?.targetIdx !== undefined && game
              ? activeFx.targetIdx >= Math.ceil(game.players.length / 2)
                ? 'top'
                : 'bottom'
              : 'bottom'
          }
        />
      )}
    </div>
  );
}
