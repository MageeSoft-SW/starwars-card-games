// Thin stateful wrapper around the Dejarik reducer. AI turns are planned in one search, then
// played back one step at a time so the UI can show each capture of a chain.

import { choosePlay } from './aiLogic';
import { applyAction, createInitialState, toBoard, SIDE_IDX, type DejarikAction, type DejarikState, type PlayerSlot } from './engine';
import type { Side } from './board';

export class DejarikGame {
  private state: DejarikState;
  private queue: DejarikAction[] = [];

  constructor(players: Record<Side, PlayerSlot>, first: Side = 'blue') {
    this.state = createInitialState(players, first);
  }

  getState(): DejarikState {
    return this.state;
  }

  dispatch(action: DejarikAction): DejarikState {
    this.state = applyAction(this.state, action);
    return this.state;
  }

  isAITurn(): boolean {
    return !this.state.over && this.state.players[this.state.toMove].isAI;
  }

  /** One visible AI step: a move, one capture of a chain, or ending the chain. */
  processAIStep(): DejarikState {
    if (!this.isAITurn()) return this.state;
    if (this.queue.length === 0) this.plan();
    const action = this.queue.shift();
    if (!action) return this.state;
    const next = applyAction(this.state, action);
    if (next.error) {
      // Safety net: never stall the board
      this.queue = [];
      this.state = this.state.chainPieceId ? applyAction(this.state, { type: 'END_TURN' }) : this.state;
      return this.state;
    }
    this.state = next;
    // The engine ends a chain on its own when no capture is left; drop a now-pointless END_TURN
    if (!this.state.chainPieceId && this.queue[0]?.type === 'END_TURN') this.queue.shift();
    return this.state;
  }

  private plan() {
    const s = this.state;
    const side = s.toMove;
    const slot = s.players[side];
    const p = choosePlay({ board: toBoard(s.pieces), side: SIDE_IDX[side], lastPiece: [s.lastPiece.blue, s.lastPiece.red], quiet: s.quiet }, slot.difficulty ?? 'medium');
    if (!p) return;
    const piece = s.pieces.find(x => x.space === p.from)!;
    if (!p.capture) {
      this.queue = [{ type: 'MOVE', pieceId: piece.id, to: p.path[0] }];
      return;
    }
    this.queue = [...p.path.map((to): DejarikAction => ({ type: 'ATTACK', pieceId: piece.id, to })), { type: 'END_TURN' }];
  }
}
