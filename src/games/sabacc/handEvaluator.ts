// Hand classification and ranking for Corellian Spike Sabacc (rules §5–§6).

import type { HandEvaluation, SabaccCard, SabaccConfig } from './types';
import { DEFAULT_CONFIG } from './types';

export const NULRHEK_RANK = 99;

export const CLASS_NAMES: Record<number, string> = {
  1: 'Pure Sabacc',
  2: 'Full Sabacc',
  3: 'Fleet',
  4: 'Yee-Haa',
  5: 'Rhylet',
  6: 'Squadron',
  7: 'Gee Whiz',
  8: 'Straight Khyron',
  9: 'Banthas Wild',
  10: 'Rule of Two',
  11: 'Sabacc',
};

type Values = number[];

const sortNum = (a: number, b: number) => a - b;

function counts(values: Values): Map<number, number> {
  const m = new Map<number, number>();
  for (const v of values) m.set(v, (m.get(v) ?? 0) + 1);
  return m;
}

/** Classify a zero-total hand. Returns [classRank, classKeyMagnitudes] or null for no named class. */
function classifyZero(values: Values): [number, number[]] | null {
  const n = values.length;
  const sylops = values.filter(v => v === 0).length;
  const nonZero = values.filter(v => v !== 0);
  const mags = nonZero.map(Math.abs);
  const magCounts = counts(mags);
  const signed = counts(nonZero);

  // 1 Pure Sabacc: both sylops and nothing else
  if (n === 2 && sylops === 2) return [1, []];

  // 2 Full Sabacc: +10 +10 -10 -10 + sylop
  if (n === 5 && sylops === 1 && signed.get(10) === 2 && signed.get(-10) === 2) return [2, []];

  // 3 Fleet: four of a kind (2 positive, 2 negative) + sylop
  if (n === 5 && sylops === 1) {
    for (const [m, c] of magCounts) {
      if (c === 4 && signed.get(m) === 2 && signed.get(-m) === 2) return [3, [m]];
    }
  }

  // 4 Yee-Haa: +X -X + sylop
  if (n === 3 && sylops === 1 && nonZero.length === 2 && nonZero[0] === -nonZero[1]) return [4, [Math.abs(nonZero[0])]];

  // 5 Rhylet: same-sign three of a kind + opposite-sign pair
  if (n === 5 && sylops === 0) {
    for (const [v, c] of signed) {
      if (c === 3) {
        const rest = nonZero.filter(x => x !== v);
        if (rest.length === 2 && rest[0] === rest[1] && Math.sign(rest[0]) === -Math.sign(v)) return [5, [Math.abs(v)]];
      }
    }
  }

  // 6 Squadron: +m +m -m -m, no sylop
  if (n === 4 && sylops === 0) {
    const m = mags[0];
    if (signed.get(m) === 2 && signed.get(-m) === 2) return [6, [m]];
  }

  // 7 Gee Whiz: +1 +2 +3 +4 -10 or reversed signs
  if (n === 5 && sylops === 0) {
    const sorted = [...nonZero].sort(sortNum).join(',');
    if (sorted === '-10,1,2,3,4' || sorted === '-4,-3,-2,-1,10') return [7, []];
  }

  // 8 Straight Khyron: four cards with consecutive distinct magnitudes
  if (n === 4 && sylops === 0) {
    const sortedMags = [...mags].sort(sortNum);
    if (sortedMags.every((m, i) => i === 0 || m === sortedMags[i - 1] + 1)) return [8, [sortedMags[0]]];
  }

  // 9 Banthas Wild: any three of a kind (by magnitude)
  const triples = [...magCounts].filter(([, c]) => c >= 3).map(([m]) => m).sort(sortNum);
  if (triples.length > 0) return [9, [triples[0]]];

  // 10 Rule of Two: two different pairs
  const pairs = [...magCounts].filter(([, c]) => c >= 2).map(([m]) => m).sort((a, b) => b - a);
  if (pairs.length >= 2) return [10, [pairs[0], pairs[1]]];

  return null;
}

export function evaluateHand(hand: SabaccCard[], config: SabaccConfig = DEFAULT_CONFIG): HandEvaluation {
  const values = hand.map(c => c.value);
  const total = values.reduce((s, v) => s + v, 0);
  const positives = values.filter(v => v > 0);
  const tiebreak = [
    -Math.abs(total),
    total > 0 ? 1 : 0,
    values.length,
    positives.reduce((s, v) => s + v, 0),
    positives.length ? Math.max(...positives) : 0,
  ];

  if (total === 0 && values.length > 0) {
    const named = classifyZero(values);
    if (named) {
      const [rank, mags] = named;
      const orient = config.sameClassTiebreak === 'lower' ? -1 : 1;
      return {
        total,
        classRank: rank,
        name: mags.length ? `${CLASS_NAMES[rank]} (${mags.join(' & ')})` : CLASS_NAMES[rank],
        classKey: mags.map(m => m * orient),
        tiebreak,
      };
    }
    const hasPair = [...counts(values.filter(v => v !== 0).map(Math.abs)).values()].some(c => c >= 2);
    if (config.plainZeroIsSabacc || hasPair) {
      return { total, classRank: 11, name: 'Sabacc', classKey: [], tiebreak };
    }
  }

  const sign = total > 0 ? '+' : total < 0 ? '−' : '';
  return { total, classRank: NULRHEK_RANK, name: `Nulrhek ${sign}${Math.abs(total)}`, classKey: [], tiebreak };
}

function compareArrays(a: number[], b: number[]): number {
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d > 0 ? 1 : -1;
  }
  return 0;
}

/** > 0 when `a` beats `b`, < 0 when `b` wins, 0 for an exact tie (resolved by blind draw). */
export function compareEvaluations(a: HandEvaluation, b: HandEvaluation): number {
  if (a.classRank !== b.classRank) return a.classRank < b.classRank ? 1 : -1;
  const key = compareArrays(a.classKey, b.classKey);
  if (key !== 0) return key;
  return compareArrays(a.tiebreak, b.tiebreak);
}

export function compareHands(a: SabaccCard[], b: SabaccCard[], config: SabaccConfig = DEFAULT_CONFIG): number {
  return compareEvaluations(evaluateHand(a, config), evaluateHand(b, config));
}

/** Explain why `winner` beat `runnerUp`, for the showdown overlay. */
export function explainWin(winner: HandEvaluation, runnerUp: HandEvaluation | undefined): string {
  if (!runnerUp) return `${winner.name}`;
  if (winner.classRank !== runnerUp.classRank) {
    return winner.classRank === NULRHEK_RANK ? 'Closest to zero' : `${CLASS_NAMES[winner.classRank]} beats ${runnerUp.classRank === NULRHEK_RANK ? 'Nulrhek' : CLASS_NAMES[runnerUp.classRank]}`;
  }
  if (compareArrays(winner.classKey, runnerUp.classKey) !== 0) return 'Tiebreak: lower-ranked set within the same hand';
  const labels = ['closer to zero', 'positive beats negative', 'more cards', 'higher positive sum', 'higher single positive card'];
  for (let i = 0; i < winner.tiebreak.length; i++) {
    if (winner.tiebreak[i] !== runnerUp.tiebreak[i]) return i === 0 ? 'Closest to zero' : `Tiebreak: ${labels[i]}`;
  }
  return 'Blind draw';
}

/** Blind-draw comparison: card nearest zero wins; positive beats negative at equal distance. */
export function compareBlindDraw(a: SabaccCard, b: SabaccCard): number {
  const da = Math.abs(a.value);
  const db = Math.abs(b.value);
  if (da !== db) return da < db ? 1 : -1;
  if (a.value !== b.value) return a.value > b.value ? 1 : -1;
  return 0;
}
