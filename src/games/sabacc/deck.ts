import type { SabaccCard, Suit } from './types';

export const SUITS: Suit[] = ['circle', 'triangle', 'square'];

/** The 62-card Corellian Spike deck: ±1..±10 in three suits plus two sylops (0). */
export function createDeck(): SabaccCard[] {
  const deck: SabaccCard[] = [];
  for (const suit of SUITS) {
    for (let v = 1; v <= 10; v++) {
      deck.push({ id: `${suit}+${v}`, value: v, suit });
      deck.push({ id: `${suit}-${v}`, value: -v, suit });
    }
  }
  deck.push({ id: 'sylop-a', value: 0, suit: null });
  deck.push({ id: 'sylop-b', value: 0, suit: null });
  return deck;
}

/** mulberry32: small, fast, seedable PRNG. Returns [float in [0,1), nextState]. */
export function nextRandom(state: number): [number, number] {
  const next = (state + 0x6d2b79f5) | 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, next];
}

/** Stateful helper around nextRandom for use inside a single reducer step. */
export class Rng {
  state: number;
  constructor(state: number) {
    this.state = state;
  }
  next(): number {
    const [v, s] = nextRandom(this.state);
    this.state = s;
    return v;
  }
  int(maxExclusive: number): number {
    return Math.floor(this.next() * maxExclusive);
  }
  shuffle<T>(items: T[]): T[] {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
}

export const newSeed = (): number => (Math.random() * 0xffffffff) >>> 0;

export function describeCard(card: SabaccCard): string {
  if (card.value === 0) return 'Sylop (0)';
  const sign = card.value > 0 ? '+' : '−';
  return `${sign}${Math.abs(card.value)} ${card.suit}`;
}
