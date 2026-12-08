import React from 'react';
import type { Difficulty } from './ranks';

/**
 * Original rank emblems (not the Jedi Order crest):
 * Padawan = a single rising beam in a ring, Knight = crossed beams over a shield arc,
 * Master = a radiant ring of beams around a core.
 */
export const RankEmblem: React.FC<{ difficulty: Difficulty; color: string; size?: number | string; active?: boolean }> = ({
  difficulty, color, size = 120, active,
}) => (
  <svg
    viewBox="-60 -60 120 120"
    style={{ width: size, height: size, filter: active ? `drop-shadow(0 0 14px ${color})` : `drop-shadow(0 0 4px ${color}66)`, transition: 'filter 250ms ease' }}
    aria-hidden="true"
  >
    <defs>
      <radialGradient id={`rank-core-${difficulty}`} cx="0.5" cy="0.45" r="0.6">
        <stop offset="0" stopColor={color} stopOpacity="0.35" />
        <stop offset="1" stopColor="#05090f" stopOpacity="0.9" />
      </radialGradient>
    </defs>
    <circle r="54" fill={`url(#rank-core-${difficulty})`} stroke={color} strokeWidth="2" />
    <circle r="47" fill="none" stroke={color} strokeOpacity="0.35" strokeWidth="1" strokeDasharray="3 5" />
    <g stroke={color} strokeLinecap="round" fill="none">
      {difficulty === 'easy' && (
        <>
          <path d="M0 30 V-30" strokeWidth="5" />
          <path d="M0 30 V-30" strokeWidth="11" strokeOpacity="0.18" />
          <path d="M-9 30 H9" strokeWidth="4" />
          <circle cx="0" cy="38" r="2.5" fill={color} />
        </>
      )}
      {difficulty === 'medium' && (
        <>
          <path d="M-26 26 L22 -22 M26 26 L-22 -22" strokeWidth="5" />
          <path d="M-26 26 L22 -22 M26 26 L-22 -22" strokeWidth="11" strokeOpacity="0.16" />
          <path d="M-30 6 C-30 26 -16 38 0 42 C16 38 30 26 30 6" strokeWidth="3" strokeOpacity="0.8" />
        </>
      )}
      {difficulty === 'hard' && (
        <>
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d={i % 2 ? 'M0 -18 V-30' : 'M0 -16 V-38'} strokeWidth={i % 2 ? 3 : 4.5} transform={`rotate(${i * 30})`} />
          ))}
          <circle r="12" strokeWidth="4" />
          <circle r="4" fill={color} stroke="none" />
        </>
      )}
    </g>
  </svg>
);

export default RankEmblem;
