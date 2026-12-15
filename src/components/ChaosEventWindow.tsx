import React, { useEffect } from 'react';
import { Flame } from 'lucide-react';
import { CHAOS_EVENTS, type ChaosEventKind } from '../game/chaos';

export interface ChaosEventNotice {
  kind: ChaosEventKind;
  turnNumber: number;
  detail?: string;
}

interface ChaosEventWindowProps {
  event: ChaosEventNotice | null;
  onDismiss: () => void;
}

export const ChaosEventWindow: React.FC<ChaosEventWindowProps> = ({ event, onDismiss }) => {
  useEffect(() => {
    if (!event) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [event, onDismiss]);

  if (!event) return null;
  const meta = CHAOS_EVENTS[event.kind];
  if (!meta) return null;

  return (
    <div
      onClick={onDismiss}
      role="dialog"
      aria-modal="true"
      aria-label={`Chaos Event: ${meta.name}`}
      className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => {
          e.stopPropagation();
          onDismiss();
        }}
        className="w-full max-w-sm rounded-2xl border-2 border-red-400/75 bg-gradient-to-b from-[#2b0713]/98 via-[#18040b]/98 to-[#0d0206]/98 p-5 text-center shadow-[0_0_52px_rgba(239,68,68,0.42)] space-y-3.5 animate-panel-in cursor-pointer"
      >
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/20 border border-red-400/45 text-[11px] font-extrabold uppercase tracking-wider text-red-200">
          <Flame className="w-3.5 h-3.5 text-red-400 shrink-0" />
          <span>Chaos Event · Turn {event.turnNumber}</span>
        </div>

        <div className="w-16 h-16 mx-auto rounded-2xl bg-red-500/20 border-2 border-amber-400/75 flex items-center justify-center shadow-[0_0_26px_rgba(245,158,11,0.32)]">
          <span className="font-mono-num text-3xl sm:text-4xl font-extrabold text-amber-300 leading-none">
            {meta.sym}
          </span>
        </div>

        <div className="space-y-1.5">
          <h2 className="font-display text-2xl font-extrabold text-white tracking-tight">
            {meta.name}
          </h2>
          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
            {meta.blurb}
          </p>
        </div>

        {event.detail && (
          <div className="rounded-xl bg-black/45 border border-red-400/35 px-3 py-2 text-xs font-semibold text-amber-200 break-words">
            {event.detail}
          </div>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDismiss();
          }}
          className="w-full min-h-[44px] px-5 py-2 rounded-xl bg-red-500 hover:bg-red-400 active:scale-[0.98] text-white font-bold text-sm transition-all"
        >
          Continue
        </button>
      </div>
    </div>
  );
};
