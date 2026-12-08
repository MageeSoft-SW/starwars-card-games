// Dejarik AI: negamax with alpha-beta over whole turns (a move, or a capture chain), with a short
// capture-only quiescence search at the leaves. Difficulty sets the depth, the time budget and how
// often it plays a loose move.

import { RAYS, SPACES, rayOf, ringOf } from './board';
import {
  applyPlayToBoard, finishTurn, generatePlays, infoOf, sideOf,
  type Board, type Play, type SideIdx, type TurnCounters,
} from './core';
import type { Difficulty } from '../../components/setup/ranks';

const WIN = 100_000;

interface Settings { depth: number; budgetMs: number; noise: number; blunder: number }
const SETTINGS: Record<Difficulty, Settings> = {
  easy: { depth: 1, budgetMs: 100, noise: 120, blunder: 0.25 },
  medium: { depth: 2, budgetMs: 400, noise: 25, blunder: 0 },
  hard: { depth: 6, budgetMs: 900, noise: 0, blunder: 0 },
};

interface Node extends TurnCounters { board: Board; toMove: SideIdx }

const ringDistance = (a: number, b: number) => {
  const d = Math.abs(rayOf(a) - rayOf(b)) % RAYS;
  return Math.min(d, RAYS - d) + Math.abs(ringOf(a) - ringOf(b));
};

/** Static score from the point of view of the side to move. */
function evaluate(n: Node): number {
  const me = n.toMove;
  const opp = (1 - me) as SideIdx;
  let material = 0;
  const mine: number[] = [];
  const theirs: number[] = [];
  let threat = 0;
  for (let s = 0; s < SPACES; s++) {
    const c = n.board[s];
    if (!c) continue;
    const info = infoOf(c);
    const sign = sideOf(c) === me ? 1 : -1;
    material += sign * info.value * 100;
    (sign > 0 ? mine : theirs).push(s);
    // Zone control: enemies inside this piece's attack zone
    for (const t of info.zone[s]) {
      const v = n.board[t];
      if (v && sideOf(v) !== sideOf(c)) threat += sign * (sideOf(c) === me ? 0.35 : 0.15) * infoOf(v).value * 100;
    }
  }
  // The side ahead wants contact; the side behind wants distance
  let closeness = 0;
  for (const a of mine) for (const b of theirs) closeness -= ringDistance(a, b);
  const lead = Math.sign(material);
  const pressure = lead * closeness * 2;
  const lastPiece = (n.lastPiece[opp] - n.lastPiece[me]) * 60;
  return material + threat + pressure + lastPiece;
}

function play(n: Node, p: Play): { node: Node; terminal: number | null } {
  const board = applyPlayToBoard(n.board, p);
  const r = finishTurn(board, n.toMove, p.capture, n);
  const node: Node = { board, toMove: (1 - n.toMove) as SideIdx, lastPiece: r.lastPiece, quiet: r.quiet };
  if (!r.outcome) return { node, terminal: null };
  // Score from the point of view of the player who just moved
  const t = r.outcome.winner === null ? 0 : r.outcome.winner === n.toMove ? WIN : -WIN;
  return { node, terminal: t };
}

/** Captures first (biggest haul first), then quiet moves. */
function ordered(board: Board, plays: Play[]): Play[] {
  const gain = (p: Play) => (p.capture ? p.path.reduce((sum, t) => sum + infoOf(board[t]).value, 0) * 10 + p.path.length : 0);
  return plays.map(p => ({ p, g: gain(p) })).sort((a, b) => b.g - a.g).map(x => x.p);
}

class Search {
  nodes = 0;
  private deadline: number;
  timedOut = false;
  constructor(budgetMs: number) { this.deadline = Date.now() + budgetMs; }

  private checkTime() {
    if ((++this.nodes & 1023) === 0 && Date.now() > this.deadline) this.timedOut = true;
  }

  quiesce(n: Node, alpha: number, beta: number, depth: number): number {
    this.checkTime();
    const stand = evaluate(n);
    if (depth === 0 || stand >= beta) return stand;
    alpha = Math.max(alpha, stand);
    const caps = ordered(n.board, generatePlays(n.board, n.toMove).filter(p => p.capture));
    for (const p of caps) {
      const { node, terminal } = play(n, p);
      const score = terminal !== null ? terminal : -this.quiesce(node, -beta, -alpha, depth - 1);
      if (score >= beta) return score;
      alpha = Math.max(alpha, score);
    }
    return alpha;
  }

  negamax(n: Node, depth: number, alpha: number, beta: number): number {
    this.checkTime();
    if (this.timedOut) return 0;
    if (depth === 0) return this.quiesce(n, alpha, beta, 3);
    const plays = generatePlays(n.board, n.toMove);
    if (plays.length === 0) {
      // Forced pass
      const r = finishTurn(n.board, n.toMove, false, n);
      if (r.outcome) return r.outcome.winner === null ? 0 : r.outcome.winner === n.toMove ? WIN : -WIN;
      return -this.negamax({ board: n.board, toMove: (1 - n.toMove) as SideIdx, lastPiece: r.lastPiece, quiet: r.quiet }, depth - 1, -beta, -alpha);
    }
    let best = -Infinity;
    for (const p of ordered(n.board, plays)) {
      const { node, terminal } = play(n, p);
      // Prefer faster wins and slower losses
      const score = terminal !== null ? terminal + Math.sign(terminal) * depth : -this.negamax(node, depth - 1, -beta, -alpha);
      if (this.timedOut) return best === -Infinity ? 0 : best;
      if (score > best) best = score;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }
}

export interface AIInput { board: Board; side: SideIdx; lastPiece: [number, number]; quiet: number }

/** Pick a whole turn. `random` is injectable so tests can be deterministic. */
export function choosePlay(input: AIInput, difficulty: Difficulty, random: () => number = Math.random): Play | null {
  const settings = SETTINGS[difficulty];
  const root: Node = { board: input.board, toMove: input.side, lastPiece: input.lastPiece, quiet: input.quiet };
  const plays = ordered(root.board, generatePlays(root.board, root.toMove));
  if (plays.length === 0) return null;
  if (random() < settings.blunder) return plays[Math.floor(random() * plays.length)];

  const search = new Search(settings.budgetMs);
  let bestPlay = plays[0];
  let scored: Array<{ p: Play; s: number }> = [];
  // Iterative deepening: keep the deepest fully searched result
  for (let depth = 1; depth <= settings.depth; depth++) {
    const results: Array<{ p: Play; s: number }> = [];
    let alpha = -Infinity;
    const order = scored.length ? scored.map(x => x.p) : plays;
    for (const p of order) {
      const { node, terminal } = play(root, p);
      const s = terminal !== null ? terminal + Math.sign(terminal) * depth : -search.negamax(node, depth - 1, -Infinity, -alpha);
      if (search.timedOut) break;
      results.push({ p, s });
      if (s > alpha) alpha = s;
    }
    if (search.timedOut && depth > 1) break;
    scored = results.sort((a, b) => b.s - a.s);
    bestPlay = scored[0]?.p ?? bestPlay;
    if (Math.abs(scored[0]?.s ?? 0) >= WIN - 100) break; // forced result found
  }

  if (settings.noise > 0 && scored.length > 1) {
    const noisy = scored.map(x => ({ p: x.p, s: x.s + (random() - 0.5) * 2 * settings.noise }));
    noisy.sort((a, b) => b.s - a.s);
    return noisy[0].p;
  }
  return bestPlay;
}

