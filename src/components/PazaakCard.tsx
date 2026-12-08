import React from 'react';
import { GameCard, PazaakCardFace, type CardSize, type PazaakFaceVariant } from './svg';
import { describeCardForA11y } from './pazaakCardText';

export interface PazaakCardProps {
  value: number;
  isMainDeck: boolean;
  isUsed?: boolean;
  variant?: 'positive' | 'negative' | 'dual' | 'flip_2_4' | 'flip_3_6' | 'double' | 'tiebreaker' | 'variable';
  onClick?: () => void;
  disabled?: boolean;
  /** Legacy prop for the ±1/2 card; the face always shows both options. */
  alternateValue?: number;
  flipTargets?: number[];
  size?: 'normal' | 'small' | 'tiny' | 'large';
  /** The card sits on a board with a resolved, signed value (e.g. a dual card played as -3). */
  onBoard?: boolean;
  selected?: boolean;
  /** Fluid width (CSS length) overriding `size`, e.g. 'clamp(72px, calc(6 * var(--vw)), 150px)' */
  width?: number | string;
}

/** Pazaak card rendered as SVG art (see components/svg). */
const PazaakCardComponent = React.forwardRef<HTMLDivElement, PazaakCardProps>(({
  value,
  isMainDeck,
  isUsed = false,
  variant = 'positive',
  onClick,
  disabled = false,
  size = 'normal',
  onBoard = false,
  selected,
  width,
}, ref) => {
  const faceVariant: PazaakFaceVariant = isMainDeck ? 'main' : variant;
  return (
    <GameCard
      ref={ref}
      size={size as CardSize}
      width={width}
      interactive={Boolean(onClick)}
      disabled={disabled && !isUsed}
      used={isUsed}
      selected={selected}
      onClick={onClick}
      label={describeCardForA11y(faceVariant, value, onBoard)}
      title={describeCardForA11y(faceVariant, value, onBoard)}
    >
      <PazaakCardFace variant={faceVariant} value={value} resolved={onBoard} />
    </GameCard>
  );
});
PazaakCardComponent.displayName = 'PazaakCard';

export { PazaakCardComponent as PazaakCard };
export default PazaakCardComponent;
