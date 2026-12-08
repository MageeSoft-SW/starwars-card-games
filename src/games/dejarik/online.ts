import type { DejarikAction, DejarikState } from './engine';

/**
 * Online Dejarik: the guest always plays Red. Returns the action the host should apply for a
 * guest request, or null if the guest may not act now. A resignation is always for Red.
 */
export function guestMayAct(state: DejarikState, action: DejarikAction): DejarikAction | null {
  if (action.type === 'RESIGN') return { type: 'RESIGN', side: 'red' };
  if (state.toMove !== 'red' || state.over) return null;
  if (action.type === 'END_TURN') return action;
  const piece = state.pieces.find(p => p.id === action.pieceId);
  return piece?.side === 'red' ? action : null;
}
