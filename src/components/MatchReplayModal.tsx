import React from 'react';
import { X } from 'lucide-react';
import type { ReplayEntry, ReplayPlayerDistance } from '../game/lanTypes';

interface MatchReplayModalProps {
  open: boolean;
  onClose: () => void;
  players: Array<{ idx: number; name: string }>;
  initialDistances: ReplayPlayerDistance[];
  history: ReplayEntry[];
}

const SERIES_COLORS = [
  '#fbbf24', // amber
  '#34d399', // emerald
  '#38bdf8', // sky
  '#f472b6', // pink
  '#a78bfa', // violet
  '#fb7185', // rose
];

export default function MatchReplayModal({
  open,
  onClose,
  players,
  initialDistances,
  history,
}: MatchReplayModalProps) {
  if (!open) return null;

  // Build distance series: index 0 = initial state, index k = after history[k-1]
  const snapshots: ReplayPlayerDistance[][] = [
    initialDistances,
    ...history.map((entry) => entry.distances),
  ];
  const pointCount = snapshots.length;

  let maxDist = 1;
  for (const snap of snapshots) {
    for (const item of snap) {
      if (Number.isFinite(item.dist) && item.dist > maxDist) {
        maxDist = item.dist;
      }
    }
  }
  const yCeiling = Math.max(5, Math.ceil(maxDist * 1.1));

  const W = 640;
  const H = 220;
  const padL = 44;
  const padR = 18;
  const padT = 16;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const getX = (stepIdx: number): number => {
    if (pointCount <= 1) return padL + plotW / 2;
    return padL + (stepIdx / (pointCount - 1)) * plotW;
  };

  const getY = (dist: number): number => {
    const clamped = Math.max(0, Math.min(yCeiling, Number.isFinite(dist) ? dist : yCeiling));
    return padT + plotH - (clamped / yCeiling) * plotH;
  };

  const yTicks = [0, Math.round(yCeiling / 2), yCeiling];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Match Replay"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-2xl bg-[#0d3528] border border-white/20 p-4 sm:p-6 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl animate-panel-in"
      >
        <div className="flex items-center justify-between gap-3 mb-4 shrink-0">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">Match Replay</h2>
            <p className="text-xs text-slate-300">
              Distance to 0 across {history.length} {history.length === 1 ? 'turn' : 'turns'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close replay"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-slate-200 active:scale-[0.97]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* SVG Line Chart */}
        <div className="rounded-xl bg-black/30 border border-white/15 p-3 mb-4 shrink-0">
          <div className="flex flex-wrap items-center gap-3 mb-2">
            {players.map((p, i) => {
              const color = SERIES_COLORS[i % SERIES_COLORS.length];
              return (
                <div key={p.idx} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: color }}
                  />
                  <span>{p.name}</span>
                </div>
              );
            })}
          </div>

          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-44 sm:h-52 overflow-visible"
            role="img"
            aria-label="Line chart of each player's distance to zero by turn"
          >
            {/* Horizontal grid lines & Y labels */}
            {yTicks.map((tick) => {
              const y = getY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={W - padR}
                    y2={y}
                    stroke="rgba(255,255,255,0.12)"
                    strokeDasharray={tick === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill="rgba(203,213,225,0.8)"
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {/* Axes */}
            <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="rgba(255,255,255,0.25)" />
            <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="rgba(255,255,255,0.25)" />

            {/* X-axis start & end turn labels */}
            <text
              x={getX(0)}
              y={H - 8}
              textAnchor="middle"
              fill="rgba(203,213,225,0.8)"
              fontSize="10"
              fontFamily="monospace"
            >
              Start
            </text>
            {pointCount > 1 && (
              <text
                x={getX(pointCount - 1)}
                y={H - 8}
                textAnchor="middle"
                fill="rgba(203,213,225,0.8)"
                fontSize="10"
                fontFamily="monospace"
              >
                T{history.length}
              </text>
            )}

            {/* Player polylines & markers */}
            {players.map((p, pOrder) => {
              const color = SERIES_COLORS[pOrder % SERIES_COLORS.length];
              const coords = snapshots.map((snap, stepIdx) => {
                const entry = snap.find((d) => d.idx === p.idx);
                const dist = entry ? entry.dist : 0;
                return {
                  x: getX(stepIdx),
                  y: getY(dist),
                  dist,
                  valueStr: entry?.valueStr ?? '0',
                  stepIdx,
                };
              });
              const pointsAttr = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
              return (
                <g key={p.idx}>
                  <polyline
                    fill="none"
                    stroke={color}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={pointsAttr}
                  />
                  {coords.map((c) => (
                    <circle
                      key={c.stepIdx}
                      cx={c.x}
                      cy={c.y}
                      r={pointCount > 24 ? 2.2 : 3.4}
                      fill={color}
                      stroke="#082018"
                      strokeWidth="1"
                    >
                      <title>
                        {`${p.name} · ${c.stepIdx === 0 ? 'Start' : `Turn ${c.stepIdx}`}: ${c.valueStr} (dist ${c.dist.toFixed(2)})`}
                      </title>
                    </circle>
                  ))}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Scrollable Move List */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain rounded-xl bg-black/25 border border-white/15 divide-y divide-white/10">
          {history.length === 0 ? (
            <div className="p-4 text-xs text-slate-300 text-center">No turns were recorded.</div>
          ) : (
            history.map((entry, idx) => (
              <div key={`${entry.turnNumber}-${idx}`} className="p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono-num px-1.5 py-0.5 rounded bg-white/10 text-amber-300 font-bold">
                      T{entry.turnNumber}
                    </span>
                    <strong className="text-white">{entry.actorName}</strong>
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-200 font-mono-num font-bold">
                      {entry.cardSym}
                    </span>
                    <span className="text-slate-300">{entry.cardName}</span>
                  </div>
                  {entry.kind === 'discard' ? (
                    <span className="text-slate-300 italic">Discarded &amp; passed</span>
                  ) : (
                    <span className="text-slate-200 font-mono-num">
                      {entry.targetName ? `on ${entry.targetName}: ` : ''}
                      {entry.beforeStr} {entry.cardId === 'swap' ? '⇄' : '→'} {entry.afterStr}
                    </span>
                  )}
                </div>

                {entry.kind === 'play' && entry.actionDesc && (
                  <div className="text-[11px] text-slate-300">{entry.actionDesc}</div>
                )}

                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-300">
                  {entry.distances.map((d) => (
                    <span key={d.idx}>
                      <span className="text-slate-200 font-medium">{d.name}:</span>{' '}
                      <span className="font-mono-num text-white">{d.valueStr}</span>{' '}
                      <span className={d.finished ? 'text-emerald-300 font-semibold' : 'text-slate-400'}>
                        ({d.finished ? '0 · safe' : `d=${d.dist.toFixed(2)}`})
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="mt-4 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm active:scale-[0.98]"
          >
            Close Replay
          </button>
        </div>
      </div>
    </div>
  );
}
