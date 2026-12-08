import { describe, it, expect } from 'bun:test';
import { PazaakGame } from '../games/pazaak/gameLogic';
import { PazaakAI } from '../games/pazaak/aiLogic';
import type { PazaakCard, SideCard, GameState } from '../games/pazaak/types';

// ---------- helpers ----------

const main = (value: number, i = 0): PazaakCard => ({ id: `m${value}-${i}-${Math.random()}`, value, isMainDeck: true, variant: 'default' });
const side = (variant: SideCard['variant'], value: number, id = `${variant}-${value}`): SideCard => ({ id, variant, value, isUsed: false });

function setup(names: string[] = ['P1', 'P2']): PazaakGame {
  const game = new PazaakGame(names, 'hard');
  const st = game.getState();
  st.players.forEach(p => {
    if (p.id === 'ai-player') return;
    game.selectSideCards(p.id, p.sideCards.slice(0, 10).map(c => c.id));
  });
  return game;
}

interface SeatSetup { cards?: number[]; standing?: boolean; side?: SideCard[]; tiebreaker?: boolean }

/** Arrange an exact position on the live engine state. */
function arrange(game: PazaakGame, opts: { p0?: SeatSetup; p1?: SeatSetup; current?: number; drawn?: boolean; usedSide?: boolean; deckTop?: number[] }): GameState {
  const st = game._debugState();
  [opts.p0, opts.p1].forEach((seat, idx) => {
    if (!seat) return;
    const p = st.players[idx];
    if (seat.cards) p.hand = seat.cards.map((v, i) => main(v, i));
    p.score = p.hand.reduce((s, c) => s + c.value, 0);
    p.isStanding = seat.standing ?? false;
    p.tiebreaker = seat.tiebreaker ?? false;
    if (seat.side) p.dealtSideCards = seat.side;
  });
  st.currentPlayerIndex = opts.current ?? 0;
  st.turnHasDrawn = opts.drawn ?? false;
  st.turnUsedSideCard = opts.usedSide ?? false;
  // deckTop[0] is drawn first (deck is popped from the end)
  if (opts.deckTop) st.mainDeck.push(...[...opts.deckTop].reverse().map((v, i) => main(v, 100 + i)));
  return st;
}

const id = (game: PazaakGame, idx: number) => game.getState().players[idx].id;

// ---------- engine rules ----------

describe('Pazaak engine rules', () => {
  it('starts a round with empty boards (no pre-dealt card)', () => {
    const game = setup();
    const st = game.getState();
    expect(st.gamePhase).toBe('playing');
    expect(st.players.every(p => p.hand.length === 0 && p.score === 0)).toBe(true);
    expect(st.players.every(p => p.dealtSideCards.length === 4)).toBe(true);
  });

  it('drawing over 20 is not an immediate bust: a side card can recover it', () => {
    const game = setup();
    arrange(game, { p0: { cards: [10, 9], side: [side('negative', 5, 'neg5')] }, p1: { cards: [5] }, deckTop: [6] });
    game.dealCard(id(game, 0));
    let st = game.getState();
    expect(st.players[0].score).toBe(25);
    expect(st.gamePhase).toBe('playing');
    game.useSideCard(id(game, 0), 'neg5');
    st = game.getState();
    expect(st.players[0].score).toBe(20);
    expect(st.players[0].isStanding).toBe(true); // auto-stand on 20
    expect(st.gamePhase).toBe('playing');
  });

  it('ending the turn while over 20 is a bust and the opponent wins the set', () => {
    const game = setup();
    arrange(game, { p0: { cards: [10, 9], side: [side('positive', 1, 'p1')] }, p1: { cards: [5] }, deckTop: [6] });
    game.dealCard(id(game, 0));
    game.endTurn(id(game, 0));
    const st = game.getState();
    expect(st.gamePhase).toBe('roundEnd');
    expect(st.roundResults.at(-1)?.winnerId).toBe(id(game, 1));
  });

  it('busts immediately when over 20 with no usable side cards', () => {
    const game = setup();
    const used = { ...side('negative', 5), isUsed: true };
    arrange(game, { p0: { cards: [10, 9], side: [used] }, p1: { cards: [5] }, deckTop: [6] });
    game.dealCard(id(game, 0));
    expect(game.getState().gamePhase).toBe('roundEnd');
  });

  it('filling the board with 9 cards at 20 or less wins the set outright', () => {
    const game = setup();
    arrange(game, { p0: { cards: [1, 1, 1, 1, 1, 1, 1, 1] }, p1: { cards: [19], standing: true }, deckTop: [2] });
    game.dealCard(id(game, 0));
    const st = game.getState();
    expect(st.gamePhase).toBe('roundEnd');
    expect(st.roundResults.at(-1)?.winnerId).toBe(id(game, 0));
    expect(st.players[0].sets).toBe(1);
  });

  it('the ±1/2 variable card honours the chosen magnitude', () => {
    const game = setup();
    arrange(game, { p0: { cards: [10], side: [side('variable', 1, 'var')] }, p1: { cards: [5] }, drawn: true });
    game.useSideCard(id(game, 0), 'var', 'negative', 2);
    expect(game.getState().players[0].score).toBe(8);

    const game2 = setup();
    arrange(game2, { p0: { cards: [10], side: [side('variable', 1, 'var')] }, p1: { cards: [5] }, drawn: true });
    game2.useSideCard(id(game2, 0), 'var', 'positive', 1);
    expect(game2.getState().players[0].score).toBe(11);
  });

  it('a flip never un-stands a standing opponent', () => {
    const game = setup();
    arrange(game, {
      p0: { cards: [6, 4], side: [{ ...side('flip_2_4', 0, 'flip'), flipTargets: [2, 4] }] },
      p1: { cards: [10, 4, 4], standing: true },
      drawn: true,
    });
    game.useSideCard(id(game, 0), 'flip');
    const st = game.getState();
    expect(st.players[1].score).toBe(2);
    expect(st.players[1].isStanding).toBe(true);
    expect(st.players[0].score).toBe(2);
  });

  it('a flip that pushes the opponent over 20 busts them', () => {
    const game = setup();
    arrange(game, {
      p0: { cards: [8], side: [{ ...side('flip_3_6', 0, 'flip'), flipTargets: [3, 6] }] },
      p1: { cards: [10, 10, -3, -3, 3], standing: true },
      drawn: true,
    });
    game.useSideCard(id(game, 0), 'flip');
    const st = game.getState();
    expect(st.gamePhase).toBe('roundEnd');
    expect(st.roundResults.at(-1)?.winnerId).toBe(id(game, 0));
  });

  it('enforces turn order and one side card per turn', () => {
    const game = setup();
    arrange(game, {
      p0: { cards: [5], side: [side('positive', 1, 'a'), side('positive', 2, 'b')] },
      p1: { cards: [5], side: [side('positive', 3, 'c')] },
      drawn: true,
    });
    // Out-of-turn actions are rejected
    game.useSideCard(id(game, 1), 'c');
    game.stand(id(game, 1));
    game.endTurn(id(game, 1));
    let st = game.getState();
    expect(st.players[1].score).toBe(5);
    expect(st.players[1].isStanding).toBe(false);
    expect(st.currentPlayerIndex).toBe(0);
    // Only one side card per turn
    game.useSideCard(id(game, 0), 'a');
    game.useSideCard(id(game, 0), 'b');
    st = game.getState();
    expect(st.players[0].score).toBe(6);
  });

  it('cannot play a side card or stand before drawing', () => {
    const game = setup();
    arrange(game, { p0: { cards: [5], side: [side('positive', 1, 'a')] }, p1: { cards: [5] }, drawn: false });
    game.useSideCard(id(game, 0), 'a');
    game.stand(id(game, 0));
    const st = game.getState();
    expect(st.players[0].score).toBe(5);
    expect(st.players[0].isStanding).toBe(false);
  });

  it('player keeps the turn after the opponent stands, and can draw again', () => {
    const game = setup();
    arrange(game, { p0: { cards: [3, 6, 3] }, p1: { cards: [9, 10], standing: true }, drawn: true, deckTop: [2] });
    game.endTurn(id(game, 0));
    let st = game.getState();
    expect(st.gamePhase).toBe('playing');
    expect(st.currentPlayerIndex).toBe(0);
    expect(st.turnHasDrawn).toBe(false);
    game.dealCard(id(game, 0));
    st = game.getState();
    expect(st.players[0].hand.length).toBe(4);
  });

  it('standing passes the turn to the opponent if they are still playing', () => {
    const game = setup();
    arrange(game, { p0: { cards: [10, 8] }, p1: { cards: [7, 8] }, drawn: true });
    game.stand(id(game, 0));
    const st = game.getState();
    expect(st.players[0].isStanding).toBe(true);
    expect(st.players[1].isStanding).toBe(false);
    expect(st.currentPlayerIndex).toBe(1);
    expect(st.gamePhase).toBe('playing');
  });

  it('a tie is void unless exactly one player used a tiebreaker', () => {
    const game = setup();
    arrange(game, { p0: { cards: [10, 8] }, p1: { cards: [10, 8], standing: true }, drawn: true });
    game.stand(id(game, 0));
    let st = game.getState();
    expect(st.roundResults.at(-1)?.isVoid).toBe(true);
    expect(st.round).toBe(1);
    game.startNextRound();
    expect(game.getState().round).toBe(1); // void round is replayed

    const game2 = setup();
    arrange(game2, { p0: { cards: [10, 8], tiebreaker: true }, p1: { cards: [10, 8], standing: true }, drawn: true });
    game2.stand(id(game2, 0));
    st = game2.getState();
    expect(st.roundResults.at(-1)?.winnerId).toBe(id(game2, 0));
  });

  it('starting player alternates every round', () => {
    const game = setup();
    const firstStarter = game.getState().startingPlayerId;
    arrange(game, { p0: { cards: [10, 9] }, p1: { cards: [10, 8], standing: true }, current: 0, drawn: true });
    game.stand(id(game, 0));
    game.startNextRound();
    const st = game.getState();
    expect(st.startingPlayerId).not.toBe(firstStarter);
    expect(st.startingPlayerId).toBe(st.players[st.currentPlayerIndex].id);
  });

  it('match ends when a player wins 3 sets; forfeit concedes the match', () => {
    const game = setup();
    for (let i = 0; i < 3; i++) {
      // p0 always finishes on 19 against p1's 15, whoever happens to be acting
      const starter = game.getState().currentPlayerIndex;
      arrange(game, {
        p0: { cards: [10, 9], standing: starter !== 0 },
        p1: { cards: [10, 5], standing: starter !== 1 },
        current: starter,
        drawn: true,
      });
      game.stand(id(game, starter));
      if (i < 2) game.startNextRound();
    }
    expect(game.getState().gamePhase).toBe('gameEnd');

    const game2 = setup();
    game2.forfeit(id(game2, 0));
    const st = game2.getState();
    expect(st.gamePhase).toBe('gameEnd');
    expect(st.winner?.id).toBe(id(game2, 1));
  });

  it('getState returns a copy that cannot mutate the engine', () => {
    const game = setup();
    const snap = game.getState();
    snap.players[0].score = 99;
    expect(game.getState().players[0].score).toBe(0);
  });
});

// ---------- AI ----------

describe('Pazaak AI', () => {
  const aiGame = () => {
    const game = new PazaakGame(['Human'], 'hard');
    const human = game.getState().players[0];
    game.selectSideCards(human.id, human.sideCards.slice(0, 10).map(c => c.id));
    return game;
  };

  it('always draws first', () => {
    const ai = new PazaakAI('hard');
    const game = aiGame();
    const st = arrange(game, { p0: { cards: [5] }, p1: { cards: [5] }, current: 1, drawn: false });
    expect(ai.makeDecision(st.players[1], st).action).toBe('draw');
  });

  it('uses a negative card to recover from over 20', () => {
    const ai = new PazaakAI('hard');
    const game = aiGame();
    const st = arrange(game, { p0: { cards: [10, 8], standing: true }, p1: { cards: [10, 9, 4], side: [side('positive', 3, 'p3'), side('negative', 4, 'n4')] }, current: 1, drawn: true });
    const d = ai.makeDecision(st.players[1], st);
    expect(d).toMatchObject({ action: 'useSideCard', cardId: 'n4' });
  });

  it('can stand after playing a side card (does not force another draw)', () => {
    const game = aiGame();
    arrange(game, { p0: { cards: [10, 8], standing: true }, p1: { cards: [10, 7], side: [side('positive', 2, 'p2')] }, current: 1, drawn: true });
    game.processAITurn(); // plays +2 → 19
    let st = game.getState();
    expect(st.players[1].score).toBe(19);
    game.processAITurn(); // stands on 19 beating the standing 18
    st = game.getState();
    expect(st.gamePhase).toBe('roundEnd');
    expect(st.roundResults.at(-1)?.winnerId).toBe('ai-player');
  });

  it('stands when already beating a standing opponent', () => {
    const ai = new PazaakAI('hard');
    const game = aiGame();
    const st = arrange(game, { p0: { cards: [10, 6], standing: true }, p1: { cards: [10, 7] }, current: 1, drawn: true });
    expect(ai.makeDecision(st.players[1], st).action).toBe('stand');
  });

  it('keeps drawing (ends turn) when behind a standing opponent', () => {
    const ai = new PazaakAI('hard');
    const game = aiGame();
    const st = arrange(game, { p0: { cards: [10, 9], standing: true }, p1: { cards: [10, 2], side: [] }, current: 1, drawn: true });
    expect(ai.makeDecision(st.players[1], st).action).toBe('endTurn');
  });

  it('a full AI game always terminates', () => {
    for (let n = 0; n < 20; n++) {
      const game = new PazaakGame(['A'], 'medium');
      const human = game.getState().players[0];
      game.selectSideCards(human.id, human.sideCards.slice(0, 10).map(c => c.id));
      // Let a second AI brain play the human seat to drive the game
      const proxy = new PazaakAI('easy');
      let steps = 0;
      while (game.getState().gamePhase !== 'gameEnd' && steps++ < 2000) {
        const st = game.getState();
        if (st.gamePhase === 'roundEnd') { game.startNextRound(); continue; }
        if (game.isAITurn()) { game.processAITurn(); continue; }
        const me = st.players[st.currentPlayerIndex];
        const d = proxy.makeDecision(me, st);
        if (d.action === 'draw') game.dealCard(me.id);
        else if (d.action === 'stand') game.stand(me.id);
        else if (d.action === 'endTurn') game.endTurn(me.id);
        else game.useSideCard(me.id, d.cardId!, d.modifier, d.magnitude);
      }
      expect(game.getState().gamePhase).toBe('gameEnd');
    }
  });
});

describe('Pazaak AI card economy', () => {
  it('does not waste side cards at a low score (medium, repeated)', () => {
    for (let n = 0; n < 50; n++) {
      const ai = new PazaakAI('medium');
      const game = new PazaakGame(['Human'], 'medium');
      const human = game.getState().players[0];
      game.selectSideCards(human.id, human.sideCards.slice(0, 10).map(c => c.id));
      const st = arrange(game, {
        p0: { cards: [3] },
        p1: { cards: [5], side: [side('dual', 2, 'd2'), side('positive', 3, 'p3'), side('negative', 4, 'n4')] },
        current: 1,
        drawn: true,
      });
      expect(ai.makeDecision(st.players[1], st).action).toBe('endTurn');
    }
  });
});

describe('Pazaak AI does not burn minus cards mid-range', () => {
  it('keeps -/± cards at 13 while the opponent is still playing', () => {
    for (const difficulty of ['medium', 'hard'] as const) {
      for (let n = 0; n < 30; n++) {
        const ai = new PazaakAI(difficulty);
        const game = new PazaakGame(['Human'], difficulty);
        const human = game.getState().players[0];
        game.selectSideCards(human.id, human.sideCards.slice(0, 10).map(c => c.id));
        const st = arrange(game, {
          p0: { cards: [6, 4] },
          p1: { cards: [10, 3], side: [side('negative', 4, 'n4'), side('dual', 3, 'd3'), side('negative', 2, 'n2')] },
          current: 1,
          drawn: true,
        });
        expect(ai.makeDecision(st.players[1], st).action).toBe('endTurn');
      }
    }
  });
});
