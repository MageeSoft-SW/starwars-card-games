import { describe, expect, test } from 'bun:test';
import { ADJACENT, CREATURES, DIAGONAL, ORTHOGONAL, SPACES, spaceAt } from '../games/dejarik/board';
import { applyPlayToBoard, encode, finishTurn, generatePlays, moveTargets, type Board } from '../games/dejarik/core';
import { applyAction, createInitialState, pieceOptions, type DejarikPiece, type DejarikState } from '../games/dejarik/engine';
import { choosePlay } from '../games/dejarik/aiLogic';
import { DejarikGame } from '../games/dejarik/gameLogic';

const PLAYERS = { blue: { name: 'You', isAI: false }, red: { name: 'Rival', isAI: false } };
const O = (ray: number) => spaceAt(1, ray);
const I = (ray: number) => spaceAt(0, ray);

/** A state with exactly these pieces, blue to move. */
const withPieces = (pieces: Array<Omit<DejarikPiece, 'id'> & { id?: string }>, extra: Partial<DejarikState> = {}): DejarikState => ({
  ...createInitialState(PLAYERS),
  pieces: pieces.map((p, i) => ({ id: p.id ?? `${p.side}-${p.kind}-${i}`, ...p })),
  ...extra,
});

const boardOf = (entries: Array<[number, 0 | 1, number]>): Board => {
  const b = new Int8Array(SPACES);
  for (const [s, side, kind] of entries) b[s] = encode(side, kind);
  return b;
};

describe('Dejarik board', () => {
  test('24 playable tiles; the centre connects nothing', () => {
    expect(ORTHOGONAL).toHaveLength(24);
    // Inner tiles on opposite sides of the centre are not neighbours
    expect(ADJACENT[I(0)]).not.toContain(I(6));
    expect(ORTHOGONAL[I(0)].sort((a, b) => a - b)).toEqual([I(1), I(11), O(0)].sort((a, b) => a - b));
    expect(DIAGONAL[O(5)].sort((a, b) => a - b)).toEqual([I(4), I(6)].sort((a, b) => a - b));
    expect(ADJACENT.every(n => n.length === 5)).toBe(true);
  });

  test('every creature has an attack zone for every tile', () => {
    for (const c of Object.values(CREATURES)) expect(c.zone.every(z => z.length > 0)).toBe(true);
  });
});

describe('Dejarik movement', () => {
  test('Ghhhk and Houjix move exactly two tiles and may return to the start', () => {
    const b = boardOf([[O(0), 0, 0]]);
    const t = moveTargets(b, O(0));
    expect(t).toContain(O(0));
    expect(t).toContain(O(2));
  });

  test('two-tile moves cannot pass through a piece', () => {
    // Ghhhk boxed in by its own side on every neighbour except none
    const b = boardOf([[O(0), 0, 0], ...ADJACENT[O(0)].map((s): [number, 0, number] => [s, 0, 2])]);
    expect(moveTargets(b, O(0))).toEqual([]);
  });

  test('Savrip and Strider move one tile in any direction', () => {
    const b = boardOf([[O(3), 0, 2]]);
    expect(moveTargets(b, O(3)).sort((a, z) => a - z)).toEqual([...ADJACENT[O(3)]].sort((a, z) => a - z));
  });
});

describe('Dejarik engine', () => {
  test('a turn is a move OR an attack; moving ends the turn', () => {
    const s = createInitialState(PLAYERS);
    const ghhhk = s.pieces.find(p => p.id === 'blue-ghhhk')!;
    const to = pieceOptions(s, ghhhk.id).moves.find(m => m !== ghhhk.space)!;
    const next = applyAction(s, { type: 'MOVE', pieceId: ghhhk.id, to });
    expect(next.error).toBeUndefined();
    expect(next.toMove).toBe('red');
  });

  test('cannot move an opponent piece or make an illegal move', () => {
    const s = createInitialState(PLAYERS);
    expect(applyAction(s, { type: 'MOVE', pieceId: 'red-ghhhk', to: O(5) }).error).toBeTruthy();
    expect(applyAction(s, { type: 'MOVE', pieceId: 'blue-savrip', to: O(9) }).error).toBeTruthy();
  });

  test('an attack takes the piece and moves into its tile', () => {
    const s = withPieces([
      { id: 'g', side: 'blue', kind: 'ghhhk', space: O(0) },
      { side: 'red', kind: 'houjix', space: O(1) },
      { side: 'red', kind: 'savrip', space: O(8) },
    ]);
    const next = applyAction(s, { type: 'ATTACK', pieceId: 'g', to: O(1) });
    expect(next.error).toBeUndefined();
    expect(next.pieces.find(p => p.id === 'g')!.space).toBe(O(1));
    expect(next.pieces).toHaveLength(2);
    expect(next.taken).toHaveLength(1);
    expect(next.toMove).toBe('red'); // no further target, so the turn ends
  });

  test('captures chain while another enemy is in the new attack zone, and the chain is optional', () => {
    const s = withPieces([
      { id: 'g', side: 'blue', kind: 'ghhhk', space: O(0) },
      { side: 'red', kind: 'houjix', space: O(1) },
      { side: 'red', kind: 'strider', space: O(2) },
      { side: 'red', kind: 'savrip', space: O(8) },
    ]);
    const first = applyAction(s, { type: 'ATTACK', pieceId: 'g', to: O(1) });
    expect(first.toMove).toBe('blue');
    expect(first.chainPieceId).toBe('g');
    // Mid-chain: no moves, only further captures
    expect(pieceOptions(first, 'g')).toEqual({ moves: [], attacks: [O(2)] });
    const chained = applyAction(first, { type: 'ATTACK', pieceId: 'g', to: O(2) });
    expect(chained.taken).toHaveLength(2);
    expect(chained.toMove).toBe('red');
    // Or stop after the first capture
    const stopped = applyAction(first, { type: 'END_TURN' });
    expect(stopped.toMove).toBe('red');
    expect(stopped.taken).toHaveLength(1);
  });

  test('capturing every enemy piece wins', () => {
    const s = withPieces([
      { id: 'g', side: 'blue', kind: 'ghhhk', space: O(0) },
      { side: 'red', kind: 'houjix', space: O(1) },
    ]);
    const next = applyAction(s, { type: 'ATTACK', pieceId: 'g', to: O(1) });
    expect(next.over).toEqual({ winner: 'blue', reason: 'annihilation' });
  });

  test('a lone piece that fails to capture in 3 turns loses; a capture resets the count', () => {
    const counters = { lastPiece: [0, 0] as [number, number], quiet: 0 };
    const b = boardOf([[O(0), 0, 0], [O(6), 1, 0], [O(7), 1, 1]]);
    let r = finishTurn(b, 0, false, counters);
    expect(r.lastPiece[0]).toBe(1);
    r = finishTurn(b, 0, false, r);
    expect(r.outcome).toBeNull();
    const reset = finishTurn(b, 0, true, r);
    expect(reset.lastPiece[0]).toBe(0);
    r = finishTurn(b, 0, false, r);
    expect(r.outcome).toEqual({ winner: 1, reason: 'lastPiece' });
  });

  test('the engine applies the last-piece rule across real turns', () => {
    let s = withPieces([
      { id: 'b', side: 'blue', kind: 'savrip', space: O(0) },
      { id: 'r1', side: 'red', kind: 'savrip', space: O(6) },
      { id: 'r2', side: 'red', kind: 'strider', space: I(6) },
    ]);
    const shuffle = (id: string) => {
      const opt = pieceOptions(s, id).moves[0];
      s = applyAction(s, { type: 'MOVE', pieceId: id, to: opt });
    };
    for (let i = 0; i < 3; i++) {
      shuffle('b');
      if (s.over) break;
      shuffle('r1');
    }
    expect(s.over).toEqual({ winner: 'red', reason: 'lastPiece' });
  });

  test('resigning ends the game', () => {
    const s = applyAction(createInitialState(PLAYERS), { type: 'RESIGN', side: 'blue' });
    expect(s.over).toEqual({ winner: 'red', reason: 'resign' });
  });
});

describe('Dejarik plays', () => {
  test('each prefix of a capture chain is a separate play', () => {
    const b = boardOf([[O(0), 0, 0], [O(1), 1, 1], [O(2), 1, 3]]);
    const caps = generatePlays(b, 0).filter(p => p.capture).map(p => p.path);
    expect(caps).toContainEqual([O(1)]);
    expect(caps).toContainEqual([O(1), O(2)]);
    const after = applyPlayToBoard(b, { from: O(0), path: [O(1), O(2)], capture: true });
    expect(after[O(2)]).toBe(b[O(0)]);
    expect(after[O(0)]).toBe(0);
    expect(after[O(1)]).toBe(0);
  });
});

describe('Dejarik AI', () => {
  test('takes a free piece', () => {
    const b = boardOf([[O(0), 1, 2], [O(1), 0, 0], [O(5), 0, 3], [O(8), 1, 1]]);
    const p = choosePlay({ board: b, side: 1, lastPiece: [0, 0], quiet: 0 }, 'hard', () => 0.99);
    expect(p?.capture).toBe(true);
    expect(p?.path[0]).toBe(O(1));
  });

  test('finds a winning chain', () => {
    const b = boardOf([[O(0), 1, 0], [O(1), 0, 1], [O(2), 0, 3]]);
    const p = choosePlay({ board: b, side: 1, lastPiece: [0, 0], quiet: 0 }, 'medium', () => 0.99);
    expect(p?.path).toEqual([O(1), O(2)]);
  });

  test('every difficulty plays only legal moves and AI vs AI games finish', () => {
    for (const [blue, red] of [['easy', 'hard'], ['medium', 'medium']] as const) {
      const g = new DejarikGame({ blue: { name: 'A', isAI: true, difficulty: blue }, red: { name: 'B', isAI: true, difficulty: red } });
      let steps = 0;
      while (!g.getState().over && steps < 1000) {
        const before = g.getState();
        const after = g.processAIStep();
        expect(after.error).toBeUndefined();
        expect(after).not.toBe(before);
        steps++;
      }
      expect(g.getState().over).not.toBeNull();
    }
  }, 120_000);

  test('hard beats easy more often than not', () => {
    let hardWins = 0;
    let easyWins = 0;
    for (let i = 0; i < 6; i++) {
      const hardSide = i % 2 === 0 ? 'blue' : 'red';
      const g = new DejarikGame({
        blue: { name: 'A', isAI: true, difficulty: hardSide === 'blue' ? 'hard' : 'easy' },
        red: { name: 'B', isAI: true, difficulty: hardSide === 'red' ? 'hard' : 'easy' },
      });
      let steps = 0;
      while (!g.getState().over && steps++ < 1000) g.processAIStep();
      const w = g.getState().over?.winner;
      if (w === hardSide) hardWins++;
      else if (w) easyWins++;
    }
    expect(hardWins).toBeGreaterThan(easyWins);
  }, 240_000);
});
