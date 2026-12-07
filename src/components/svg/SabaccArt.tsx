import React from 'react';
import { CardFrame } from './CardFrame';
import { CreditChip } from './CreditChip';
import type { ChipColorName } from './chipColors';
import { ACCENTS, DEF, FONT_DISPLAY } from './theme';

export type SabaccSuit = 'circle' | 'triangle' | 'square';
export type SabaccDieFace = 'spike' | 'circle' | 'triangle' | 'square' | 'sylop' | 'star';

/** Geometric suit glyph centred on (0,0) with radius ~r. */
export const SuitGlyph: React.FC<{ suit: SabaccSuit; r: number; color: string; filled?: boolean; inverted?: boolean; strokeWidth?: number }> = ({
  suit, r, color, filled = false, inverted = false, strokeWidth = 2,
}) => {
  const fill = filled ? color : 'none';
  const common = { fill, stroke: color, strokeWidth, strokeLinejoin: 'round' as const };
  switch (suit) {
    case 'circle':
      return <circle r={r} {...common} />;
    case 'square':
      return <rect x={-r * 0.85} y={-r * 0.85} width={r * 1.7} height={r * 1.7} rx={r * 0.15} {...common} />;
    case 'triangle': {
      const h = r * 1.1;
      const pts = inverted ? `0,${h} ${-h},${-h * 0.75} ${h},${-h * 0.75}` : `0,${-h} ${-h},${h * 0.75} ${h},${h * 0.75}`;
      return <polygon points={pts} {...common} />;
    }
  }
};

/** Sylop emblem: an original balance mark (two arcs around a centre point). */
const SylopEmblem: React.FC<{ r: number; color: string }> = ({ r, color }) => (
  <g fill="none" stroke={color} strokeWidth={2} strokeLinecap="round">
    <path d={`M ${-r} 0 A ${r} ${r} 0 0 1 ${r} 0`} />
    <path d={`M ${-r * 0.6} 0 A ${r * 0.6} ${r * 0.6} 0 0 0 ${r * 0.6} 0`} />
    <line x1={-r * 1.2} y1={0} x2={r * 1.2} y2={0} />
    <circle r={r * 0.16} fill={color} />
  </g>
);

/**
 * Corellian Spike card face (100×140 viewBox). Positive cards are green with upright glyphs,
 * negative cards red with inverted glyphs; the sign also appears in the corner indices so colour
 * is never the only cue. Sylops are pale with the balance emblem.
 */
export const SabaccCardFace: React.FC<{ value: number; suit: SabaccSuit | null }> = ({ value, suit }) => {
  if (value === 0 || !suit) {
    const c = ACCENTS.sylop;
    return (
      <CardFrame accent="sylop">
        <text x="9" y="13" fontFamily={FONT_DISPLAY} fontWeight="700" fontSize="9" fill={c.glow}>0</text>
        <text x="91" y="127" fontFamily={FONT_DISPLAY} fontWeight="700" fontSize="9" fill={c.glow} transform="rotate(180 91 127)">0</text>
        <g transform="translate(50 56)" filter={`url(#${DEF.glow})`}><SylopEmblem r={20} color="#ffffff" /></g>
        <text x="50" y="100" textAnchor="middle" fontFamily={FONT_DISPLAY} fontWeight="800" fontSize="30" fill="#fff" stroke={c.glow} strokeWidth="0.5">0</text>
        <text x="50" y="134" textAnchor="middle" fontFamily={FONT_DISPLAY} fontWeight="600" fontSize="6" letterSpacing="1.4" fill="#c8d3e2">SYLOP</text>
      </CardFrame>
    );
  }

  const negative = value < 0;
  const accent = negative ? 'minus' : 'main';
  const c = ACCENTS[accent];
  const abs = Math.abs(value);
  const label = `${negative ? '−' : '+'}${abs}`;

  // Pip layout for 1–6, numeral + large glyph for 7–10
  const pipPositions: Record<number, Array<[number, number]>> = {
    1: [[50, 70]],
    2: [[50, 50], [50, 90]],
    3: [[50, 44], [50, 70], [50, 96]],
    4: [[36, 52], [64, 52], [36, 88], [64, 88]],
    5: [[34, 46], [66, 46], [50, 70], [34, 94], [66, 94]],
    6: [[36, 44], [64, 44], [36, 70], [64, 70], [36, 96], [64, 96]],
  };

  return (
    <CardFrame accent={accent}>
      <text x="9" y="13" fontFamily={FONT_DISPLAY} fontWeight="700" fontSize="9" fill={c.glow}>{label}</text>
      <text x="91" y="127" fontFamily={FONT_DISPLAY} fontWeight="700" fontSize="9" fill={c.glow} transform="rotate(180 91 127)">{label}</text>
      {abs <= 6 ? (
        <g filter={`url(#${DEF.glow})`}>
          {pipPositions[abs].map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              <SuitGlyph suit={suit} r={abs <= 2 ? 10 : 7} color="#ffffff" filled inverted={negative} strokeWidth={1.2} />
            </g>
          ))}
        </g>
      ) : (
        <g>
          <g transform="translate(50 52)" filter={`url(#${DEF.glow})`} opacity="0.9">
            <SuitGlyph suit={suit} r={16} color={c.glow} inverted={negative} strokeWidth={2.4} />
          </g>
          <text x="50" y="100" textAnchor="middle" fontFamily={FONT_DISPLAY} fontWeight="800" fontSize="28" fill="#fff" stroke={c.glow} strokeWidth="0.5">
            {label}
          </text>
        </g>
      )}
      <g transform="translate(50 131)">
        <SuitGlyph suit={suit} r={3} color="#c8d3e2" inverted={negative} strokeWidth={1} />
      </g>
    </CardFrame>
  );
};

/** One spike die face as a standalone SVG. */
export const SpikeDie: React.FC<{ face: SabaccDieFace; size?: number | string; rolling?: boolean; highlight?: boolean }> = ({
  face, size = 56, rolling, highlight,
}) => {
  const glow = highlight ? '#ffcc47' : '#7fd8ff';
  const glyph = (() => {
    switch (face) {
      case 'spike':
        return (
          <g fill={glow}>
            {Array.from({ length: 8 }, (_, i) => (
              <path key={i} d={i % 2 ? 'M0 -9 L2 -2 L-2 -2 Z' : 'M0 -15 L2.6 -2 L-2.6 -2 Z'} transform={`rotate(${i * 45})`} />
            ))}
            <circle r="3" />
          </g>
        );
      case 'star':
        return <path d="M0 -13 L3.8 -4 L13 -4 L5.6 2 L8.5 11 L0 5.6 L-8.5 11 L-5.6 2 L-13 -4 L-3.8 -4 Z" fill={glow} />;
      case 'sylop':
        return <SylopEmblem r={10} color={glow} />;
      default:
        return <SuitGlyph suit={face} r={11} color={glow} filled={false} strokeWidth={3} />;
    }
  })();
  return (
    <svg
      viewBox="0 0 40 40"
      role="img"
      aria-label={`Spike die: ${face}`}
      style={{
        width: size,
        height: size,
        filter: highlight ? 'drop-shadow(0 0 10px rgba(255, 204, 71, 0.8))' : 'drop-shadow(0 3px 4px rgba(0,0,0,.5))',
        animation: rolling ? 'sw-die-roll 700ms ease-out' : undefined,
      }}
    >
      <rect x="2" y="2" width="36" height="36" rx="8" fill={`url(#${DEF.rim})`} />
      <rect x="4" y="4" width="32" height="32" rx="6.5" fill="#0d1726" />
      <rect x="4" y="4" width="32" height="32" rx="6.5" fill={`url(#${DEF.hex})`} />
      <g transform="translate(20 20)" filter={`url(#${DEF.glow})`}>{glyph}</g>
    </svg>
  );
};

/** A stack of credit chips with a numeric label; height grows with the amount. */
export const ChipStack: React.FC<{ amount: number; color?: ChipColorName; label?: string; size?: number }> = ({
  amount, color = 'gold', label, size = 40,
}) => {
  const chips = Math.max(1, Math.min(8, Math.ceil(amount / 40)));
  const step = size * 0.16;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }} aria-label={`${label ?? 'Pot'}: ${amount} credits`} role="img">
      <div style={{ position: 'relative', width: size, height: size + step * (chips - 1) }}>
        {amount > 0 && Array.from({ length: chips }, (_, i) => (
          <div key={i} style={{ position: 'absolute', left: 0, bottom: i * step }}>
            <CreditChip color={color} size={size} lit={i === chips - 1} />
          </div>
        ))}
        {amount === 0 && <div style={{ position: 'absolute', bottom: 0, opacity: 0.35 }}><CreditChip color="dim" size={size} /></div>}
      </div>
    </div>
  );
};
