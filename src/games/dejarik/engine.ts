// Pure Dejarik reducer for the UI: pieces keep ids so they can animate, and a turn is played
// one step at a time (a move, or a capture followed by optional chained captures).

import { CREATURES, KINDS, SPACES, START_ORDER, START_RAYS, other, spaceAt, spaceLabel, type CreatureKind, type Side } from './board';
import { LAST_PIECE_TURNS, QUIET_LIMIT, attackTargets, encode, finishTurn, generatePlays, moveTargets, type Board, type EndReason, type SideIdx } from './core';
import type { Difficulty } from '../../components/setup/ranks';

export interface DejarikPiece { id: string; side: Side; kind: CreatureKind; space: number }
export interface PlayerSlot { name: string; isAI: boolean; difficulty?: Difficulty }

export type LogKind = 'start' | 'move' | 'capture' | 'chain' | 'pass' | 'warn' | 'win' | 'draw';
export interface DejarikLogItem { id: number; side: Side | null; kind: LogKind; text: string }

export interface DejarikState {
  pieces: DejarikPiece[];
  /** Captured pieces, in the order they were taken */
  taken: DejarikPiece[];
  toMove: Side;
  /** The piece in the middle of a capture chain; only it may act until the turn ends */
  chainPieceId: string | null;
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
  for (const p of pieces) b[p.space] = encode(SIDE_IDX[p.side], KINDS.indexOf(p.kind));
  return b;
};

export function createInitialState(players: Record<Side, PlayerSlot>, first: Side = 'blue'): DejarikState {
  const pieces: DejarikPiece[] = [];
  (['blue', 'red'] as Side[]).forEach(side => {
    START_RAYS[side].forEach((ray, i) => {
      const kind = START_ORDER[i];
      pieces.push({ id: `${side}-${kind}`, side, kind, space: spaceAt(1, ray) });
    });
  });
  return {
    pieces,
    taken: [],
    toMove: first,
    chainPieceId: null,
    capturedThisTurn: false,
    lastPiece: { blue: 0, red: 0 },
    quiet: 0,
    turn: 1,
    players,
    over: null,
    log: [{ id: 0, side: first, kind: 'start', text: 'First to move' }],
    lastMove: null,
  };
}

const nameOf = (kind: CreatureKind) => CREATURES[kind].name;

/** Moves and attacks open to one piece right now. */
export function pieceOptions(state: DejarikState, pieceId: string): { moves: number[]; attacks: number[] } {
  const piece = state.pieces.find(p => p.id === pieceId);
  if (!piece || state.over || piece.side !== state.toMove) return { moves: [], attacks: [] };
  if (state.chainPieceId && state.chainPieceId !== pieceId) return { moves: [], attacks: [] };
  const board = toBoard(state.pieces);
  return {
    moves: state.chainPieceId ? [] : moveTargets(board, piece.space),
    attacks: attackTargets(board, piece.space),
  };
}

/** Every tile the given side threatens (for the danger overlay). */
export function threatenedSpaces(state: DejarikState, side: Side): Set<number> {
  const out = new Set<number>();
  for (const p of state.pieces) if (p.side === side) CREATURES[p.kind].zone[p.space].forEach(s => out.add(s));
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
    if (!s.chainPieceId) return reject(state, 'Nothing to end: make a move or an attack');
    return endTurn(s);
  }

  const piece = s.pieces.find(p => p.id === action.pieceId);
  if (!piece || piece.side !== s.toMove) return reject(state, 'That piece cannot act now');
  const opts = pieceOptions(s, piece.id);

  if (action.type === 'MOVE') {
    if (!opts.moves.includes(action.to)) return reject(state, 'Illegal move');
    const from = piece.space;
    const moved = { ...piece, space: action.to };
    const next = { ...s, pieces: s.pieces.map(p => (p.id === piece.id ? moved : p)), lastMove: { pieceId: piece.id, from, to: action.to, captured: false } };
    const text = from === action.to ? `${nameOf(piece.kind)} circles back to ${spaceLabel(from)}` : `${nameOf(piece.kind)} moves to ${spaceLabel(action.to)}`;
    return endTurn(pushLog(next, piece.side, 'move', text));
  }

  // ATTACK
  if (!opts.attacks.includes(action.to)) return reject(state, 'No enemy in that attack zone');
  const victim = s.pieces.find(p => p.space === action.to)!;
  const from = piece.space;
  const moved = { ...piece, space: action.to };
  const chained = s.chainPieceId === piece.id;
  let next: DejarikState = {
    ...s,
    pieces: s.pieces.filter(p => p.id !== victim.id).map(p => (p.id === piece.id ? moved : p)),
    taken: [...s.taken, victim],
    capturedThisTurn: true,
    chainPieceId: piece.id,
    lastMove: { pieceId: piece.id, from, to: action.to, captured: true },
  };
  next = pushLog(next, piece.side, chained ? 'chain' : 'capture', `${nameOf(piece.kind)} ${chained ? 'chains on and takes' : 'takes'} ${s.players[victim.side].name === 'You' ? 'your' : `${s.players[victim.side].name}'s`} ${nameOf(victim.kind)} on ${spaceLabel(action.to)}`);
  // The chain continues only while another enemy sits in the new attack zone
  const more = attackTargets(toBoard(next.pieces), action.to).length > 0;
  if (!more || !next.pieces.some(p => p.side !== piece.side)) return endTurn(next);
  return next;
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
    chainPieceId: null,
    capturedThisTurn: false,
  };
  if (r.outcome) return finish(next, r.outcome.winner === null ? null : IDX_SIDE[r.outcome.winner], r.outcome.reason);

  const left = LAST_PIECE_WARN(next, mover);
  if (left) next = pushLog(next, mover, 'warn', left);

  next = { ...next, toMove: other(mover), turn: next.turn + 1 };
  // A player with no legal move passes; if neither can move the game is drawn
  if (generatePlays(toBoard(next.pieces), SIDE_IDX[next.toMove]).length === 0) {
    const passer = next.toMove;
    next = pushLog(next, passer, 'pass', 'No legal move: the turn passes');
    if (generatePlays(toBoard(next.pieces), SIDE_IDX[mover]).length === 0) return finish(next, null, 'stalemate');
    return endTurn({ ...next, capturedThisTurn: false });
  }
  return next;
}

const LAST_PIECE_WARN = (s: DejarikState, side: Side): string | null => {
  const n = s.lastPiece[side];
  if (n === 0) return null;
  const left = LAST_PIECE_TURNS - n;
  return `One creature left: ${left} turn${left === 1 ? '' : 's'} to make a capture`;
};

const REASON_TEXT: Record<EndReason, string> = {
  annihilation: 'captured every enemy creature',
  lastPiece: `the losing side's last creature went ${LAST_PIECE_TURNS} turns without a capture`,
  quiet: `no capture in ${QUIET_LIMIT} turns`,
  stalemate: 'neither player can move',
  resign: 'the opponent resigned',
};

function finish(state: DejarikState, winner: Side | null, reason: EndReason): DejarikState {
  const s = { ...state, over: { winner, reason }, chainPieceId: null };
  if (winner === null) return pushLog(s, null, 'draw', `Draw: ${REASON_TEXT[reason]}`);
  return pushLog(s, winner, 'win', `Victory: ${REASON_TEXT[reason]}`);
}

export const reasonText = (reason: EndReason) => REASON_TEXT[reason];
