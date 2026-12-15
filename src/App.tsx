import React, { Component, Suspense, lazy, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Atom,
  BookOpen,
  Calendar,
  ChevronRight,
  Clock,
  Flame,
  MessageCircleQuestion,
  Music,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Target,
  Timer,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { ArenaBackground } from './components/ArenaBackground';
import { CharacterAvatar } from './components/CharacterAvatar';
import { type ChaosEventNotice, ChaosEventWindow } from './components/ChaosEventWindow';
import {
  CardActivationOverlay,
  CardPlayEvent,
  DuelCard,
  FxSpeed,
  getFxDurationMs,
  getHandGridClass,
  isPlayerAffectedByEvent,
  preloadCardFx3D,
  TargetImpactBadge,
} from './components/CardPlayEffects';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';

const CardAcademyView = lazy(() => import('./components/CardAcademyView'));
const DailyZeroView = lazy(() => import('./components/DailyZeroView'));
const LanTable = lazy(() => import('./components/LanTable'));
const MatchReplayModal = lazy(() => import('./components/MatchReplayModal'));
const RefluxRouletteView = lazy(() => import('./components/RefluxRouletteView'));
const RulesChatbot = lazy(() => import('./components/RulesChatbot'));
const ZeroRushView = lazy(() => import('./components/ZeroRushView'));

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
  enforceMaxActiveHand,
  GameFormat,
  getCardActionsForTarget,
  MAX_ACTIVE_HAND_CARDS,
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
import {
  CARD_ACADEMY_COUNT,
  type CardAcademySave,
  loadCardAcademySave,
} from './game/cardAcademyStorage';
import { getTodayDateKey, loadDailyZeroBest } from './game/dailyZero';
import { loadZeroRushBest, ZeroRushBest } from './game/zeroRush';
import { loadRefluxSave, RefluxSaveData } from './game/refluxMode';
import {
  CHARACTERS,
  type CharacterId,
  getDuelCpuCharacter,
  getMultiCpuCharacter,
  pickRandomDuelCpuCharacterId,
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

type StartFormat = GameFormat | 'lan' | 'solo';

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
  cpuCharId?: CharacterId;
  ruleset: RulesetId;
  chaos: boolean;
  chaosSeed: number;
  chaosCountdown: number;
  pendingChaosEvent: ChaosTrigger | null;
  lastChaosEvent: { kind: ChaosEventKind; turnNumber: number; detail?: string } | null;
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
  const [screen, setScreen] = useState<'start' | 'game' | 'lan' | 'daily' | 'rush' | 'reflux' | 'academy'>('start');
  const [format, setFormat] = useState<StartFormat>('duel');
  const [duelMode, setDuelMode] = useState<DuelMode>('cpu');
  const [duelMatchType, setDuelMatchType] = useState<'single' | 'bo3'>('single');
  const [cpuDiff, setCpuDiff] = useState<CpuDifficulty>('normal');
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
  const [performanceMode, setPerformanceMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('az_performance_mode') === 'true';
    } catch {
      return false;
    }
  });
  const [showHowTo, setShowHowTo] = useState(false);
  const [howToTab, setHowToTab] = useState<'start' | 'cards' | 'modes'>('start');
  const [startModal, setStartModal] = useState<'format' | 'setup' | 'ruleset' | null>(null);
  const [showChat, setShowChat] = useState(false);
  const [chatEverOpened, setChatEverOpened] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [zeroEggRunId, setZeroEggRunId] = useState(0);
  const zeroSlotsRef = useRef<Set<'hero' | 'exact0' | 'loses'>>(new Set());
  const zeroEggPreloadedRef = useRef(false);
  const zeroEggTimeoutRef = useRef<number | undefined>(undefined);
  const allAudioMuted = !soundEnabled && !bgmEnabled && !voiceEnabled;
  const [muteEggRunId, setMuteEggRunId] = useState(0);
  const prevAllMutedRef = useRef<boolean>(allAudioMuted);
  const muteEggTimeoutRef = useRef<number | undefined>(undefined);
  const [secretVideoOpen, setSecretVideoOpen] = useState(false);
  const [chatResetSeq, setChatResetSeq] = useState(0);
  const [duelTargetSide, setDuelTargetSide] = useState<'self' | 'opp'>('self');
  const [showReplay, setShowReplay] = useState(false);
  const [skipHandoff, setSkipHandoff] = useState(false);
  const [dailyBest, setDailyBest] = useState<number | null>(() => loadDailyZeroBest(getTodayDateKey()));
  const [rushBest, setRushBest] = useState<ZeroRushBest | null>(() => loadZeroRushBest());
  const [refluxSave, setRefluxSave] = useState<RefluxSaveData>(() => loadRefluxSave());
  const [academySave, setAcademySave] = useState<CardAcademySave>(() => loadCardAcademySave());
  const [turnSecLeft, setTurnSecLeft] = useState<number | null>(null);
  const [game, setGame] = useState<GameState | null>(null);
  const effectiveFxSpeed: FxSpeed = performanceMode ? 'off' : fxSpeed;
  const fxDurationMs = getFxDurationMs(effectiveFxSpeed);

  const selectFxSpeed = useCallback((next: FxSpeed) => {
    setFxSpeed(next);
    try {
      window.localStorage.setItem('az_fx_speed', next);
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const togglePerformanceMode = useCallback(() => {
    setPerformanceMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('az_performance_mode', String(next));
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
  const [chaosNotice, setChaosNotice] = useState<ChaosEventNotice | null>(null);
  const lastSeenChaosKeyRef = useRef<string | null>(null);
  const chaosTimerRef = useRef<number | null>(null);

  const dismissChaosNotice = useCallback(() => {
    if (chaosTimerRef.current !== null) {
      window.clearTimeout(chaosTimerRef.current);
      chaosTimerRef.current = null;
    }
    setChaosNotice(null);
  }, []);

  useEffect(() => {
    setShowSettings(false);
    setStartModal(null);
  }, [screen]);

  useEffect(() => {
    if (showChat) setChatEverOpened(true);
  }, [showChat]);

  useEffect(() => {
    if (screen !== 'start' && effectiveFxSpeed !== 'off') {
      preloadCardFx3D();
    }
  }, [screen, effectiveFxSpeed]);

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

  const handleZeroTextTap = useCallback((slot: 'hero' | 'exact0' | 'loses') => {
    if (!zeroEggPreloadedRef.current) {
      zeroEggPreloadedRef.current = true;
      const preload = new Image();
      preload.src = '/assets/aistudio/Gemini_Generated_Image_0c352e1b.jpeg';
    }
    zeroSlotsRef.current.add(slot);
    if (zeroSlotsRef.current.size >= 3) {
      zeroSlotsRef.current.clear();
      if (zeroEggTimeoutRef.current !== undefined) {
        window.clearTimeout(zeroEggTimeoutRef.current);
      }
      setZeroEggRunId((id) => id + 1);
      zeroEggTimeoutRef.current = window.setTimeout(() => {
        setZeroEggRunId(0);
        zeroEggTimeoutRef.current = undefined;
      }, 4150);
    }
  }, []);

  useEffect(() => {
    const wasAllMuted = prevAllMutedRef.current;
    prevAllMutedRef.current = allAudioMuted;
    if (!wasAllMuted && allAudioMuted) {
      if (muteEggTimeoutRef.current !== undefined) {
        window.clearTimeout(muteEggTimeoutRef.current);
      }
      setMuteEggRunId((id) => id + 1);
      muteEggTimeoutRef.current = window.setTimeout(() => {
        setMuteEggRunId(0);
        muteEggTimeoutRef.current = undefined;
      }, 4150);
    }
  }, [allAudioMuted]);

  const closeSecretVideo = useCallback(() => {
    setSecretVideoOpen(false);
    setChatResetSeq((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!secretVideoOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeSecretVideo();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeSecretVideo, secretVideoOpen]);

  useEffect(() => {
    return () => {
      if (zeroEggTimeoutRef.current !== undefined) {
        window.clearTimeout(zeroEggTimeoutRef.current);
      }
      if (muteEggTimeoutRef.current !== undefined) {
        window.clearTimeout(muteEggTimeoutRef.current);
      }
    };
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

      speakCardAction(voiceEnabled, {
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
    if (chaosTimerRef.current !== null) window.clearTimeout(chaosTimerRef.current);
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
      cpuCharIdOverride?: CharacterId
    ) => {
      clearPendingAI();
      clearPendingResolve();
      setShowReplay(false);
      const count = matchFormat === 'duel' ? 2 : Math.min(6, Math.max(3, matchCount));
      const activeRuleset = rulesetOverride ?? ruleset;
      const activeCpuCharId: CharacterId = cpuCharIdOverride ?? pickRandomDuelCpuCharacterId();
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
    [clearPendingAI, clearPendingResolve, duelMatchType, ruleset, skipHandoff]
  );

  const startNewGame = useCallback(() => {
    if (format === 'lan' || format === 'solo') return;
    launchMatch(
      format,
      duelMode,
      playerCount,
      seats,
      cpuDiff,
      undefined,
      ruleset,
      pickRandomDuelCpuCharacterId(game?.cpuCharId)
    );
  }, [cpuDiff, duelMode, format, game?.cpuCharId, launchMatch, playerCount, ruleset, seats]);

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
      pickRandomDuelCpuCharacterId(game.cpuCharId)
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
        let restoredHand =
          sealed.length > 0 ? [...updatedPlayers[actedIdx].hand, ...sealed] : [...updatedPlayers[actedIdx].hand];
        if (updatedPlayers[actedIdx].handCapActive) {
          nextLog += ` ${updatedPlayers[actedIdx].name}'s ⊂ hand cap expired (${restoredHand.length} cards restored).`;
        }
        if (!prev.chaos && restoredHand.length > MAX_ACTIVE_HAND_CARDS) {
          const clamped = enforceMaxActiveHand(restoredHand, nextDiscard, MAX_ACTIVE_HAND_CARDS);
          restoredHand = clamped.hand;
          nextDiscard = clamped.discardPile;
          if (clamped.trimmed.length > 0) {
            nextLog += ` (${updatedPlayers[actedIdx].name} trimmed ${clamped.trimmed.length} excess card(s) to stay at ${MAX_ACTIVE_HAND_CARDS} active.)`;
          }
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
          const drawTarget = prev.chaos
            ? ruleMeta.drawPerTurn
            : Math.min(ruleMeta.drawPerTurn, Math.max(0, MAX_ACTIVE_HAND_CARDS - restoredHand.length));
          let drewCount = 0;
          for (let d = 0; d < drawTarget; d++) {
            const drawn = nextDraw.pop();
            if (drawn) {
              restoredHand.push(drawn);
              drewCount++;
            }
          }
          if (!prev.chaos && drawTarget < ruleMeta.drawPerTurn && nextDraw.length > 0 && drewCount === drawTarget) {
            nextLog += ` (${updatedPlayers[actedIdx].name} at ${MAX_ACTIVE_HAND_CARDS}-card active hand cap.)`;
          }
        }
        if (!prev.chaos && restoredHand.length > MAX_ACTIVE_HAND_CARDS) {
          const clamped = enforceMaxActiveHand(restoredHand, nextDiscard, MAX_ACTIVE_HAND_CARDS);
          restoredHand = clamped.hand;
          nextDiscard = clamped.discardPile;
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
          nextLastChaosEvent = { kind: evKind, turnNumber: prev.turnNumber, detail: res.detail };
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
      } else {
        for (let pi = 0; pi < nextPlayersAfterChaos.length; pi++) {
          const pl = nextPlayersAfterChaos[pi];
          if (!pl.finished && pl.hand.length > MAX_ACTIVE_HAND_CARDS) {
            const clamped = enforceMaxActiveHand(pl.hand, nextDiscard, MAX_ACTIVE_HAND_CARDS);
            nextPlayersAfterChaos[pi] = { ...pl, hand: clamped.hand };
            nextDiscard = clamped.discardPile;
          }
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

  // Trigger centered Chaos Event popup once per Chaos event (after card FX & handoff curtain clear)
  useEffect(() => {
    const lce = game?.lastChaosEvent;
    if (screen !== 'game' || !game || !lce) {
      if (!lce) lastSeenChaosKeyRef.current = null;
      dismissChaosNotice();
      return;
    }
    if (game.gameOver || game.awaitingHandoff || activeFx !== null) return;
    const key = `${lce.turnNumber}:${lce.kind}`;
    if (key === lastSeenChaosKeyRef.current) return;
    lastSeenChaosKeyRef.current = key;
    setChaosNotice(lce);
    triggerTone(220, 0.16, 'sawtooth', 0.055);
    if (chaosTimerRef.current !== null) window.clearTimeout(chaosTimerRef.current);
    chaosTimerRef.current = window.setTimeout(() => {
      setChaosNotice(null);
      chaosTimerRef.current = null;
    }, 4000);
  }, [activeFx, dismissChaosNotice, game, screen, triggerTone]);

  // Computer opponent turn effect (waits for active card animation, chaos popup, & turn resolution to complete)
  useEffect(() => {
    if (
      !game ||
      game.gameOver ||
      game.awaitingHandoff ||
      game.isResolvingTurn ||
      activeFx !== null ||
      chaosNotice !== null
    ) {
      return;
    }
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
  }, [game, activeFx, chaosNotice, clearPendingAI, executeDiscardPass, executePlay]);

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
      chaosNotice !== null ||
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
    chaosNotice,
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
      activeFx !== null ||
      chaosNotice !== null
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

  const renderCard = (
    card: CardInstance,
    selectable: boolean,
    isSelected: boolean,
    compact = false,
    fluidMobile = false,
    denseMobile = false
  ) => (
    <DuelCard
      key={card.uid}
      card={card}
      selectable={selectable}
      isSelected={isSelected}
      compact={compact}
      fluidMobile={fluidMobile}
      denseMobile={denseMobile}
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
                className={`btn-game-play min-h-[46px] flex-1 sm:flex-initial min-w-[120px] inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-sm font-bold border whitespace-nowrap ${toneInfo.className}`}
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
      : screen === 'reflux'
      ? 'chaos'
      : screen === 'daily'
      ? 'standard'
      : format === 'lan' || format === 'solo'
      ? 'standard'
      : ruleset;

  const arenaTheme: RulesetId | 'rush' = screen === 'rush' ? 'rush' : activeArenaRuleset;
  const isChaosArena = activeArenaRuleset === 'chaos';

  const isInBattleScene =
    (screen === 'game' && Boolean(game)) ||
    (screen === 'lan' && lanRoom?.phase === 'playing' && Boolean(lanRoom?.game)) ||
    screen === 'daily' ||
    screen === 'rush' ||
    screen === 'reflux' ||
    screen === 'academy';

  const battleBgmVariant: BgmMood =
    screen === 'reflux'
      ? 'overflow'
      : screen === 'rush'
      ? 'rush'
      : screen === 'academy'
      ? 'academy'
      : screen === 'start' && format === 'solo'
      ? 'solo'
      : activeArenaRuleset;

  useEffect(() => {
    syncBgmState(
      bgmEnabled && !isHandoffCurtainOpen && !secretVideoOpen,
      battleBgmVariant,
      isInBattleScene ? 'battle' : 'menu'
    );
  }, [battleBgmVariant, bgmEnabled, isHandoffCurtainOpen, isInBattleScene, secretVideoOpen]);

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
      <div className="rounded-xl arena-panel-chaos border border-red-400/45 px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-sm text-red-100 flex items-center justify-between gap-2 flex-wrap shrink-0">
        <div className="flex items-center gap-1.5 sm:gap-2 font-bold">
          <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-400 shrink-0" />
          <span>
            Chaos in{' '}
            <span className="font-mono-num text-amber-300">
              {g.chaosCountdown} {g.chaosCountdown === 1 ? 'turn' : 'turns'}
            </span>
          </span>
          <span className="hidden sm:inline text-red-200/75 font-normal">
            · Every 4 turns · 6-card limit
          </span>
        </div>
        {lastEv && g.lastChaosEvent && (
          <div className="text-[10.5px] sm:text-xs text-red-100/90 truncate max-w-full">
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
      className={`relative text-slate-50 flex flex-col ${
        isInBattleScene ? 'h-[100dvh] overflow-hidden' : 'min-h-[100dvh] overflow-x-hidden'
      } ${isChaosArena ? 'chaos-arena-surface' : 'felt-surface'}${performanceMode ? ' perf-mode' : ''}`}
    >
      <ArenaBackground chaos={isChaosArena} ruleset={arenaTheme} performanceMode={performanceMode} />

      {/* Compact Single-Row Arena Top Bar (hidden on Menu screen so only the Menu window is shown) */}
      {screen !== 'start' && (
      <header
        className={`sticky top-0 z-30 shrink-0 min-h-11 sm:min-h-14 py-1 sm:py-1.5 pt-[max(0.25rem,env(safe-area-inset-top))] px-2.5 sm:px-6 border-b flex items-center justify-between gap-2 sm:gap-6 ${
          isChaosArena
            ? 'bg-[#17040a]/95 border-red-400/25'
            : 'bg-[#061812]/95 border-white/10'
        }`}
      >
        <span className="font-display text-lg sm:text-xl font-extrabold tracking-tight whitespace-nowrap shrink-0 text-white select-none">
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
              : screen === 'academy'
              ? `Card Academy · ${academySave.masteredCardIds.length}/${CARD_ACADEMY_COUNT} Mastered`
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
                    : 'text-violet-300'
                }`}
              >
                <span aria-hidden="true">·</span>
                {rid === 'chaos' ? (
                  <Flame className="w-3.5 h-3.5 text-red-400" />
                ) : rid === 'blitz' ? (
                  <Timer className="w-3.5 h-3.5 text-amber-300" />
                ) : (
                  <Zap className="w-3.5 h-3.5 text-violet-300" />
                )}
                <span>{meta.shortName}</span>
              </span>
            );
          })()}
        </div>

        {/* Unified Compact Top Controls (Settings + Desktop New Game) */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">

          <button
            type="button"
            onClick={() => {
              setShowChat(false);
              setShowSettings((s) => !s);
            }}
            aria-label="Open Settings"
            className={`btn-game-play min-w-[42px] min-h-[42px] px-2.5 sm:px-3 py-2 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
              showSettings
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-white/8 border-white/15 hover:bg-white/15 text-slate-100'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>Settings</span>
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
              className="inline-flex btn-game-cta min-h-[42px] px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0 items-center"
            >
              New Game
            </button>
          )}
        </div>
      </header>
      )}

      {/* Unified Settings Modal */}
      {showSettings && (
        <div
          onClick={() => setShowSettings(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Settings"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm max-h-[88dvh] overflow-y-auto overscroll-contain rounded-2xl border p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3.5 shadow-2xl animate-panel-in ${
              isChaosArena ? 'bg-[#1a050b] border-red-400/30' : 'bg-[#0d3528] border-white/20'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-white flex items-center gap-2">
                <Settings className="w-4 h-4 text-amber-300" />
                <span>Settings</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                aria-label="Close Settings"
                className="min-w-[42px] min-h-[42px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setSoundEnabled((s) => !s)}
                className="w-full min-h-[46px] px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/12 border border-white/15 flex items-center justify-between text-xs sm:text-sm font-bold"
              >
                <span className="inline-flex items-center gap-2 text-white">
                  {soundEnabled ? (
                    <Volume2 className="w-4 h-4 text-amber-300" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-slate-400" />
                  )}
                  <span>Sound Effects</span>
                </span>
                <span className={soundEnabled ? 'text-emerald-300' : 'text-slate-400'}>
                  {soundEnabled ? 'On' : 'Off'}
                </span>
              </button>

              <button
                type="button"
                onClick={toggleBgm}
                className="w-full min-h-[46px] px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/12 border border-white/15 flex items-center justify-between text-xs sm:text-sm font-bold"
              >
                <span className="inline-flex items-center gap-2 text-white">
                  <Music
                    className={`w-4 h-4 ${bgmEnabled ? 'text-emerald-300' : 'text-slate-400'}`}
                  />
                  <span>Background Music</span>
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
                className="w-full min-h-[46px] px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/12 border border-white/15 flex items-center justify-between text-xs sm:text-sm font-bold"
              >
                <span className="text-white">Voice Announcements</span>
                <span className={voiceEnabled ? 'text-emerald-300' : 'text-slate-400'}>
                  {voiceEnabled ? 'On' : 'Off'}
                </span>
              </button>

              <button
                type="button"
                onClick={togglePerformanceMode}
                className="w-full min-h-[46px] px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/12 border border-white/15 flex items-center justify-between gap-2 text-left text-xs sm:text-sm font-bold"
              >
                <span className="min-w-0">
                  <span className="inline-flex items-center gap-2 text-white">
                    <Zap
                      className={`w-4 h-4 shrink-0 ${performanceMode ? 'text-emerald-300' : 'text-amber-300'}`}
                    />
                    <span>{performanceMode ? 'Performance Mode' : 'Normal Mode'}</span>
                  </span>
                  <span className="block text-[11px] font-normal text-slate-300/85 mt-0.5">
                    {performanceMode
                      ? 'FX, blurs & backdrop motion reduced for speed'
                      : 'Full visual effects, blurs & animations'}
                  </span>
                </span>
                <span className={`shrink-0 ${performanceMode ? 'text-emerald-300' : 'text-amber-200'}`}>
                  {performanceMode ? 'Performance' : 'Normal'}
                </span>
              </button>

              <div className={`rounded-xl bg-white/8 border border-white/15 p-3 space-y-2 ${performanceMode ? 'opacity-55' : ''}`}>
                <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-bold text-white">
                  <span>Card Animation Speed</span>
                  {performanceMode && <span className="text-[10px] font-semibold text-emerald-300">Off in Performance</span>}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['normal', 'fast', 'off'] as FxSpeed[]).map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      disabled={performanceMode}
                      onClick={() => selectFxSpeed(spd)}
                      className={`min-h-[38px] rounded-lg text-xs font-bold border transition-all disabled:cursor-not-allowed ${
                        (performanceMode ? spd === 'off' : fxSpeed === spd)
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-black/30 text-slate-200 border-white/15 hover:bg-white/10'
                      }`}
                    >
                      {capitalize(spd)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-white/10 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowSettings(false);
                  setShowHowTo(true);
                }}
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 border border-white/15 inline-flex items-center justify-center gap-1.5"
              >
                <BookOpen className="w-4 h-4 text-amber-300" />
                <span>How to Play</span>
              </button>
              <PWAInstallButton variant="header" />
              {screen === 'game' && (
                <button
                  type="button"
                  onClick={() => {
                    setShowSettings(false);
                    clearPendingAI();
                    clearPendingResolve();
                    setGame(null);
                    setScreen('start');
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 inline-flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Exit to Main Menu</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Start Screen */}
      {screen === 'start' && (() => {
        const formatTitle =
          format === 'duel'
            ? 'Duel (1v1)'
            : format === 'multi'
            ? `Same-Device (${playerCount}P)`
            : format === 'lan'
            ? 'LAN / Wi-Fi'
            : 'Solo & Arcade';
        const formatSub =
          format === 'duel'
            ? '2 players · CPU or pass-and-play'
            : format === 'multi'
            ? '3–6 players on one screen'
            : format === 'lan'
            ? 'Play across phones & laptops'
            : 'Overflow Theorem · Card Academy · Series Sprint · Daily Zero';

        const multiCpuCount = seats.slice(0, playerCount).filter((s) => s.isCPU).length;
        const setupTitle =
          format === 'duel'
            ? duelMode === 'cpu'
              ? '1P vs Random CPU'
              : '2P Same Device'
            : `${playerCount} Players`;
        const setupSub =
          format === 'duel'
            ? `${duelMode === 'cpu' ? `${capitalize(cpuDiff)} · ` : ''}${
                duelMatchType === 'bo3' ? 'Best of 3' : 'Single Game'
              }`
            : multiCpuCount > 0
            ? `${multiCpuCount} CPU (${capitalize(cpuDiff)}) · ${playerCount - multiCpuCount} Human`
            : 'All Human · Pass-and-play';

        const activeRulesetMeta = RULESETS[ruleset];
        const showMatchSelectors = format !== 'lan' && format !== 'solo';

        return (
          <main className="relative z-10 flex-1 flex items-center justify-center px-3 sm:px-6 py-3 sm:py-6 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <section
              className={`w-full max-w-3xl rounded-2xl border p-4 sm:p-6 shadow-2xl animate-panel-in space-y-4 sm:space-y-5 ${
                isChaosArena ? 'arena-panel-chaos border-red-400/35' : 'arena-panel border-white/15'
              }`}
            >
              {/* Clean Header */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] sm:text-xs font-semibold text-amber-300 tracking-wide mb-0.5">
                    Clash of Formulas
                  </div>
                  <h1
                    onClick={() => handleZeroTextTap('hero')}
                    className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white select-none inline-block cursor-pointer"
                  >
                    | Zero |
                  </h1>
                  <p className="text-slate-300 text-xs sm:text-sm leading-relaxed mt-1 max-w-xl">
                    Steer your Target Number to exact{' '}
                    <strong
                      onClick={() => handleZeroTextTap('exact0')}
                      className="text-white select-none cursor-pointer"
                    >
                      0
                    </strong>{' '}
                    — reach 0 to stay safe;{' '}
                    <strong className="text-white">
                      last player to{' '}
                      <span
                        onClick={() => handleZeroTextTap('loses')}
                        className="select-none cursor-pointer"
                      >
                        zero
                      </span>{' '}
                      loses
                    </strong>
                    .
                  </p>
                </div>
              </div>

              {/* Compact Selector Buttons (Progressive Disclosure) */}
              <div className={`grid grid-cols-1 ${showMatchSelectors ? 'sm:grid-cols-3' : ''} gap-2.5`}>
                <button
                  type="button"
                  onClick={() => setStartModal('format')}
                  className="btn-game-choice min-h-[58px] text-left p-3 sm:p-3.5 rounded-xl bg-white/6 hover:bg-white/10 border border-white/15 flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-300/90">
                      Game Format
                    </span>
                    <span className="flex items-center gap-1.5 font-display font-bold text-sm sm:text-base text-white truncate mt-0.5">
                      {format === 'lan' && <Wifi className="w-4 h-4 text-amber-400 shrink-0" />}
                      {format === 'solo' && <Atom className="w-4 h-4 text-rose-400 shrink-0" />}
                      <span className="truncate">{formatTitle}</span>
                    </span>
                    <span className="block text-[11px] text-slate-300 truncate">{formatSub}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                {showMatchSelectors && (
                  <>
                    <button
                      type="button"
                      onClick={() => setStartModal('setup')}
                      className="btn-game-choice min-h-[58px] text-left p-3 sm:p-3.5 rounded-xl bg-white/6 hover:bg-white/10 border border-white/15 flex items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-300/90">
                          Match Setup
                        </span>
                        <span className="flex items-center gap-1.5 font-display font-bold text-sm sm:text-base text-white truncate mt-0.5">
                          <SlidersHorizontal className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          <span className="truncate">{setupTitle}</span>
                        </span>
                        <span className="block text-[11px] text-slate-300 truncate">{setupSub}</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setStartModal('ruleset')}
                      className={`btn-game-choice min-h-[58px] text-left p-3 sm:p-3.5 rounded-xl border flex items-center justify-between gap-2.5 ${
                        ruleset === 'chaos'
                          ? 'bg-red-500/15 border-red-400/50 hover:bg-red-500/20'
                          : ruleset === 'blitz'
                          ? 'bg-amber-500/15 border-amber-400/50 hover:bg-amber-500/20'
                          : ruleset === 'overdrive'
                          ? 'bg-violet-500/15 border-violet-400/50 hover:bg-violet-500/20'
                          : 'bg-white/6 border-white/15 hover:bg-white/10'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-300/90">
                          Ruleset
                        </span>
                        <span className="flex items-center gap-1.5 font-display font-bold text-sm sm:text-base text-white truncate mt-0.5">
                          {ruleset === 'chaos' && <Flame className="w-3.5 h-3.5 text-red-400 shrink-0" />}
                          {ruleset === 'blitz' && <Timer className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                          {ruleset === 'overdrive' && <Zap className="w-3.5 h-3.5 text-violet-300 shrink-0" />}
                          <span className="truncate">{activeRulesetMeta.shortName}</span>
                        </span>
                        <span className="block text-[11px] text-slate-300 truncate">
                          {activeRulesetMeta.badgeText}
                        </span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  </>
                )}
              </div>

              {/* LAN / Wi-Fi Mode Panel (shown when LAN format is active) */}
              {format === 'lan' && (
                <div className="space-y-3">
                  {lanPreview && (
                    <div className="rounded-xl bg-emerald-950/60 border border-emerald-400/45 px-4 py-2.5 text-xs text-emerald-100">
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

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl bg-white/5 border border-white/15 p-3.5 space-y-2.5">
                      <div>
                        <h2 className="font-display font-bold text-sm sm:text-base text-white">Host a Room</h2>
                        <p className="text-xs text-slate-300">Create a room code to play on Wi-Fi.</p>
                      </div>
                      <input
                        type="text"
                        value={lanHostName}
                        onChange={(e) => setLanHostName(e.target.value)}
                        maxLength={20}
                        placeholder="Your Name"
                        aria-label="Host Name"
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-black/35 border border-white/15 text-base sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
                      />
                      <button
                        type="button"
                        disabled={lanBusy}
                        onClick={() => void createLanRoom()}
                        className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 text-slate-950 font-bold text-sm transition-all"
                      >
                        {lanBusy ? 'Creating…' : 'Create LAN Room'}
                      </button>
                    </div>

                    <div className="rounded-xl bg-white/5 border border-white/15 p-3.5 space-y-2.5">
                      <div>
                        <h2 className="font-display font-bold text-sm sm:text-base text-white">Join a Room</h2>
                        <p className="text-xs text-slate-300">Enter the 4-character Room Code.</p>
                      </div>
                      <div className="grid grid-cols-[1fr_96px] gap-2">
                        <input
                          type="text"
                          value={lanJoinName}
                          onChange={(e) => setLanJoinName(e.target.value)}
                          maxLength={20}
                          placeholder="Your Name"
                          aria-label="Join Name"
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-black/35 border border-white/15 text-base sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
                        />
                        <input
                          type="text"
                          value={lanJoinCode}
                          onChange={(e) => setLanJoinCode(e.target.value.toUpperCase())}
                          maxLength={6}
                          placeholder="K7M2"
                          aria-label="Room Code"
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-black/35 border border-white/15 text-base sm:text-sm font-mono-num uppercase text-amber-200 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={lanBusy}
                        onClick={() => void joinLanRoom()}
                        className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 active:scale-[0.98] disabled:opacity-50 text-white font-bold text-sm transition-all"
                      >
                        {lanBusy ? 'Joining…' : 'Join Room'}
                      </button>
                    </div>
                  </div>
                  <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 px-3.5 py-2.5 text-[11px] sm:text-xs text-amber-100/90 leading-relaxed flex items-start gap-2">
                    <Users className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-amber-200">Online Server Notice (Runs on free web server):</strong>{' '}
                      Hosted on a 512 MB RAM / 0.1 CPU tier — supports{' '}
                      <strong className="text-white">~60–150 active online players</strong> smoothly (~15–30 rooms,
                      max 6 players per room). Solo &amp; Same-Device modes run locally with no limit.
                    </span>
                  </div>
                </div>
              )}

              {/* Solo & Arcade Mode Panel (shown when Solo format is active) */}
              {format === 'solo' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setScreen('reflux')}
                    className="btn-game-choice min-h-[84px] text-left p-3.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-400/50 flex flex-col justify-between gap-1.5 shadow-[0_6px_18px_rgba(244,63,94,0.18)]"
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="inline-flex items-center gap-1.5 font-display font-bold text-sm sm:text-base text-white">
                        <Atom className="w-4 h-4 text-rose-300 shrink-0" />
                        <span>Overflow Theorem</span>
                      </span>
                      <span className="font-mono-num text-[11px] font-bold text-rose-200">
                        R{refluxSave.level}
                      </span>
                    </div>
                    <span className="text-[11px] text-rose-100/85 leading-snug">
                      Permute formula terms to overload math rivals.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setScreen('academy')}
                    className="btn-game-choice min-h-[84px] text-left p-3.5 rounded-xl bg-sky-600/20 hover:bg-sky-600/30 border border-sky-400/50 flex flex-col justify-between gap-1.5 shadow-[0_6px_18px_rgba(56,189,248,0.16)]"
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="inline-flex items-center gap-1.5 font-display font-bold text-sm sm:text-base text-white">
                        <BookOpen className="w-4 h-4 text-sky-300 shrink-0" />
                        <span>Card Academy</span>
                      </span>
                      <span className="font-mono-num text-[11px] font-bold text-sky-200">
                        {academySave.masteredCardIds.length}/{CARD_ACADEMY_COUNT}
                      </span>
                    </div>
                    <span className="text-[11px] text-sky-100/85 leading-snug">
                      Master cards, equations, interactions &amp; fun facts via quizzes &amp; flash cards.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setScreen('rush')}
                    className="btn-game-choice min-h-[84px] text-left p-3.5 rounded-xl bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-400/50 flex flex-col justify-between gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="inline-flex items-center gap-1.5 font-display font-bold text-sm sm:text-base text-white">
                        <Clock className="w-4 h-4 text-cyan-300 shrink-0" />
                        <span>Series Sprint</span>
                      </span>
                      {rushBest && rushBest.bestScore > 0 && (
                        <span className="font-mono-num text-[11px] font-bold text-cyan-200">
                          Best {rushBest.bestScore}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-cyan-100/85 leading-snug">
                      Clear escalating targets in a 60s timed sprint.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setScreen('daily')}
                    className="btn-game-choice min-h-[84px] text-left p-3.5 rounded-xl bg-emerald-700/25 hover:bg-emerald-700/35 border border-emerald-400/50 flex flex-col justify-between gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="inline-flex items-center gap-1.5 font-display font-bold text-sm sm:text-base text-white">
                        <Calendar className="w-4 h-4 text-emerald-300 shrink-0" />
                        <span>Daily Zero</span>
                      </span>
                      {dailyBest !== null && (
                        <span className="font-mono-num text-[11px] font-bold text-emerald-200">
                          {dailyBest} cards
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-emerald-100/85 leading-snug">
                      Solve today&apos;s seeded puzzle in fewest cards.
                    </span>
                  </button>
                </div>
              )}

              {/* Primary Start Match CTA */}
              {showMatchSelectors && (
                <button
                  type="button"
                  onClick={startNewGame}
                  className={`btn-game-cta w-full min-h-[52px] px-7 py-3 rounded-xl font-display font-extrabold text-base sm:text-lg ${
                    ruleset === 'chaos'
                      ? 'bg-red-500 hover:bg-red-400 text-white shadow-[0_8px_24px_rgba(239,68,68,0.38)]'
                      : ruleset === 'overdrive'
                      ? 'bg-violet-500 hover:bg-violet-400 text-white shadow-[0_8px_24px_rgba(167,139,250,0.32)]'
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-[0_8px_24px_rgba(245,158,11,0.3)]'
                  }`}
                >
                  {ruleset === 'standard' ? 'Start Match' : `Start ${RULESETS[ruleset].shortName} Match`}
                </button>
              )}

              {/* Quiet Utility Footer + Bottom-Right Settings */}
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowHowTo(true)}
                  className="btn-game-play min-h-[40px] px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/12 font-semibold text-xs text-slate-200 whitespace-nowrap"
                >
                  How to Play
                </button>
                <PWAInstallButton variant="start" />
                <a
                  href="/absolute-zero.html"
                  download="absolute-zero.html"
                  title="Standalone 43-card Duel & Same-Device offline HTML (max 6 active cards)"
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/12 font-semibold text-xs text-slate-300 inline-flex items-center whitespace-nowrap"
                >
                  Offline Standalone HTML
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setShowSettings(false);
                    setShowChat(true);
                  }}
                  aria-label="Open Rules Tutor"
                  className="btn-game-play min-h-[40px] px-3.5 py-2 rounded-xl bg-amber-500/18 hover:bg-amber-500/28 border border-amber-400/45 font-semibold text-xs text-amber-200 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <MessageCircleQuestion className="w-3.5 h-3.5 shrink-0" />
                  <span>Rules Tutor</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowChat(false);
                    setShowSettings((s) => !s);
                  }}
                  aria-label="Open Settings"
                  className={`sm:ml-auto btn-game-play min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    showSettings
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-white/8 border-white/15 hover:bg-white/15 text-slate-100'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5 shrink-0" />
                  <span>Settings</span>
                </button>
              </div>
            </section>
          </main>
        );
      })()}

      {/* Start Screen Focused Picker Modals */}
      {screen === 'start' && startModal === 'format' && (
        <div
          onClick={() => setStartModal(null)}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[88dvh] overflow-y-auto overscroll-contain rounded-2xl bg-[#0d3528] border border-white/20 p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3 shadow-2xl animate-panel-in"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-white">Choose Game Format</h2>
              <button
                type="button"
                onClick={() => setStartModal(null)}
                aria-label="Close"
                className="min-w-[40px] min-h-[40px] rounded-xl bg-white/8 hover:bg-white/15 flex items-center justify-center text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setFormat('duel');
                  setStartModal(null);
                }}
                className={`btn-game-choice w-full min-h-[58px] text-left p-3.5 rounded-xl border ${
                  format === 'duel'
                    ? 'bg-amber-500/20 border-amber-400 text-white'
                    : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                }`}
              >
                <span className="block font-display font-bold text-base mb-0.5">Duel Mode (1v1)</span>
                <span className="block text-xs text-slate-300">
                  2 players vs randomized CPU rival or pass-and-play on one device.
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormat('multi');
                  setStartModal(null);
                }}
                className={`btn-game-choice w-full min-h-[58px] text-left p-3.5 rounded-xl border ${
                  format === 'multi'
                    ? 'bg-amber-500/20 border-amber-400 text-white'
                    : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                }`}
              >
                <span className="block font-display font-bold text-base mb-0.5">Same-Device (3–6)</span>
                <span className="block text-xs text-slate-300">
                  Pass-and-play or CPU bots on one shared screen.
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormat('lan');
                  setStartModal(null);
                }}
                className={`btn-game-choice w-full min-h-[58px] text-left p-3.5 rounded-xl border ${
                  format === 'lan'
                    ? 'bg-amber-500/20 border-amber-400 text-white'
                    : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-1.5 font-display font-bold text-base mb-0.5">
                  <Wifi className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>LAN / Wi-Fi (2–6)</span>
                </span>
                <span className="block text-xs text-slate-300">
                  Play across phones &amp; laptops using one room code.
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormat('solo');
                  setStartModal(null);
                }}
                className={`btn-game-choice w-full min-h-[58px] text-left p-3.5 rounded-xl border ${
                  format === 'solo'
                    ? 'bg-amber-500/20 border-amber-400 text-white'
                    : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-1.5 font-display font-bold text-base mb-0.5">
                  <Atom className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>Solo &amp; Arcade (1P)</span>
                </span>
                <span className="block text-xs text-slate-300">
                  Overflow Theorem, Card Academy, Series Sprint &amp; Daily Zero.
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {screen === 'start' && startModal === 'setup' && (
        <div
          onClick={() => setStartModal(null)}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[88dvh] overflow-y-auto overscroll-contain rounded-2xl bg-[#0d3528] border border-white/20 p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl animate-panel-in"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-white">
                {format === 'duel' ? 'Duel Setup' : 'Same-Device Setup'}
              </h2>
              <button
                type="button"
                onClick={() => setStartModal(null)}
                aria-label="Close"
                className="min-w-[40px] min-h-[40px] rounded-xl bg-white/8 hover:bg-white/15 flex items-center justify-center text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {format === 'duel' && (
              <div className="space-y-3.5">
                <div>
                  <span className="block text-xs font-semibold text-slate-300 mb-1.5">Opponent</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDuelMode('cpu')}
                      className={`btn-game-choice min-h-[54px] text-left p-3 rounded-xl border ${
                        duelMode === 'cpu'
                          ? 'bg-amber-500/20 border-amber-400 text-white'
                          : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <span className="block font-bold text-sm mb-0.5">1P vs Computer</span>
                      <span className="block text-[11px] text-slate-300">Randomized CPU rival</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDuelMode('pvp')}
                      className={`btn-game-choice min-h-[54px] text-left p-3 rounded-xl border ${
                        duelMode === 'pvp'
                          ? 'bg-amber-500/20 border-amber-400 text-white'
                          : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <span className="block font-bold text-sm mb-0.5">2P Same Device</span>
                      <span className="block text-[11px] text-slate-300">Pass-and-play</span>
                    </button>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-300 mb-1.5">Match Length</span>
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
                        className={`btn-game-choice min-h-[44px] px-3 py-2 rounded-xl text-sm font-bold border ${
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
                  <div>
                    <span className="block text-xs font-semibold text-slate-300 mb-1.5">CPU Difficulty</span>
                    <div className="grid grid-cols-3 gap-2">
                      {(['easy', 'normal', 'hard'] as const).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setCpuDiff(lvl)}
                          className={`btn-game-choice min-h-[44px] px-3 py-2 rounded-xl text-sm font-bold border ${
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

            {format === 'multi' && (
              <div className="space-y-3.5">
                <div>
                  <span className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Number of Players (3–6) · {playerCount - 1} card sets
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {[3, 4, 5, 6].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setPlayerCount(n)}
                        className={`min-h-[44px] px-2 py-2 rounded-xl text-sm font-bold border transition-all active:scale-[0.98] ${
                          playerCount === n
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        {n}P
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Player Seats (tap seat to toggle Human / COM)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {seats.slice(0, playerCount).map((seat, idx) => {
                      const cpuChar = seat.isCPU ? getMultiCpuCharacter(idx) : null;
                      return (
                        <button
                          key={seat.name}
                          type="button"
                          onClick={() => toggleSeatType(idx)}
                          className="min-h-[50px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-left active:scale-[0.98] transition-all"
                        >
                          <div className="flex items-center gap-2 min-w-0">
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
                    <span className="block text-xs font-semibold text-slate-300 mb-1.5">CPU Difficulty</span>
                    <div className="grid grid-cols-3 gap-2">
                      {(['easy', 'normal', 'hard'] as const).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setCpuDiff(lvl)}
                          className={`min-h-[44px] px-3 py-2 rounded-xl text-sm font-bold border transition-all active:scale-[0.98] ${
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

            <button
              type="button"
              onClick={() => setStartModal(null)}
              className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {screen === 'start' && startModal === 'ruleset' && (
        <div
          onClick={() => setStartModal(null)}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[88dvh] overflow-y-auto overscroll-contain rounded-2xl bg-[#0d3528] border border-white/20 p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3.5 shadow-2xl animate-panel-in"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-white">Choose Ruleset</h2>
              <button
                type="button"
                onClick={() => setStartModal(null)}
                aria-label="Close"
                className="min-w-[40px] min-h-[40px] rounded-xl bg-white/8 hover:bg-white/15 flex items-center justify-center text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {RULESET_LIST.map((mode) => {
                const selected = ruleset === mode.id;
                const activeClasses =
                  mode.id === 'chaos'
                    ? 'bg-red-500/20 border-red-400 text-white shadow-[0_0_24px_rgba(239,68,68,0.24)]'
                    : mode.id === 'blitz'
                    ? 'bg-amber-500/20 border-amber-400 text-white shadow-[0_0_20px_rgba(245,158,11,0.2)]'
                    : mode.id === 'overdrive'
                    ? 'bg-violet-500/20 border-violet-400 text-white shadow-[0_0_20px_rgba(167,139,250,0.2)]'
                    : 'bg-amber-500/15 border-amber-400 text-white';

                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => {
                      setRuleset(mode.id);
                      setStartModal(null);
                    }}
                    className={`btn-game-choice min-h-[68px] text-left p-3.5 rounded-xl border ${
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
        </div>
      )}

      {/* ==================== DAILY ZERO PUZZLE ==================== */}
      {screen === 'daily' && (
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center p-8 text-sm font-semibold text-slate-300">
              Loading Daily Zero…
            </div>
          }
        >
          <DailyZeroView
            soundEnabled={soundEnabled}
            voiceEnabled={voiceEnabled}
            fxSpeed={effectiveFxSpeed}
            onBack={() => setScreen('start')}
            onBestUpdated={(_dateKey, bestUsed) => setDailyBest(bestUsed)}
          />
        </Suspense>
      )}

      {/* ==================== ZERO RUSH SOLO SURVIVAL ==================== */}
      {screen === 'rush' && (
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center p-8 text-sm font-semibold text-slate-300">
              Loading Series Sprint…
            </div>
          }
        >
          <ZeroRushView
            soundEnabled={soundEnabled}
            voiceEnabled={voiceEnabled}
            fxSpeed={effectiveFxSpeed}
            onBack={() => setScreen('start')}
            onBestUpdated={(nextBest) => setRushBest(nextBest)}
          />
        </Suspense>
      )}

      {/* ==================== OVERFLOW THEOREM ==================== */}
      {screen === 'reflux' && (
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center p-8 text-sm font-semibold text-slate-300">
              Loading Overflow Theorem…
            </div>
          }
        >
          <RefluxRouletteView
            soundEnabled={soundEnabled}
            voiceEnabled={voiceEnabled}
            fxSpeed={effectiveFxSpeed}
            onBack={() => setScreen('start')}
            onSaveUpdated={(nextSave) => setRefluxSave(nextSave)}
          />
        </Suspense>
      )}

      {/* ==================== CARD ACADEMY (SOLO LEARNING MODE) ==================== */}
      {screen === 'academy' && (
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center p-8 text-sm font-semibold text-slate-300">
              Loading Card Academy…
            </div>
          }
        >
          <CardAcademyView
            soundEnabled={soundEnabled}
            onBack={() => setScreen('start')}
            onSaveUpdated={(nextSave) => setAcademySave(nextSave)}
          />
        </Suspense>
      )}

      {/* ==================== LAN / WI-FI LOBBY & TABLE ==================== */}
      {screen === 'lan' && lanRoom && (
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center p-8 text-sm font-semibold text-slate-300">
              Loading LAN Table…
            </div>
          }
        >
          <LanTable
            room={lanRoom}
            wsConnected={wsConnected}
            soundEnabled={soundEnabled}
            voiceEnabled={voiceEnabled}
            fxSpeed={effectiveFxSpeed}
            toast={lanToast}
            selectedCardUid={lanSelectedCardUid}
            selectedTargetIdx={lanSelectedTargetIdx}
            onSelectCard={setLanSelectedCardUid}
            onSelectTarget={setLanSelectedTargetIdx}
            onSend={sendLanMessage}
            onLeave={leaveLanRoom}
            onCardClickTone={() => triggerTone(520, 0.06, 'triangle', 0.05)}
          />
        </Suspense>
      )}

      {/* ==================== DUEL MODE TABLE ==================== */}
      {screen === 'game' && game && game.format === 'duel' && topPlayer && bottomPlayer && activePlayer && duelTargetPlayer && (
        <main className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain w-full max-w-[1180px] mx-auto px-2 sm:px-6 py-1.5 sm:py-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex flex-col justify-start gap-1.5 sm:gap-2.5">
          {renderChaosBanner(game)}
          {game.series.enabled && (
            <div className="rounded-xl arena-panel border border-white/15 px-3 py-1.5 sm:py-2 flex items-center justify-between gap-2 flex-wrap text-xs sm:text-sm shrink-0">
              <div className="font-display font-bold text-amber-300">
                {game.series.gameNumber > 3
                  ? `Bo3 · Deciding #${game.series.gameNumber}`
                  : `Bo3 · G${game.series.gameNumber}/3`}
              </div>
              <div className="flex items-center gap-2.5 font-mono-num font-bold text-white">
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
            <div className="rounded-xl bg-amber-500/20 border border-amber-400/70 px-3 py-1.5 sm:py-2 text-[11px] sm:text-sm font-bold text-amber-100 flex items-center justify-between gap-2 flex-wrap shrink-0">
              <span>
                Last chance! {activePlayer.name} gets 1 final turn to hit 0 for a draw.
              </span>
              <span className="text-[11px] font-semibold text-amber-300">∅ block ignored</span>
            </div>
          )}

          {/* Opponent Arena Strip (Tap to target opponent) */}
          <section
            onClick={() => {
              if (canInteract) setDuelTargetSide('opp');
            }}
            className={`relative rounded-2xl border p-2 sm:p-3.5 flex flex-col gap-1.5 sm:gap-2 transition-all duration-200 shrink-0 ${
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
              className={`flex flex-col gap-1.5 sm:gap-2.5 transition-opacity duration-150 ${
                activeFx && isPlayerAffectedByEvent(activeFx, topIdx, topPlayer.finished)
                  ? 'opacity-0 pointer-events-none select-none'
                  : 'opacity-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                  {topPlayer.isCPU && (
                    <CharacterAvatar
                      characterId={getDuelCpuCharacter(game.cpuDiff, game.cpuCharId).id}
                      size="md"
                      mood={game.turnIdx === topIdx ? 'acting' : 'idle'}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                      <span className="font-display font-bold text-sm sm:text-lg text-white truncate">
                        {topPlayer.name}
                      </span>
                      <span className="text-[11px] sm:text-xs font-semibold text-amber-300">
                        {game.isResolvingTurn && game.turnIdx === topIdx
                          ? 'Resolving…'
                          : game.turnIdx === topIdx
                          ? 'Thinking…'
                          : `${topPlayer.hand.length} cards`}
                      </span>
                      {canInteract && game.selectedCardUid !== null && duelTargetSide === 'opp' && (
                        <span className="text-[11px] font-bold text-rose-300">· Targeted</span>
                      )}
                    </div>
                    <div className={`text-[11px] sm:text-xs mt-0.5 truncate ${getStatusTextClass(topPlayer)}`}>
                      {topPlayer.isCPU
                        ? `${getDuelCpuCharacter(game.cpuDiff, game.cpuCharId).title} · ${formatStatusTags(topPlayer)}`
                        : formatStatusTags(topPlayer)}
                    </div>
                  </div>
                </div>
                <div className="flex items-baseline gap-1.5 sm:gap-2 bg-black/40 border border-white/15 rounded-xl px-2.5 sm:px-4 py-1 sm:py-2 shrink-0">
                  <span className="hidden sm:inline text-xs font-semibold text-slate-300">Target</span>
                  <span className="font-display font-extrabold text-xl sm:text-3xl text-white font-mono-num">
                    {formatValue(topPlayer.value)}
                  </span>
                  {formatApprox(topPlayer.value) && (
                    <span className="font-mono-num text-[10px] sm:text-[11px] text-slate-300">{formatApprox(topPlayer.value)}</span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-1 sm:gap-1.5">
                {topPlayer.hand.map((c) => (
                  <div
                    key={c.uid}
                    aria-hidden="true"
                    className="w-6 h-8 sm:w-8 sm:h-11 rounded-md sm:rounded-lg border border-white/20 bg-slate-900/90 flex items-center justify-center font-display text-[10px] sm:text-xs text-amber-400/70"
                  >
                    ∑
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Compact Center Piles & Move Log */}
          <section className="rounded-2xl bg-black/30 border border-white/12 p-1.5 sm:p-2.5 grid grid-cols-[auto_auto_1fr] gap-2 sm:gap-3 items-center shrink-0">
            <div className="flex flex-col items-center gap-0.5 sm:gap-1">
              <span className="text-[9px] sm:text-[11px] font-semibold text-slate-300">Deck</span>
              <div className="w-[42px] h-[56px] sm:w-[54px] sm:h-[72px] rounded-xl bg-slate-900 border-2 border-amber-400/45 flex flex-col items-center justify-center shadow-[2px_2px_0_#091410,4px_4px_0_rgba(255,255,255,0.12)]">
                <span className="font-mono-num text-sm sm:text-xl font-extrabold text-amber-400 leading-none">
                  {game.drawPile.length}
                </span>
                <span className="text-[8px] sm:text-[10px] text-slate-300 mt-0.5">cards</span>
              </div>
            </div>

            <div className="flex flex-col items-center gap-0.5 sm:gap-1">
              <span className="text-[9px] sm:text-[11px] font-semibold text-slate-300">Discard</span>
              <div className="w-[42px] h-[56px] sm:w-[54px] sm:h-[72px] rounded-xl border border-dashed border-white/25 bg-white/5 flex items-center justify-center overflow-hidden">
                {game.discardPile.length === 0 ? (
                  <span className="text-[9px] sm:text-xs text-slate-400">Empty</span>
                ) : (
                  renderCard(game.discardPile[game.discardPile.length - 1], false, false, true)
                )}
              </div>
            </div>

            <div className="min-w-0 flex flex-col gap-1">
              <div className="text-[11px] sm:text-sm text-slate-100 leading-snug line-clamp-2 sm:line-clamp-3">{game.lastLog}</div>
              {game.toast && (
                <div className="px-2.5 py-1 rounded-lg text-[11px] sm:text-sm font-semibold bg-red-500/20 border border-red-400/55 text-red-100">
                  {game.toast}
                </div>
              )}
            </div>
          </section>

          {/* Active Player HUD + Thumb Command Dock */}
          <section
            className={`relative rounded-2xl border p-2 sm:p-3.5 flex flex-col gap-1.5 sm:gap-2.5 transition-all duration-200 shrink-0 ${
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
              className={`flex flex-col gap-1.5 sm:gap-3 transition-opacity duration-150 ${
                activeFx && isPlayerAffectedByEvent(activeFx, bottomIdx, bottomPlayer.finished)
                  ? 'opacity-0 pointer-events-none select-none'
                  : 'opacity-100'
              }`}
            >
              <div
                onClick={() => {
                  if (canInteract) setDuelTargetSide('self');
                }}
                className="flex items-center justify-between gap-2.5 sm:gap-3 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                    <span className="font-display font-bold text-sm sm:text-lg text-white truncate">
                      {bottomPlayer.name}
                    </span>
                    <span className="text-[11px] sm:text-xs font-bold text-amber-300">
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
                        className={`font-mono-num text-[11px] sm:text-xs font-extrabold inline-flex items-center gap-1 ${
                          turnSecLeft <= 5 ? 'text-rose-300 animate-pulse' : 'text-amber-200'
                        }`}
                      >
                        <Timer className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                        <span>{turnSecLeft}s</span>
                      </span>
                    )}
                  </div>
                  <div className={`text-[11px] sm:text-xs mt-0.5 truncate ${getStatusTextClass(bottomPlayer)}`}>
                    {formatStatusTags(bottomPlayer)}
                  </div>
                </div>
                <div className="flex items-baseline gap-1.5 sm:gap-2 bg-black/40 border border-white/15 rounded-xl px-2.5 sm:px-4 py-1 sm:py-2 shrink-0">
                  <span className="hidden sm:inline text-xs font-semibold text-slate-300">Your Target</span>
                  <span className="font-display font-extrabold text-xl sm:text-3xl text-white font-mono-num">
                    {formatValue(bottomPlayer.value)}
                  </span>
                  {formatApprox(bottomPlayer.value) && (
                    <span className="font-mono-num text-[10px] sm:text-[11px] text-slate-300">{formatApprox(bottomPlayer.value)}</span>
                  )}
                </div>
              </div>

              <div className={`items-center justify-between gap-2 text-[11px] text-slate-300/90 px-0.5 ${canInteract && game.selectedCardUid !== null ? 'hidden sm:flex' : 'flex'}`}>
                <span>
                  {canInteract
                    ? game.selectedCardUid !== null
                      ? 'Pick Self or Opponent below, then choose an action'
                      : 'Tap any card to play or discard'
                    : 'Waiting for opponent move…'}
                </span>
              </div>

              {/* All Hand Cards Visible at Once on Mobile / Wrap on Tablet & Desktop */}
              <div className={`${getHandGridClass(bottomPlayer.hand.length)} pt-1.5 sm:pt-2.5 pb-0.5`}>
                {game.awaitingHandoff
                  ? bottomPlayer.hand.map((c) => (
                      <div
                        key={c.uid}
                        aria-hidden="true"
                        className="w-full min-w-0 sm:w-[92px] md:w-[98px] lg:w-[106px] h-[82px] sm:h-[120px] md:h-[126px] lg:h-[132px] rounded-xl border border-white/20 bg-slate-900 flex items-center justify-center font-display text-2xl text-amber-400/60"
                      >
                        ∑
                      </div>
                    ))
                  : bottomPlayer.hand.map((c) =>
                      renderCard(
                        c,
                        canInteract,
                        c.uid === game.selectedCardUid,
                        false,
                        true,
                        bottomPlayer.hand.length >= 4 && bottomPlayer.hand.length !== 6
                      )
                    )}
              </div>

              {/* Thumb Action & Target Command Bar */}
              {canInteract && game.selectedCardUid !== null && (
                <div className="rounded-xl bg-black/40 border border-white/15 p-2 sm:p-3 space-y-1.5 sm:space-y-2.5 animate-panel-in">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-amber-300">
                      1. Choose Target · 2. Play Card
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setGame((prev) => (prev ? { ...prev, selectedCardUid: null, toast: null } : prev))
                      }
                      className="min-h-[36px] sm:min-h-[44px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/10 inline-flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Clear</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      onClick={() => setDuelTargetSide('self')}
                      className={`btn-game-choice min-h-[40px] sm:min-h-[46px] px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold border inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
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
                      className={`btn-game-choice min-h-[40px] sm:min-h-[46px] px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold border inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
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

              <div className="flex items-center justify-between gap-2 flex-wrap pt-1.5 sm:pt-2 border-t border-white/10">
                <button
                  type="button"
                  disabled={!canInteract || game.selectedCardUid === null}
                  onClick={() => {
                    if (game.selectedCardUid !== null) executeDiscardPass(game.selectedCardUid);
                  }}
                  className="btn-game-play min-h-[40px] sm:min-h-[44px] px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 border border-white/15 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Discard Selected &amp; Pass
                </button>

                {game.duelMode === 'pvp' && (
                  <label className="min-h-[40px] sm:min-h-[44px] inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer px-1">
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
        <main className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain w-full max-w-[1180px] mx-auto px-2 sm:px-6 py-1.5 sm:py-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex flex-col justify-start gap-1.5 sm:gap-2.5">
          {renderChaosBanner(game)}
          {/* Compact Player Targets Arena (2 cols for <=4P, 3 cols for 5-6P on mobile; 3 cols on tablet & desktop) */}
          <section className="flex flex-col gap-1 sm:gap-1.5 shrink-0">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-300">
              Players&apos; Targets{' '}
              {canInteract && game.selectedCardUid !== null
                ? '— Tap seat to target'
                : '— Reach 0 to stay safe'}
            </span>
            <div className={`grid ${game.players.length >= 5 ? 'grid-cols-3' : 'grid-cols-2'} md:grid-cols-3 gap-1.5 sm:gap-3`}>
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
                    className={`relative min-h-[54px] sm:min-h-[68px] text-left rounded-xl sm:rounded-2xl p-1.5 sm:p-2.5 border transition-all duration-200 active:scale-[0.98] ${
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
                      className={`flex flex-col gap-0.5 sm:gap-1.5 transition-opacity duration-150 ${
                        isImpacted ? 'opacity-0 pointer-events-none select-none' : 'opacity-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1 sm:gap-2 min-w-0">
                          {p.isCPU && (
                            <CharacterAvatar
                              characterId={getMultiCpuCharacter(p.idx, p.name).id}
                              size="sm"
                              mood={isTurn ? 'acting' : 'idle'}
                            />
                          )}
                          <span className="font-display font-bold text-[11px] sm:text-sm text-white truncate">
                            {p.name}
                          </span>
                        </div>
                        <span
                          className={`text-[9.5px] sm:text-xs font-semibold shrink-0 ${
                            p.finished ? 'text-emerald-300' : 'text-amber-300'
                          }`}
                        >
                          {p.finished
                            ? `#${p.finishOrder}`
                            : isTurn
                            ? game.isResolvingTurn
                              ? '…'
                              : p.isCPU
                              ? 'Thinking'
                              : game.playsRemaining > 1
                              ? `2×(${game.playsRemaining})`
                              : 'Turn'
                            : `${p.hand.length}c`}
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between gap-1 bg-black/35 border border-white/10 rounded-lg sm:rounded-xl px-2 sm:px-3 py-0.5 sm:py-1.5">
                        <span className="font-display font-extrabold text-base sm:text-2xl text-white font-mono-num">
                          {formatValue(p.value)}
                        </span>
                        {approx && <span className="font-mono-num text-[9px] sm:text-[11px] text-slate-300">{approx}</span>}
                      </div>

                      <div className="flex items-center justify-between gap-1 text-[9.5px] sm:text-[11px] text-slate-300">
                        <span className={`truncate ${!p.finished ? getStatusTextClass(p) : ''}`}>
                          {p.finished ? 'Zeroed' : formatStatusTags(p)}
                        </span>
                        {!p.finished && canInteract && game.selectedCardUid !== null && isSelectedTarget && (
                          <span className="font-bold text-emerald-300 shrink-0">Target</span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Compact Center Piles & Move Log */}
          <section className="rounded-2xl bg-black/30 border border-white/12 p-1.5 sm:p-2.5 grid grid-cols-[auto_auto_1fr] gap-2 sm:gap-3 items-center shrink-0">
            <div className="flex flex-col items-center gap-0.5 sm:gap-1">
              <span className="text-[9px] sm:text-[11px] font-semibold text-slate-300">Deck</span>
              <div className="w-[42px] h-[56px] sm:w-[54px] sm:h-[72px] rounded-xl bg-slate-900 border-2 border-amber-400/45 flex flex-col items-center justify-center shadow-[2px_2px_0_#091410,4px_4px_0_rgba(255,255,255,0.12)]">
                <span className="font-mono-num text-sm sm:text-xl font-extrabold text-amber-400 leading-none">
                  {game.drawPile.length}
                </span>
                <span className="text-[8px] sm:text-[10px] text-slate-300 mt-0.5">cards</span>
              </div>
            </div>

            <div className="flex flex-col items-center gap-0.5 sm:gap-1">
              <span className="text-[9px] sm:text-[11px] font-semibold text-slate-300">Discard</span>
              <div className="w-[42px] h-[56px] sm:w-[54px] sm:h-[72px] rounded-xl border border-dashed border-white/25 bg-white/5 flex items-center justify-center overflow-hidden">
                {game.discardPile.length === 0 ? (
                  <span className="text-[9px] sm:text-xs text-slate-400">Empty</span>
                ) : (
                  renderCard(game.discardPile[game.discardPile.length - 1], false, false, true)
                )}
              </div>
            </div>

            <div className="min-w-0 flex flex-col gap-1">
              <div className="text-[11px] sm:text-sm text-slate-100 leading-snug line-clamp-2 sm:line-clamp-3">{game.lastLog}</div>
              {game.toast && (
                <div className="px-2.5 py-1 rounded-lg text-[11px] sm:text-sm font-semibold bg-red-500/20 border border-red-400/55 text-red-100">
                  {game.toast}
                </div>
              )}
            </div>
          </section>

          {/* Active Player's Hand + Thumb Target & Action Dock */}
          <section
            className={`rounded-2xl border p-2 sm:p-3.5 flex flex-col gap-1.5 sm:gap-2.5 shrink-0 ${
              game.turnIdx === bottomIdx ? 'arena-panel border-amber-400/75 ring-1 ring-amber-400/30' : 'arena-panel border-white/15'
            }`}
          >
            <div className="flex items-center justify-between gap-2.5 sm:gap-3">
              <div className="min-w-0 flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <span className="font-display font-bold text-sm sm:text-lg text-white truncate">
                  {bottomPlayer.name}&apos;s Hand
                </span>
                <span className="text-[11px] sm:text-xs font-bold text-amber-300">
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
                    className={`font-mono-num text-[11px] sm:text-xs font-extrabold inline-flex items-center gap-1 ${
                      turnSecLeft <= 5 ? 'text-rose-300 animate-pulse' : 'text-amber-200'
                    }`}
                  >
                    <Timer className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    <span>{turnSecLeft}s</span>
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-300 shrink-0">
                Target: <strong className="font-mono-num text-white">{formatValue(bottomPlayer.value)}</strong>
              </div>
            </div>

            <div className={`items-center justify-between gap-2 text-[11px] text-slate-300/90 px-0.5 ${canInteract && game.selectedCardUid !== null ? 'hidden sm:flex' : 'flex'}`}>
              <span>
                {canInteract
                  ? game.selectedCardUid !== null
                    ? 'Pick a target below or tap a seat above, then play'
                    : 'Tap any card to play or discard'
                  : `Waiting for ${activePlayer.name}…`}
              </span>
            </div>

            <div className={`${getHandGridClass(bottomPlayer.hand.length)} pt-1.5 sm:pt-2.5 pb-0.5`}>
              {game.awaitingHandoff || (hasMultipleHumans && !skipHandoff && activePlayer.isCPU)
                ? bottomPlayer.hand.map((c) => (
                    <div
                      key={c.uid}
                      aria-hidden="true"
                      className="w-full min-w-0 sm:w-[92px] md:w-[98px] lg:w-[106px] h-[82px] sm:h-[120px] md:h-[126px] lg:h-[132px] rounded-xl border border-white/20 bg-slate-900 flex items-center justify-center font-display text-2xl text-amber-400/60"
                    >
                      ∑
                    </div>
                  ))
                : bottomPlayer.hand.map((c) =>
                    renderCard(
                      c,
                      canInteract,
                      c.uid === game.selectedCardUid,
                      false,
                      true,
                      bottomPlayer.hand.length >= 4 && bottomPlayer.hand.length !== 6
                    )
                  )}
            </div>

            {canInteract && game.selectedCardUid !== null && (
              <div className="rounded-xl bg-black/40 border border-white/15 p-2 sm:p-3 space-y-1.5 sm:space-y-2.5 animate-panel-in">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-amber-300">
                    1. Choose Target · 2. Play Card
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setGame((prev) => (prev ? { ...prev, selectedCardUid: null, toast: null } : prev))
                    }
                    className="min-h-[36px] sm:min-h-[44px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/10 inline-flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto touch-pan-x pb-0.5 no-scrollbar">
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
                          className={`btn-game-choice min-h-[38px] sm:min-h-[44px] px-3 py-1 rounded-xl text-xs font-bold border shrink-0 whitespace-nowrap ${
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

      {/* Beginner-Friendly Tabbed How to Play Modal */}
      {showHowTo && (
        <div
          onClick={() => setShowHowTo(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="How to Play"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-[#0d3528] border border-white/20 p-4 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl animate-panel-in space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                  How to Play
                </h2>
                <p className="text-xs text-slate-300">
                  Learn the basics in 30 seconds — tap a tab below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHowTo(false)}
                aria-label="Close How to Play"
                className="min-w-[42px] min-h-[42px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center text-slate-200 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 3 Scannable Tabs */}
            <div className="grid grid-cols-3 gap-1.5 bg-black/25 p-1 rounded-xl border border-white/10">
              {(
                [
                  { id: 'start', label: 'Quick Start' },
                  { id: 'cards', label: 'Card Families' },
                  { id: 'modes', label: 'Modes & Rules' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHowToTab(tab.id)}
                  className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    howToTab === tab.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {howToTab === 'start' && (
              <div className="space-y-3 text-sm text-slate-200">
                <div className="rounded-xl bg-emerald-950/65 border border-emerald-400/40 p-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 mb-1">
                    Main Goal
                  </div>
                  <p className="text-sm text-white leading-relaxed">
                    Every player gets a Target Number (starts at <strong>16–24</strong>). Reach{' '}
                    <strong>exact 0</strong> to be Safe — <strong>the last player to reach 0 loses!</strong>
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    On Your Turn (3 Easy Steps)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="rounded-xl bg-white/6 border border-white/12 p-3">
                      <div className="font-mono-num text-xs font-extrabold text-amber-300 mb-0.5">
                        1 · Pick a Card
                      </div>
                      <p className="text-xs text-slate-200 leading-snug">
                        Tap any card in your hand (max <strong>6 active cards</strong>).
                      </p>
                    </div>
                    <div className="rounded-xl bg-white/6 border border-white/12 p-3">
                      <div className="font-mono-num text-xs font-extrabold text-sky-300 mb-0.5">
                        2 · Pick a Target
                      </div>
                      <p className="text-xs text-slate-200 leading-snug">
                        Help <strong>yourself</strong> get closer to 0, or push a <strong>rival</strong> farther away.
                      </p>
                    </div>
                    <div className="rounded-xl bg-white/6 border border-white/12 p-3">
                      <div className="font-mono-num text-xs font-extrabold text-emerald-300 mb-0.5">
                        3 · Play or Pass
                      </div>
                      <p className="text-xs text-slate-200 leading-snug">
                        Apply an equation (or <strong>Discard &amp; Pass</strong>), then draw up to 6 max.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-black/25 border border-white/12 p-3.5 space-y-2 text-xs text-slate-200 leading-relaxed">
                  <div className="font-bold text-white">3 Rules to Remember:</div>
                  <p>
                    • <strong>6-Card Hand Limit:</strong> In all match modes (except Solo &amp; Arcade), you can hold at most{' '}
                    <strong>6 active cards</strong>.
                  </p>
                  <p>
                    • <strong>Empty Hand = Refill 3 &amp; Skip:</strong> Dropping to <strong>0 cards</strong> automatically draws 3 cards and skips your next turn.
                  </p>
                  <p>
                    • <strong>2P Last Chance / Empty Deck:</strong> In 2-player matches, if Player 1 reaches 0 first, Player 2 gets 1 final shot for a{' '}
                    <strong>Draw</strong> (ignoring <strong>∅</strong>). If the deck empties, the farthest target from 0 loses.
                  </p>
                </div>

                <div className="rounded-xl bg-sky-500/12 border border-sky-400/35 p-3 flex items-center justify-between gap-3 flex-wrap">
                  <div className="text-xs text-sky-100">
                    Want hands-on practice with every formula &amp; interaction?
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowHowTo(false);
                      setFormat('solo');
                      setScreen('academy');
                    }}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs whitespace-nowrap"
                  >
                    Open Card Academy →
                  </button>
                </div>
              </div>
            )}

            {howToTab === 'cards' && (
              <div className="space-y-2.5 text-xs sm:text-sm text-slate-200">
                <div className="rounded-xl bg-white/6 border border-amber-400/30 p-3">
                  <div className="font-display font-bold text-amber-200 mb-0.5">
                    Numbers &amp; Constants · 1, 2, 3, 5, 8, √2, e, π
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Add or subtract directly on any target (<strong>doubled 2×</strong> by <strong>Δ ×2</strong>). Constants also bring exact powers: <strong>√2</strong> does <strong>×√2 / ÷√2</strong>, <strong>e</strong> does <strong>×e / eˣ (0–5) / ÷e</strong>, and <strong>π</strong> does <strong>×π / ×π/2 / ÷π</strong>!
                  </p>
                </div>

                <div className="rounded-xl bg-white/6 border border-orange-400/30 p-3">
                  <div className="font-display font-bold text-orange-200 mb-0.5">
                    Operations · ×2, ÷2, x², √, x³, ∛x, x!, |x|, 2ˣ, ⌊x⌋
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Double, halve (rounded), square/cube, take square or cube roots (<strong>√-1 = i</strong>), factorials (<strong>0!=1</strong>), absolute/modulus <strong>|z|</strong>, powers of 2, or round down with Floor <strong>⌊x⌋</strong> (erases √2, e, π).
                  </p>
                </div>

                <div className="rounded-xl bg-white/6 border border-teal-400/30 p-3">
                  <div className="font-display font-bold text-teal-200 mb-0.5">
                    Functions · ln, sin, cos
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Shrink huge positive/real targets fast: <strong>ln(1) = 0</strong>, <strong>ln(eᵏ) = k</strong>, and <strong>sin / cos</strong> hit exact <strong>0</strong> at π multiples or round to <strong>±1</strong> (plus <strong>+3</strong> in Chaos Mode).
                  </p>
                </div>

                <div className="rounded-xl bg-white/6 border border-violet-400/30 p-3">
                  <div className="font-display font-bold text-violet-200 mb-0.5">
                    Calculus &amp; Complex · d/dx, ∫, lim, ∇, i
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    <strong>d/dx</strong> snaps <strong>|z| ≤ 10</strong> straight to <strong>0</strong> (or lifts <strong>∫</strong>). <strong>∫</strong> curses with <strong>+e</strong> and blocks <strong>d/dx</strong>. <strong>lim</strong> nudges 1 closer &amp; shields <strong>×2/x²/x³</strong>. <strong>∇</strong> purges effects &amp; halves (or zeros <strong>|z| ≤ 5</strong>). <strong>i</strong> adds, rotates, surges (<strong>×2i</strong>), negates (<strong>×i²</strong>), or drops <strong>i</strong> with <strong>Re(z)</strong>.
                  </p>
                </div>

                <div className="rounded-xl bg-white/6 border border-emerald-400/30 p-3">
                  <div className="font-display font-bold text-emerald-200 mb-0.5">
                    Specials · 0, Σ, Δ, ∅, ⊂, ⇄
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    <strong>0</strong> sets x⁰ = 1 · <strong>Σ</strong> adds/subtracts hand integers · <strong>Δ</strong> shifts ±2 + 2× curse · <strong>∅</strong> skips rival&apos;s turn · <strong>⊂</strong> seals hand to 2 for 1 turn · <strong>⇄</strong> swaps targets &amp; effects (and hands in Chaos!).
                  </p>
                </div>
              </div>
            )}

            {howToTab === 'modes' && (
              <div className="space-y-2.5 text-xs sm:text-sm text-slate-200">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="rounded-xl bg-white/6 border border-white/12 p-3">
                    <div className="font-display font-bold text-white mb-0.5">Linear Standard</div>
                    <p className="text-xs text-slate-300">
                      30s clock · Start 16–24 · 32-card deck · max 6 active cards.
                    </p>
                  </div>
                  <div className="rounded-xl bg-amber-500/12 border border-amber-400/35 p-3">
                    <div className="font-display font-bold text-amber-200 mb-0.5">Delta Blitz (dt→0)</div>
                    <p className="text-xs text-slate-300">
                      10s shot clock · Start 10–16 · draw 2/turn (max 6) · d/dx ≤ 6.
                    </p>
                  </div>
                  <div className="rounded-xl bg-violet-500/12 border border-violet-400/35 p-3">
                    <div className="font-display font-bold text-violet-200 mb-0.5">Chain Rule (2×)</div>
                    <p className="text-xs text-slate-300">
                      25s/play · Play <strong>2 cards/turn</strong> · Start 40–64 · includes ×3, ⊙ &amp; ⏩.
                    </p>
                  </div>
                  <div className="rounded-xl bg-red-500/15 border border-red-400/40 p-3">
                    <div className="font-display font-bold text-red-200 mb-0.5">Chaos Theorem</div>
                    <p className="text-xs text-slate-300">
                      Start 28–42 · <strong>11 Chaos cards</strong> · World Event every 4 turns · excess past 6 cards hits everyone!
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-white/6 border border-white/12 p-3 space-y-1">
                  <div className="font-display font-bold text-emerald-200">
                    Best of 3, LAN &amp; Match Replay
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    In <strong>Best of 3</strong> duels, winning scores 1 pt (+1 bonus when zeroing with <strong>1–8, √2, e, π, Σ</strong>). Play cross-device via <strong>LAN / Wi-Fi</strong> Room Codes and inspect distance graphs via <strong>View Replay</strong>.
                  </p>
                </div>

                <div className="rounded-xl bg-sky-500/10 border border-sky-400/30 p-3 space-y-1">
                  <div className="font-display font-bold text-sky-200">
                    Solo &amp; Arcade (No 6-Card Match Cap)
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    <strong>Overflow Theorem</strong> (equation duels vs rivals), <strong>Card Academy</strong> (Flash Cards + Live Formula Lab + MC + Card ID quizzes), <strong>Series Sprint</strong> (60s survival), and <strong>Daily Zero</strong> (seeded daily puzzle).
                  </p>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setShowHowTo(false)}
                className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-bold text-sm transition-all"
              >
                Got It
              </button>
            </div>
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


      {chatEverOpened && (
        <ModalErrorBoundary onReset={() => setShowChat(false)}>
          <Suspense fallback={null}>
            <RulesChatbot
              open={showChat && !isHandoffCurtainOpen}
              onClose={() => setShowChat(false)}
              resetToken={chatResetSeq}
              onTriggerSecretVideo={() => setSecretVideoOpen(true)}
              context={{
                screen:
                  screen === 'lan'
                    ? lanRoom?.phase === 'playing'
                      ? 'game'
                      : 'start'
                    : screen === 'daily' || screen === 'rush' || screen === 'reflux' || screen === 'academy'
                    ? 'game'
                    : screen,
                format: screen === 'lan' ? 'multi' : game?.format ?? (format === 'lan' || format === 'solo' ? 'duel' : format),
                playerCount:
                  screen === 'lan' && lanRoom
                    ? lanRoom.seats.length
                    : game
                    ? game.players.length
                    : format === 'duel'
                    ? 2
                    : format === 'solo'
                    ? 1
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
        <>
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
          <ChaosEventWindow event={chaosNotice} onDismiss={dismissChaosNotice} />
        </>
      )}
      {zeroEggRunId > 0 && (
        <div
          key={`zero-egg-${zeroEggRunId}`}
          aria-hidden="true"
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget) {
              if (zeroEggTimeoutRef.current !== undefined) {
                window.clearTimeout(zeroEggTimeoutRef.current);
                zeroEggTimeoutRef.current = undefined;
              }
              setZeroEggRunId(0);
            }
          }}
          className="fixed inset-0 z-[95] pointer-events-none bg-black/80 flex items-center justify-center p-4 egg-backdrop-4s"
        >
          <div className="relative flex items-center justify-center">
            <div className="absolute -inset-8 rounded-full bg-radial from-sky-400/25 via-indigo-500/15 to-transparent blur-2xl egg-aura-4s" />
            <img
              src="/assets/aistudio/Gemini_Generated_Image_0c352e1b.jpeg"
              alt="Absolute Zero"
              className="relative max-w-[90vw] max-h-[85dvh] rounded-2xl shadow-[0_24px_80px_rgba(0,0,0,0.85)] object-contain border border-white/20 egg-image-4s"
            />
          </div>
        </div>
      )}

      {muteEggRunId > 0 && (
        <div
          key={`mute-egg-${muteEggRunId}`}
          aria-hidden="true"
          className="fixed inset-0 z-[96] pointer-events-none flex items-center justify-center px-6"
        >
          <div
            onAnimationEnd={(e) => {
              if (e.target === e.currentTarget) {
                if (muteEggTimeoutRef.current !== undefined) {
                  window.clearTimeout(muteEggTimeoutRef.current);
                  muteEggTimeoutRef.current = undefined;
                }
                setMuteEggRunId(0);
              }
            }}
            className="egg-text-card-4s px-9 py-5 rounded-2xl bg-black/75 backdrop-blur-md border border-sky-400/40 shadow-[0_24px_80px_rgba(2,132,199,0.28)] text-center"
          >
            <div className="egg-text-sheen-4s" />
            <span className="egg-text-glyph-4s relative font-display text-3xl sm:text-5xl font-extrabold uppercase text-sky-200 drop-shadow-[0_0_26px_rgba(56,189,248,0.65)]">
              Absolute Zero
            </span>
          </div>
        </div>
      )}

      {secretVideoOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Absolute Zero Secret Video"
          className="fixed inset-0 z-[100] bg-black flex items-center justify-center"
        >
          <video
            src="/assets/aistudio/Secret_ca42cd96.mp4"
            controls
            autoPlay
            playsInline
            onEnded={closeSecretVideo}
            className="w-full h-full object-contain bg-black"
          />
          <button
            type="button"
            onClick={closeSecretVideo}
            aria-label="Close secret video"
            className="fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-[101] min-w-[44px] min-h-[44px] px-3.5 py-2 rounded-xl bg-black/75 hover:bg-black/95 border border-white/25 text-white font-bold text-xs inline-flex items-center gap-1.5 backdrop-blur-sm"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>
      )}
    </div>
  );
}
