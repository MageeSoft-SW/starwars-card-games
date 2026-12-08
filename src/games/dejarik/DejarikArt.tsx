// Original holographic creature glyphs for the Dejarik pieces. Each is drawn in a 40×40 box
// centred on 0,0 (feet near y = 14) with currentColor, so a team colour can tint it.
// These are our own stylised silhouettes, not likenesses of any film prop.

import React from 'react';
import type { CreatureId } from './board';

const Ghhhk: React.FC = () => (
  <g>
    {/* Low spined crawler with one large eye */}
    <path d="M-15 10 C-15 -2 -6 -7 2 -7 C10 -7 16 -1 15 7 L13 10 Z" />
    <path d="M-10 -3 L-8 -11 L-5 -5 L-2 -13 L1 -7 L4 -12 L6 -6 L10 -9 L10 -3 Z" opacity="0.85" />
    <path d="M-12 10 L-13 15 M-5 10 L-6 15 M4 10 L5 15 M11 10 L12 15" fill="none" strokeWidth="2.2" />
    <circle cx="9" cy="1" r="3.4" fill="var(--dj-eye, #fff)" stroke="none" />
    <circle cx="10" cy="1" r="1.4" fill="#000" stroke="none" opacity="0.7" />
  </g>
);

const Houjix: React.FC = () => (
  <g>
    {/* Hunched brawler: broad shoulders, small head, heavy fists */}
    <path d="M-12 -4 C-12 -10 -6 -12 0 -12 C6 -12 12 -10 12 -4 L9 6 L-9 6 Z" />
    <circle cx="0" cy="-14" r="3.6" />
    <path d="M-12 -4 C-16 0 -17 6 -15 10 M12 -4 C16 0 17 6 15 10" fill="none" strokeWidth="3.6" />
    <circle cx="-15" cy="11" r="2.8" />
    <circle cx="15" cy="11" r="2.8" />
    <path d="M-6 6 L-7 15 M6 6 L7 15" fill="none" strokeWidth="3.4" />
    <path d="M-2 -15 L-1.2 -14.2 M2 -15 L1.2 -14.2" stroke="var(--dj-eye, #fff)" strokeWidth="1" />
  </g>
);

const Savrip: React.FC = () => (
  <g>
    {/* Towering long-armed hulk with a ridged crown */}
    <path d="M-8 -6 C-9 -13 -4 -16 0 -16 C4 -16 9 -13 8 -6 L7 6 L-7 6 Z" />
    <path d="M-4 -16 L-3 -19 L-1 -16.5 L1 -19.5 L2 -16.5 L4 -19 L4.5 -15.5 Z" opacity="0.9" />
    <path d="M-8 -6 C-14 -2 -15 6 -14 14 M8 -6 C14 -2 15 6 14 14" fill="none" strokeWidth="3" />
    <path d="M-16 15 L-14 13 L-12 15 M12 15 L14 13 L16 15" fill="none" strokeWidth="1.6" />
    <path d="M-4 6 L-4 15 M4 6 L4 15" fill="none" strokeWidth="3.4" />
    <path d="M-3 -10 h2 M1 -10 h2" stroke="var(--dj-eye, #fff)" strokeWidth="1.2" />
  </g>
);

const Strider: React.FC = () => (
  <g>
    {/* Long-legged walker with a stretched neck and a balancing tail */}
    <path d="M-7 -2 C-7 -6 -2 -7 3 -6 C7 -5 8 -2 6 1 C3 3 -4 3 -7 -2 Z" />
    <path d="M4 -5 C6 -10 7 -14 10 -17" fill="none" strokeWidth="2.6" />
    <path d="M8 -18 C10 -20 14 -19 15 -17 L10 -16 Z" />
    <path d="M-7 -2 C-12 -3 -15 -1 -17 3" fill="none" strokeWidth="2" />
    <path d="M-3 1 L-6 8 L-4 15 M3 1 L6 8 L4 15" fill="none" strokeWidth="2.2" strokeLinejoin="round" />
    <circle cx="12" cy="-18" r="0.9" fill="var(--dj-eye, #fff)" stroke="none" />
  </g>
);

const Ngok: React.FC = () => (
  <g>
    {/* Prowling quadruped with a swept-back crest and a whip tail */}
    <path d="M-12 2 C-12 -4 -4 -6 4 -5 C9 -4 12 -2 12 2 C10 5 -8 6 -12 2 Z" />
    <path d="M10 -3 C12 -8 15 -9 17 -7 C18 -5 16 -2 12 -1 Z" />
    <path d="M12 -8 L8 -14 L13 -10 L11 -16 L15 -9" fill="none" strokeWidth="1.4" />
    <path d="M-12 1 C-16 -2 -18 -6 -16 -11" fill="none" strokeWidth="1.8" />
    <path d="M-9 4 L-11 14 M-4 5 L-4 14 M5 5 L5 14 M9 4 L11 14" fill="none" strokeWidth="2.4" />
    <circle cx="15" cy="-6" r="0.9" fill="var(--dj-eye, #fff)" stroke="none" />
  </g>
);

const Monnok: React.FC = () => (
  <g>
    {/* Squat, heavy-browed guardian with curled horns and a wide stance */}
    <path d="M-13 8 C-15 -4 -8 -10 0 -10 C8 -10 15 -4 13 8 Z" />
    <path d="M-7 -9 C-12 -14 -14 -9 -11 -6 M7 -9 C12 -14 14 -9 11 -6" fill="none" strokeWidth="2.2" />
    <path d="M-5 -4 h3 M2 -4 h3" stroke="var(--dj-eye, #fff)" strokeWidth="1.3" />
    <path d="M-4 2 L-2 4 L0 2 L2 4 L4 2" fill="none" stroke="var(--dj-eye, #fff)" strokeWidth="0.8" opacity="0.8" />
    <path d="M-10 8 L-12 15 M-4 8 L-4 15 M4 8 L4 15 M10 8 L12 15" fill="none" strokeWidth="2.8" />
  </g>
);

const Klorslug: React.FC = () => (
  <g>
    {/* Segmented slug rearing up, with grasping forelimbs */}
    <path d="M-16 14 C-16 8 -10 6 -4 6 C2 6 4 2 3 -4 C2 -10 6 -14 10 -13 C14 -12 15 -8 13 -4 C11 2 10 8 6 12 C3 15 -8 15 -16 14 Z" />
    <path d="M-12 8 L-11 14 M-6 7 L-6 14 M0 6 L1 13" stroke="#000" strokeOpacity="0.35" strokeWidth="0.9" />
    <path d="M5 -4 C1 -4 -1 -2 -2 1 M6 0 C2 1 0 3 0 5" fill="none" strokeWidth="1.6" />
    <path d="M8 -13 L6 -17 M12 -13 L13 -17" fill="none" strokeWidth="1.2" />
    <circle cx="9" cy="-9" r="1" fill="var(--dj-eye, #fff)" stroke="none" />
    <circle cx="12.5" cy="-9" r="1" fill="var(--dj-eye, #fff)" stroke="none" />
  </g>
);

const Molator: React.FC = () => (
  <g>
    {/* Hulking tusked beast on thick legs, head low and armoured */}
    <path d="M-13 6 C-14 -4 -6 -9 2 -9 C8 -9 12 -6 12 0 L12 6 Z" />
    <path d="M9 -6 C14 -8 18 -5 17 0 C16 3 12 4 9 2 Z" />
    <path d="M14 2 C16 5 18 5 19 3 M12 3 C13 7 15 8 17 7" fill="none" strokeWidth="1.4" />
    <path d="M-8 -8 L-6 -12 L-3 -9 L0 -13 L3 -9 L6 -12 L7 -8" opacity="0.9" />
    <path d="M-10 6 L-10 15 M-3 6 L-3 15 M4 6 L4 15 M10 6 L10 15" fill="none" strokeWidth="3.4" />
    <circle cx="14" cy="-3" r="0.9" fill="var(--dj-eye, #fff)" stroke="none" />
  </g>
);

const ART: Record<CreatureId, React.FC> = {
  ghhhk: Ghhhk, houjix: Houjix, savrip: Savrip, strider: Strider,
  ngok: Ngok, monnok: Monnok, klorslug: Klorslug, molator: Molator,
};

/** Creature glyph as SVG children (no wrapper), for use inside the board. */
export const CreatureGlyph: React.FC<{ kind: CreatureId }> = ({ kind }) => {
  const Art = ART[kind];
  return (
    <g fill="currentColor" stroke="currentColor" strokeWidth="0.6" strokeLinecap="round">
      <Art />
    </g>
  );
};

/** Standalone creature icon for panels and the rules chart. */
export const CreatureIcon: React.FC<{ kind: CreatureId; color: string; size?: string; title?: string }> = ({ kind, color, size = '2.2em', title }) => (
  <svg viewBox="-21 -21 42 42" width={size} height={size} style={{ color, flexShrink: 0, filter: `drop-shadow(0 0 4px ${color})` }} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
    <CreatureGlyph kind={kind} />
  </svg>
);

export const TEAM_COLOR = { blue: '#5cc8ff', red: '#ff6a5c' } as const;
