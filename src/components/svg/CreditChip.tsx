import React from 'react';
import { CHIP_COLORS, type ChipColorName } from './chipColors';
import { DEF, FONT_DISPLAY } from './theme';

interface CreditChipProps {
  color?: ChipColorName;
  size?: number;
  /** Text in the chip centre (denomination, set number…) */
  label?: string;
  /** Adds a soft glow, e.g. for a lit set marker */
  lit?: boolean;
  title?: string;
}

/**
 * Credit chip: radial-gradient face, notched rim inlays and an inner ring.
 * Used for Pazaak set markers and Sabacc pots/bets.
 */
export const CreditChip: React.FC<CreditChipProps> = ({ color = 'gold', size = 32, label, lit, title }) => {
  const c = CHIP_COLORS[color];
  return (
    <svg
      viewBox="0 0 40 40"
      width={size}
      height={size}
      role="img"
      aria-label={title ?? label ?? `${color} chip`}
      style={{ filter: lit ? `drop-shadow(0 0 6px ${c.light})` : 'drop-shadow(0 2px 2px rgba(0,0,0,.5))', transition: 'filter 200ms ease' }}
    >
      {title && <title>{title}</title>}
      <circle cx="20" cy="20" r="19" fill={c.dark} />
      <circle cx="20" cy="20" r="18" fill={`url(#${DEF.chipFace(color)})`} />
      {/* rim inlays: dashed stroke gives 8 evenly spaced notches */}
      <circle cx="20" cy="20" r="16" fill="none" stroke={c.inlay} strokeWidth="3.2" strokeDasharray="5.28 7.29" strokeOpacity="0.9" />
      <circle cx="20" cy="20" r="11.5" fill="none" stroke={c.inlay} strokeOpacity="0.55" strokeWidth="0.8" />
      <circle cx="20" cy="20" r="10.5" fill={c.dark} fillOpacity="0.35" />
      {label ? (
        <text x="20" y="24" textAnchor="middle" fontFamily={FONT_DISPLAY} fontWeight="800" fontSize={label.length > 3 ? 7 : 10} fill={c.inlay}>
          {label}
        </text>
      ) : (
        <path d="M20 13 L22 18 L27 20 L22 22 L20 27 L18 22 L13 20 L18 18 Z" fill={c.inlay} fillOpacity="0.85" />
      )}
      <ellipse cx="15" cy="12" rx="8" ry="4" fill="#fff" fillOpacity="0.18" />
    </svg>
  );
};

/** Row of set markers (e.g. 3 chips for "first to 3 sets"). */
export const SetMarkers: React.FC<{ won: number; total?: number; size?: number; color?: ChipColorName }> = ({
  won, total = 3, size = 28, color = 'gold',
}) => (
  <div style={{ display: 'flex', gap: 6 }} aria-label={`${won} of ${total} sets won`} role="img">
    {Array.from({ length: total }, (_, i) => (
      <CreditChip key={i} color={i < won ? color : 'dim'} lit={i < won} size={size} title={i < won ? `Set ${i + 1} won` : `Set ${i + 1}`} />
    ))}
  </div>
);

export default CreditChip;
