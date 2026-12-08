// Original holo-style game icons (24×24, stroke-based, use currentColor).
// Replaces emoji in logs, banners and status text so the UI has one consistent visual language.

import React from 'react';

export interface GameIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  title?: string;
}

const Icon: React.FC<GameIconProps & { children: React.ReactNode }> = ({ size = '1.25em', title, children, style, ...rest }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.7}
    strokeLinecap="round"
    strokeLinejoin="round"
    role={title ? 'img' : undefined}
    aria-hidden={title ? undefined : true}
    aria-label={title}
    style={{ flexShrink: 0, verticalAlign: '-0.2em', ...style }}
    {...rest}
  >
    {children}
  </svg>
);

/** Card being pulled from a deck. */
export const DrawIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <rect x="3" y="6" width="10" height="14" rx="2" opacity="0.45" />
    <rect x="9" y="3" width="10" height="14" rx="2" />
    <path d="M14 8v4M12 10l2 2 2-2" />
  </Icon>
);

/** Side card with ± glyph. */
export const SideCardIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <rect x="6" y="3" width="12" height="18" rx="2.2" />
    <path d="M12 8v4M10 10h4M10 15.5h4" />
  </Icon>
);

/** Raised holo-shield: stand / lock in. */
export const StandIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <path d="M12 3l7 3v5c0 4.6-3 8-7 10-4-2-7-5.4-7-10V6z" />
    <path d="M9 12l2.2 2.2L15.5 10" />
  </Icon>
);

/** Twin chevrons: pass the turn. */
export const EndTurnIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <path d="M5 6l6 6-6 6M12 6l6 6-6 6" />
  </Icon>
);

/** Fractured starburst: bust. */
export const BustIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <path d="M12 2.5l1.6 5.2 5-2.4-2.4 5 5.3 1.7-5.3 1.7 2.4 5-5-2.4L12 21.5l-1.6-5.2-5 2.4 2.4-5L2.5 12l5.3-1.7-2.4-5 5 2.4z" />
  </Icon>
);

/** Targeting reticle: a perfect 20. */
export const PerfectIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="7.5" />
    <circle cx="12" cy="12" r="2.5" />
    <path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4" />
  </Icon>
);

/** Winged crest: round / match victory. */
export const VictoryIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <path d="M12 4l2 4.2 4.6.6-3.3 3.2.8 4.6L12 14.4l-4.1 2.2.8-4.6-3.3-3.2L10 8.2z" />
    <path d="M3 9c0 5 2.5 8.5 6.5 10.5M21 9c0 5-2.5 8.5-6.5 10.5" opacity="0.6" />
  </Icon>
);

/** Broken ring: void / replayed round. */
export const VoidIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
    <path d="M19.8 4.5v3.8H16" />
    <path d="M9 9l6 6" opacity="0.7" />
  </Icon>
);

/** Original astromech-style droid head: AI opponent. */
export const DroidIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <path d="M5 13a7 7 0 0 1 14 0" />
    <rect x="5" y="13" width="14" height="7" rx="1.5" />
    <circle cx="12" cy="9.3" r="1.8" />
    <path d="M8 16.5h3M14.5 16.5h1.5" />
    <path d="M12 3.5V6" opacity="0.6" />
  </Icon>
);

/** Pulsing comm-link dots: thinking. */
export const ThinkingIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <circle cx="6" cy="12" r="1.6" fill="currentColor"><animate attributeName="opacity" values="1;.25;1" dur="1.2s" repeatCount="indefinite" /></circle>
    <circle cx="12" cy="12" r="1.6" fill="currentColor"><animate attributeName="opacity" values="1;.25;1" dur="1.2s" begin=".2s" repeatCount="indefinite" /></circle>
    <circle cx="18" cy="12" r="1.6" fill="currentColor"><animate attributeName="opacity" values="1;.25;1" dur="1.2s" begin=".4s" repeatCount="indefinite" /></circle>
  </Icon>
);

/** Two crossing arrows over a card: shuffle / reshuffle. */
export const ShuffleIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <path d="M3 7h3.5c2.8 0 4.2 1.4 5.5 5s2.7 5 5.5 5H21" />
    <path d="M3 17h3.5c1.3 0 2.3-.3 3.1-1M14.4 8c.8-.7 1.8-1 3.1-1H21" />
    <path d="M18.5 4.5L21 7l-2.5 2.5M18.5 14.5L21 17l-2.5 2.5" />
  </Icon>
);

/** Spike die. */
export const DiceIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
    <path d="M12 7.5l1.2 3.3 3.3 1.2-3.3 1.2L12 16.5l-1.2-3.3L7.5 12l3.3-1.2z" fill="currentColor" stroke="none" />
  </Icon>
);

/** Shift: spiral sweep. */
export const ShiftIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <path d="M12 12a2 2 0 1 1 2-2 4 4 0 1 1-4-4 6 6 0 1 1-6 6 8 8 0 0 1 8-8" />
  </Icon>
);

/** Stacked credit chips. */
export const ChipsIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <ellipse cx="12" cy="7" rx="7" ry="2.8" />
    <path d="M5 7v4c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V7M5 11v4c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8v-4" />
  </Icon>
);

/** Plus card from the deck: gain. */
export const GainIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <rect x="5" y="3" width="12" height="17" rx="2" />
    <path d="M11 8.5v6M8 11.5h6" />
    <path d="M19.5 7v9" opacity="0.5" />
  </Icon>
);

/** Two cards trading places: swap. */
export const SwapIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <rect x="2.5" y="6" width="8" height="12" rx="1.6" />
    <rect x="13.5" y="6" width="8" height="12" rx="1.6" />
    <path d="M9 3.5c2-1.5 4-1.5 6 0M15 20.5c-2 1.5-4 1.5-6 0" />
  </Icon>
);

/** Face-down hand tossed away: junk / fold. */
export const JunkIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <rect x="4" y="6" width="10" height="14" rx="2" transform="rotate(-12 9 13)" />
    <path d="M16 6l5 5M21 6l-5 5" />
  </Icon>
);

/** Tick in a ring: check / ready. */
export const CheckIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M8.5 12.2l2.4 2.4 4.6-5" />
  </Icon>
);

/** Rising bars: raise / bet. */
export const RaiseIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <path d="M5 20v-5M10 20v-9M15 20v-6M20 20V5" />
    <path d="M16.5 7.5L20 4l3.5 3.5" opacity="0.7" />
  </Icon>
);

/** Hourglass-ish holo timer: waiting. */
export const WaitingIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <path d="M7 3h10M7 21h10M8 3c0 4.5 8 4.5 8 9s-8 4.5-8 9M16 3c0 4.5-8 4.5-8 9" />
  </Icon>
);

/** Dealer button / table marker. */
export const DealIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <rect x="4" y="4" width="9" height="13" rx="1.6" transform="rotate(-10 8.5 10.5)" />
    <rect x="11" y="6" width="9" height="13" rx="1.6" transform="rotate(10 15.5 12.5)" />
  </Icon>
);

/** Holo-comm antenna: online / multiplayer. */
export const CommIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <path d="M12 13v8M9 21h6" />
    <circle cx="12" cy="11" r="2" />
    <path d="M7.8 6.8a6 6 0 0 0 0 8.4M16.2 6.8a6 6 0 0 1 0 8.4M5 4a10 10 0 0 0 0 14M19 4a10 10 0 0 1 0 14" opacity="0.7" />
  </Icon>
);

/** Dim bullet for unknown actions. */
export const DotIcon: React.FC<GameIconProps> = p => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" />
  </Icon>
);
