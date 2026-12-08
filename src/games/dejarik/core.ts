// Compact Dejarik rules shared by the engine and the AI search.
// A board is 24 bytes: 0 = empty, otherwise (1 + side * 4 + type) | MOVED, where side 0 = blue,
// 1 = red, and MOVED marks a piece that has left its starting space (the Brute can't attack
// a piece that hasn't).

import { ADJACENT, DIAGONAL, L_SHAPE, ORBIT_TWO, RAY_ONE, RAY_WRAP, SPACES, TYPES, TYPE_INFO, orbitOf, rayOf, spaceAt, type PieceType } from './board';

export type SideIdx = 0 | 1;
export type Board = Int8Array;

/** House rule: a game with this many turns in a row without a capture is a draw. */
export const QUIET_LIMIT = 60;
/** Sudden death: a player down to one piece loses after this many of their own turns without a capture. */
export const LAST_PIECE_TURNS = 3;

const MOVED = 16;
const T = { brute: 0, predator: 1, scout: 2, guardian: 3 } as const;

export const encode = (side: SideIdx, type: number, moved = false) => (1 + side * 4 + type) | (moved ? MOVED : 0);
export const sideOf = (code: number): SideIdx => ((((code & 15) - 1) >> 2) as SideIdx);
export const typeOf = (code: number) => ((code & 15) - 1) & 3;
export const hasMoved = (code: number) => (code & MOVED) !== 0;
export const typeName = (code: number): PieceType => TYPES[typeOf(code)];
export const infoOf = (code: number) => TYPE_INFO[typeName(code)];

/** Where the piece on `s` can go with a Move action. Every move uses its full distance. */
export function moveTargets(board: Board, s: number): number[] {
  const empty = (t: number) => board[t] === 0;
  switch (typeOf(board[s])) {
    case T.brute:
      return [...ADJACENT[s], ...RAY_WRAP[s]].filter(empty);
    case T.predator:
      // Jumps: only the landing space must be free
      return [...ORBIT_TWO[s], ...RAY_ONE[s]].filter(empty);
    case T.scout: {
      const out = new Set<number>(DIAGONAL[s].filter(empty));
      const o = orbitOf(s);
      const k = rayOf(s);
      for (const d of [-1, 1]) {
        const a = spaceAt(o, k + d);
        if (!empty(a)) continue;
        out.add(s); // off the start point and back again
        const b = spaceAt(o, k + 2 * d);
        if (empty(b)) out.add(b);
      }
      return [...out];
    }
    default:
      return L_SHAPE[s].filter(empty);
  }
}

/** Enemy pieces inside the attack range of the piece on `s`. */
export function attackTargets(board: Board, s: number): number[] {
  const me = board[s];
  const brute = typeOf(me) === T.brute;
  return infoOf(me).zone[s].filter(t => {
    const v = board[t];
    return v !== 0 && sideOf(v) !== sideOf(me) && (!brute || hasMoved(v));
  });
}

export const isScout = (code: number) => typeOf(code) === T.scout;

export interface Step { to: number; attack: boolean }
/** One whole turn for one piece: a move, an attack chain, or a Scout's move and attack in either order. */
export interface Play { from: number; steps: Step[] }
export const isCapture = (p: Play) => p.steps.some(s => s.attack);

export function counts(board: Board): [number, number] {
  const c: [number, number] = [0, 0];
  for (let s = 0; s < SPACES; s++) if (board[s]) c[sideOf(board[s])]++;
  return c;
}

function step(board: Board, from: number, to: number): Board {
  const b = board.slice() as Board;
  b[to] = b[from] | MOVED;
  if (from !== to) b[from] = 0;
  return b;
}

/** Every complete turn for `side`. Each prefix of a capture chain is its own play, because chaining is optional. */
export function generatePlays(board: Board, side: SideIdx): Play[] {
  const plays: Play[] = [];
  for (let s = 0; s < SPACES; s++) {
    const c = board[s];
    if (!c || sideOf(c) !== side) continue;
    if (isScout(c)) {
      for (const m of moveTargets(board, s)) {
        const mv: Step = { to: m, attack: false };
        plays.push({ from: s, steps: [mv] });
        const after = step(board, s, m);
        for (const a of attackTargets(after, m)) plays.push({ from: s, steps: [mv, { to: a, attack: true }] });
      }
      for (const a of attackTargets(board, s)) {
        const at: Step = { to: a, attack: true };
        plays.push({ from: s, steps: [at] });
        const after = step(board, s, a);
        if (counts(after)[1 - side] === 0) continue;
        for (const m of moveTargets(after, a)) plays.push({ from: s, steps: [at, { to: m, attack: false }] });
      }
      continue;
    }
    const chain = (b: Board, at: number, path: Step[]) => {
      for (const t of attackTargets(b, at)) {
        const p = [...path, { to: t, attack: true }];
        plays.push({ from: s, steps: p });
        chain(step(b, at, t), t, p);
      }
    };
    chain(board, s, []);
    for (const t of moveTargets(board, s)) plays.push({ from: s, steps: [{ to: t, attack: false }] });
  }
  return plays;
}

export function applyPlayToBoard(board: Board, play: Play): Board {
  let b = board;
  let at = play.from;
  for (const st of play.steps) {
    b = step(b, at, st.to);
    at = st.to;
  }
  return b === board ? (board.slice() as Board) : b;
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
