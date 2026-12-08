import { describe, it, expect } from 'bun:test';
import { applyAction, cardCount, createInitialState, legalActions, toPlayerView } from '../games/sabacc/engine';
import type { SabaccAction, SabaccState, SeatSetup } from '../games/sabacc/types';

const seats = (n = 3): SeatSetup[] => Array.from({ length: n }, (_, i) => ({ name: `P${i}`, isAI: false }));
const credits = (s: SabaccState) => s.players.reduce((t, p) => t + p.credits, 0) + s.handPot + s.sabaccPot;

function start(n = 3, seed = 42) {
  const s0 = createInitialState(seats(n), seed);
  return applyAction(s0, { type: 'START_HAND' });
}

/** Everyone takes the passive option (stand / check) until the hand ends. */
function playPassive(s: SabaccState): SabaccState {
  let guard = 0;
  while ((s.phase === 'trade' || s.phase === 'bet') && guard++ < 200) {
    const p = s.players[s.currentPlayerIndex];
    s = applyAction(s, { type: s.phase === 'trade' ? 'STAND' : 'CHECK', playerId: p.id });
    expect(s.error).toBeUndefined();
  }
  return s;
}

describe('Sabacc engine', () => {
  it('collects antes and deals 2 cards each plus a face-up discard', () => {
    const s = start();
    expect(s.phase).toBe('trade');
    expect(s.handPot).toBe(3 * 20);
    expect(s.sabaccPot).toBe(3 * 10);
    expect(s.players.every(p => p.hand.length === 2 && p.credits === 470)).toBe(true);
    expect(s.discardPile.length).toBe(1);
    expect(cardCount(s)).toBe(62);
  });

  it('first to act is left of the dealer', () => {
    const s = start();
    expect(s.dealerIndex).toBe(0);
    expect(s.currentPlayerIndex).toBe(1);
  });

  it('rejects out-of-turn actions without changing state', () => {
    const s = start();
    const wrong = s.players.find((_, i) => i !== s.currentPlayerIndex)!;
    const after = applyAction(s, { type: 'STAND', playerId: wrong.id });
    expect(after.error).toBe('Not your turn');
    expect(after.players).toEqual(s.players);
  });

  it('gain costs A, buy discard costs 2A, swaps are free; 62 cards are conserved', () => {
    let s = start();
    const order = [s.currentPlayerIndex, (s.currentPlayerIndex + 1) % 3, (s.currentPlayerIndex + 2) % 3];
    const ids = order.map(i => s.players[i].id);
    s = applyAction(s, { type: 'GAIN', playerId: ids[0] });
    expect(s.players[order[0]].credits).toBe(460);
    expect(s.players[order[0]].hand.length).toBe(3);
    s = applyAction(s, { type: 'BUY_DISCARD', playerId: ids[1] });
    expect(s.players[order[1]].credits).toBe(450);
    const card = s.players[order[2]].hand[0];
    s = applyAction(s, { type: 'SWAP_DECK', playerId: ids[2], discardCardId: card.id });
    expect(s.players[order[2]].credits).toBe(470);
    expect(s.discardPile.at(-1)?.id).toBe(card.id);
    expect(cardCount(s)).toBe(62);
    expect(s.phase).toBe('bet');
  });

  it('a full hand runs 3 rounds of trade/bet/spike and ends in a showdown that conserves credits', () => {
    let s = start();
    const before = credits(s);
    s = playPassive(s);
    expect(s.phase).toBe('handEnd');
    expect(s.rollCount).toBe(3);
    expect(s.showdown?.entries.length).toBe(3);
    expect(credits(s)).toBe(before);
    expect(cardCount(s)).toBe(62);
  });

  it('betting: raise re-opens action; call matches; phase completes', () => {
    let s = playUntilBet(start());
    const [a, b, c] = turnOrder(s);
    s = applyAction(s, { type: 'RAISE', playerId: a, amount: 10 });
    expect(s.currentBet).toBe(10);
    s = applyAction(s, { type: 'RAISE', playerId: b, amount: 20 });
    expect(s.currentBet).toBe(30);
    s = applyAction(s, { type: 'CALL', playerId: c });
    expect(s.phase).toBe('bet');
    expect(s.players[s.currentPlayerIndex].id).toBe(a); // a must respond to the re-raise
    s = applyAction(s, { type: 'CALL', playerId: a });
    expect(s.phase).toBe('trade'); // spike rolled, round 2 begins
    expect(s.round).toBe(2);
  });

  it('raises are capped by the pot and the raise limit', () => {
    const s = playUntilBet(start());
    const [a] = turnOrder(s);
    const legal = legalActions(s, a);
    expect(legal.raise?.max).toBe(s.handPot);
    expect(applyAction(s, { type: 'RAISE', playerId: a, amount: s.handPot + 1 }).error).toBe('Invalid raise');
  });

  it('junking costs A and the last player standing takes the hand pot; Sabacc pot carries over', () => {
    let s = start();
    const [a, b, c] = turnOrder(s);
    s = applyAction(s, { type: 'JUNK', playerId: a });
    s = applyAction(s, { type: 'JUNK', playerId: b });
    expect(s.phase).toBe('handEnd');
    expect(s.showdown?.uncontested).toBe(true);
    expect(s.showdown?.winnerId).toBe(c);
    expect(s.sabaccPot).toBe(30);
    const winner = s.players.find(p => p.id === c)!;
    expect(winner.credits).toBe(470 + 60 + 20);
  });

  it('next hand rotates the dealer and adds a fresh Sabacc ante', () => {
    let s = playPassive(start());
    const pot = s.sabaccPot;
    s = applyAction(s, { type: 'NEXT_HAND' });
    expect(s.dealerIndex).toBe(1);
    expect(s.sabaccPot).toBe(pot + 30);
  });

  it('match ends after handsPerMatch hands', () => {
    let s = applyAction(createInitialState(seats(2), 7, { handsPerMatch: 2 }), { type: 'START_HAND' });
    s = playPassive(s);
    s = applyAction(s, { type: 'NEXT_HAND' });
    s = playPassive(s);
    s = applyAction(s, { type: 'NEXT_HAND' });
    expect(s.phase).toBe('matchEnd');
    expect(s.matchWinnerId).toBeDefined();
  });

  it('doubles trigger a Sabacc shift that keeps hand sizes', () => {
    // Search seeds for a hand whose first spike roll is doubles
    for (let seed = 1; seed < 500; seed++) {
      let s = start(2, seed);
      const sizesBefore = s.players.map(p => p.hand.length);
      const handsBefore = s.players.map(p => p.hand.map(c => c.id).join());
      while (s.rollCount === 0) {
        const p = s.players[s.currentPlayerIndex];
        s = applyAction(s, { type: s.phase === 'trade' ? 'STAND' : 'CHECK', playerId: p.id });
      }
      if (s.lastShift) {
        expect(s.players.map(p => p.hand.length)).toEqual(sizesBefore);
        expect(s.players.map(p => p.hand.map(c => c.id).join())).not.toEqual(handsBefore);
        expect(cardCount(s)).toBe(62);
        return;
      }
    }
    throw new Error('no doubles found in 500 seeds');
  });

  it('player views hide opponents\' hands, the draw pile and the RNG', () => {
    const s = start();
    const me = s.players[0].id;
    const view = toPlayerView(s, me);
    expect(view.players[0].hand.length).toBe(2);
    expect(view.players.slice(1).every(p => p.hand.length === 0 && p.handCount === 2)).toBe(true);
    expect(view.drawPile.length).toBe(0);
    expect(view.drawCount).toBe(s.drawPile.length);
    expect(view.rngState).toBe(0);
  });

  it('is deterministic for a given seed', () => {
    const a = playPassive(start(3, 99));
    const b = playPassive(start(3, 99));
    expect(a.showdown?.winnerId).toBe(b.showdown?.winnerId);
    expect(a.players.map(p => p.credits)).toEqual(b.players.map(p => p.credits));
  });
});

function turnOrder(s: SabaccState): string[] {
  const n = s.players.length;
  return Array.from({ length: n }, (_, k) => s.players[(s.currentPlayerIndex + k) % n].id);
}

function playUntilBet(s: SabaccState): SabaccState {
  while (s.phase === 'trade') {
    const p = s.players[s.currentPlayerIndex];
    s = applyAction(s, { type: 'STAND', playerId: p.id } as SabaccAction);
  }
  return s;
}
