import { describe, it, expect } from 'bun:test';
import { SabaccAI } from '../games/sabacc/aiLogic';
import { applyAction, createInitialState, toPlayerView } from '../games/sabacc/engine';
import { SabaccGame } from '../games/sabacc/gameLogic';
import type { Difficulty, SabaccCard, SabaccState, SeatSetup } from '../games/sabacc/types';

const aiSeats = (difficulties: Difficulty[]): SeatSetup[] =>
  difficulties.map((d, i) => ({ name: `AI${i}`, isAI: true, aiDifficulty: d }));

/** Drive a full match with AIs only; return the final state. */
function playMatch(difficulties: Difficulty[], seed: number, hands = 4): SabaccState {
  let s = applyAction(createInitialState(aiSeats(difficulties), seed, { handsPerMatch: hands }), { type: 'START_HAND' });
  const ais = new Map(s.players.map((p, i) => [p.id, new SabaccAI(difficulties[i])]));
  let steps = 0;
  while (s.phase !== 'matchEnd' && steps++ < 5000) {
    if (s.phase === 'handEnd') { s = applyAction(s, { type: 'NEXT_HAND' }); continue; }
    const p = s.players[s.currentPlayerIndex];
    const action = ais.get(p.id)!.decide(toPlayerView(s, p.id), p.id);
    const next = applyAction(s, action);
    expect(next.error, `${p.id} chose illegal ${JSON.stringify(action)}`).toBeUndefined();
    s = next;
  }
  return s;
}

describe('Sabacc AI', () => {
  it('only takes legal actions and always finishes a match', () => {
    for (let seed = 1; seed <= 4; seed++) {
      const s = playMatch(['easy', 'medium', 'hard'], seed);
      expect(s.phase).toBe('matchEnd');
      const total = s.players.reduce((t, p) => t + p.credits, 0) + s.handPot + s.sabaccPot;
      expect(total).toBe(1500);
    }
  });

  it('never junks while holding a Sabacc when facing a bet', () => {
    const s0 = applyAction(createInitialState(aiSeats(['hard', 'hard']), 3), { type: 'START_HAND' });
    // Arrange: betting phase, the AI to act holds +5 −5 and faces a bet
    const s = structuredClone(s0);
    s.phase = 'bet';
    const me = s.players[s.currentPlayerIndex];
    const zero: SabaccCard[] = [{ id: 'circle+5', value: 5, suit: 'circle' }, { id: 'square-5', value: -5, suit: 'square' }];
    me.hand = zero;
    s.currentBet = 40;
    s.handPot = 100;
    const ai = new SabaccAI('easy');
    for (let i = 0; i < 30; i++) {
      expect(ai.decide(toPlayerView(s, me.id), me.id).type).not.toBe('JUNK');
    }
  });

  it('makes decisions quickly enough for the UI', () => {
    const game = new SabaccGame([...aiSeats(['hard', 'hard', 'hard', 'hard', 'hard']), { name: 'Human', isAI: false }], {}, 11);
    const t0 = performance.now();
    let n = 0;
    while (game.isAITurn() && n < 10) { game.processAITurn(); n++; }
    expect((performance.now() - t0) / Math.max(1, n)).toBeLessThan(150);
  });

  it('hard beats easy more often than not', () => {
    let hardCredits = 0;
    let easyCredits = 0;
    for (let seed = 100; seed < 112; seed++) {
      const s = playMatch(seed % 2 ? ['hard', 'easy'] : ['easy', 'hard'], seed, 6);
      s.players.forEach((p, i) => {
        const d = (seed % 2 ? ['hard', 'easy'] : ['easy', 'hard'])[i];
        if (d === 'hard') hardCredits += p.credits; else easyCredits += p.credits;
      });
    }
    expect(hardCredits).toBeGreaterThan(easyCredits);
  }, 30_000); // simulates 12 full matches
});
