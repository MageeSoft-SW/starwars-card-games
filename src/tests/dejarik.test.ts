import { describe, expect, test } from 'bun:test';
import { ADJACENT, RAY_WRAP, SPACES, TEAM, spaceAt, type PieceType } from '../games/dejarik/board';
import { applyPlayToBoard, attackTargets, encode, finishTurn, generatePlays, moveTargets, type Board } from '../games/dejarik/core';
import { applyAction, createInitialState, pieceOptions, pieceReach, type DejarikPiece, type DejarikState } from '../games/dejarik/engine';
import { choosePlay } from '../games/dejarik/aiLogic';
import { DejarikGame } from '../games/dejarik/gameLogic';

const PLAYERS = { blue: { name: 'You', isAI: false }, red: { name: 'Rival', isAI: false } };
const O = (ray: number) => spaceAt(1, ray);
const M = (ray: number) => spaceAt(0, ray);
const BRUTE = 0, PREDATOR = 1, SCOUT = 2, GUARDIAN = 3;
const sorted = (a: number[]) => [...a].sort((x, y) => x - y);

type P = { id?: string; side: 'blue' | 'red'; type: PieceType; space: number; moved?: boolean };
/** A state with exactly these pieces, blue to move. */
const withPieces = (pieces: P[], extra: Partial<DejarikState> = {}): DejarikState => ({
  ...createInitialState(PLAYERS),
  pieces: pieces.map((p, i): DejarikPiece => ({ id: p.id ?? `${p.side}-${p.type}-${i}`, moved: p.moved ?? true, side: p.side, type: p.type, space: p.space })),
  ...extra,
});

const boardOf = (entries: Array<[number, 0 | 1, number, boolean?]>): Board => {
  const b = new Int8Array(SPACES);
  for (const [s, side, type, moved = true] of entries) b[s] = encode(side, type, moved);
  return b;
};

describe('Dejarik board', () => {
  test('24 playable spaces; The Dejarik connects nothing', () => {
    expect(ADJACENT).toHaveLength(24);
    expect(ADJACENT[M(0)]).not.toContain(M(6));
    expect(ADJACENT.every(n => n.length === 5)).toBe(true);
    expect(RAY_WRAP[O(2)]).toEqual([O(8)]);
    expect(RAY_WRAP[M(2)]).toEqual([]);
  });

  test('teams follow the Galaxy\'s Edge chart', () => {
    expect(TEAM.blue.scout.name).toBe('Houjix');
    expect(TEAM.red.scout.name).toBe('Ghhhk');
    expect(TEAM.blue.brute.name).toBe('Kintan Strider');
    expect(TEAM.red.guardian.name).toBe('Grimtaash the Molator');
  });
});

describe('Dejarik movement', () => {
  test('Brute: 1 space any direction, or from the Outer Orbit to the far end of its Ray', () => {
    expect(sorted(moveTargets(boardOf([[O(0), 0, BRUTE]]), O(0)))).toEqual(sorted([...ADJACENT[O(0)], O(6)]));
    expect(sorted(moveTargets(boardOf([[M(0), 0, BRUTE]]), M(0)))).toEqual(sorted(ADJACENT[M(0)]));
  });

  test('Predator: 2 in Orbit or 1 in Ray, jumping over pieces', () => {
    const b = boardOf([[O(0), 0, PREDATOR], [O(1), 1, BRUTE]]);
    expect(sorted(moveTargets(b, O(0)))).toEqual(sorted([O(2), O(10), M(0)]));
  });

  test('Scout: 2 in Orbit (may come back) or 1 diagonally, and cannot pass through pieces', () => {
    expect(sorted(moveTargets(boardOf([[O(0), 0, SCOUT]]), O(0)))).toEqual(sorted([O(0), O(2), O(10), M(1), M(11)]));
    const boxed = boardOf([[O(0), 0, SCOUT], [O(1), 0, BRUTE], [O(11), 1, BRUTE]]);
    expect(sorted(moveTargets(boxed, O(0)))).toEqual(sorted([M(1), M(11)]));
  });

  test('Guardian: L-shape, 1 in Ray then 2 in Orbit', () => {
    expect(sorted(moveTargets(boardOf([[O(0), 0, GUARDIAN]]), O(0)))).toEqual(sorted([M(2), M(10)]));
  });
});

describe('Dejarik attack ranges', () => {
  test('Brute cannot attack a piece that has not left its start', () => {
    expect(attackTargets(boardOf([[O(0), 0, BRUTE], [O(1), 1, SCOUT, false]]), O(0))).toEqual([]);
    expect(attackTargets(boardOf([[O(0), 0, BRUTE], [O(1), 1, SCOUT, true]]), O(0))).toEqual([O(1)]);
  });

  test('Predator L-shape, Scout 1 in Ray, Guardian 2 in Orbit', () => {
    expect(attackTargets(boardOf([[O(0), 0, PREDATOR], [M(2), 1, BRUTE]]), O(0))).toEqual([M(2)]);
    expect(attackTargets(boardOf([[O(0), 0, SCOUT], [M(0), 1, BRUTE], [O(1), 1, BRUTE]]), O(0))).toEqual([M(0)]);
    expect(attackTargets(boardOf([[M(0), 0, GUARDIAN], [M(2), 1, BRUTE], [M(1), 1, BRUTE]]), M(0))).toEqual([M(2)]);
  });
});

describe('Dejarik engine', () => {
  test('a move ends the turn; illegal actions are rejected', () => {
    const s = createInitialState(PLAYERS);
    expect(applyAction(s, { type: 'MOVE', pieceId: 'red-scout', to: O(5) }).error).toBeTruthy();
    expect(applyAction(s, { type: 'MOVE', pieceId: 'blue-guardian', to: O(5) }).error).toBeTruthy();
    const g = s.pieces.find(p => p.id === 'blue-guardian')!;
    const next = applyAction(s, { type: 'MOVE', pieceId: g.id, to: pieceOptions(s, g.id).moves[0] });
    expect(next.error).toBeUndefined();
    expect(next.toMove).toBe('red');
    expect(next.pieces.find(p => p.id === g.id)!.moved).toBe(true);
  });

  test('chain attacks are free, optional and only for the same piece', () => {
    const s = withPieces([
      { id: 'p', side: 'blue', type: 'predator', space: O(0) },
      { side: 'red', type: 'brute', space: M(2) },
      { side: 'red', type: 'scout', space: O(4) },
      { side: 'red', type: 'guardian', space: O(8) },
    ]);
    const first = applyAction(s, { type: 'ATTACK', pieceId: 'p', to: M(2) });
    expect(first.toMove).toBe('blue');
    expect(first.pending).toEqual({ pieceId: 'p', canMove: false, canAttack: true, chain: true });
    expect(pieceOptions(first, 'p')).toEqual({ moves: [], attacks: [O(4)] });
    const chained = applyAction(first, { type: 'ATTACK', pieceId: 'p', to: O(4) });
    expect(chained.taken).toHaveLength(2);
    expect(chained.toMove).toBe('red');
    const stopped = applyAction(first, { type: 'END_TURN' });
    expect(stopped.toMove).toBe('red');
    expect(stopped.taken).toHaveLength(1);
  });

  test('a Scout may move then attack', () => {
    const s = withPieces([
      { id: 's', side: 'blue', type: 'scout', space: O(0) },
      { side: 'red', type: 'brute', space: M(2) },
      { side: 'red', type: 'guardian', space: O(7) },
    ]);
    const moved = applyAction(s, { type: 'MOVE', pieceId: 's', to: O(2) });
    expect(moved.toMove).toBe('blue');
    expect(pieceOptions(moved, 's')).toEqual({ moves: [], attacks: [M(2)] });
    const done = applyAction(moved, { type: 'ATTACK', pieceId: 's', to: M(2) });
    expect(done.toMove).toBe('red');
    expect(done.taken).toHaveLength(1);
  });

  test('a Scout may attack then move, and never chains', () => {
    const s = withPieces([
      { id: 's', side: 'blue', type: 'scout', space: O(0) },
      { side: 'red', type: 'brute', space: M(0) },
      { side: 'red', type: 'guardian', space: O(7) },
    ]);
    const hit = applyAction(s, { type: 'ATTACK', pieceId: 's', to: M(0) });
    expect(hit.pending).toEqual({ pieceId: 's', canMove: true, canAttack: false, chain: false });
    expect(pieceOptions(hit, 's').attacks).toEqual([]);
    const done = applyAction(hit, { type: 'MOVE', pieceId: 's', to: pieceOptions(hit, 's').moves[0] });
    expect(done.toMove).toBe('red');
  });

  test('taking every opposing piece wins', () => {
    const s = withPieces([
      { id: 'p', side: 'blue', type: 'predator', space: O(0) },
      { side: 'red', type: 'brute', space: M(2) },
    ]);
    expect(applyAction(s, { type: 'ATTACK', pieceId: 'p', to: M(2) }).over).toEqual({ winner: 'blue', reason: 'annihilation' });
  });

  test('sudden death: a lone piece that fails to take one in 3 turns loses; a capture resets it', () => {
    const b = boardOf([[O(0), 0, BRUTE], [O(6), 1, BRUTE], [O(7), 1, SCOUT]]);
    let r = finishTurn(b, 0, false, { lastPiece: [0, 0], quiet: 0 });
    expect(r.lastPiece[0]).toBe(1);
    r = finishTurn(b, 0, false, r);
    expect(r.outcome).toBeNull();
    expect(finishTurn(b, 0, true, r).lastPiece[0]).toBe(0);
    expect(finishTurn(b, 0, false, r).outcome).toEqual({ winner: 1, reason: 'lastPiece' });
  });

  test('the engine applies sudden death across real turns', () => {
    let s = withPieces([
      { id: 'b', side: 'blue', type: 'brute', space: O(0) },
      { id: 'r1', side: 'red', type: 'brute', space: O(6), moved: false },
      { id: 'r2', side: 'red', type: 'guardian', space: M(6), moved: false },
    ]);
    const shuffle = (id: string) => { s = applyAction(s, { type: 'MOVE', pieceId: id, to: pieceOptions(s, id).moves[0] }); };
    for (let i = 0; i < 3 && !s.over; i++) {
      shuffle('b');
      if (!s.over) shuffle('r2');
    }
    expect(s.over).toEqual({ winner: 'red', reason: 'lastPiece' });
  });

  test('resigning ends the game', () => {
    expect(applyAction(createInitialState(PLAYERS), { type: 'RESIGN', side: 'blue' }).over).toEqual({ winner: 'red', reason: 'resign' });
  });
});

describe('Dejarik plays', () => {
  test('each prefix of a chain is a play; Scouts get move+attack and attack+move', () => {
    const chain = boardOf([[O(0), 0, PREDATOR], [M(2), 1, BRUTE], [O(4), 1, SCOUT]]);
    const caps = generatePlays(chain, 0).filter(p => p.steps.some(s => s.attack)).map(p => p.steps.map(s => s.to));
    expect(caps).toContainEqual([M(2)]);
    expect(caps).toContainEqual([M(2), O(4)]);
    const after = applyPlayToBoard(chain, { from: O(0), steps: [{ to: M(2), attack: true }, { to: O(4), attack: true }] });
    expect(after[O(4)] & 15).toBe(chain[O(0)] & 15);
    expect(after[O(0)]).toBe(0);
    expect(after[M(2)]).toBe(0);

    const scout = boardOf([[O(0), 0, SCOUT], [M(0), 1, BRUTE], [M(2), 1, BRUTE]]);
    const kinds = generatePlays(scout, 0).map(p => p.steps.map(s => (s.attack ? 'A' : 'M')).join(''));
    expect(kinds).toContain('MA');
    expect(kinds).toContain('AM');
    expect(kinds).not.toContain('AA');
  });
});

describe('Dejarik AI', () => {
  test('takes a free piece', () => {
    const b = boardOf([[M(0), 1, GUARDIAN], [M(2), 0, SCOUT], [O(6), 0, GUARDIAN], [O(9), 1, BRUTE]]);
    const p = choosePlay({ board: b, side: 1, lastPiece: [0, 0], quiet: 0 }, 'hard', () => 0.99);
    expect(p?.steps.map(s => s.to)).toEqual([M(2)]);
  });

  test('finds a winning chain', () => {
    const b = boardOf([[O(0), 1, PREDATOR], [M(2), 0, BRUTE], [O(4), 0, SCOUT]]);
    const p = choosePlay({ board: b, side: 1, lastPiece: [0, 0], quiet: 0 }, 'medium', () => 0.99);
    expect(p?.steps.map(s => s.to)).toEqual([M(2), O(4)]);
  });

  test('every difficulty plays legal moves and AI vs AI games finish', () => {
    for (const [blue, red] of [['easy', 'hard'], ['medium', 'medium']] as const) {
      const g = new DejarikGame({ blue: { name: 'A', isAI: true, difficulty: blue }, red: { name: 'B', isAI: true, difficulty: red } });
      let steps = 0;
      while (!g.getState().over && steps < 1500) {
        const before = g.getState();
        const after = g.processAIStep();
        expect(after.error).toBeUndefined();
        expect(after).not.toBe(before);
        steps++;
      }
      expect(g.getState().over).not.toBeNull();
    }
  }, 180_000);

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
      while (!g.getState().over && steps++ < 1500) g.processAIStep();
      const w = g.getState().over?.winner;
      if (w === hardSide) hardWins++;
      else if (w) easyWins++;
    }
    expect(hardWins).toBeGreaterThan(easyWins);
  }, 300_000);
});

describe('Dejarik online', () => {
  test('the guest may only act for Red, on Red\'s turn', async () => {
    const { guestMayAct } = await import('../games/dejarik/online');
    const s = createInitialState(PLAYERS, 'blue');
    expect(guestMayAct(s, { type: 'MOVE', pieceId: 'red-scout', to: O(7) })).toBeNull(); // Blue's turn
    expect(guestMayAct(s, { type: 'RESIGN', side: 'blue' })).toEqual({ type: 'RESIGN', side: 'red' });
    const red = createInitialState(PLAYERS, 'red');
    expect(guestMayAct(red, { type: 'MOVE', pieceId: 'blue-scout', to: O(2) })).toBeNull(); // not Red's piece
    const ok = { type: 'MOVE' as const, pieceId: 'red-scout', to: O(7) };
    expect(guestMayAct(red, ok)).toEqual(ok);
  });
});

describe('hover reach preview', () => {
  test('shows an enemy piece’s moves and attacks even when it is not their turn', () => {
    const s = withPieces([
      { id: 'b', side: 'blue', type: 'brute', space: O(0) },
      { id: 'r', side: 'red', type: 'brute', space: O(1) },
    ]);
    expect(s.toMove).toBe('blue');
    expect(pieceOptions(s, 'r')).toEqual({ moves: [], attacks: [] });
    const board = new Int8Array(SPACES) as Board;
    board[O(0)] = encode(0, BRUTE, true);
    board[O(1)] = encode(1, BRUTE, true);
    const reach = pieceReach(s, 'r');
    expect(sorted(reach.moves)).toEqual(sorted(moveTargets(board, O(1))));
    expect(reach.attacks).toEqual([O(0)]);
  });

  test('leaves out a Scout’s step out and back to its own space', () => {
    const s = withPieces([{ id: 's', side: 'blue', type: 'scout', space: O(0) }]);
    expect(pieceOptions(s, 's').moves).toContain(O(0));
    expect(pieceReach(s, 's').moves).not.toContain(O(0));
  });
});
