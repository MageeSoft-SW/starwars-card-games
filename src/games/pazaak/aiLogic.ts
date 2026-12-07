// AI logic for the Pazaak computer opponent.
//
// The AI scores every legal option for the current turn (play nothing, or any unused side card
// with every allowed sign / magnitude) by an estimated probability of winning the round, then
// either plays the best side card or finishes the turn by standing or ending the turn.
// Win probabilities come from a small expectimax over the uniform 1–10 main deck draws.

import type { Player, SideCard } from './types';

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface AIDecision {
  action: 'draw' | 'stand' | 'useSideCard' | 'endTurn';
  cardId?: string;
  modifier?: 'positive' | 'negative';
  /** For the ±1/2 variable card: 1 or 2 */
  magnitude?: number;
}

interface DecisionState {
  players: Player[];
  turnHasDrawn?: boolean;
  turnUsedSideCard?: boolean;
}

interface DifficultySettings {
  /** How many future draws the AI looks ahead (1 or 2). */
  lookahead: number;
  /** Random noise added to every option's value (simulates mistakes). */
  noise: number;
  /** Value an unused side card is worth keeping for later rounds. */
  sideCardCost: number;
}

/** A concrete way to play one side card. */
interface Play {
  card: SideCard;
  modifier?: 'positive' | 'negative';
  magnitude?: number;
  /** Change to own score (ignored for flips, which use the explicit scores). */
  delta: number;
  myScore: number;
  oppScore: number;
  /** Whether the card adds a card to the board */
  addsCard: boolean;
  tiebreaker: boolean;
}

const MAX_BOARD = 9;
/** Below this score side cards are never worth playing in the lookahead (prunes the search). */
const LOW_SCORE = 11;
const DRAWS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export class PazaakAI {
  private settings: DifficultySettings;

  constructor(difficulty: Difficulty = 'medium') {
    this.settings = PazaakAI.getDifficultySettings(difficulty);
  }

  static getDifficultySettings(difficulty: Difficulty): DifficultySettings {
    switch (difficulty) {
      // Side cards last the whole match, so spending one must clearly beat keeping it.
      // Noise stays well below the card cost on medium/hard so cards are never thrown away at random.
      case 'easy':
        return { lookahead: 1, noise: 0.12, sideCardCost: 0.06 };
      case 'hard':
        return { lookahead: 2, noise: 0, sideCardCost: 0.08 };
      case 'medium':
      default:
        return { lookahead: 2, noise: 0.025, sideCardCost: 0.08 };
    }
  }

  /**
   * Side deck selection: prefer flexible cards (duals, specials), then negatives for bust control.
   */
  selectSideCards(sideCards: SideCard[]): string[] {
    const scoreCard = (card: SideCard): number => {
      const base: Record<SideCard['variant'], number> = {
        dual: 10, variable: 9, tiebreaker: 8, flip_2_4: 6, flip_3_6: 6, double: 6, negative: 7, positive: 5,
      };
      const abs = Math.abs(card.value);
      const rangeBonus = abs >= 3 && abs <= 6 ? 3 : abs >= 2 ? 1 : 0;
      return base[card.variant] + (['dual', 'negative', 'positive'].includes(card.variant) ? rangeBonus : 0);
    };
    return [...sideCards]
      .sort((a, b) => scoreCard(b) - scoreCard(a))
      .slice(0, 10)
      .map(card => card.id);
  }

  makeDecision(player: Player, state: DecisionState): AIDecision {
    // A turn always starts with exactly one draw
    if (!state.turnHasDrawn) return { action: 'draw' };

    const opponent = state.players.find(p => p.id !== player.id);
    const oppView: OpponentView = {
      score: opponent?.score ?? 0,
      standing: opponent?.isStanding ?? true,
      tiebreaker: opponent?.tiebreaker ?? false,
      sideCardsLeft: opponent?.dealtSideCards.filter(c => !c.isUsed).length ?? 0,
    };
    const unused = player.dealtSideCards.filter(c => !c.isUsed);
    const evaluator = new Evaluator(this.settings, oppView);

    // Option 0: play no side card this turn
    const candidates: Array<{ value: number; decision: AIDecision }> = [];
    const none = evaluator.finish(player.score, player.hand.length, unused, player.tiebreaker ?? false);
    candidates.push({ value: none.value, decision: { action: none.stand ? 'stand' : 'endTurn' } });

    if (!state.turnUsedSideCard) {
      for (const play of enumeratePlays(unused, player, opponent)) {
        const boardLen = player.hand.length + (play.addsCard ? 1 : 0);
        if (player.hand.length >= MAX_BOARD && play.addsCard) continue;
        const remaining = unused.filter(c => c.id !== play.card.id);
        let value: number;
        if (play.oppScore > 20) {
          value = 1; // flip pushed the opponent over 20
        } else {
          const evalForPlay = play.oppScore === oppView.score ? evaluator : new Evaluator(this.settings, { ...oppView, score: play.oppScore });
          value = evalForPlay.finish(play.myScore, boardLen, remaining, (player.tiebreaker ?? false) || play.tiebreaker).value;
        }
        value -= this.settings.sideCardCost;
        candidates.push({
          value,
          decision: { action: 'useSideCard', cardId: play.card.id, modifier: play.modifier, magnitude: play.magnitude },
        });
      }
    }

    let best = candidates[0];
    let bestValue = -Infinity;
    for (const candidate of candidates) {
      const noisy = candidate.value + (Math.random() * 2 - 1) * this.settings.noise;
      if (noisy > bestValue) {
        best = candidate;
        bestValue = noisy;
      }
    }
    return best.decision;
  }
}

interface OpponentView {
  score: number;
  standing: boolean;
  tiebreaker: boolean;
  sideCardsLeft: number;
}

/** Enumerate every legal way to play each unused side card from the current position. */
function enumeratePlays(cards: SideCard[], player: Player, opponent: Player | undefined): Play[] {
  const plays: Play[] = [];
  const score = player.score;
  const oppScore = opponent?.score ?? 0;
  const lastMain = [...player.hand].reverse().find(c => c.isMainDeck)?.value ?? 0;

  const add = (card: SideCard, delta: number, extra: Partial<Play> = {}) => {
    plays.push({ card, delta, myScore: score + delta, oppScore, addsCard: true, tiebreaker: false, ...extra });
  };

  for (const card of cards) {
    const v = Math.abs(card.value);
    switch (card.variant) {
      case 'positive': add(card, v); break;
      case 'negative': add(card, -v); break;
      case 'dual':
        add(card, v, { modifier: 'positive' });
        add(card, -v, { modifier: 'negative' });
        break;
      case 'variable':
        for (const m of [1, 2]) {
          add(card, m, { modifier: 'positive', magnitude: m });
          add(card, -m, { modifier: 'negative', magnitude: m });
        }
        break;
      case 'tiebreaker':
        add(card, 1, { modifier: 'positive', tiebreaker: true });
        add(card, -1, { modifier: 'negative', tiebreaker: true });
        break;
      case 'double':
        if (lastMain !== 0) add(card, lastMain);
        break;
      case 'flip_2_4':
      case 'flip_3_6': {
        const targets = card.variant === 'flip_2_4' ? [2, 4] : [3, 6];
        const flipSum = (hand: Player['hand']) =>
          hand.reduce((sum, c) => sum + (targets.includes(Math.abs(c.value)) ? -c.value : c.value), 0);
        const myScore = flipSum(player.hand);
        plays.push({
          card, delta: myScore - score, myScore,
          oppScore: opponent ? flipSum(opponent.hand) : oppScore,
          addsCard: false, tiebreaker: false,
        });
        break;
      }
    }
  }
  return plays;
}

/** Win-probability estimates for a fixed opponent position. */
class Evaluator {
  private standCache = new Map<string, number>();
  private continueCache = new Map<string, number>();
  private noCardCache = new Map<string, number>();
  private settings: DifficultySettings;
  private opp: OpponentView;

  constructor(settings: DifficultySettings, opp: OpponentView) {
    this.settings = settings;
    this.opp = opp;
  }

  /** Best way to finish the turn at `score`: stand now, or end the turn and keep drawing. */
  finish(score: number, boardLen: number, cards: SideCard[], tiebreaker: boolean): { value: number; stand: boolean } {
    if (score > 20) return { value: 0, stand: false };
    if (boardLen >= MAX_BOARD) return { value: 1, stand: true };
    const standValue = this.standValue(score, tiebreaker);
    // Standing at 20 is always right; otherwise compare against drawing on
    if (score === 20) return { value: standValue, stand: true };
    const continueValue = this.continueValue(score, boardLen, cards, tiebreaker, this.settings.lookahead);
    return continueValue > standValue ? { value: continueValue, stand: false } : { value: standValue, stand: true };
  }

  /** Probability of winning the round if we stand on `score` now. Ties count as half. */
  standValue(score: number, tiebreaker: boolean): number {
    const key = `${score}:${tiebreaker}`;
    const cached = this.standCache.get(key);
    if (cached !== undefined) return cached;

    const tieValue = tiebreaker && !this.opp.tiebreaker ? 1 : !tiebreaker && this.opp.tiebreaker ? 0 : 0.5;
    let value: number;
    if (this.opp.standing) {
      value = score > this.opp.score ? 1 : score === this.opp.score ? tieValue : 0;
    } else {
      // Opponent keeps drawing until they beat us, tie, or bust. Their side cards can rescue some busts.
      const rescue = Math.min(0.8, this.opp.sideCardsLeft * 0.22);
      const memo = new Map<number, number>();
      const oppOutcome = (x: number): number => {
        // returns the opponent's expected share of the win (1 = they win)
        if (x > 20) return rescue * 0.6;
        if (x > score) return 1;
        const cached = memo.get(x);
        if (cached !== undefined) return cached;
        const drawOn = DRAWS.reduce((sum, d) => sum + oppOutcome(x + d), 0) / DRAWS.length;
        const result = x === score ? Math.max(1 - tieValue, drawOn) : drawOn;
        memo.set(x, result);
        return result;
      };
      value = 1 - oppOutcome(this.opp.score);
    }
    this.standCache.set(key, value);
    return value;
  }

  /**
   * Exact value of a position if no further side cards are played: stand now, or keep drawing
   * optimally. Used at the lookahead horizon so every option is judged over the same (unbounded)
   * horizon instead of favouring positions that happen to have more cheap draws left.
   */
  private noCardValue(score: number, boardLen: number, tiebreaker: boolean): number {
    if (score > 20) return 0;
    if (boardLen >= MAX_BOARD) return 1;
    const key = `${score}|${boardLen}|${tiebreaker}`;
    const cached = this.noCardCache.get(key);
    if (cached !== undefined) return cached;
    const stand = this.standValue(score, tiebreaker);
    let value = stand;
    if (score < 20) {
      const draw = DRAWS.reduce((sum, d) => sum + this.noCardValue(score + d, boardLen + 1, tiebreaker), 0) / DRAWS.length;
      value = Math.max(stand, draw);
    }
    this.noCardCache.set(key, value);
    return value;
  }

  /** Expected value of ending the turn at `score` and drawing again next turn. */
  continueValue(score: number, boardLen: number, cards: SideCard[], tiebreaker: boolean, depth: number): number {
    if (boardLen >= MAX_BOARD) return this.standValue(score, tiebreaker);
    const key = `${score}|${boardLen}|${tiebreaker}|${depth}|${cards.map(c => c.id).join(',')}`;
    const cached = this.continueCache.get(key);
    if (cached !== undefined) return cached;
    let total = 0;
    for (const d of DRAWS) {
      total += this.bestAfterDraw(score + d, d, boardLen + 1, cards, tiebreaker, depth - 1);
    }
    const value = total / DRAWS.length;
    this.continueCache.set(key, value);
    return value;
  }

  /** After drawing to `score`, pick the best of: no side card, or any one side card. */
  private bestAfterDraw(score: number, drawn: number, boardLen: number, cards: SideCard[], tiebreaker: boolean, depth: number): number {
    const settle = (s: number, len: number, remaining: SideCard[], tb: boolean): number => {
      if (s > 20) return 0;
      if (len >= MAX_BOARD) return 1;
      if (depth <= 0 || remaining.length === 0) return this.noCardValue(s, len, tb);
      const stand = this.standValue(s, tb);
      if (s === 20) return stand;
      return Math.max(stand, this.continueValue(s, len, remaining, tb, depth));
    };

    let best = settle(score, boardLen, cards, tiebreaker);
    // Side cards only matter once the score is in the decision zone (or over 20)
    if (boardLen >= MAX_BOARD || score < LOW_SCORE) return best;
    for (const card of cards) {
      const remaining = cards.filter(c => c.id !== card.id);
      const v = Math.abs(card.value);
      const deltas: Array<[number, boolean]> = [];
      switch (card.variant) {
        case 'positive': deltas.push([v, false]); break;
        case 'negative': deltas.push([-v, false]); break;
        case 'dual': deltas.push([v, false], [-v, false]); break;
        case 'variable': deltas.push([1, false], [-1, false], [2, false], [-2, false]); break;
        case 'tiebreaker': deltas.push([1, true], [-1, true]); break;
        case 'double': deltas.push([drawn, false]); break;
        default: break; // flips depend on the exact board; not modelled in lookahead
      }
      for (const [delta, tb] of deltas) {
        const value = settle(score + delta, boardLen + 1, remaining, tiebreaker || tb) - this.settings.sideCardCost;
        if (value > best) best = value;
      }
    }
    return best;
  }
}
