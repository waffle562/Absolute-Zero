import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Flame, LogOut, Plus, Trash2, Users, Wifi, X } from 'lucide-react';
import { getActionTones } from '../game/actionTone';
import {
  ActionOption,
  CARD_META,
  getCardActionsForTarget,
  PlayerState,
} from '../game/cards';
import { CHAOS_EVENTS } from '../game/chaos';
import { getMultiCpuCharacter } from '../game/characters';
import { LanRoomView } from '../game/lanTypes';
import { distanceToZero, formatApprox, formatValue } from '../game/mathEngine';
import { RULESETS, RULESET_LIST, type RulesetId } from '../game/rulesets';
import { playDuelCardFx, playTone, speakCardAction } from '../game/soundFx';
import { CharacterAvatar } from './CharacterAvatar';
import { type ChaosEventNotice, ChaosEventWindow } from './ChaosEventWindow';
import {
  CardActivationOverlay,
  CardPlayEvent,
  DuelCard,
  FxSpeed,
  getFxDurationMs,
  getHandGridClass,
  isPlayerAffectedByEvent,
  TargetImpactBadge,
} from './CardPlayEffects';

const MatchReplayModal = lazy(() => import('./MatchReplayModal'));

interface LanTableProps {
  room: LanRoomView;
  wsConnected: boolean;
  soundEnabled: boolean;
  voiceEnabled: boolean;
  fxSpeed: FxSpeed;
  toast: string | null;
  selectedCardUid: number | null;
  selectedTargetIdx: number;
  onSelectCard: (uid: number | null) => void;
  onSelectTarget: (idx: number) => void;
  onSend: (msg: Record<string, unknown>) => void;
  onLeave: () => void;
  onCardClickTone: () => void;
}


function isLocalLanHost(): boolean {
  const host = window.location.hostname;
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)
  );
}

export default function LanTable({
  room,
  wsConnected,
  soundEnabled,
  voiceEnabled,
  fxSpeed,
  toast,
  selectedCardUid,
  selectedTargetIdx,
  onSelectCard,
  onSelectTarget,
  onSend,
  onLeave,
  onCardClickTone,
}: LanTableProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [activeFx, setActiveFx] = useState<CardPlayEvent | null>(null);
  const [showReplay, setShowReplay] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [chaosNotice, setChaosNotice] = useState<ChaosEventNotice | null>(null);
  const lastSeenPlayUidRef = useRef<number>(0);
  const lastSeenChaosKeyRef = useRef<string | null>(null);
  const fxTimerRef = useRef<number | null>(null);
  const chaosTimerRef = useRef<number | null>(null);
  const fxDurationMs = getFxDurationMs(fxSpeed);

  const activeTurnDeadline = room.game?.turnTimerEndsAt ?? null;
  useEffect(() => {
    if (!activeTurnDeadline || room.game?.gameOver) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [activeTurnDeadline, room.game?.gameOver]);

  const dismissActiveFx = () => {
    if (fxTimerRef.current !== null) {
      window.clearTimeout(fxTimerRef.current);
      fxTimerRef.current = null;
    }
    setActiveFx(null);
  };

  const handleSelectCardUid = useCallback(
    (uid: number) => {
      onCardClickTone();
      onSelectCard(uid === selectedCardUid ? null : uid);
    },
    [onCardClickTone, onSelectCard, selectedCardUid]
  );

  useEffect(() => {
    const lp = room.game?.lastPlay;
    if (!lp) {
      lastSeenPlayUidRef.current = 0;
      return;
    }
    if (lp.uid === lastSeenPlayUidRef.current) return;
    lastSeenPlayUidRef.current = lp.uid;

    const meta = CARD_META[lp.cardId];
    playDuelCardFx(soundEnabled, {
      kind: lp.kind,
      cardId: lp.cardId,
      cardType: meta?.type,
      isAttack: lp.isAttack,
      activatedIntegral: lp.activatedIntegral,
      canceledIntegral: lp.canceledIntegral,
      activatedLimit: lp.activatedLimit,
      canceledLimit: lp.canceledLimit,
      activatedDelta: lp.activatedDelta,
      triggeredDelta: lp.triggeredDelta,
      purgedEffects: lp.purgedEffects,
      blockedTurn: lp.blockedTurn,
      cappedHand: lp.cappedHand,
      swappedTargets: lp.swappedTargets,
      hitZero: lp.hitZero,
    });

    speakCardAction(voiceEnabled, {
      kind: lp.kind,
      cardId: lp.cardId,
      actionDesc: lp.actionDesc,
      canceledIntegral: lp.canceledIntegral,
      canceledLimit: lp.canceledLimit,
      purgedEffects: lp.purgedEffects,
      triggeredDelta: lp.triggeredDelta,
      swappedHands: lp.swappedHands,
      hitZero: lp.hitZero,
    });

    if (lp.kind === 'play' && fxDurationMs > 0) {
      setActiveFx(lp);
      if (fxTimerRef.current !== null) window.clearTimeout(fxTimerRef.current);
      fxTimerRef.current = window.setTimeout(() => {
        setActiveFx(null);
      }, fxDurationMs);
    }
  }, [fxDurationMs, room.game?.lastPlay, soundEnabled, voiceEnabled]);

  const dismissChaosNotice = useCallback(() => {
    if (chaosTimerRef.current !== null) {
      window.clearTimeout(chaosTimerRef.current);
      chaosTimerRef.current = null;
    }
    setChaosNotice(null);
  }, []);

  useEffect(() => {
    const lce = room.game?.lastChaosEvent;
    if (room.phase !== 'playing' || !room.game || !lce) {
      if (!lce) lastSeenChaosKeyRef.current = null;
      dismissChaosNotice();
      return;
    }
    if (room.game.gameOver || activeFx !== null) return;
    const key = `${lce.turnNumber}:${lce.kind}`;
    if (key === lastSeenChaosKeyRef.current) return;
    lastSeenChaosKeyRef.current = key;
    setChaosNotice(lce);
    playTone(soundEnabled, 220, 0.16, 'sawtooth', 0.055);
    if (chaosTimerRef.current !== null) window.clearTimeout(chaosTimerRef.current);
    chaosTimerRef.current = window.setTimeout(() => {
      setChaosNotice(null);
      chaosTimerRef.current = null;
    }, 4000);
  }, [activeFx, dismissChaosNotice, room.game, room.phase, soundEnabled]);

  useEffect(() => {
    return () => {
      if (fxTimerRef.current !== null) window.clearTimeout(fxTimerRef.current);
      if (chaosTimerRef.current !== null) window.clearTimeout(chaosTimerRef.current);
    };
  }, []);

  const showLocalLanUrls = isLocalLanHost() && room.lanUrls.length > 0;

  const copyRoomCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  /* ==================== LOBBY PHASE ==================== */
  if (room.phase === 'lobby' || !room.game) {
    return (
      <main className="relative z-10 flex-1 flex items-center justify-center px-3 sm:px-6 py-4 sm:py-8 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <section className="w-full max-w-2xl arena-panel border border-white/15 rounded-2xl p-4 sm:p-7 shadow-2xl space-y-4 sm:space-y-5 animate-panel-in">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300 mb-1">
                <Wifi className="w-4 h-4" />
                <span>LAN Room {wsConnected ? '· Live' : '· Reconnecting…'}</span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">
                Room <span className="font-mono-num text-amber-400">{room.code}</span>
              </h1>
            </div>

            <button
              type="button"
              onClick={onLeave}
              className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/15 active:scale-[0.98] border border-white/15 inline-flex items-center gap-1.5 transition-all"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Leave Room</span>
            </button>
          </div>

          {/* Room Code Box */}
          <div className="rounded-xl bg-black/30 border border-white/15 p-4 space-y-2.5">
            <span className="block text-xs font-semibold text-slate-300">
              Share this Room Code with players on the same Wi-Fi
            </span>
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              <div className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 font-mono-num text-base sm:text-lg font-extrabold tracking-widest text-amber-300">
                {room.code}
              </div>
              <button
                type="button"
                onClick={() => void copyRoomCode()}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 shrink-0 transition-all"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode ? 'Copied!' : 'Copy Code'}</span>
              </button>
            </div>
            {showLocalLanUrls && (
              <div className="text-[11px] text-slate-300 pt-1">
                Same-Wi-Fi local URL:{' '}
                <span className="font-mono-num text-emerald-300">{room.lanUrls.join(' · ')}</span>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 px-3.5 py-2 text-[11px] text-amber-100/90">
            <strong className="text-amber-200">Server Capacity (Runs on free web server):</strong> Up to 6 players per
            room · supports <strong className="text-white">~60–150 active online players</strong> smoothly (512 MB RAM ·
            0.1 CPU).
          </div>

          {toast && (
            <div className="px-3.5 py-2.5 rounded-lg text-sm font-semibold bg-red-500/20 border border-red-400/55 text-red-100">
              {toast}
            </div>
          )}

          {/* Players List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-300 inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                <span>Players ({room.seats.length} / 6)</span>
              </span>
              {room.isHost && room.seats.length < 6 && (
                <button
                  type="button"
                  onClick={() => onSend({ type: 'room:addCpu' })}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 active:scale-[0.98] border border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 transition-all"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add CPU Bot</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {room.seats.map((seat, sIdx) => {
                const isMe = seat.playerId === room.myPlayerId;
                const cpuChar = seat.isCPU ? getMultiCpuCharacter(sIdx, seat.name) : null;
                return (
                  <div
                    key={seat.playerId}
                    className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border ${
                      isMe ? 'bg-amber-500/15 border-amber-400/60' : 'bg-white/5 border-white/15'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {cpuChar && <CharacterAvatar characterId={cpuChar.id} size="sm" />}
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">
                          {seat.name} {isMe && <span className="text-xs text-amber-300">(You)</span>}
                        </div>
                        <div className="text-[11px] text-slate-300 truncate">
                          {seat.isHost ? 'Host' : cpuChar ? cpuChar.title : 'Player'} ·{' '}
                          <span className={seat.connected ? 'text-emerald-300' : 'text-amber-300'}>
                            {seat.isCPU ? 'Ready' : seat.connected ? 'Connected' : 'Connecting…'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {room.isHost && !seat.isHost && (
                      <button
                        type="button"
                        onClick={() => onSend({ type: 'room:removeSeat', targetPlayerId: seat.playerId })}
                        title={`Remove ${seat.name}`}
                        aria-label={`Remove ${seat.name}`}
                        className="min-w-[44px] min-h-[44px] rounded-xl text-slate-300 hover:text-rose-300 hover:bg-white/10 flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Match Ruleset */}
          <div className="rounded-xl bg-black/25 border border-white/15 p-4 space-y-3">
            {(() => {
              const lobbyRuleset: RulesetId = room.ruleset ?? (room.chaos ? 'chaos' : 'standard');
              const lobbyMeta = RULESETS[lobbyRuleset];
              return (
                <>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                        <Flame className={`w-3.5 h-3.5 ${lobbyRuleset === 'chaos' ? 'text-red-400' : 'text-amber-400'}`} />
                        <span>Match Ruleset</span>
                      </div>
                      <div className="text-sm font-bold text-white mt-0.5">
                        {lobbyMeta.name} · <span className="text-slate-300 font-normal">{lobbyMeta.tagline}</span>
                      </div>
                    </div>
                    {!room.isHost && (
                      <span className="text-xs font-bold text-amber-300">{lobbyMeta.name}</span>
                    )}
                  </div>
                  {room.isHost && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {RULESET_LIST.map((r) => {
                        const active = lobbyRuleset === r.id;
                        const activeCls =
                          r.id === 'chaos'
                            ? 'bg-red-500 text-white border-red-400'
                            : r.id === 'blitz'
                            ? 'bg-sky-500 text-slate-950 border-sky-400'
                            : r.id === 'overdrive'
                            ? 'bg-violet-500 text-white border-violet-400'
                            : 'bg-amber-500 text-slate-950 border-amber-400';
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => onSend({ type: 'room:setRuleset', ruleset: r.id })}
                            className={`btn-game-choice min-h-[44px] px-2.5 py-2 rounded-lg text-xs font-bold border whitespace-nowrap ${
                              active
                                ? activeCls
                                : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                            }`}
                          >
                            {r.shortName}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              );
            })()}
          </div>

          <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3 flex-wrap">
            {room.isHost ? (
              <button
                type="button"
                disabled={room.seats.length < 2}
                onClick={() => onSend({ type: 'room:start' })}
                className="btn-game-cta w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-display font-extrabold text-base"
              >
                {room.seats.length < 2 ? 'Waiting for 2+ Players…' : `Start Match (${room.seats.length} Players)`}
              </button>
            ) : (
              <div className="text-sm font-semibold text-amber-200">
                Waiting for the host to start the match…
              </div>
            )}
          </div>
        </section>
      </main>
    );
  }

  /* ==================== PLAYING PHASE ==================== */
  const game = room.game;
  const me = game.players[game.myIdx];
  const activePlayer = game.players[game.turnIdx];
  const canInteract =
    !game.gameOver && game.turnIdx === game.myIdx && !me.finished && wsConnected && activeFx === null;
  const effectiveTargetIdx =
    game.players[selectedTargetIdx] && !game.players[selectedTargetIdx].finished
      ? selectedTargetIdx
      : game.players.findIndex((p) => !p.finished) >= 0
      ? game.players.findIndex((p) => !p.finished)
      : game.myIdx;
  const targetPlayer = game.players[effectiveTargetIdx] ?? me;

  const selectedCard = selectedCardUid !== null ? game.myHand.find((c) => c.uid === selectedCardUid) ?? null : null;

  const myPlayerAsEngine: PlayerState = {
    idx: me.idx,
    name: me.name,
    isCPU: me.isCPU,
    value: me.value,
    integralActive: me.integralActive,
    limitActive: Boolean(me.limitActive),
    deltaActive: Boolean(me.deltaActive),
    doubleTurnNext: Boolean(me.doubleTurnNext),
    hand: game.myHand,
    finished: me.finished,
    finishOrder: me.finishOrder,
  };

  const targetAsEngine = {
    value: targetPlayer.value,
    integralActive: targetPlayer.integralActive,
    limitActive: Boolean(targetPlayer.limitActive),
    deltaActive: Boolean(targetPlayer.deltaActive),
    skipNextTurn: Boolean(targetPlayer.skipNextTurn),
    handCapActive: Boolean(targetPlayer.handCapActive),
    doubleTurnNext: Boolean(targetPlayer.doubleTurnNext),
    handCount: targetPlayer.handCount,
    finished: targetPlayer.finished,
  };

  const activeRuleset: RulesetId = game.ruleset ?? (game.chaos ? 'chaos' : 'standard');
  const ruleMeta = RULESETS[activeRuleset];
  const turnSecLeft =
    game.turnTimerEndsAt && !game.gameOver
      ? Math.max(0, Math.ceil((game.turnTimerEndsAt - nowMs) / 1000))
      : null;

  const isSelfTarget = targetPlayer.idx === me.idx;
  const actions: ActionOption[] =
    canInteract && selectedCard
      ? getCardActionsForTarget(
          selectedCard.id,
          myPlayerAsEngine,
          targetAsEngine,
          isSelfTarget,
          Boolean(game.chaos),
          ruleMeta.derivMaxDist
        )
      : [];
  const actionTones = getActionTones(
    actions,
    targetPlayer.value,
    targetPlayer.integralActive,
    isSelfTarget,
    Boolean(targetPlayer.limitActive),
    Boolean(targetPlayer.deltaActive),
    me.value
  );

  return (
    <main className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain w-full max-w-[1180px] mx-auto px-2 sm:px-6 py-1.5 sm:py-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex flex-col justify-start gap-1.5 sm:gap-2.5">
      {/* Room Header Strip */}
      <div className="flex items-center justify-between gap-2 flex-wrap px-0.5 shrink-0">
        <div className="text-[11px] sm:text-xs font-semibold text-slate-300 inline-flex items-center gap-1.5 sm:gap-2 flex-wrap">
          <Wifi className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>
            Room <strong className="font-mono-num text-amber-300">{room.code}</strong> ·{' '}
            {wsConnected ? 'Live' : 'Reconnecting…'}
          </span>
          {activeRuleset !== 'standard' && (
            <span className="inline-flex items-center gap-1 text-amber-300 text-[11px] sm:text-xs font-bold">
              <span aria-hidden="true">·</span>
              {activeRuleset === 'chaos' && <Flame className="w-3.5 h-3.5 text-red-400" />}
              <span className={activeRuleset === 'chaos' ? 'text-red-300' : 'text-amber-300'}>
                {ruleMeta.shortName}
              </span>
            </span>
          )}
          {turnSecLeft !== null && (
            <span
              className={`font-mono-num font-bold text-[11px] sm:text-xs ${
                turnSecLeft <= 5 ? 'text-rose-300 animate-pulse' : 'text-sky-300'
              }`}
            >
              · ⏱ {turnSecLeft}s
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onLeave}
          className="min-h-[36px] sm:min-h-[44px] px-2.5 sm:px-3.5 py-1 sm:py-2 rounded-xl text-[11px] sm:text-xs font-semibold bg-white/10 hover:bg-white/15 active:scale-[0.98] border border-white/15 inline-flex items-center gap-1.5 transition-all"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Leave</span>
        </button>
      </div>

      {game.chaos && !game.gameOver && (
        <div className="rounded-xl arena-panel-chaos border border-red-400/45 px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-sm text-red-100 flex items-center justify-between gap-2 flex-wrap shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2 font-bold">
            <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-400 shrink-0" />
            <span>
              Chaos in{' '}
              <span className="font-mono-num text-amber-300">
                {game.chaosCountdown ?? 1} {(game.chaosCountdown ?? 1) === 1 ? 'turn' : 'turns'}
              </span>
            </span>
            <span className="hidden sm:inline text-red-200/75 font-normal">· Every 4 turns · 6-card limit</span>
          </div>
          {game.lastChaosEvent && CHAOS_EVENTS[game.lastChaosEvent.kind] && (
            <div className="text-[10.5px] sm:text-xs text-red-100/90 truncate max-w-full">
              Last T{game.lastChaosEvent.turnNumber}:{' '}
              <strong className="text-amber-200">
                {CHAOS_EVENTS[game.lastChaosEvent.kind].sym}{' '}
                {CHAOS_EVENTS[game.lastChaosEvent.kind].name}
              </strong>{' '}
              <span className="hidden md:inline">— {CHAOS_EVENTS[game.lastChaosEvent.kind].blurb}</span>
            </div>
          )}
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

      {/* All Players' Target Numbers (2-col <=4P, 3-col 5-6P on mobile; 3-col on desktop) */}
      <section className="flex flex-col gap-1 sm:gap-1.5 shrink-0">
        <span className="text-[11px] sm:text-xs font-semibold text-slate-300">
          Players&apos; Targets{' '}
          {canInteract && selectedCard
            ? '— Tap seat to target'
            : '— Reach 0 to stay safe'}
        </span>

        <div className={`grid ${game.players.length >= 5 ? 'grid-cols-3' : 'grid-cols-2'} md:grid-cols-3 gap-1.5 sm:gap-3`}>
          {game.players.map((p) => {
            const isTurn = p.idx === game.turnIdx && !p.finished;
            const isSelectedTarget = effectiveTargetIdx === p.idx && !p.finished;
            const isMe = p.idx === game.myIdx;
            const isImpacted = isPlayerAffectedByEvent(activeFx, p.idx, p.finished);
            const approx = formatApprox(p.value);
            const activeStatuses: string[] = [];
            if (p.skipNextTurn) activeStatuses.push('∅ Blocked');
            if (p.handCapActive) activeStatuses.push('⊂ Cap 2');
            if (p.doubleTurnNext) activeStatuses.push('⏩ 2-Card Next');
            if (p.integralActive) activeStatuses.push('∫ Curse (+e)');
            if (p.limitActive) activeStatuses.push('lim Shield');
            if (p.deltaActive) activeStatuses.push('Δ ×2 Curse');
            const statusTextClass = p.skipNextTurn
              ? 'text-rose-200 font-semibold'
              : p.handCapActive
              ? 'text-emerald-200 font-semibold'
              : p.doubleTurnNext
              ? 'text-red-200 font-semibold'
              : p.integralActive
              ? 'text-violet-200 font-semibold'
              : p.limitActive
              ? 'text-teal-200 font-semibold'
              : p.deltaActive
              ? 'text-fuchsia-200 font-semibold'
              : '';
            const statusBorderClass = p.skipNextTurn
              ? 'arena-panel border-rose-400/70 shadow-[0_0_20px_rgba(251,113,133,0.24)]'
              : p.handCapActive
              ? 'arena-panel border-emerald-400/70 shadow-[0_0_20px_rgba(52,211,153,0.22)]'
              : p.doubleTurnNext
              ? 'arena-panel border-red-400/65 shadow-[0_0_20px_rgba(248,113,113,0.22)]'
              : p.integralActive
              ? 'arena-panel border-violet-400/65 shadow-[0_0_20px_rgba(167,139,250,0.22)]'
              : p.limitActive
              ? 'arena-panel border-teal-400/65 shadow-[0_0_20px_rgba(45,212,191,0.22)]'
              : p.deltaActive
              ? 'arena-panel border-fuchsia-400/65 shadow-[0_0_20px_rgba(232,121,249,0.22)]'
              : null;
            return (
              <button
                key={p.playerId}
                type="button"
                disabled={p.finished}
                onClick={() => {
                  if (!canInteract || p.finished) return;
                  onSelectTarget(p.idx);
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
                    : isSelectedTarget && canInteract && selectedCard
                    ? 'bg-emerald-950/75 border-emerald-400 ring-2 ring-emerald-400/35'
                    : statusBorderClass
                    ? statusBorderClass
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
                        />
                      )}
                      <span className="font-display font-bold text-[11px] sm:text-sm text-white truncate">
                        {p.name} {isMe && <span className="text-[9.5px] sm:text-xs text-amber-300">(You)</span>}
                      </span>
                    </div>
                    <span className={`text-[9.5px] sm:text-xs font-semibold shrink-0 ${p.finished ? 'text-emerald-300' : 'text-amber-300'}`}>
                      {p.finished
                        ? `#${p.finishOrder}`
                        : isTurn
                        ? activeFx !== null
                          ? '…'
                          : isMe
                          ? 'Turn'
                          : p.isCPU
                          ? 'Think'
                          : 'Act'
                        : `${p.handCount}c`}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-1 bg-black/35 border border-white/10 rounded-lg sm:rounded-xl px-2 sm:px-3 py-0.5 sm:py-1.5">
                    <span className="font-display font-extrabold text-base sm:text-2xl text-white font-mono-num">
                      {formatValue(p.value)}
                    </span>
                    {approx && <span className="font-mono-num text-[9px] sm:text-[11px] text-slate-300">{approx}</span>}
                  </div>

                  <div className="flex items-center justify-between gap-1 text-[9.5px] sm:text-[11px] text-slate-300">
                    <span className={`truncate ${!p.finished ? statusTextClass : ''}`}>
                      {p.finished
                        ? 'Zeroed'
                        : activeStatuses.length > 0
                        ? activeStatuses.join(' · ')
                        : !p.isCPU && !p.connected
                        ? 'Reconnecting…'
                        : 'No effects'}
                    </span>
                    {!p.finished && canInteract && selectedCard && isSelectedTarget && (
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
              {game.drawPileCount}
            </span>
            <span className="text-[8px] sm:text-[10px] text-slate-300 mt-0.5">cards</span>
          </div>
        </div>

        <div className="flex flex-col items-center gap-0.5 sm:gap-1">
          <span className="text-[9px] sm:text-[11px] font-semibold text-slate-300">Discard</span>
          <div className="w-[42px] h-[56px] sm:w-[54px] sm:h-[72px] rounded-xl border border-dashed border-white/25 bg-white/5 flex items-center justify-center overflow-hidden">
            {!game.topDiscard ? (
              <span className="text-[9px] sm:text-xs text-slate-400">Empty</span>
            ) : (
              <DuelCard card={game.topDiscard} selectable={false} isSelected={false} compact />
            )}
          </div>
        </div>

        <div className="min-w-0 flex flex-col gap-1">
          <div className="text-[11px] sm:text-sm text-slate-100 leading-snug line-clamp-2 sm:line-clamp-3">{game.lastLog}</div>
          {toast && (
            <div className="px-2.5 py-1 rounded-lg text-[11px] sm:text-sm font-semibold bg-red-500/20 border border-red-400/55 text-red-100">
              {toast}
            </div>
          )}
        </div>
      </section>

      {/* My Hand + Thumb Target & Action Dock */}
      <section
        className={`rounded-2xl border p-2 sm:p-3.5 flex flex-col gap-1.5 sm:gap-2.5 shrink-0 ${
          canInteract ? 'arena-panel border-amber-400/75 ring-1 ring-amber-400/30' : 'arena-panel border-white/15'
        }`}
      >
        <div className="flex items-center justify-between gap-2.5 sm:gap-3">
          <div className="min-w-0 flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <span className="font-display font-bold text-sm sm:text-lg text-white truncate">
              {me.name}&apos;s Hand
            </span>
            <span className="text-[11px] sm:text-xs font-bold text-amber-300">
              {me.finished
                ? `Safe (#${me.finishOrder})`
                : activeFx !== null && game.turnIdx === game.myIdx
                ? 'Resolving…'
                : canInteract
                ? (game.playsRemaining ?? 1) > 1
                  ? `${activeRuleset === 'overdrive' ? 'Overdrive' : 'Double Turn'} (${game.playsRemaining} left)`
                  : 'Your Turn'
                : `Waiting for ${activePlayer.name}…`}
            </span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {turnSecLeft !== null && canInteract && (
              <span
                className={`font-mono-num text-[11px] sm:text-xs font-extrabold ${
                  turnSecLeft <= 5 ? 'text-rose-300 animate-pulse' : 'text-sky-300'
                }`}
              >
                ⏱ {turnSecLeft}s
              </span>
            )}
            <div className="text-xs text-slate-300">
              Target: <strong className="font-mono-num text-white">{formatValue(me.value)}</strong>
            </div>
          </div>
        </div>

        <div className={`items-center justify-between gap-2 text-[11px] text-slate-300/90 px-0.5 ${canInteract && selectedCard ? 'hidden sm:flex' : 'flex'}`}>
          <span>
            {canInteract
              ? selectedCard
                ? 'Pick a target below or tap a tile above, then play'
                : 'Tap any card to play or discard'
              : me.finished
              ? 'You reached exact 0 — watching the finish'
              : `Waiting for ${activePlayer.name}…`}
          </span>
        </div>

        <div className={`${getHandGridClass(game.myHand.length)} pt-1.5 sm:pt-2.5 pb-0.5`}>
          {game.myHand.length === 0 ? (
            <span className="text-xs text-slate-300">No cards in hand.</span>
          ) : (
            game.myHand.map((c) => (
              <DuelCard
                key={c.uid}
                card={c}
                selectable={canInteract}
                isSelected={c.uid === selectedCardUid}
                fluidMobile
                denseMobile={game.myHand.length >= 4 && game.myHand.length !== 6}
                onSelectUid={handleSelectCardUid}
              />
            ))
          )}
        </div>

        {canInteract && selectedCard && (
          <div className="rounded-xl bg-black/40 border border-white/15 p-2 sm:p-3 space-y-1.5 sm:space-y-2.5 animate-panel-in">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-amber-300">
                1. Choose Target · 2. Play Card
              </span>
              <button
                type="button"
                onClick={() => onSelectCard(null)}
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
                  const isSel = targetPlayer.idx === p.idx;
                  const isSelf = p.idx === me.idx;
                  return (
                    <button
                      key={p.playerId}
                      type="button"
                      onClick={() => onSelectTarget(p.idx)}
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

            <div className="flex flex-col gap-1.5 sm:gap-2">
              <span className="text-xs font-semibold text-slate-300">
                {targetPlayer.idx === me.idx
                  ? `Play on Your Target (${targetPlayer.name}):`
                  : `Play on ${targetPlayer.name}'s Target:`}
              </span>
              <div className="flex flex-wrap items-stretch sm:items-center gap-1.5 sm:gap-2">
                {actions.map((act, i) => {
                  const preview = act.legal && act.nextVal ? formatValue(act.nextVal) : 'Blocked';
                  const toneInfo = actionTones[i];
                  return (
                    <button
                      key={`${selectedCard.uid}-${targetPlayer.idx}-${i}`}
                      type="button"
                      title={toneInfo.hint}
                      onClick={() =>
                        onSend({
                          type: 'game:play',
                          cardUid: selectedCard.uid,
                          targetIdx: targetPlayer.idx,
                          actionIdx: i,
                        })
                      }
                      className={`btn-game-play min-h-[42px] sm:min-h-[46px] flex-1 sm:flex-initial min-w-[120px] inline-flex items-center justify-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold border whitespace-nowrap ${toneInfo.className}`}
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
          </div>
        )}

        <div className="flex items-center justify-between gap-2 flex-wrap pt-1.5 sm:pt-2 border-t border-white/10">
          <button
            type="button"
            disabled={!canInteract || selectedCardUid === null}
            onClick={() => {
              if (selectedCardUid !== null) {
                onSend({ type: 'game:discard', cardUid: selectedCardUid });
              }
            }}
            className="btn-game-play min-h-[40px] sm:min-h-[44px] px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 border border-white/15 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Discard Selected &amp; Pass
          </button>
        </div>
      </section>

      {/* LAN End-of-Match Overlay */}
      {game.gameOver && activeFx === null && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 sm:p-5" role="dialog" aria-modal="true">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-[#0d3528] border border-white/20 p-5 sm:p-7 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl">
            <h2 className="font-display text-3xl font-bold mb-2">
              {game.isDraw
                ? 'Draw!'
                : game.loserIdx !== null && game.players[game.loserIdx]
                ? `${game.players[game.loserIdx].name} Loses!`
                : 'Shared Last Place!'}
            </h2>
            <p className="text-sm text-slate-300 mb-4">{game.winSubtitle}</p>
            <div className="rounded-xl bg-black/25 border border-white/15 p-4 text-sm space-y-1.5 mb-6">
              {game.players.map((p) => {
                const dist = distanceToZero(p.value);
                const isLoser = game.loserIdx === p.idx || game.tiedLoserIdxs.includes(p.idx);
                return (
                  <div key={p.playerId} className="flex items-center justify-between gap-2">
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
              {game.replayHistory && game.initialDistances && (
                <button
                  type="button"
                  onClick={() => setShowReplay(true)}
                  className="btn-game-cta min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-sm"
                >
                  View Replay
                </button>
              )}
              {room.isHost ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setShowReplay(false);
                      onSend({ type: 'game:restart' });
                    }}
                    className="btn-game-cta min-h-[46px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
                  >
                    Play Again
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowReplay(false);
                      onSend({ type: 'game:returnLobby' });
                    }}
                    className="btn-game-play min-h-[46px] px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 font-semibold text-sm"
                  >
                    Room Lobby
                  </button>
                </>
              ) : (
                <div className="text-xs text-amber-200 font-semibold w-full">
                  Waiting for host to start another round or return to the room lobby…
                </div>
              )}
              <button
                type="button"
                onClick={onLeave}
                className="btn-game-play min-h-[46px] px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 font-semibold text-sm"
              >
                Leave Room
              </button>
            </div>
          </div>
        </div>
      )}
      {game.gameOver && showReplay && game.replayHistory && game.initialDistances && (
        <Suspense fallback={null}>
          <MatchReplayModal
            open={showReplay}
            onClose={() => setShowReplay(false)}
            players={game.players.map((p) => ({ idx: p.idx, name: p.name }))}
            initialDistances={game.initialDistances}
            history={game.replayHistory}
          />
        </Suspense>
      )}
      <CardActivationOverlay
        event={activeFx}
        durationMs={fxDurationMs}
        onDismiss={dismissActiveFx}
        placement={
          activeFx?.targetIdx !== undefined && activeFx.targetIdx >= Math.ceil(game.players.length / 2)
            ? 'top'
            : 'bottom'
        }
      />
      <ChaosEventWindow event={chaosNotice} onDismiss={dismissChaosNotice} />
    </main>
  );
}
