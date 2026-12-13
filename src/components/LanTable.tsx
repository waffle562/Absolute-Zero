import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Flame, LogOut, Plus, Trash2, Users, Wifi } from 'lucide-react';
import { getActionTones } from '../game/actionTone';
import {
  ActionOption,
  CARD_META,
  getCardActionsForTarget,
  PlayerState,
} from '../game/cards';
import { CHAOS_EVENTS } from '../game/chaos';
import { LanRoomView } from '../game/lanTypes';
import { distanceToZero, formatApprox, formatValue } from '../game/mathEngine';
import { playDuelCardFx, speakCardAction } from '../game/soundFx';
import {
  CardActivationOverlay,
  CardPlayEvent,
  DuelCard,
  FxSpeed,
  getFxDurationMs,
  TargetImpactBadge,
} from './CardPlayEffects';
import MatchReplayModal from './MatchReplayModal';
import { SharedAppNotice } from './SharedAppNotice';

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
  const [copiedLink, setCopiedLink] = useState(false);
  const [verifiedSharedOrigin, setVerifiedSharedOrigin] = useState<string | null>(null);
  const [activeFx, setActiveFx] = useState<CardPlayEvent | null>(null);
  const [showReplay, setShowReplay] = useState(false);
  const lastSeenPlayUidRef = useRef<number>(0);
  const fxTimerRef = useRef<number | null>(null);
  const fxDurationMs = getFxDurationMs(fxSpeed);

  const dismissActiveFx = () => {
    if (fxTimerRef.current !== null) {
      window.clearTimeout(fxTimerRef.current);
      fxTimerRef.current = null;
    }
    setActiveFx(null);
  };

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

    speakCardAction(soundEnabled && voiceEnabled, {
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

  useEffect(() => {
    return () => {
      if (fxTimerRef.current !== null) window.clearTimeout(fxTimerRef.current);
    };
  }, []);

  const host = window.location.hostname;
  const isPrivateDevPreview = host.startsWith('ais-dev-');
  const isLoopback = host === 'localhost' || host === '127.0.0.1';
  const showLocalLanUrls = isLocalLanHost() && room.lanUrls.length > 0;
  const inviteUrl =
    isPrivateDevPreview && verifiedSharedOrigin
      ? `${verifiedSharedOrigin}/?room=${room.code}`
      : isLoopback && room.lanUrls.length > 0
      ? room.lanUrls[0]
      : `${window.location.origin}/?room=${room.code}`;

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  /* ==================== LOBBY PHASE ==================== */
  if (room.phase === 'lobby' || !room.game) {
    return (
      <main className="flex-1 flex items-center justify-center px-5 py-8">
        <section className="w-full max-w-2xl bg-[#082018]/85 border border-white/15 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300 mb-1">
                <Wifi className="w-4 h-4" />
                LAN / Same-Link Room {wsConnected ? '· Live' : '· Reconnecting…'}
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                Room <span className="font-mono-num text-amber-400">{room.code}</span>
              </h1>
            </div>

            <button
              type="button"
              onClick={onLeave}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/15 border border-white/15 inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              Leave Room
            </button>
          </div>

          {/* Shareable Link Box */}
          <div className="rounded-xl bg-black/30 border border-white/15 p-4 space-y-2.5">
            <SharedAppNotice roomCode={room.code} onLiveUrlDetected={setVerifiedSharedOrigin} />
            <span className="block text-xs font-semibold text-slate-300">
              Share this link or Room Code with players on the same Wi-Fi
            </span>
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              <div className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-black/40 border border-white/10 font-mono-num text-xs sm:text-sm text-amber-100 truncate">
                {inviteUrl}
              </div>
              <button
                type="button"
                onClick={() => void copyInvite()}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 shrink-0"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLink ? 'Copied!' : 'Copy Link'}
              </button>
            </div>
            {showLocalLanUrls && (
              <div className="text-[11px] text-slate-300 pt-1">
                Same-Wi-Fi local URL:{' '}
                <span className="font-mono-num text-emerald-300">{room.lanUrls.join(' · ')}</span>
              </div>
            )}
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
                Players ({room.seats.length} / 6)
              </span>
              {room.isHost && room.seats.length < 6 && (
                <button
                  type="button"
                  onClick={() => onSend({ type: 'room:addCpu' })}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add CPU Bot
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {room.seats.map((seat) => {
                const isMe = seat.playerId === room.myPlayerId;
                return (
                  <div
                    key={seat.playerId}
                    className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border ${
                      isMe ? 'bg-amber-500/15 border-amber-400/60' : 'bg-white/5 border-white/15'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {seat.name} {isMe && <span className="text-xs text-amber-300">(You)</span>}
                      </div>
                      <div className="text-[11px] text-slate-300">
                        {seat.isHost ? 'Host' : seat.isCPU ? 'CPU Bot' : 'Player'} ·{' '}
                        <span className={seat.connected ? 'text-emerald-300' : 'text-amber-300'}>
                          {seat.isCPU ? 'Ready' : seat.connected ? 'Connected' : 'Connecting…'}
                        </span>
                      </div>
                    </div>

                    {room.isHost && !seat.isHost && (
                      <button
                        type="button"
                        onClick={() => onSend({ type: 'room:removeSeat', targetPlayerId: seat.playerId })}
                        title={`Remove ${seat.name}`}
                        className="p-1.5 rounded-lg text-slate-300 hover:text-rose-300 hover:bg-white/10"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Match Ruleset (Standard vs Chaos Mode) */}
          <div className="rounded-xl bg-black/25 border border-white/15 p-4 flex items-center justify-between gap-3 flex-wrap">
            <div>
              <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Flame className={`w-3.5 h-3.5 ${room.chaos ? 'text-red-400' : 'text-slate-400'}`} />
                <span>Match Ruleset</span>
              </div>
              <div className="text-sm font-bold text-white mt-0.5">
                {room.chaos
                  ? 'Chaos Mode (28–42 Starts · Max 6 Cards · Random Chaos Turn Every 2 Turns · +11 Chaos Cards)'
                  : 'Standard (Targets 16–24 · Classic 32 Cards)'}
              </div>
            </div>
            {room.isHost ? (
              <div className="inline-flex rounded-lg bg-black/40 p-1 border border-white/10">
                <button
                  type="button"
                  onClick={() => onSend({ type: 'room:setChaos', chaos: false })}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                    !room.chaos ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Standard
                </button>
                <button
                  type="button"
                  onClick={() => onSend({ type: 'room:setChaos', chaos: true })}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                    room.chaos ? 'bg-red-500 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Chaos Mode
                </button>
              </div>
            ) : (
              <span
                className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                  room.chaos
                    ? 'bg-red-500/20 border-red-400/60 text-red-200'
                    : 'bg-white/10 border-white/15 text-slate-200'
                }`}
              >
                {room.chaos ? 'Chaos Mode' : 'Standard'}
              </span>
            )}
          </div>

          <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3 flex-wrap">
            {room.isHost ? (
              <button
                type="button"
                disabled={room.seats.length < 2}
                onClick={() => onSend({ type: 'room:start' })}
                className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold text-base"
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

  const isSelfTarget = targetPlayer.idx === me.idx;
  const actions: ActionOption[] =
    canInteract && selectedCard
      ? getCardActionsForTarget(selectedCard.id, myPlayerAsEngine, targetAsEngine, isSelfTarget, Boolean(game.chaos))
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
    <main className="flex-1 w-full max-w-[1180px] mx-auto px-4 sm:px-6 py-4 flex flex-col gap-3.5">
      {/* Room Header Strip */}
      <div className="flex items-center justify-between gap-3 flex-wrap px-1">
        <div className="text-xs font-semibold text-slate-300 inline-flex items-center gap-2 flex-wrap">
          <Wifi className="w-3.5 h-3.5 text-amber-400" />
          <span>
            Room <strong className="font-mono-num text-amber-300">{room.code}</strong> ·{' '}
            {wsConnected ? 'Live Sync' : 'Reconnecting…'}
          </span>
          {game.chaos && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/20 border border-red-400/60 text-red-200 text-[11px] font-bold">
              <Flame className="w-3 h-3" />
              Chaos Mode
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onLeave}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/15 border border-white/15 inline-flex items-center gap-1.5"
        >
          <LogOut className="w-3.5 h-3.5" />
          Leave Room
        </button>
      </div>

      {game.chaos && !game.gameOver && (
        <div className="rounded-xl bg-red-950/55 border border-red-400/50 px-4 py-2.5 text-xs sm:text-sm text-red-100 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 font-bold">
            <Flame className="w-4 h-4 text-red-400 shrink-0" />
            <span>
              Random Chaos Turn in{' '}
              <span className="font-mono-num text-amber-300">
                {game.chaosCountdown ?? 1} {(game.chaosCountdown ?? 1) === 1 ? 'turn' : 'turns'}
              </span>
            </span>
            <span className="text-red-300/85 font-normal">· Every 2 turns · Max 6 cards (excess hits ALL)</span>
          </div>
          {game.lastChaosEvent && CHAOS_EVENTS[game.lastChaosEvent.kind] && (
            <div className="text-xs text-red-100/90">
              Last (T{game.lastChaosEvent.turnNumber}):{' '}
              <strong className="text-amber-200">
                {CHAOS_EVENTS[game.lastChaosEvent.kind].sym}{' '}
                {CHAOS_EVENTS[game.lastChaosEvent.kind].name}
              </strong>{' '}
              — {CHAOS_EVENTS[game.lastChaosEvent.kind].blurb}
            </div>
          )}
        </div>
      )}

      {game.lastChanceActive && !game.gameOver && (
        <div className="rounded-xl bg-amber-500/20 border border-amber-400/70 px-4 py-2.5 text-sm font-bold text-amber-100 flex items-center justify-between gap-3 flex-wrap">
          <span>
            Last chance! {activePlayer.name} gets one final turn to reach exact 0 for a draw.
          </span>
          <span className="text-xs font-semibold text-amber-300">∅ block ignored</span>
        </div>
      )}

      {/* All Players' Target Numbers */}
      <section className="flex flex-col gap-2">
        <span className="text-xs font-semibold text-slate-300">
          All Players&apos; Target Numbers{' '}
          {canInteract && selectedCard
            ? '— Click any active player card to target them'
            : '— Reach 0 to stay safe; last player to zero loses'}
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {game.players.map((p) => {
            const isTurn = p.idx === game.turnIdx && !p.finished;
            const isSelectedTarget = effectiveTargetIdx === p.idx && !p.finished;
            const isMe = p.idx === game.myIdx;
            const isImpacted = activeFx?.kind === 'play' && activeFx.targetIdx === p.idx;
            const approx = formatApprox(p.value);
            const activeStatuses: string[] = [];
            if (p.skipNextTurn) activeStatuses.push('∅ Turn Blocked');
            if (p.handCapActive) activeStatuses.push('⊂ Hand Capped (2)');
            if (p.doubleTurnNext) activeStatuses.push('⏩ 2-Card Turn Next');
            if (p.integralActive) activeStatuses.push('∫ Curse (+e · blocks d/dx)');
            if (p.limitActive) activeStatuses.push('lim Shield (blocks ×2/x²)');
            if (p.deltaActive) activeStatuses.push('Δ ×2 Curse (2× next number)');
            const statusTextClass = p.skipNextTurn
              ? 'text-rose-200 font-semibold'
              : p.handCapActive
              ? 'text-emerald-200 font-semibold'
              : p.integralActive
              ? 'text-violet-200 font-semibold'
              : p.limitActive
              ? 'text-teal-200 font-semibold'
              : p.deltaActive
              ? 'text-fuchsia-200 font-semibold'
              : '';
            const statusBorderClass = p.skipNextTurn
              ? 'bg-rose-950/40 border-rose-400/70 shadow-[0_0_20px_rgba(251,113,133,0.24)]'
              : p.handCapActive
              ? 'bg-emerald-950/40 border-emerald-400/70 shadow-[0_0_20px_rgba(52,211,153,0.22)]'
              : p.integralActive
              ? 'bg-violet-950/40 border-violet-400/65 shadow-[0_0_20px_rgba(167,139,250,0.22)]'
              : p.limitActive
              ? 'bg-teal-950/40 border-teal-400/65 shadow-[0_0_20px_rgba(45,212,191,0.22)]'
              : p.deltaActive
              ? 'bg-fuchsia-950/40 border-fuchsia-400/65 shadow-[0_0_20px_rgba(232,121,249,0.22)]'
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
                className={`relative text-left rounded-2xl p-4 border transition-all duration-200 ${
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
                    : 'bg-[#082018]/70 border-white/15 hover:bg-[#0b2a20]/80'
                }`}
              >
                <TargetImpactBadge event={activeFx} playerIdx={p.idx} durationMs={fxDurationMs} />
                <div
                  className={`flex flex-col gap-2 transition-opacity duration-150 ${
                    isImpacted ? 'opacity-0 pointer-events-none select-none' : 'opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-white truncate">
                      {p.name} {isMe && <span className="text-xs text-amber-300">(You)</span>}
                    </span>
                    <span className={`text-xs font-semibold shrink-0 ${p.finished ? 'text-emerald-300' : 'text-amber-300'}`}>
                      {p.finished
                        ? `Safe (#${p.finishOrder})`
                        : isTurn
                        ? activeFx !== null
                          ? 'Resolving…'
                          : isMe
                          ? 'Your Turn'
                          : p.isCPU
                          ? 'Thinking…'
                          : 'Acting…'
                        : `${p.handCount} cards`}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-2 bg-black/30 border border-white/10 rounded-xl px-3.5 py-2">
                    <span className="font-display font-bold text-2xl sm:text-3xl text-white font-mono-num">
                      {formatValue(p.value)}
                    </span>
                    {approx && <span className="font-mono-num text-[11px] text-slate-300">{approx}</span>}
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                    <span className={`truncate ${!p.finished ? statusTextClass : ''}`}>
                      {p.finished
                        ? 'Zeroed — Safe from losing'
                        : activeStatuses.length > 0
                        ? activeStatuses.join(' · ')
                        : !p.isCPU && !p.connected
                        ? 'Disconnected (waiting…)'
                        : 'No active effects'}
                    </span>
                    {!p.finished && canInteract && selectedCard && (
                      <span className="font-bold text-emerald-300 shrink-0">
                        {isSelectedTarget ? 'Targeted' : 'Click to target'}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Center Piles, Action Bar & Log */}
      <section className="rounded-2xl bg-black/25 border border-white/15 p-4 flex flex-col gap-3">
        <div className="grid grid-cols-2 md:grid-cols-[auto_auto_1fr] gap-4 items-center">
          <div className="flex flex-col items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-300">Draw Pile</span>
            <div className="w-[82px] h-[112px] rounded-xl bg-slate-900 border-2 border-amber-400/45 flex flex-col items-center justify-center shadow-[3px_3px_0_#091410,6px_6px_0_rgba(255,255,255,0.12)]">
              <span className="font-mono-num text-2xl font-bold text-amber-400">{game.drawPileCount}</span>
              <span className="text-[11px] text-slate-300">cards</span>
            </div>
          </div>

          <div className="flex flex-col items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-300">Discard</span>
            <div className="w-[82px] h-[112px] rounded-xl border border-dashed border-white/25 bg-white/5 flex items-center justify-center">
              {!game.topDiscard ? (
                <span className="text-xs text-slate-400">Empty</span>
              ) : (
                <DuelCard card={game.topDiscard} selectable={false} isSelected={false} compact />
              )}
            </div>
          </div>

          <div className="col-span-2 md:col-span-1 flex flex-col gap-2">
            <div className="text-sm sm:text-base text-slate-100 leading-snug">{game.lastLog}</div>
            {toast && (
              <div className="px-3.5 py-2 rounded-lg text-sm font-semibold bg-red-500/20 border border-red-400/55 text-red-100">
                {toast}
              </div>
            )}
          </div>
        </div>

        {canInteract && selectedCard && (
          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-300">
              {targetPlayer.idx === me.idx
                ? `On Your Target (${targetPlayer.name}):`
                : `On ${targetPlayer.name}'s Target:`}
            </span>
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
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-bold border transition-transform duration-150 hover:-translate-y-0.5 ${toneInfo.className}`}
                >
                  <span>{act.label}</span>
                  <span className="font-mono-num text-xs opacity-90">
                    {act.isSwapTargets ? '⇄' : '→'} {preview}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* My Hand Zone */}
      <section
        className={`rounded-2xl bg-[#082018]/65 border p-4 flex flex-col gap-3 ${
          canInteract ? 'border-amber-400/70 ring-1 ring-amber-400/25' : 'border-white/15'
        }`}
      >
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3 font-bold text-base">
            <span>{me.name}&apos;s Hand</span>
            <span className="text-xs font-semibold text-amber-400">
              {me.finished
                ? `Safe (#${me.finishOrder}) — Watching remaining players`
                : activeFx !== null && game.turnIdx === game.myIdx
                ? 'Resolving card effect…'
                : canInteract
                ? (game.playsRemaining ?? 1) > 1
                  ? `Double Turn (${game.playsRemaining} plays left!) — Pick a card & target`
                  : 'Your Turn — Pick a card, then choose any player above'
                : `Waiting for ${activePlayer.name}…`}
            </span>
          </div>
          <div className="text-xs text-slate-300">
            Your Target: <strong className="font-mono-num text-white">{formatValue(me.value)}</strong>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          {game.myHand.length === 0 ? (
            <span className="text-xs text-slate-300">No cards in hand.</span>
          ) : (
            game.myHand.map((c) => (
              <DuelCard
                key={c.uid}
                card={c}
                selectable={canInteract}
                isSelected={c.uid === selectedCardUid}
                onSelect={() => {
                  onCardClickTone();
                  onSelectCard(c.uid === selectedCardUid ? null : c.uid);
                }}
              />
            ))
          )}
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap pt-2 border-t border-white/10">
          <button
            type="button"
            disabled={!canInteract || selectedCardUid === null}
            onClick={() => {
              if (selectedCardUid !== null) {
                onSend({ type: 'game:discard', cardUid: selectedCardUid });
              }
            }}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/15 border border-white/15 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Discard Selected &amp; Pass
          </button>
        </div>
      </section>

      {/* LAN End-of-Match Overlay */}
      {game.gameOver && activeFx === null && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 sm:p-5" role="dialog" aria-modal="true">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#0d3528] border border-white/20 p-6 sm:p-7 shadow-2xl">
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

            <div className="flex flex-wrap gap-3">
              {game.replayHistory && game.initialDistances && (
                <button
                  type="button"
                  onClick={() => setShowReplay(true)}
                  className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-sm"
                >
                  View replay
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
                    className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
                  >
                    Play Again
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowReplay(false);
                      onSend({ type: 'game:returnLobby' });
                    }}
                    className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 font-semibold text-sm"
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
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 font-semibold text-sm"
              >
                Leave Room
              </button>
            </div>
          </div>
        </div>
      )}
      {game.gameOver && game.replayHistory && game.initialDistances && (
        <MatchReplayModal
          open={showReplay}
          onClose={() => setShowReplay(false)}
          players={game.players.map((p) => ({ idx: p.idx, name: p.name }))}
          initialDistances={game.initialDistances}
          history={game.replayHistory}
        />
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
    </main>
  );
}
