import React from 'react';
import { BadgeArtworkKey, MedalTier } from '../utils/badges';

interface BadgeEmblemProps {
  artwork: BadgeArtworkKey;
  earned: boolean;
  medalTier?: MedalTier;
  size?: 'sm' | 'md' | 'lg';
}

const MEDAL_PALETTE: Record<
  MedalTier,
  {
    outerFill: string;
    outerStroke: string;
    innerRing: string;
    glyphStroke: string;
    accentFill: string;
  }
> = {
  none: {
    outerFill: '#ECFDF5',
    outerStroke: '#047857',
    innerRing: '#10B981',
    glyphStroke: '#065F46',
    accentFill: '#D1FAE5',
  },
  bronze: {
    outerFill: '#FBF0E8',
    outerStroke: '#9A4B1E',
    innerRing: '#C46D3B',
    glyphStroke: '#7C3812',
    accentFill: '#F1D5C1',
  },
  silver: {
    outerFill: '#F1F5F9',
    outerStroke: '#475569',
    innerRing: '#94A3B8',
    glyphStroke: '#334155',
    accentFill: '#E2E8F0',
  },
  gold: {
    outerFill: '#FEF9C3',
    outerStroke: '#CA8A04',
    innerRing: '#EAB308',
    glyphStroke: '#A16207',
    accentFill: '#FDE047',
  },
};

export const BadgeEmblem: React.FC<BadgeEmblemProps> = ({
  artwork,
  earned,
  medalTier = 'none',
  size = 'md',
}) => {
  const sizeClass =
    size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-14 h-14' : 'w-11 h-11';

  const palette = MEDAL_PALETTE[medalTier];
  const outerFill = earned ? palette.outerFill : '#F8FAFC';
  const outerStroke = earned ? palette.outerStroke : '#CBD5E1';
  const innerRing = earned ? palette.innerRing : '#E2E8F0';
  const glyphStroke = earned ? palette.glyphStroke : '#94A3B8';
  const accentFill = earned ? palette.accentFill : 'none';

  return (
    <div className={`${sizeClass} relative shrink-0 flex items-center justify-center`}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
        aria-hidden="true"
      >
        {/* Outer Octagon / Seal Silhouette */}
        <path
          d="M32 4L49.5 11.2L56.8 28.8L49.5 46.5L32 53.8L14.5 46.5L7.2 28.8L14.5 11.2L32 4Z"
          transform="translate(0 3)"
          fill={outerFill}
          stroke={outerStroke}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle
          cx="32"
          cy="32"
          r="19"
          stroke={innerRing}
          strokeWidth="1.25"
          strokeDasharray={earned ? undefined : '3 3'}
        />

        {/* Specific Emblem Iconography */}
        {artwork === 'deed' && (
          <g stroke={glyphStroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M23 21H37L41 25V42H23V21Z" />
            <path d="M27 29H37" />
            <path d="M27 34H34" />
            <path d="M35 39L37.5 36.5L40 39" />
          </g>
        )}

        {artwork === 'pledge' && (
          <g stroke={glyphStroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 23C22 21.3 23.3 20 25 20H39C40.7 20 42 21.3 42 23V40C42 41.7 40.7 43 39 43H25C23.3 43 22 41.7 22 40V23Z" />
            <path d="M27 31.5L30.5 35L37.5 27.5" />
          </g>
        )}

        {(artwork === 'ledger_1' ||
          artwork === 'ledger_7' ||
          artwork === 'ledger_15' ||
          artwork === 'ledger_30') && (
          <g>
            <rect
              x="21"
              y="22"
              width="22"
              height="20"
              rx="3"
              stroke={glyphStroke}
              strokeWidth="2"
            />
            <path
              d="M21 27.5H43M27 20V23.5M37 20V23.5"
              stroke={glyphStroke}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <text
              x="32"
              y="38.2"
              textAnchor="middle"
              fill={glyphStroke}
              fontSize="10"
              fontWeight="700"
              fontFamily="monospace"
            >
              {artwork === 'ledger_1'
                ? '1D'
                : artwork === 'ledger_7'
                ? '7D'
                : artwork === 'ledger_15'
                ? '15'
                : '30'}
            </text>
          </g>
        )}

        {(artwork === 'map_1' ||
          artwork === 'map_2' ||
          artwork === 'map_3' ||
          artwork === 'map_4' ||
          artwork === 'map_5') && (
          <g>
            <path
              d="M32 19L35.4 26.2L43.2 27.2L37.5 32.6L38.9 40.4L32 36.7L25.1 40.4L26.5 32.6L20.8 27.2L28.6 26.2L32 19Z"
              stroke={glyphStroke}
              strokeWidth="1.8"
              strokeLinejoin="round"
              fill={accentFill}
            />
            <text
              x="32"
              y="34.5"
              textAnchor="middle"
              fill={glyphStroke}
              fontSize="9.5"
              fontWeight="700"
              fontFamily="monospace"
            >
              {artwork.slice(-1)}
            </text>
          </g>
        )}

        {artwork === 'master' && (
          <g stroke={glyphStroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M21 38L23.5 25.5L29.5 30.5L32 22.5L34.5 30.5L40.5 25.5L43 38H21Z"
              fill={accentFill}
            />
            <path d="M22 41.5H42" />
          </g>
        )}
      </svg>
    </div>
  );
};
