// Sabacc AI. Decides only from a redacted player view (own hand + public information).
// Strength = estimated probability of winning the showdown, from sampling opponents' hands
// out of the unseen cards, discounted by the risk of a Sabacc shift.

import { createDeck } from './deck';
import { MAX_HAND, legalActions } from './engine';
import { evaluateHand } from './handEvaluator';
import type { Difficulty, SabaccAction, SabaccCard, SabaccState } from './types';

interface Settings {
  samples: number;
  /** Probability of taking a lazy action instead of thinking (easy mistakes) */
  mistakeRate: number;
  raiseThreshold: number;
  bluffRate: number;
  /** Noise added to option values */
  noise: number;
}

const SETTINGS: Record<Difficulty, Settings> = {
  easy: { samples: 24, mistakeRate: 0.25, raiseThreshold: 0.8, bluffRate: 0, noise: 0.08 },
  medium: { samples: 48, mistakeRate: 0.08, raiseThreshold: 0.62, bluffRate: 0.04, noise: 0.03 },
  hard: { samples: 80, mistakeRate: 0, raiseThreshold: 0.55, bluffRate: 0.08, noise: 0 },
};

/** Showdown quality in [0, 1]: Sabacc hands above 0.9, Nulrhek falls off with distance from zero. */
export function handQuality(hand: SabaccCard[]): number {
  if (hand.length === 0) return 0;
  const e = evaluateHand(hand);
  if (e.classRank !== 99) return 0.9 + (0.1 * (12 - e.classRank)) / 11;
  return Math.max(0, 0.82 - 0.085 * Math.abs(e.total)) + (e.total > 0 ? 0.01 : 0) + 0.002 * hand.length;
}

const pick = <T,>(items: T[], n: number): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
};

export class SabaccAI {
  private s: Settings;

  constructor(difficulty: Difficulty = 'medium') {
    this.s = SETTINGS[difficulty];
  }

  decide(view: SabaccState, playerId: string): SabaccAction {
    const me = view.players.find(p => p.id === playerId)!;
    const legal = legalActions(view, playerId);
    const unseen = this.unseenCards(view, me.hand);
    const opponents = view.players.filter(p => p.id !== playerId && p.status === 'active');
    const roundsLeft = 3 - view.round; // trading opportunities after this one
    const spikesLeft = 4 - view.round; // spike rolls still to come this hand (one per round, including this one)
    const ctx: Ctx = { unseen, opponents: opponents.map(o => o.handCount || 2), roundsLeft, spikesLeft };

    if (view.phase === 'trade') return this.decideTrade(view, playerId, me.hand, legal, ctx);
    return this.decideBet(view, playerId, me.hand, legal, ctx);
  }

  private unseenCards(view: SabaccState, own: SabaccCard[]): SabaccCard[] {
    const known = new Set([...own, ...view.discardPile].map(c => c.id));
    return createDeck().filter(c => !known.has(c.id));
  }

  /** Probability our final hand beats every remaining opponent. */
  equity(hand: SabaccCard[], ctx: Ctx): number {
    const q = handQuality(hand);
    let wins = 0;
    for (let i = 0; i < this.s.samples; i++) {
      let beatAll = true;
      for (const size of ctx.opponents) {
        // Opponents also get to trade: model as the best of (1 + rounds left) random hands
        let best = 0;
        for (let k = 0; k <= ctx.roundsLeft; k++) best = Math.max(best, handQuality(pick(ctx.unseen, size)));
        if (best >= q) { beatAll = false; break; }
      }
      if (beatAll) wins++;
    }
    const raw = wins / this.s.samples;
    // Each remaining spike roll has a 1/6 chance to redraw every hand at random
    const keep = Math.pow(5 / 6, ctx.spikesLeft);
    const randomShare = 1 / (ctx.opponents.length + 1);
    return keep * raw + (1 - keep) * randomShare;
  }

  /** Expected equity after drawing one unknown card into `base`. */
  private drawEquity(base: SabaccCard[], ctx: Ctx): number {
    const sample = pick(ctx.unseen, Math.min(12, ctx.unseen.length));
    let total = 0;
    for (const card of sample) total += this.equity([...base, card], { ...ctx, unseen: ctx.unseen.filter(c => c.id !== card.id) });
    return total / sample.length;
  }

  private decideTrade(view: SabaccState, playerId: string, hand: SabaccCard[], legal: ReturnType<typeof legalActions>, ctx: Ctx): SabaccAction {
    if (Math.random() < this.s.mistakeRate) return { type: 'STAND', playerId };
    const A = view.config.ante;
    const pot = view.handPot;
    const options: Array<{ value: number; action: SabaccAction }> = [];
    const add = (equity: number, cost: number, action: SabaccAction) => {
      options.push({ value: equity * (pot + cost) - cost + (Math.random() * 2 - 1) * this.s.noise * pot, action });
    };

    add(this.equity(hand, ctx), 0, { type: 'STAND', playerId });
    const top = view.discardPile.at(-1);

    if (legal.gain && hand.length < MAX_HAND) add(this.drawEquity(hand, ctx), A, { type: 'GAIN', playerId });
    if (legal.buyDiscard && top) add(this.equity([...hand, top], ctx), 2 * A, { type: 'BUY_DISCARD', playerId });
    for (const card of hand) {
      const rest = hand.filter(c => c.id !== card.id);
      if (legal.swapDeck) add(this.drawEquity(rest, ctx), 0, { type: 'SWAP_DECK', playerId, discardCardId: card.id });
      if (legal.swapDiscard && top) add(this.equity([...rest, top], ctx), 0, { type: 'SWAP_DISCARD', playerId, discardCardId: card.id });
    }

    options.sort((a, b) => b.value - a.value);
    return options[0].action;
  }

  private decideBet(view: SabaccState, playerId: string, hand: SabaccCard[], legal: ReturnType<typeof legalActions>, ctx: Ctx): SabaccAction {
    const A = view.config.ante;
    const eq = this.equity(hand, ctx);
    const pot = view.handPot;
    // Equity is shared across the table: with more opponents, demand more before putting chips in
    const call = legal.callAmount;
    const holdingSabacc = evaluateHand(hand).classRank !== 99;

    const me = view.players.find(p => p.id === playerId)!;
    // At most one raise per betting round, sized against both the pot and our own stack,
    // so AI tables don't escalate into accidental all-ins
    const alreadyRaised = me.committedThisPhase > 0 && me.committedThisPhase === view.currentBet;
    const raiseTo = (fraction: number): SabaccAction | null => {
      if (!legal.raise || alreadyRaised || me.committedThisPhase > 0) return null;
      const stackCap = Math.max(A, Math.floor((me.credits * (0.04 + 0.1 * eq)) / A) * A);
      const target = Math.min(stackCap, Math.round((pot * fraction) / A) * A);
      const amount = Math.max(legal.raise.min, Math.min(legal.raise.max, target));
      return { type: 'RAISE', playerId, amount };
    };

    if (call === 0) {
      if (eq > this.s.raiseThreshold || Math.random() < this.s.bluffRate) {
        const r = raiseTo(eq > 0.8 ? 0.6 : 0.35);
        if (r) return r;
      }
      return { type: 'CHECK', playerId };
    }

    // Facing a bet: call when expected value beats junking (which costs the junk penalty)
    const evCall = eq * (pot + call) - call;
    if (eq > this.s.raiseThreshold + 0.15) {
      const r = raiseTo(0.5);
      if (r) return r;
    }
    if ((evCall > -A || holdingSabacc) && legal.call) return { type: 'CALL', playerId };
    if (Math.random() < this.s.mistakeRate && legal.call) return { type: 'CALL', playerId };
    return { type: 'JUNK', playerId };
  }
}

interface Ctx {
  unseen: SabaccCard[];
  /** Hand sizes of active opponents */
  opponents: number[];
  roundsLeft: number;
  spikesLeft: number;
}
