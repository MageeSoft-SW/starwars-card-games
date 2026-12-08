// Compact Dejarik rules shared by the engine and the AI search.
// A board is 24 bytes: 0 = empty, otherwise 1 + side * 4 + kind (side 0 = blue, 1 = red).

import { ADJACENT, CREATURES, KINDS, SPACES } from './board';

export type SideIdx = 0 | 1;
export type Board = Int8Array;

/** House rule: a game with this many turns in a row without a capture is a draw. */
export const QUIET_LIMIT = 60;
/** A player down to one piece loses after this many of their own turns without a capture. */
export const LAST_PIECE_TURNS = 3;

export const encode = (side: SideIdx, kind: number) => 1 + side * 4 + kind;
export const sideOf = (code: number): SideIdx => (((code - 1) >> 2) as SideIdx);
export const kindOf = (code: number) => (code - 1) & 3;
export const infoOf = (code: number) => CREATURES[KINDS[kindOf(code)]];

/** Where the piece on `s` can move: through empty tiles only, never into an occupied one. */
export function moveTargets(board: Board, s: number): number[] {
  const info = infoOf(board[s]);
  if (info.steps === 1) return ADJACENT[s].filter(n => board[n] === 0);
  const out = new Set<number>();
  for (const a of ADJACENT[s]) {
    if (board[a] !== 0) continue;
    // A two-tile move may come straight back to where it started
    for (const b of ADJACENT[a]) if (b === s || board[b] === 0) out.add(b);
  }
  return [...out];
}

/** Enemy pieces inside the attack zone of the piece on `s`. */
export function attackTargets(board: Board, s: number): number[] {
  const side = sideOf(board[s]);
  return infoOf(board[s]).zone[s].filter(t => board[t] !== 0 && sideOf(board[t]) !== side);
}

/** One whole turn. A move has one step in `path`; an attack lists every capture of the chain in order. */
export interface Play { from: number; path: number[]; capture: boolean }

export function counts(board: Board): [number, number] {
  const c: [number, number] = [0, 0];
  for (let s = 0; s < SPACES; s++) if (board[s]) c[sideOf(board[s])]++;
  return c;
}

/** Every complete turn for `side`. Each prefix of a capture chain is its own play, because chaining is optional. */
export function generatePlays(board: Board, side: SideIdx): Play[] {
  const plays: Play[] = [];
  for (let s = 0; s < SPACES; s++) {
    const c = board[s];
    if (!c || sideOf(c) !== side) continue;
    const chain = (b: Board, at: number, path: number[]) => {
      for (const t of attackTargets(b, at)) {
        const next = b.slice() as Board;
        next[t] = next[at];
        next[at] = 0;
        const p = [...path, t];
        plays.push({ from: s, path: p, capture: true });
        chain(next, t, p);
      }
    };
    chain(board, s, []);
    for (const t of moveTargets(board, s)) plays.push({ from: s, path: [t], capture: false });
  }
  return plays;
}

export function applyPlayToBoard(board: Board, play: Play): Board {
  const b = board.slice() as Board;
  let at = play.from;
  for (const t of play.path) {
    const piece = b[at];
    b[at] = 0;
    b[t] = piece;
    at = t;
  }
  return b;
}

export type EndReason = 'annihilation' | 'lastPiece' | 'quiet' | 'stalemate' | 'resign';
export interface Outcome { winner: SideIdx | null; reason: EndReason }

export interface TurnCounters { lastPiece: [number, number]; quiet: number }

/** End-of-turn bookkeeping shared by the engine and the search. */
export function finishTurn(board: Board, mover: SideIdx, captured: boolean, prev: TurnCounters): TurnCounters & { outcome: Outcome | null } {
  const opp = (1 - mover) as SideIdx;
  const c = counts(board);
  const lastPiece: [number, number] = [prev.lastPiece[0], prev.lastPiece[1]];
  const quiet = captured ? 0 : prev.quiet + 1;
  if (c[opp] === 0) return { lastPiece, quiet, outcome: { winner: mover, reason: 'annihilation' } };
  if (c[mover] === 1 && !captured) lastPiece[mover] += 1;
  else lastPiece[mover] = 0;
  if (lastPiece[mover] >= LAST_PIECE_TURNS) return { lastPiece, quiet, outcome: { winner: opp, reason: 'lastPiece' } };
  if (quiet >= QUIET_LIMIT) return { lastPiece, quiet, outcome: { winner: null, reason: 'quiet' } };
  return { lastPiece, quiet, outcome: null };
}
