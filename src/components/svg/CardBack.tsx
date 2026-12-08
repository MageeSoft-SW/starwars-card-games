import React from 'react';
import { CARD_H, CARD_W, DEF } from './theme';

/** Generic card back: woven panel with a geometric compass emblem (original design). */
export const CardBack: React.FC<{ tint?: string }> = ({ tint = '#5ab4ff' }) => (
  <g>
    <rect x="0.5" y="0.5" width={CARD_W - 1} height={CARD_H - 1} rx="9" fill={`url(#${DEF.rim})`} />
    <rect x="3" y="3" width={CARD_W - 6} height={CARD_H - 6} rx="7" fill={`url(#${DEF.backWeave})`} />
    <rect x="8" y="8" width={CARD_W - 16} height={CARD_H - 16} rx="5" fill="none" stroke={tint} strokeOpacity="0.55" strokeWidth="1" />
    <rect x="11" y="11" width={CARD_W - 22} height={CARD_H - 22} rx="4" fill="none" stroke={tint} strokeOpacity="0.25" strokeWidth="0.6" />
    <g transform="translate(50 70)" filter={`url(#${DEF.glow})`}>
      <circle r="22" fill="#0b1220" stroke={tint} strokeWidth="1.4" />
      <circle r="15" fill="none" stroke={tint} strokeOpacity="0.6" strokeWidth="0.8" />
      {Array.from({ length: 8 }, (_, i) => (
        <path
          key={i}
          d={i % 2 === 0 ? 'M0 -20 L3 -3 L0 0 L-3 -3 Z' : 'M0 -13 L2 -2 L0 0 L-2 -2 Z'}
          fill={tint}
          fillOpacity={i % 2 === 0 ? 0.9 : 0.55}
          transform={`rotate(${i * 45})`}
        />
      ))}
      <circle r="3" fill="#e9f4ff" />
    </g>
    <rect x="3" y="3" width={CARD_W - 6} height={CARD_H - 6} rx="7" fill={`url(#${DEF.sheen})`} />
  </g>
);

export default CardBack;
