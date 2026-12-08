import { describe, expect, test } from 'bun:test';
import { SabaccGame } from '../games/sabacc/gameLogic';
import { normaliseCode } from '../utils/peerRoom';

describe('Sabacc online support', () => {
  test('a dropped human seat is taken over by the AI and play continues', () => {
    const g = new SabaccGame([{ name: 'Han', isAI: false }, { name: 'Lando', isAI: false }], { handsPerMatch: 1 }, 42);
    const s = g.getState();
    const lando = s.players.find(p => p.name === 'Lando')!;
    const credits = lando.credits;
    g.convertToAI(lando.id);
    const after = g.getState().players.find(p => p.id === lando.id)!;
    expect(after.isAI).toBe(true);
    expect(after.credits).toBe(credits);
    expect(after.name).toBe('Lando');
    // Drive the hand: Han stands or checks, the AI plays Lando's seat
    for (let i = 0; i < 200 && g.getState().phase !== 'handEnd' && g.getState().phase !== 'matchEnd'; i++) {
      const st = g.getState();
      const cur = st.players[st.currentPlayerIndex];
      if (g.isAITurn()) g.processAITurn();
      else g.dispatch(st.phase === 'trade' ? { type: 'STAND', playerId: cur.id } : st.currentBet > cur.committedThisPhase ? { type: 'CALL', playerId: cur.id } : { type: 'CHECK', playerId: cur.id });
      expect(g.getState().error).toBeUndefined();
    }
    expect(['handEnd', 'matchEnd']).toContain(g.getState().phase);
  });

  test('a view never reveals other players\' hands or the deck', () => {
    const g = new SabaccGame([{ name: 'Han', isAI: false }, { name: 'Lando', isAI: false }, { name: 'AI', isAI: true }], {}, 7);
    const v = g.getView('player-1');
    expect(v.drawPile).toEqual([]);
    for (const p of v.players) {
      if (p.id === 'player-1') expect(p.hand.length).toBeGreaterThan(0);
      else expect(p.hand).toEqual([]);
    }
  });

  test('room codes are normalised', () => {
    expect(normaliseCode(' k7q-2mx ')).toBe('K7Q2MX');
  });
});
