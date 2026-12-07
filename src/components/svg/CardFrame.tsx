import React from 'react';
import { ACCENTS, CARD_H, CARD_W, DEF, type Accent } from './theme';

interface CardFrameProps {
  accent: Accent;
  /** Split the inner panel diagonally between two accents (e.g. dual ± cards). */
  splitAccent?: Accent;
  children?: React.ReactNode;
}

/**
 * Common card chassis drawn in a 100×140 viewBox: brushed-metal rim, dark body,
 * circuit-trace bands top and bottom, and a glowing accent panel in the middle.
 */
export const CardFrame: React.FC<CardFrameProps> = ({ accent, splitAccent, children }) => {
  const c = ACCENTS[accent];
  const panel = { x: 12, y: 28, w: 76, h: 84, r: 7 };
  return (
    <g>
      {/* rim + body */}
      <rect x="0.5" y="0.5" width={CARD_W - 1} height={CARD_H - 1} rx="9" fill={`url(#${DEF.rim})`} />
      <rect x="3" y="3" width={CARD_W - 6} height={CARD_H - 6} rx="7" fill={`url(#${DEF.body})`} />
      <rect x="3" y="3" width={CARD_W - 6} height={CARD_H - 6} rx="7" fill={`url(#${DEF.hex})`} />

      {/* circuit bands */}
      <g stroke={c.stroke} strokeWidth="0.8" fill="none" strokeOpacity="0.75">
        <path d="M8 18 H34 L38 14 H62 L66 18 H92" />
        <path d="M8 122 H34 L38 126 H62 L66 122 H92" />
        <circle cx="8" cy="18" r="1.2" fill={c.stroke} />
        <circle cx="92" cy="18" r="1.2" fill={c.stroke} />
        <circle cx="8" cy="122" r="1.2" fill={c.stroke} />
        <circle cx="92" cy="122" r="1.2" fill={c.stroke} />
      </g>

      {/* accent panel */}
      {splitAccent ? (
        <g>
          <clipPath id={`clip-split-${accent}-${splitAccent}`}>
            <rect x={panel.x} y={panel.y} width={panel.w} height={panel.h} rx={panel.r} />
          </clipPath>
          <g clipPath={`url(#clip-split-${accent}-${splitAccent})`}>
            <polygon
              points={`${panel.x},${panel.y} ${panel.x + panel.w},${panel.y} ${panel.x},${panel.y + panel.h}`}
              fill={`url(#${DEF.panel(accent)})`}
            />
            <polygon
              points={`${panel.x + panel.w},${panel.y} ${panel.x + panel.w},${panel.y + panel.h} ${panel.x},${panel.y + panel.h}`}
              fill={`url(#${DEF.panel(splitAccent)})`}
            />
          </g>
          <rect
            x={panel.x} y={panel.y} width={panel.w} height={panel.h} rx={panel.r}
            fill="none" stroke={c.stroke} strokeWidth="1.2"
          />
        </g>
      ) : (
        <rect
          x={panel.x} y={panel.y} width={panel.w} height={panel.h} rx={panel.r}
          fill={`url(#${DEF.panel(accent)})`} stroke={c.stroke} strokeWidth="1.2"
        />
      )}
      {/* inner bevel */}
      <rect
        x={panel.x + 3} y={panel.y + 3} width={panel.w - 6} height={panel.h - 6} rx={panel.r - 2}
        fill="none" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="0.8"
      />

      {children}

      {/* glass sheen on top of everything */}
      <rect x="3" y="3" width={CARD_W - 6} height={CARD_H - 6} rx="7" fill={`url(#${DEF.sheen})`} pointerEvents="none" />
    </g>
  );
};

export default CardFrame;
