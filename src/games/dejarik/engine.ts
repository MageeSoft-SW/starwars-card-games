// Pure Dejarik reducer for the UI: pieces keep ids so they can animate, and a turn is played
// one step at a time (a move; or an attack and its optional chain; or a Scout's move and attack).

import { SPACES, START_ORDER, START_RAYS, TYPES, creatureName, other, spaceAt, spaceLabel, type PieceType, type Side } from './board';
import {
  LAST_PIECE_TURNS, QUIET_LIMIT, attackTargets, encode, finishTurn, generatePlays, moveTargets,
  type Board, type EndReason, type SideIdx,
} from './core';
import type { Difficulty } from '../../components/setup/ranks';

export interface DejarikPiece { id: string; side: Side; type: PieceType; space: number; moved: boolean }
export interface PlayerSlot { name: string; isAI: boolean; difficulty?: Difficulty }

export type LogKind = 'start' | 'move' | 'capture' | 'chain' | 'pass' | 'warn' | 'win' | 'draw';
export interface DejarikLogItem { id: number; side: Side | null; kind: LogKind; text: string }

/** A turn still in progress: the piece that acted may take one more step. */
export interface Pending { pieceId: string; canMove: boolean; canAttack: boolean; chain: boolean }

export interface DejarikState {
  pieces: DejarikPiece[];
  /** Captured pieces, in the order they were taken */
  taken: DejarikPiece[];
  toMove: Side;
  pending: Pending | null;
  capturedThisTurn: boolean;
  lastPiece: Record<Side, number>;
  quiet: number;
  turn: number;
  players: Record<Side, PlayerSlot>;
  over: { winner: Side | null; reason: EndReason } | null;
  log: DejarikLogItem[];
  lastMove: { pieceId: string; from: number; to: number; captured: boolean } | null;
  error?: string;
}

export type DejarikAction =
  | { type: 'MOVE'; pieceId: string; to: number }
  | { type: 'ATTACK'; pieceId: string; to: number }
  | { type: 'END_TURN' }
  | { type: 'RESIGN'; side: Side };

export const SIDE_IDX: Record<Side, SideIdx> = { blue: 0, red: 1 };
const IDX_SIDE: Side[] = ['blue', 'red'];

export const toBoard = (pieces: DejarikPiece[]): Board => {
  const b = new Int8Array(SPACES);
  for (const p of pieces) b[p.space] = encode(SIDE_IDX[p.side], TYPES.indexOf(p.type), p.moved);
  return b;
};

export function createInitialState(players: Record<Side, PlayerSlot>, first: Side = 'blue'): DejarikState {
  const pieces: DejarikPiece[] = [];
  (['blue', 'red'] as Side[]).forEach(side => {
    START_RAYS[side].forEach((ray, i) => {
      const type = START_ORDER[i];
      pieces.push({ id: `${side}-${type}`, side, type, space: spaceAt(1, ray), moved: false });
    });
  });
  return {
    pieces,
    taken: [],
    toMove: first,
    pending: null,
    capturedThisTurn: false,
    lastPiece: { blue: 0, red: 0 },
    quiet: 0,
    turn: 1,
    players,
    over: null,
    // The log shows the player's name beside each line, so texts never repeat it
    log: [{ id: 0, side: first, kind: 'start', text: 'First to move' }],
    lastMove: null,
  };
}

const label = (p: DejarikPiece) => creatureName(p.side, p.type);

/** Moves and attacks open to one piece right now. */
export function pieceOptions(state: DejarikState, pieceId: string): { moves: number[]; attacks: number[] } {
  const none = { moves: [], attacks: [] };
  const piece = state.pieces.find(p => p.id === pieceId);
  if (!piece || state.over || piece.side !== state.toMove) return none;
  const pend = state.pending;
  if (pend && pend.pieceId !== pieceId) return none;
  const board = toBoard(state.pieces);
  return {
    moves: !pend || pend.canMove ? moveTargets(board, piece.space) : [],
    attacks: !pend || pend.canAttack ? attackTargets(board, piece.space) : [],
  };
}

/**
 * Where any piece (either side, whoever is to move) could move or attack from where it stands.
 * Used for the hover preview. Leaves out a Scout's "out and back" to its own space.
 */
export function pieceReach(state: DejarikState, pieceId: string): { moves: number[]; attacks: number[] } {
  const piece = state.pieces.find(p => p.id === pieceId);
  if (!piece) return { moves: [], attacks: [] };
  const board = toBoard(state.pieces);
  return {
    moves: moveTargets(board, piece.space).filter(s => s !== piece.space),
    attacks: attackTargets(board, piece.space),
  };
}

/** Every space the given side could attack next turn (for the danger overlay). */
export function threatenedSpaces(state: DejarikState, side: Side): Set<number> {
  const out = new Set<number>();
  const board = toBoard(state.pieces);
  for (const p of state.pieces) if (p.side === side) attackTargets(board, p.space).forEach(s => out.add(s));
  return out;
}

const reject = (state: DejarikState, error: string): DejarikState => ({ ...state, error });

export function applyAction(state: DejarikState, action: DejarikAction): DejarikState {
  if (state.over) return reject(state, 'The game is over');
  const s: DejarikState = { ...state, error: undefined };

  if (action.type === 'RESIGN') {
    return finish(pushLog(s, action.side, 'warn', 'Resigned'), other(action.side), 'resign');
  }

  if (action.type === 'END_TURN') {
    if (!s.pending) return reject(state, 'Nothing to end: make a move or an attack');
    return endTurn(s);
  }

  const piece = s.pieces.find(p => p.id === action.pieceId);
  if (!piece || piece.side !== s.toMove) return reject(state, 'That piece cannot act now');
  const opts = pieceOptions(s, piece.id);
  const scout = piece.type === 'scout';
  const first = !s.pending;

  if (action.type === 'MOVE') {
    if (!opts.moves.includes(action.to)) return reject(state, 'Illegal move');
    const from = piece.space;
    const moved: DejarikPiece = { ...piece, space: action.to, moved: true };
    let next: DejarikState = { ...s, pieces: s.pieces.map(p => (p.id === piece.id ? moved : p)), lastMove: { pieceId: piece.id, from, to: action.to, captured: false } };
    next = pushLog(next, piece.side, 'move', from === action.to ? `${label(piece)} steps out and back to ${spaceLabel(from)}` : `${label(piece)} moves to ${spaceLabel(action.to)}`);
    // A Scout that moves first may still attack this turn
    if (scout && first && attackTargets(toBoard(next.pieces), action.to).length > 0) {
      return { ...next, pending: { pieceId: piece.id, canMove: false, canAttack: true, chain: false } };
    }
    return endTurn(next);
  }

  // ATTACK
  if (!opts.attacks.includes(action.to)) return reject(state, 'No enemy in that attack range');
  const victim = s.pieces.find(p => p.space === action.to)!;
  const from = piece.space;
  const moved: DejarikPiece = { ...piece, space: action.to, moved: true };
  const chained = Boolean(s.pending?.chain);
  let next: DejarikState = {
    ...s,
    pieces: s.pieces.filter(p => p.id !== victim.id).map(p => (p.id === piece.id ? moved : p)),
    taken: [...s.taken, victim],
    capturedThisTurn: true,
    lastMove: { pieceId: piece.id, from, to: action.to, captured: true },
  };
  next = pushLog(next, piece.side, chained ? 'chain' : 'capture', `${label(piece)} ${chained ? 'chains on and takes' : 'takes'} ${label(victim)} on ${spaceLabel(action.to)}`);
  if (!next.pieces.some(p => p.side !== piece.side)) return endTurn(next);
  const board = toBoard(next.pieces);
  if (scout) {
    // A Scout attacks once; if it attacked first it may still move
    if (first && moveTargets(board, action.to).length > 0) return { ...next, pending: { pieceId: piece.id, canMove: true, canAttack: false, chain: false } };
    return endTurn(next);
  }
  // Chain attacks: continue while another enemy is in range from the new space
  if (attackTargets(board, action.to).length > 0) return { ...next, pending: { pieceId: piece.id, canMove: false, canAttack: true, chain: true } };
  return endTurn(next);
}

function pushLog(state: DejarikState, side: Side | null, kind: LogKind, text: string): DejarikState {
  const id = (state.log[state.log.length - 1]?.id ?? 0) + 1;
  return { ...state, log: [...state.log, { id, side, kind, text }].slice(-200) };
}

function endTurn(state: DejarikState): DejarikState {
  const mover = state.toMove;
  const board = toBoard(state.pieces);
  const r = finishTurn(board, SIDE_IDX[mover], state.capturedThisTurn, { lastPiece: [state.lastPiece.blue, state.lastPiece.red], quiet: state.quiet });
  let next: DejarikState = {
    ...state,
    lastPiece: { blue: r.lastPiece[0], red: r.lastPiece[1] },
    quiet: r.quiet,
    pending: null,
    capturedThisTurn: false,
  };
  if (r.outcome) return finish(next, r.outcome.winner === null ? null : IDX_SIDE[r.outcome.winner], r.outcome.reason);

  const n = next.lastPiece[mover];
  if (n > 0) {
    const left = LAST_PIECE_TURNS - n;
    next = pushLog(next, mover, 'warn', `Sudden death: ${left} turn${left === 1 ? '' : 's'} left to take a piece`);
  }

  next = { ...next, toMove: other(mover), turn: next.turn + 1 };
  // A player with no legal action passes; if neither can act the game is drawn
  if (generatePlays(toBoard(next.pieces), SIDE_IDX[next.toMove]).length === 0) {
    next = pushLog(next, next.toMove, 'pass', 'No legal move: the turn passes');
    if (generatePlays(toBoard(next.pieces), SIDE_IDX[mover]).length === 0) return finish(next, null, 'stalemate');
    return endTurn(next);
  }
  return next;
}

const REASON_TEXT: Record<EndReason, string> = {
  annihilation: 'every opposing piece was taken',
  lastPiece: `sudden death: the last piece went ${LAST_PIECE_TURNS} turns without taking a piece`,
  quiet: `no piece taken in ${QUIET_LIMIT} turns`,
  stalemate: 'neither player can move',
  resign: 'the opponent resigned',
};

function finish(state: DejarikState, winner: Side | null, reason: EndReason): DejarikState {
  const s = { ...state, over: { winner, reason }, pending: null };
  if (winner === null) return pushLog(s, null, 'draw', `Draw: ${REASON_TEXT[reason]}`);
  return pushLog(s, winner, 'win', `Victory: ${REASON_TEXT[reason]}`);
}

export const reasonText = (reason: EndReason) => REASON_TEXT[reason];
