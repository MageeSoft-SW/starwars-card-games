import type { PazaakFaceVariant } from './svg';

/** Plain-text description of a Pazaak card, used for tooltips and screen readers. */
export function describeCardForA11y(variant: PazaakFaceVariant, value: number, onBoard: boolean): string {
  const signed = value > 0 ? `+${value}` : `${value}`;
  if (variant === 'main') return `Main deck card ${value}`;
  if (onBoard) return `Side card played as ${signed}`;
  const abs = Math.abs(value);
  switch (variant) {
    case 'positive': return `Plus card +${abs}: adds ${abs}`;
    case 'negative': return `Minus card -${abs}: subtracts ${abs}`;
    case 'dual': return `Dual card ±${abs}: choose +${abs} or -${abs}`;
    case 'variable': return 'Variable card ±1/2: choose +1, -1, +2 or -2';
    case 'tiebreaker': return 'Tiebreaker ±1: wins a tied round';
    case 'double': return 'Double: adds the last main deck card again';
    case 'flip_2_4': return 'Flip 2&4: inverts every 2 and 4 on both boards';
    case 'flip_3_6': return 'Flip 3&6: inverts every 3 and 6 on both boards';
  }
}
