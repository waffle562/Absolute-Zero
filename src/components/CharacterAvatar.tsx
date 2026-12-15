import React from 'react';
import { CHARACTERS, type CharacterId } from '../game/characters';

export type CharacterAvatarSize = 'sm' | 'md' | 'lg' | 'xl';
export type CharacterAvatarMood = 'idle' | 'acting' | 'danger';

interface CharacterAvatarProps {
  characterId: CharacterId;
  size?: CharacterAvatarSize;
  mood?: CharacterAvatarMood;
  className?: string;
}

export const CharacterAvatar: React.FC<CharacterAvatarProps> = React.memo(
  ({ characterId, size = 'md', mood = 'idle', className = '' }) => {
    const ch = CHARACTERS[characterId];
    const dims =
      size === 'sm'
        ? 'w-9 h-9 rounded-xl'
        : size === 'lg'
        ? 'w-14 h-14 sm:w-16 sm:h-16 rounded-2xl'
        : size === 'xl'
        ? 'w-20 h-20 sm:w-24 sm:h-24 rounded-2xl'
        : 'w-11 h-11 rounded-xl';

    const moodBorderClass =
      mood === 'danger'
        ? 'border-rose-400/80 ring-2 ring-rose-400/45 shadow-[0_0_20px_rgba(244,63,94,0.38)]'
        : mood === 'acting'
        ? 'border-sky-300/80 ring-2 ring-sky-300/45 shadow-[0_0_20px_rgba(56,189,248,0.35)]'
        : 'border-white/20';

    const isImp = characterId === 'modulo_imp';
    const isSovereign = characterId === 'singularity' || characterId === 'asymptote';
    const isBaron = characterId === 'vector_baron' || characterId === 'gauss';

    return (
      <div
        className={`relative shrink-0 overflow-hidden border flex items-center justify-center shadow-md select-none transition-all duration-300 ${dims} ${moodBorderClass} ${className}`}
        style={{
          background: `radial-gradient(circle at 30% 25%, ${ch.primaryHex}55, ${ch.secondaryHex}ee 85%)`,
        }}
        title={`${ch.name} — ${ch.title} (${ch.formulaBadge})`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 64 64" className="w-full h-full">
          {/* Geometric background aura ring */}
          <circle
            cx="32"
            cy="32"
            r="26"
            fill="none"
            stroke={ch.primaryHex}
            strokeOpacity="0.45"
            strokeWidth="1.5"
            strokeDasharray={isSovereign ? '4 3' : 'none'}
          />

          {/* Shoulders / Cloak */}
          <path
            d="M14 58 C14 45, 22 41, 32 41 C42 41, 50 45, 50 58 Z"
            fill={ch.secondaryHex}
            stroke={ch.primaryHex}
            strokeWidth="1.6"
          />

          {/* Horns / Crown / Geometric Crest depending on character */}
          {isImp && (
            <>
              <path d="M21 20 L15 9 L26 16 Z" fill={ch.primaryHex} />
              <path d="M43 20 L49 9 L38 16 Z" fill={ch.primaryHex} />
            </>
          )}
          {isBaron && (
            <path
              d="M19 18 L24 9 L32 15 L40 9 L45 18 Z"
              fill={ch.primaryHex}
              fillOpacity="0.9"
            />
          )}
          {isSovereign && (
            <>
              <path
                d="M16 17 L22 7 L32 13 L42 7 L48 17"
                fill="none"
                stroke={ch.primaryHex}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="32" cy="10" r="2.6" fill="#fef08a" />
            </>
          )}

          {/* Head Silhouette */}
          <circle
            cx="32"
            cy="27"
            r="12"
            fill="#0f172a"
            stroke={ch.primaryHex}
            strokeWidth="1.8"
          />

          {/* Glowing Analytical Visor / Eyes */}
          {characterId === 'ada' || characterId === 'euler' ? (
            <rect
              x="22"
              y="23.5"
              width="20"
              height="6"
              rx="3"
              fill={ch.primaryHex}
              fillOpacity="0.88"
            />
          ) : (
            <>
              <ellipse cx="27" cy="26.5" rx="2.4" ry="2.2" fill={ch.primaryHex} />
              <ellipse cx="37" cy="26.5" rx="2.4" ry="2.2" fill={ch.primaryHex} />
            </>
          )}

          {/* Subtle playful grin for Imp, composed geometric line for scholars */}
          {isImp ? (
            <path
              d="M26 32 Q32 36.5 38 32"
              fill="none"
              stroke={ch.primaryHex}
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          ) : (
            <path
              d="M27.5 33 L36.5 33"
              fill="none"
              stroke={ch.primaryHex}
              strokeOpacity="0.7"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          )}

          {/* Formula Crest at bottom */}
          <rect
            x="15"
            y="47"
            width="34"
            height="13"
            rx="4"
            fill="#020617"
            fillOpacity="0.82"
            stroke={ch.primaryHex}
            strokeOpacity="0.6"
            strokeWidth="1"
          />
          <text
            x="32"
            y="56.5"
            textAnchor="middle"
            fill="#f8fafc"
            fontSize="8.2"
            fontWeight="700"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          >
            {ch.formulaBadge}
          </text>
        </svg>
      </div>
    );
  }
);
