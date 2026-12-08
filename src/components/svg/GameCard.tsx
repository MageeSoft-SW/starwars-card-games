import React from 'react';
import { CARD_H, CARD_W, CARD_WIDTHS, type CardSize } from './theme';
import './svgCards.css';

interface GameCardProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  size?: CardSize;
  /** Explicit width (px number or any CSS length, e.g. clamp()). Height follows the 5:7 card ratio. */
  width?: number | string;
  interactive?: boolean;
  disabled?: boolean;
  used?: boolean;
  selected?: boolean;
  /** Accessible label for screen readers (cards are otherwise pure graphics). */
  label: string;
  children: React.ReactNode;
}

/**
 * Sizing + interaction wrapper around an SVG card drawing. Keeps hover/disabled/used states in CSS
 * so every game (Pazaak, Sabacc) gets the same feel.
 */
export const GameCard = React.forwardRef<HTMLDivElement, GameCardProps>(
  ({ size = 'normal', width, interactive, disabled, used, selected, label, className, children, onClick, ...rest }, ref) => {
    const w = width ?? CARD_WIDTHS[size];
    const classes = [
      'sw-card',
      interactive && !disabled && !used ? 'sw-card--interactive' : '',
      disabled ? 'sw-card--disabled' : '',
      used ? 'sw-card--used' : '',
      selected ? 'sw-card--selected' : '',
      className ?? '',
    ].filter(Boolean).join(' ');

    return (
      <div
        ref={ref}
        className={classes}
        style={{ width: w, aspectRatio: `${CARD_W} / ${CARD_H}` }}
        role={interactive ? 'button' : 'img'}
        aria-label={label}
        aria-disabled={interactive ? Boolean(disabled || used) : undefined}
        tabIndex={interactive && !disabled && !used ? 0 : undefined}
        onClick={disabled || used ? undefined : onClick}
        onKeyDown={interactive && onClick && !disabled && !used ? (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick(e as unknown as React.MouseEvent<HTMLDivElement>);
          }
        } : undefined}
        {...rest}
      >
        <svg viewBox={`0 0 ${CARD_W} ${CARD_H}`} width="100%" height="100%" aria-hidden="true">
          {children}
          {used && (
            <g>
              <rect x="0" y="0" width={CARD_W} height={CARD_H} rx="9" fill="#05070b" fillOpacity="0.55" />
              <g transform="rotate(-28 50 70)">
                <rect x="14" y="60" width="72" height="20" rx="3" fill="none" stroke="#ff6b6b" strokeWidth="2" />
                <text x="50" y="75" textAnchor="middle" fontFamily='"Orbitron", system-ui, sans-serif' fontWeight="800" fontSize="13" fill="#ff6b6b" letterSpacing="2">USED</text>
              </g>
            </g>
          )}
        </svg>
      </div>
    );
  },
);
GameCard.displayName = 'GameCard';

export default GameCard;
