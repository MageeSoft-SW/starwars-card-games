import React from 'react';
import { CARD_H, CARD_W, CARD_WIDTHS, DEF, type CardSize } from './theme';
import { CardBack } from './CardBack';

/** Empty board slot: dashed holo outline with a faint index number. */
export const BoardSlot: React.FC<{ index: number; size?: CardSize; width?: number | string; highlight?: boolean }> = ({ index, size = 'small', width, highlight }) => {
  const w = width ?? CARD_WIDTHS[size];
  const stroke = highlight ? '#7fd8ff' : '#7fa4c8';
  return (
    <svg viewBox={`0 0 ${CARD_W} ${CARD_H}`} style={{ width: w, aspectRatio: `${CARD_W} / ${CARD_H}`, display: 'block' }} aria-hidden="true">
      <rect x="3" y="3" width={CARD_W - 6} height={CARD_H - 6} rx="8" fill="#0b1422" fillOpacity="0.55" />
      <rect
        x="3" y="3" width={CARD_W - 6} height={CARD_H - 6} rx="8" fill="none"
        stroke={stroke} strokeOpacity={highlight ? 0.9 : 0.35} strokeWidth="1.6" strokeDasharray="6 5"
      />
      <text x="50" y="80" textAnchor="middle" fontFamily='"Orbitron", system-ui, sans-serif' fontWeight="700" fontSize="22" fill={stroke} fillOpacity="0.25">
        {index}
      </text>
    </svg>
  );
};

/** Draw pile: a few offset card backs with the remaining count. */
export const DeckStack: React.FC<{ count: number; size?: CardSize; width?: string; onClick?: () => void; disabled?: boolean; label?: string }> = ({
  count, size = 'small', width, onClick, disabled, label = 'Main deck',
}) => {
  // `width` may be any CSS length (e.g. container units); otherwise use the fixed size table
  const w = width ?? `${CARD_WIDTHS[size]}px`;
  const layers = Math.min(4, Math.max(1, Math.ceil(count / 10)));
  const offset = 3;
  const totalW = `calc(${w} + ${offset * (layers - 1)}px)`;
  const h = `calc(${w} * ${CARD_H / CARD_W})`;
  const interactive = Boolean(onClick) && !disabled;
  return (
    <div
      role={onClick ? 'button' : 'img'}
      aria-label={`${label}: ${count} cards`}
      aria-disabled={onClick ? !interactive : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={interactive ? onClick : undefined}
      onKeyDown={interactive ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick!(); } } : undefined}
      className={interactive ? 'sw-card sw-card--interactive' : 'sw-card'}
      style={{ position: 'relative', width: totalW, height: `calc(${h} + ${offset * (layers - 1)}px)`, opacity: disabled ? 0.6 : 1, animation: 'none' }}
      title={interactive ? 'Draw a card (D)' : undefined}
    >
      {Array.from({ length: layers }, (_, i) => (
        <svg
          key={i}
          viewBox={`0 0 ${CARD_W} ${CARD_H}`}
          style={{ position: 'absolute', left: i * offset, top: (layers - 1 - i) * offset, width: w, height: h }}
          aria-hidden="true"
        >
          <CardBack />
        </svg>
      ))}
      <span
        style={{
          position: 'absolute', right: -6, bottom: -6, minWidth: 26, padding: '2px 6px', borderRadius: 12,
          background: '#0b1422', border: '1px solid #5ab4ff', color: '#cfe8ff', fontSize: 12, fontWeight: 700,
          fontFamily: '"Orbitron", system-ui, sans-serif', textAlign: 'center',
        }}
      >
        {count}
      </span>
    </div>
  );
};

/**
 * Full-bleed table surface rendered behind a game: deep holo-felt gradient, hex grid and
 * a pair of etched rings. Position it absolutely inside a relatively positioned container.
 */
export const TableSurface: React.FC<{ accent?: string }> = ({ accent = '#3aa0ff' }) => (
  <svg
    aria-hidden="true"
    preserveAspectRatio="xMidYMid slice"
    viewBox="0 0 1600 900"
    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: 0, pointerEvents: 'none' }}
  >
    <defs>
      <radialGradient id="sw-table-felt" cx="0.5" cy="0.45" r="0.8">
        <stop offset="0" stopColor="#163450" />
        <stop offset="0.55" stopColor="#0c1c2e" />
        <stop offset="1" stopColor="#05090f" />
      </radialGradient>
      <radialGradient id="sw-table-vignette" cx="0.5" cy="0.5" r="0.75">
        <stop offset="0.6" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.6" />
      </radialGradient>
    </defs>
    <rect width="1600" height="900" fill="url(#sw-table-felt)" />
    <rect width="1600" height="900" fill={`url(#${DEF.hex})`} />
    <g fill="none" stroke={accent} strokeOpacity="0.12">
      <ellipse cx="800" cy="450" rx="700" ry="380" strokeWidth="2" />
      <ellipse cx="800" cy="450" rx="660" ry="350" strokeWidth="1" strokeDasharray="4 10" />
      <ellipse cx="800" cy="450" rx="170" ry="170" strokeWidth="1.5" />
    </g>
    <rect width="1600" height="900" fill="url(#sw-table-vignette)" />
  </svg>
);
