import { describe, it, expect } from 'bun:test';
import { compareHands, evaluateHand, compareBlindDraw } from '../games/sabacc/handEvaluator';
import { DEFAULT_CONFIG, type SabaccCard } from '../games/sabacc/types';
import { Rng, createDeck } from '../games/sabacc/deck';

let uid = 0;
const hand = (...values: number[]): SabaccCard[] =>
  values.map(v => ({ id: `c${uid++}`, value: v, suit: v === 0 ? null : 'circle' }));

describe('Sabacc hand classification', () => {
  it.each([
    [[0, 0], 'Pure Sabacc', 1],
    [[10, 10, -10, -10, 0], 'Full Sabacc', 2],
    [[5, 5, -5, -5, 0], 'Fleet', 3],
    [[2, -2, 0], 'Yee-Haa', 4],
    [[10, -10, 0], 'Yee-Haa', 4],
    [[4, 4, 4, -6, -6], 'Rhylet', 5],
    [[-2, -2, -2, 3, 3], 'Rhylet', 5],
    [[10, 10, -10, -10], 'Squadron', 6],
    [[1, 2, 3, 4, -10], 'Gee Whiz', 7],
    [[-1, -2, -3, -4, 10], 'Gee Whiz', 7],
    [[1, -2, -3, 4], 'Straight Khyron', 8],
    [[2, 2, 2, -6], 'Banthas Wild', 9],
    [[2, 2, 2, 2, -8], 'Banthas Wild', 9],
    [[4, 4, -1, -1, -6], 'Rule of Two', 10],
    [[5, -5], 'Sabacc', 11],
    [[3, -1, -2], 'Sabacc', 11],
  ])('%j is %s', (values, name, rank) => {
    const e = evaluateHand(hand(...values));
    expect(e.classRank).toBe(rank);
    expect(e.name.startsWith(name)).toBe(true);
    expect(e.total).toBe(0);
  });

  it('non-zero totals are Nulrhek', () => {
    expect(evaluateHand(hand(0, 2, 3)).classRank).toBe(99);
    expect(evaluateHand(hand(0, 2, 3)).name).toBe('Nulrhek +5');
    expect(evaluateHand(hand(7)).total).toBe(7);
  });

  it('a plain zero without a pair is Nulrhek when plainZeroIsSabacc is off', () => {
    expect(evaluateHand(hand(3, -1, -2), { ...DEFAULT_CONFIG, plainZeroIsSabacc: false }).classRank).toBe(99);
  });
});

describe('Sabacc hand ordering', () => {
  const beats = (a: number[], b: number[], cfg = DEFAULT_CONFIG) => compareHands(hand(...a), hand(...b), cfg);

  it.each([
    [[0, 0], [10, 10, -10, -10, 0]],
    [[10, 10, -10, -10, 0], [3, 3, -3, -3, 0]],
    [[3, 3, -3, -3, 0], [7, 7, -7, -7, 0]],
    [[9, 9, -9, -9, 0], [1, -1, 0]],
    [[1, -1, 0], [4, 4, 4, -6, -6]],
    [[4, 4, 4, -6, -6], [10, 10, -10, -10]],
    [[10, 10, -10, -10], [1, 2, 3, 4, -10]],
    [[1, 2, 3, 4, -10], [1, -2, -3, 4]],
    [[1, -2, -3, 4], [2, 2, 2, -6]],
    [[2, 2, 2, -6], [4, 4, -1, -1, -6]],
    [[4, 4, -1, -1, -6], [3, -1, -2]],
    [[2, -2, 0], [9, -9, 0]],
    [[3, 4, -7], [5, -5]],
    [[6, 3, -9], [4, 3, -7]],
    [[1, -1], [1, 5, -5]],
    [[2, -1], [-2, 1]],
    [[1, 5, -5], [3, -2]],
    [[6, -5], [4, -3]],
    [[5, 3, -7], [4, 4, -7]],
  ])('%j beats %j', (a, b) => {
    expect(beats(a, b)).toBeGreaterThan(0);
    expect(beats(b, a)).toBeLessThan(0);
  });

  it('same-class tiebreak flips with the "higher" option', () => {
    expect(beats([7, 7, -7, -7, 0], [3, 3, -3, -3, 0], { ...DEFAULT_CONFIG, sameClassTiebreak: 'higher' })).toBeGreaterThan(0);
  });

  it('exact ties compare as 0', () => {
    expect(beats([1], [1])).toBe(0);
    expect(beats([-3, -4], [-2, -5])).toBe(0);
  });

  it('blind draw: nearest zero wins, positive beats negative', () => {
    const c = (v: number): SabaccCard => ({ id: `b${v}`, value: v, suit: 'square' });
    expect(compareBlindDraw(c(1), c(3))).toBeGreaterThan(0);
    expect(compareBlindDraw(c(2), c(-2))).toBeGreaterThan(0);
    expect(compareBlindDraw(c(0), c(1))).toBeGreaterThan(0);
  });

  it('comparison is antisymmetric and transitive on random hands', () => {
    const rng = new Rng(1234);
    const deck = createDeck();
    const randomHand = () => rng.shuffle(deck).slice(0, 2 + rng.int(4));
    for (let i = 0; i < 3000; i++) {
      const a = randomHand(); const b = randomHand(); const c = randomHand();
      const ab = compareHands(a, b); const ba = compareHands(b, a);
      expect(Math.sign(ab) + Math.sign(ba)).toBe(0);
      if (ab > 0 && compareHands(b, c) > 0) expect(compareHands(a, c)).toBeGreaterThan(0);
    }
  });
});
