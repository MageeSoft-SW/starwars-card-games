// Pure reducer for Corellian Spike Sabacc. applyAction never mutates its input.
// Flow per hand: START_HAND → 3 × (trade → bet → spike roll) → showdown → handEnd.

import { createDeck, Rng, describeCard } from './deck';
import { compareBlindDraw, compareEvaluations, evaluateHand, explainWin } from './handEvaluator';
import {
  DEFAULT_CONFIG,
  DIE_FACES,
  type SabaccAction,
  type SabaccCard,
  type SabaccConfig,
  type SabaccPlayer,
  type SabaccState,
  type SeatSetup,
  type ShowdownEntry,
} from './types';

export const MAX_HAND = 5;

export function createInitialState(seats: SeatSetup[], seed: number, config: Partial<SabaccConfig> = {}): SabaccState {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  const players: SabaccPlayer[] = seats.map((seat, i) => ({
    id: seat.isAI ? `ai-${i}` : `player-${i}`,
    name: seat.name,
    isAI: seat.isAI,
    aiDifficulty: seat.aiDifficulty,
    hand: [],
    handCount: 0,
    credits: cfg.startingCredits,
    status: 'active',
    committedThisPhase: 0,
    hasActedThisPhase: false,
  }));
  return {
    config: cfg,
    rngState: seed >>> 0,
    players,
    // START_HAND rotates the dealer first, so the first hand is dealt by seat 0
    dealerIndex: players.length - 1,
    currentPlayerIndex: 0,
    phase: 'setup',
    round: 1,
    handNumber: 0,
    drawPile: [],
    drawCount: 0,
    discardPile: [],
    handPot: 0,
    sabaccPot: 0,
    currentBet: 0,
    raisesThisPhase: 0,
    rollCount: 0,
    actionHistory: [],
  };
}

// ---------- helpers (all operate on a draft copy) ----------

type Draft = SabaccState & { rng: Rng };

const clone = (s: SabaccState): Draft => {
  const copy = structuredClone(s) as SabaccState;
  delete copy.error;
  return Object.assign(copy, { rng: new Rng(s.rngState) });
};

const finish = (d: Draft): SabaccState => {
  const { rng, ...rest } = d;
  rest.rngState = rng.state;
  rest.drawCount = rest.drawPile.length;
  rest.players.forEach(p => { p.handCount = p.hand.length; });
  return rest;
};

const reject = (s: SabaccState, error: string): SabaccState => ({ ...s, error });

const activePlayers = (d: SabaccState) => d.players.filter(p => p.status === 'active');

function log(d: Draft, player: SabaccPlayer | null, action: string, detail?: string) {
  d.actionHistory.push({ ts: Date.now(), playerId: player?.id ?? 'table', playerName: player?.name ?? 'Table', action, detail });
  if (d.actionHistory.length > 200) d.actionHistory.splice(0, d.actionHistory.length - 200);
  if (player) player.lastAction = detail ? `${action} ${detail}` : action;
}

/** Pay up to `amount` into the hand pot (clamped to the player's credits). */
function payToPot(d: Draft, p: SabaccPlayer, amount: number, pot: 'hand' | 'sabacc' = 'hand'): number {
  const paid = Math.max(0, Math.min(amount, p.credits));
  p.credits -= paid;
  if (pot === 'hand') d.handPot += paid;
  else d.sabaccPot += paid;
  return paid;
}

function drawCard(d: Draft): SabaccCard {
  if (d.drawPile.length === 0) {
    // Reshuffle everything except the top discard back into the draw pile
    const top = d.discardPile.pop();
    d.drawPile = d.rng.shuffle(d.discardPile);
    d.discardPile = top ? [top] : [];
    log(d, null, 'Reshuffle', 'discards shuffled into the draw pile');
  }
  return d.drawPile.pop()!;
}

/** Index of the next active player strictly after `from` (wrapping), or -1. */
function nextActiveIndex(d: SabaccState, from: number): number {
  for (let step = 1; step <= d.players.length; step++) {
    const i = (from + step) % d.players.length;
    if (d.players[i].status === 'active') return i;
  }
  return -1;
}

function startPhase(d: Draft, phase: 'trade' | 'bet') {
  d.phase = phase;
  d.currentBet = 0;
  d.raisesThisPhase = 0;
  d.players.forEach(p => { p.committedThisPhase = 0; p.hasActedThisPhase = false; });
  d.currentPlayerIndex = nextActiveIndex(d, d.dealerIndex);
}

// ---------- hand lifecycle ----------

function startHand(d: Draft) {
  const { ante } = d.config;
  const anteTotal = ante * 3;
  // Players who cannot cover the full ante are out of the match
  d.players.forEach(p => {
    if (p.status !== 'out' && p.credits < anteTotal) {
      p.status = 'out';
      log(d, p, 'Out', 'cannot cover the ante');
    }
  });
  if (d.players.filter(p => p.status !== 'out').length < 2) {
    endMatch(d);
    return;
  }

  d.handNumber += 1;
  d.round = 1;
  d.showdown = undefined;
  d.lastDice = undefined;
  d.lastShift = undefined;
  d.handPot = 0;
  d.players.forEach(p => {
    p.hand = [];
    p.lastAction = undefined;
    if (p.status !== 'out') p.status = 'active';
  });
  // Rotate the dealer to the next player still in the match
  d.dealerIndex = nextActiveIndex(d, d.dealerIndex);

  activePlayers(d).forEach(p => {
    payToPot(d, p, ante * 2, 'hand');
    payToPot(d, p, ante, 'sabacc');
  });

  d.drawPile = d.rng.shuffle(createDeck());
  d.discardPile = [];
  for (let k = 0; k < 2; k++) {
    for (let i = 1; i <= d.players.length; i++) {
      const p = d.players[(d.dealerIndex + i) % d.players.length];
      if (p.status === 'active') p.hand.push(drawCard(d));
    }
  }
  d.discardPile.push(drawCard(d));
  log(d, d.players[d.dealerIndex], 'Deals', `hand ${d.handNumber}`);
  startPhase(d, 'trade');
}

function endMatch(d: Draft) {
  d.phase = 'matchEnd';
  const ranked = [...d.players].sort((a, b) => b.credits - a.credits);
  d.matchWinnerId = ranked[0]?.id;
  log(d, ranked[0] ?? null, 'Wins the match', `${ranked[0]?.credits ?? 0} credits`);
}

/** Award the pot to the last remaining player (everyone else junked). */
function awardUncontested(d: Draft) {
  const winner = activePlayers(d)[0];
  const won = d.handPot;
  winner.credits += won;
  d.handPot = 0;
  d.showdown = {
    entries: [],
    winnerId: winner.id,
    reason: 'Everyone else junked',
    handPotWon: won,
    sabaccPotWon: 0,
    uncontested: true,
  };
  log(d, winner, 'Wins the hand pot', `${won} credits (uncontested)`);
  d.phase = 'handEnd';
}

function showdown(d: Draft) {
  const entries: ShowdownEntry[] = activePlayers(d).map(p => ({
    playerId: p.id,
    hand: [...p.hand],
    evaluation: evaluateHand(p.hand, d.config),
  }));
  const sorted = [...entries].sort((a, b) => compareEvaluations(b.evaluation, a.evaluation));
  let tied = sorted.filter(e => compareEvaluations(e.evaluation, sorted[0].evaluation) === 0);
  let reason = explainWin(sorted[0].evaluation, sorted.find(e => compareEvaluations(e.evaluation, sorted[0].evaluation) !== 0)?.evaluation);

  const blindDraws: Array<{ playerId: string; card: SabaccCard }> = [];
  while (tied.length > 1) {
    // Single blind draw: each tied player draws one card; nearest zero wins
    const draws = tied.map(e => ({ entry: e, card: drawCard(d) }));
    draws.forEach(x => { blindDraws.push({ playerId: x.entry.playerId, card: x.card }); d.discardPile.push(x.card); });
    draws.sort((a, b) => compareBlindDraw(b.card, a.card));
    tied = draws.filter(x => compareBlindDraw(x.card, draws[0].card) === 0).map(x => x.entry);
    reason = 'Blind draw';
  }
  const winnerEntry = tied[0];
  const winner = d.players.find(p => p.id === winnerEntry.playerId)!;
  const handPotWon = d.handPot;
  const sabaccPotWon = winnerEntry.evaluation.total === 0 ? d.sabaccPot : 0;
  winner.credits += handPotWon + sabaccPotWon;
  d.handPot = 0;
  d.sabaccPot -= sabaccPotWon;

  d.showdown = {
    entries,
    winnerId: winner.id,
    reason,
    handPotWon,
    sabaccPotWon,
    blindDraws: blindDraws.length ? blindDraws : undefined,
    uncontested: false,
  };
  log(d, winner, 'Wins the hand', `${winnerEntry.evaluation.name}: ${handPotWon}${sabaccPotWon ? ` + Sabacc pot ${sabaccPotWon}` : ''} credits`);
  d.phase = 'handEnd';
}

function spikeRoll(d: Draft) {
  const dice: [typeof DIE_FACES[number], typeof DIE_FACES[number]] = [
    DIE_FACES[d.rng.int(DIE_FACES.length)],
    DIE_FACES[d.rng.int(DIE_FACES.length)],
  ];
  d.lastDice = dice;
  d.rollCount += 1;
  d.lastShift = d.config.shift !== 'off' && dice[0] === dice[1];
  if (d.lastShift) {
    log(d, null, 'SABACC SHIFT', `rolled double ${dice[0]}: every hand is redrawn`);
    activePlayers(d).forEach(p => {
      const count = p.hand.length;
      d.discardPile.push(...p.hand);
      p.hand = [];
      for (let i = 0; i < count; i++) p.hand.push(drawCard(d));
    });
  } else {
    log(d, null, 'Spike roll', `${dice[0]} / ${dice[1]}`);
  }
}

/** Called after any action: advance turn, phase, round or hand as needed. */
function advance(d: Draft) {
  if (d.phase !== 'trade' && d.phase !== 'bet') return;
  if (activePlayers(d).length === 1) {
    awardUncontested(d);
    return;
  }

  const phaseDone = d.phase === 'trade'
    ? activePlayers(d).every(p => p.hasActedThisPhase)
    : activePlayers(d).every(p => p.hasActedThisPhase && p.committedThisPhase === d.currentBet);

  if (!phaseDone) {
    d.currentPlayerIndex = nextActiveIndex(d, d.currentPlayerIndex);
    return;
  }

  if (d.phase === 'trade') {
    startPhase(d, 'bet');
    return;
  }

  // Betting finished → spike roll, then next round or showdown
  spikeRoll(d);
  if (d.round < 3) {
    d.round = (d.round + 1) as 2 | 3;
    startPhase(d, 'trade');
  } else {
    showdown(d);
  }
}

// ---------- betting helpers (exported for UI / AI) ----------

export function callAmount(state: SabaccState, playerId: string): number {
  const p = state.players.find(x => x.id === playerId);
  return p ? Math.max(0, state.currentBet - p.committedThisPhase) : 0;
}

export function raiseBounds(state: SabaccState, playerId: string): { min: number; max: number } | null {
  const p = state.players.find(x => x.id === playerId);
  if (!p || state.phase !== 'bet' || state.raisesThisPhase >= state.config.maxRaisesPerPhase) return null;
  const call = callAmount(state, playerId);
  const min = state.config.ante;
  const capByPot = state.config.raiseCap === 'pot' ? Math.max(min, state.handPot + call) : Infinity;
  const max = Math.min(capByPot, p.credits - call);
  return max >= min ? { min, max } : null;
}

export interface LegalActions {
  gain: boolean;
  buyDiscard: boolean;
  swapDeck: boolean;
  swapDiscard: boolean;
  stand: boolean;
  check: boolean;
  call: boolean;
  raise: { min: number; max: number } | null;
  junk: boolean;
  callAmount: number;
}

export function legalActions(state: SabaccState, playerId: string): LegalActions {
  const none: LegalActions = { gain: false, buyDiscard: false, swapDeck: false, swapDiscard: false, stand: false, check: false, call: false, raise: null, junk: false, callAmount: 0 };
  const p = state.players[state.currentPlayerIndex];
  if (!p || p.id !== playerId || p.status !== 'active') return none;
  const A = state.config.ante;
  if (state.phase === 'trade') {
    const room = p.handCount < MAX_HAND;
    return {
      ...none,
      gain: room && p.credits >= A,
      buyDiscard: room && p.credits >= 2 * A && state.discardPile.length > 0,
      swapDeck: p.handCount > 0,
      swapDiscard: p.handCount > 0 && state.discardPile.length > 0,
      stand: true,
      junk: true,
    };
  }
  if (state.phase === 'bet') {
    const call = callAmount(state, playerId);
    return {
      ...none,
      check: call === 0,
      call: call > 0 && p.credits >= call,
      raise: raiseBounds(state, playerId),
      junk: true,
      callAmount: call,
    };
  }
  return none;
}

// ---------- reducer ----------

export function applyAction(state: SabaccState, action: SabaccAction): SabaccState {
  if (action.type === 'START_HAND' || action.type === 'NEXT_HAND') {
    if (action.type === 'START_HAND' && state.phase !== 'setup') return reject(state, 'The match has already started');
    if (action.type === 'NEXT_HAND' && state.phase !== 'handEnd') return reject(state, 'The hand is still in progress');
    const d = clone(state);
    const limit = d.config.handsPerMatch;
    if (action.type === 'NEXT_HAND' && limit !== null && d.handNumber >= limit) {
      endMatch(d);
    } else {
      startHand(d);
    }
    return finish(d);
  }

  const current = state.players[state.currentPlayerIndex];
  if (state.phase !== 'trade' && state.phase !== 'bet') return reject(state, 'No hand in progress');
  if (!current || current.id !== action.playerId) return reject(state, 'Not your turn');
  const legal = legalActions(state, action.playerId);
  const A = state.config.ante;

  const d = clone(state);
  const p = d.players[d.currentPlayerIndex];

  switch (action.type) {
    case 'GAIN': {
      if (!legal.gain) return reject(state, 'Cannot gain a card now');
      payToPot(d, p, A);
      p.hand.push(drawCard(d));
      log(d, p, 'Gains', `a card from the deck (−${A})`);
      break;
    }
    case 'BUY_DISCARD': {
      if (!legal.buyDiscard) return reject(state, 'Cannot buy from the discard pile now');
      payToPot(d, p, 2 * A);
      const card = d.discardPile.pop()!;
      p.hand.push(card);
      log(d, p, 'Buys', `${describeCard(card)} from the discard pile (−${2 * A})`);
      break;
    }
    case 'SWAP_DECK': {
      const idx = p.hand.findIndex(c => c.id === action.discardCardId);
      if (!legal.swapDeck || idx < 0) return reject(state, 'Choose a card from your hand to swap');
      const [out] = p.hand.splice(idx, 1);
      d.discardPile.push(out);
      p.hand.push(drawCard(d));
      log(d, p, 'Swaps', `${describeCard(out)} for a card from the deck`);
      break;
    }
    case 'SWAP_DISCARD': {
      const idx = p.hand.findIndex(c => c.id === action.discardCardId);
      if (!legal.swapDiscard || idx < 0) return reject(state, 'Choose a card from your hand to swap');
      const taken = d.discardPile.pop()!;
      const [out] = p.hand.splice(idx, 1);
      p.hand.push(taken);
      d.discardPile.push(out);
      log(d, p, 'Swaps', `${describeCard(out)} for ${describeCard(taken)}`);
      break;
    }
    case 'STAND': {
      if (!legal.stand) return reject(state, 'Cannot stand now');
      log(d, p, 'Stands');
      break;
    }
    case 'CHECK': {
      if (!legal.check) return reject(state, 'Cannot check: there is a bet to call');
      log(d, p, 'Checks');
      break;
    }
    case 'CALL': {
      if (!legal.call) return reject(state, 'Cannot call');
      const amount = legal.callAmount;
      payToPot(d, p, amount);
      p.committedThisPhase += amount;
      log(d, p, 'Calls', `${amount}`);
      break;
    }
    case 'RAISE': {
      const bounds = legal.raise;
      if (!bounds || action.amount < bounds.min || action.amount > bounds.max || !Number.isInteger(action.amount)) {
        return reject(state, 'Invalid raise');
      }
      const total = legal.callAmount + action.amount;
      payToPot(d, p, total);
      p.committedThisPhase += total;
      d.currentBet = p.committedThisPhase;
      d.raisesThisPhase += 1;
      // Everyone else must respond to the raise
      d.players.forEach(o => { if (o.id !== p.id) o.hasActedThisPhase = false; });
      log(d, p, d.currentBet === total && legal.callAmount === 0 ? 'Bets' : 'Raises', `${action.amount}`);
      break;
    }
    case 'JUNK': {
      if (!legal.junk) return reject(state, 'Cannot junk now');
      payToPot(d, p, A);
      d.discardPile.push(...p.hand);
      p.hand = [];
      p.status = 'junked';
      log(d, p, 'Junks', `(−${A} penalty)`);
      break;
    }
  }

  p.hasActedThisPhase = true;
  advance(d);
  return finish(d);
}

// ---------- views ----------

/**
 * What `viewerId` is allowed to see: their own hand, hand sizes of others, public piles.
 * Opponents' hands are revealed only at the end of a hand (showdown entries).
 */
export function toPlayerView(state: SabaccState, viewerId: string): SabaccState {
  const view = structuredClone(state);
  view.drawPile = [];
  view.rngState = 0;
  view.players.forEach(p => {
    if (p.id !== viewerId) p.hand = [];
  });
  return view;
}

/** Total of all cards everywhere (sanity check used by tests): always 62. */
export function cardCount(state: SabaccState): number {
  return state.drawPile.length + state.discardPile.length + state.players.reduce((s, p) => s + p.hand.length, 0);
}
