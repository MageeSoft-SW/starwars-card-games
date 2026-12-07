// Pazaak game logic and rules

import type { PazaakCard, SideCard, Player, GameState, RoundResult } from './types';
import { PazaakAI } from './aiLogic';
import { soundEffects } from '../../utils/soundEffects';

export class PazaakGame {
  private state: GameState;
  private ai: PazaakAI;
  private isAIGame: boolean;

  constructor(playerNames: string[], aiDifficulty: 'easy' | 'medium' | 'hard' = 'medium') {
    this.ai = new PazaakAI(aiDifficulty);
    this.isAIGame = playerNames.length === 1; // Single player = vs AI
    this.state = this.initializeGame(playerNames);
  }

  private initializeGame(playerNames: string[]): GameState {
    const players: Player[] = [];
    
    // Add human player(s)
    playerNames.forEach((name, index) => {
      players.push({
        id: `player-${index}`,
        name,
        hand: [],
        sideCards: this.generateSideDeck(),
        selectedSideCards: [],
        dealtSideCards: [],
        score: 0,
        sets: 0,
        isStanding: false,
  isStartingPlayer: index === 0
      });
    });

    // Add AI player if this is a single-player game
    if (this.isAIGame) {
      players.push({
        id: 'ai-player',
        name: 'Computer',
        hand: [],
        sideCards: this.generateSideDeck(),
        selectedSideCards: [],
        dealtSideCards: [],
        score: 0,
        sets: 0,
        isStanding: false,
  isStartingPlayer: false
      });
    }

    // Fair start: coin flip between first two players (or player vs AI) to determine initial starter
    let startingIndex = 0;
    if (players.length >= 2) {
      startingIndex = Math.random() < 0.5 ? 0 : 1;
      // Mark dealer flag: In Pazaak there's no formal dealer advantage; we track for rotation only
  players.forEach((p, i) => { p.isStartingPlayer = (i === startingIndex); });
    }

    return {
      players,
      currentPlayerIndex: startingIndex,
      mainDeck: this.createMainDeck(),
      gamePhase: 'sideDeckSelection',
      round: 1,
      cardsDealtThisRound: 0,
      roundResults: [],
      actionHistory: [],
      startingPlayerId: players[startingIndex]?.id,
      nextRoundStarterId: undefined,
    };
  }

  private createMainDeck(): PazaakCard[] {
    const deck: PazaakCard[] = [];
    // Main deck has 4 cards of each value from +1 to +10 (40 cards total)
    for (let value = 1; value <= 10; value++) {
      for (let copy = 0; copy < 4; copy++) {
        deck.push({
          id: `main-${value}-${copy}`,
          value,
          isMainDeck: true,
          variant: 'default'
        });
      }
    }
    return this.shuffleDeck(deck);
  }

  private shuffleDeck(deck: PazaakCard[]): PazaakCard[] {
    const shuffled = [...deck];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  private shuffleArray<T>(array: T[]): T[] {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  private generateSideDeck(): SideCard[] {
    const sideCards: SideCard[] = [];
    let cardId = 0;
    
  // Generate one complete side deck collection per player (43 cards each)
  // Based on official pazaak-cards-breakdown.md: "Two Side Decks" means one deck per player
  // So each player gets half of the total counts shown
    
    // Red Minus Cards: 1-6 (12 cards - 2x each value per player)
    for (let value = 1; value <= 6; value++) {
      for (let copy = 0; copy < 2; copy++) {
        sideCards.push({
          id: `side-${cardId++}`,
          value: value,
          variant: 'negative',
          isUsed: false,
          description: `-${value} card`
        });
      }
    }
    
    // Blue Plus Cards: 1-6 (12 cards - 2x each value per player)
    for (let value = 1; value <= 6; value++) {
      for (let copy = 0; copy < 2; copy++) {
        sideCards.push({
          id: `side-${cardId++}`,
          value: value,
          variant: 'positive',
          isUsed: false,
          description: `+${value} card`
        });
      }
    }
    
    // Red/Blue Dual Cards: ±1-6 (12 cards - 2x each value per player)
    for (let value = 1; value <= 6; value++) {
      for (let copy = 0; copy < 2; copy++) {
        sideCards.push({
          id: `side-${cardId++}`,
          value: value,
          variant: 'dual',
          isUsed: false,
          description: `±${value} card (choose + or - when played)`
        });
      }
    }
    
    // Yellow Flip Cards: 2&4 Flip (2 cards per player)
    for (let copy = 0; copy < 2; copy++) {
      sideCards.push({
        id: `side-${cardId++}`,
        value: 0,
        variant: 'flip_2_4',
        isUsed: false,
        flipTargets: [2, 4],
        description: 'Flip: Turn all 2s to -2s and 4s to -4s (and vice versa)'
      });
    }
    
    // Yellow Flip Cards: 3&6 Flip (2 cards per player)
    for (let copy = 0; copy < 2; copy++) {
      sideCards.push({
        id: `side-${cardId++}`,
        value: 0,
        variant: 'flip_3_6',
        isUsed: false,
        flipTargets: [3, 6],
        description: 'Flip: Turn all 3s to -3s and 6s to -6s (and vice versa)'
      });
    }
    
    // Yellow Special Cards: Double (1 card per player)
    sideCards.push({
      id: `side-${cardId++}`,
      value: 0,
      variant: 'double',
      isUsed: false,
      description: 'Double: Doubles the value of the last main deck card'
    });
    
    // Yellow Special Cards: Tiebreaker (1 card per player)
    sideCards.push({
      id: `side-${cardId++}`,
      value: 1,
      variant: 'tiebreaker',
      isUsed: false,
      description: 'Tiebreaker: ±1 that wins tied rounds'
    });
    
    // Yellow Special Cards: Variable ±1/2 (1 card per player)
    sideCards.push({
      id: `side-${cardId}`,
      value: 1,
      variant: 'variable',
      isUsed: false,
      alternateValue: 2,
      description: 'Variable: Choose ±1 or ±2 when played'
    });

  return sideCards; // 43 total cards per player - their personal collection to choose from
  }

  // Static method to generate side cards for UI purposes
  public static generateSideDeckForUI(): SideCard[] {
    const tempGame = new PazaakGame(['temp']);
    return tempGame.generateSideDeck();
  }

  public selectSideCards(playerId: string, cardIds: string[]): GameState {
    if (cardIds.length !== 10) {
      throw new Error('Must select exactly 10 side cards');
    }

    const player = this.state.players.find(p => p.id === playerId);
    if (!player) return this.getState();

    const selectedCards = cardIds.map(id => 
      player.sideCards.find(card => card.id === id)
    ).filter(card => card !== undefined) as SideCard[];

    if (selectedCards.length !== 10) {
      throw new Error('Invalid side card selection');
    }

    player.selectedSideCards = selectedCards;

    // Auto-select for AI player if this is an AI game
    if (this.isAIGame) {
      this.autoSelectAISideCards();
    }

    // Check if all players have selected their side cards
    const allSelected = this.state.players.every(p => p.selectedSideCards.length === 10);
    if (allSelected) {
      // Deal 4 random cards from each player's selected 10-card side deck
  this.state.players.forEach(player => {
        const shuffledSideDeck = this.shuffleArray([...player.selectedSideCards]);
        player.dealtSideCards = shuffledSideDeck.slice(0, 4).map(card => ({ ...card }));
        // Initialize hand as empty - cards will be added when drawn from main deck or side cards are used
        player.hand = [];
      });
      this.state.gamePhase = 'playing';
    // Reset per-turn flags for new game start
    this.state.turnHasDrawn = false;
    this.state.turnUsedSideCard = false;
      
      // Ensure starting player index points to startingPlayerId (in case of ordering differences later)
      if (this.state.startingPlayerId) {
        const idx = this.state.players.findIndex(p => p.id === this.state.startingPlayerId);
        if (idx >= 0) this.state.currentPlayerIndex = idx;
      }
    }

    return this.getState();
  }

  private autoSelectAISideCards(): void {
    const aiPlayer = this.state.players.find(p => p.id === 'ai-player');
    if (aiPlayer && aiPlayer.selectedSideCards.length === 0) {
      const selectedIds = this.ai.selectSideCards(aiPlayer.sideCards);
      const selectedCards = selectedIds.map(id => 
        aiPlayer.sideCards.find(card => card.id === id)
      ).filter(card => card !== undefined) as SideCard[];
      aiPlayer.selectedSideCards = selectedCards;
    }
  }

  /**
   * Process one AI step. The UI calls this on a timer while it is the AI's turn, so each call
   * performs a single visible action: draw, play a side card, or finish the turn (stand / end turn).
   */
  public processAITurn(): GameState {
    const currentPlayer = this.getCurrentPlayer();
    if (!currentPlayer || currentPlayer.id !== 'ai-player' || this.state.gamePhase !== 'playing') {
      return this.getState();
    }

    const decision = this.ai.makeDecision(currentPlayer, this.state);

    switch (decision.action) {
      case 'draw': {
        if (this.state.turnHasDrawn) {
          // Defensive: the AI may never draw twice in a turn
          this.recordAIAction(`➡️ Ending turn at ${currentPlayer.score}`);
          return this.endTurn(currentPlayer.id);
        }
        const result = this.dealCard(currentPlayer.id);
        const drawn = currentPlayer.hand[currentPlayer.hand.length - 1];
        if (drawn) this.recordAIAction(`🎴 Drew ${drawn.value} (Score: ${currentPlayer.score})`);
        return result;
      }
      case 'stand':
        this.recordAIAction(currentPlayer.score > 20 ? `💥 Bust at ${currentPlayer.score}` : `✋ Standing at ${currentPlayer.score}`);
        return this.stand(currentPlayer.id);
      case 'endTurn':
        this.recordAIAction(currentPlayer.score > 20 ? `💥 Bust at ${currentPlayer.score}` : `➡️ Ending turn at ${currentPlayer.score}`);
        return this.endTurn(currentPlayer.id);
      case 'useSideCard': {
        const sideCard = currentPlayer.dealtSideCards.find(c => c.id === decision.cardId && !c.isUsed);
        if (!sideCard) return this.endTurn(currentPlayer.id);
        this.recordAIAction(`🃏 Played ${describeSideCardPlay(sideCard, decision.modifier, decision.magnitude)}`);
        // The next AI step re-evaluates whether to stand or end the turn with the new score
        return this.useSideCard(currentPlayer.id, sideCard.id, decision.modifier, decision.magnitude);
      }
    }
    return this.getState();
  }

  private recordAIAction(action: string): void {
    this.state.aiLastAction = action;
    if (!this.state.aiActionHistory) this.state.aiActionHistory = [];
    this.state.aiActionHistory.unshift(action);
    if (this.state.aiActionHistory.length > 3) this.state.aiActionHistory.pop();
  }

  /**
   * Check if current player is AI and needs to make a move
   */
  public isAITurn(): boolean {
    const currentPlayer = this.getCurrentPlayer();
    return currentPlayer?.id === 'ai-player' && this.state.gamePhase === 'playing';
  }

  private calculateScore(player: Player): number {
    return player.hand.reduce((sum, card) => sum + card.value, 0);
  }

  /** True when `playerId` is the active player in a round that is in progress. */
  private isActivePlayer(playerId: string): boolean {
    return this.state.gamePhase === 'playing' && this.getCurrentPlayer()?.id === playerId;
  }

  private log(player: Player, action: string, detail?: string): void {
    this.state.actionHistory?.push({ ts: Date.now(), playerId: player.id, playerName: player.name, action, detail, scoreAfter: player.score });
  }

  public dealCard(playerId: string): GameState {
    const player = this.state.players.find(p => p.id === playerId);
    // Only the active player may draw, once per turn
    if (!player || !this.isActivePlayer(playerId) || player.isStanding || player.hand.length >= MAX_BOARD_CARDS || this.state.turnHasDrawn) {
      return this.getState();
    }
    if (this.state.mainDeck.length === 0) {
      this.state.mainDeck = this.createMainDeck();
    }

    soundEffects.playDrawStand();

    const card = this.state.mainDeck.pop()!;
    player.hand.push(card);
    player.score = this.calculateScore(player);
    this.state.cardsDealtThisRound++;
    this.state.turnHasDrawn = true;
    this.state.turnUsedSideCard = false;
    this.log(player, 'draw', `${card.value}`);

    if (player.id === 'ai-player') {
      this.state.aiLastAction = `🎴 Drew ${card.value} → Total: ${player.score}`;
    }

    // Going over 20 is NOT an immediate bust: the player may still play a side card this turn
    // to come back under. The bust is settled when they stand or end their turn.
    return this.afterBoardChange(player);
  }

  /**
   * Shared post-move checks after a player's own board changed (draw or side card).
   * Handles the full-board win and auto-stand at exactly 20.
   */
  private afterBoardChange(player: Player): GameState {
    if (player.hand.length >= MAX_BOARD_CARDS && player.score <= 20) {
      this.log(player, 'fullBoard', `${player.score}`);
      return this.endRound(player.id);
    }
    if (player.score === 20) {
      player.isStanding = true;
      this.log(player, 'autoStand', '20');
      if (player.id === 'ai-player') this.state.aiLastAction = `🎯 Perfect 20! Standing.`;
      this.endTurnInternal();
      return this.getState();
    }
    if (player.score > 20 && !this.canStillRecover(player)) {
      // Over 20 with no side card left that could be played this turn: bust now
      return this.bust(player);
    }
    return this.getState();
  }

  /** A player over 20 can still recover this turn only if they have not used their side card yet. */
  private canStillRecover(player: Player): boolean {
    if (this.state.turnUsedSideCard) return false;
    const unused = player.dealtSideCards.filter(c => !c.isUsed);
    if (player.hand.length >= MAX_BOARD_CARDS) {
      return unused.some(c => c.variant === 'flip_2_4' || c.variant === 'flip_3_6');
    }
    return unused.length > 0;
  }

  private bust(player: Player): GameState {
    player.isStanding = true;
    this.log(player, 'bust', `${player.score}`);
    if (player.id === 'ai-player') this.state.aiLastAction = `💥 Busted with ${player.score}!`;
    return this.endRound();
  }

  public useSideCard(playerId: string, cardId: string, modifier?: 'positive' | 'negative', magnitude?: number): GameState {
    const player = this.state.players.find(p => p.id === playerId);
    // Side cards may only be played by the active player, after their draw, and at most once per turn
    if (!player || !this.isActivePlayer(playerId) || player.isStanding || !this.state.turnHasDrawn || this.state.turnUsedSideCard) {
      return this.getState();
    }

    const sideCard = player.dealtSideCards.find(card => card.id === cardId && !card.isUsed);
    if (!sideCard) return this.getState();

    const isFlip = sideCard.variant === 'flip_2_4' || sideCard.variant === 'flip_3_6';
    // A full board has no room for another card; only flips (which add no card) are allowed
    if (player.hand.length >= MAX_BOARD_CARDS && !isFlip) {
      return this.getState();
    }

    sideCard.isUsed = true;
    this.state.turnUsedSideCard = true;
    this.applySideCardEffect(player, sideCard, modifier, magnitude);
    this.log(player, 'side', describeSideCardPlay(sideCard, modifier, magnitude));

    // A flip can push the opponent over 20; they cannot respond out of turn, so that is a bust
    const bustedOpponent = this.state.players.find(p => p.id !== player.id && p.score > 20);
    if (bustedOpponent) return this.bust(bustedOpponent);

    if (player.score > 20) {
      // Still over 20 after this turn's only side card: no way back
      return this.bust(player);
    }
    return this.afterBoardChange(player);
  }

  private applySideCardEffect(player: Player, sideCard: SideCard, modifier?: 'positive' | 'negative', magnitude?: number): void {
    const sign = modifier === 'negative' ? -1 : 1;
    let effectValue = 0;

    switch (sideCard.variant) {
      case 'positive':
        effectValue = Math.abs(sideCard.value);
        break;
      case 'negative':
        effectValue = -Math.abs(sideCard.value);
        break;
      case 'dual':
        effectValue = sign * Math.abs(sideCard.value);
        break;
      case 'variable': {
        // ±1/2 card: the player picks both the sign and the magnitude (1 or 2)
        const chosen = magnitude === 2 ? 2 : 1;
        effectValue = sign * chosen;
        break;
      }
      case 'tiebreaker':
        effectValue = sign * 1;
        player.tiebreaker = true;
        break;
      case 'double': {
        // Double the last main-deck card on this player's board by adding its value again
        const mainCards = player.hand.filter(card => card.isMainDeck);
        effectValue = mainCards.length > 0 ? mainCards[mainCards.length - 1].value : 0;
        break;
      }
      case 'flip_2_4':
      case 'flip_3_6': {
        // Flip the sign of every matching rank on both boards. Standing players stay standing.
        const targets = sideCard.variant === 'flip_2_4' ? [2, 4] : [3, 6];
        this.state.players.forEach(p => {
          p.hand.forEach(card => {
            if (targets.includes(Math.abs(card.value))) card.value = -card.value;
          });
          p.score = this.calculateScore(p);
        });
        return;
      }
    }

    if (effectValue !== 0 && player.hand.length < MAX_BOARD_CARDS) {
      player.hand.push({
        id: `effect-${sideCard.id}`,
        value: effectValue,
        isMainDeck: false,
        variant: sideCard.variant === 'positive' || sideCard.variant === 'negative' ? 'side' : sideCard.variant,
      });
    }
    player.score = this.calculateScore(player);
  }

  public stand(playerId: string): GameState {
    const player = this.state.players.find(p => p.id === playerId);
    if (!player || !this.isActivePlayer(playerId) || player.isStanding || !this.state.turnHasDrawn) {
      return this.getState();
    }
    if (player.score > 20) return this.bust(player);

    soundEffects.playDrawStand();
    player.isStanding = true;
    this.log(player, 'stand');
    this.endTurnInternal();
    return this.getState();
  }

  /**
   * End the active player's turn without standing. `playerId` is optional for backwards
   * compatibility; when given it must match the active player.
   */
  public endTurn(playerId?: string): GameState {
    const current = this.getCurrentPlayer();
    if (!current || this.state.gamePhase !== 'playing' || !this.state.turnHasDrawn) return this.getState();
    if (playerId && playerId !== current.id) return this.getState();
    if (current.score > 20) return this.bust(current);

    this.log(current, 'endTurn');
    this.endTurnInternal();
    return this.getState();
  }

  private endTurnInternal(): void {
    this.state.turnHasDrawn = false;
    this.state.turnUsedSideCard = false;
    // If every other player is standing, the current (non-standing) player keeps the turn
    const current = this.getCurrentPlayer();
    if (current && !current.isStanding) {
      const othersActive = this.state.players.some(p => p.id !== current.id && !p.isStanding);
      if (!othersActive) return;
    }
    this.nextTurn();
  }

  /** Forfeiting concedes the whole match to the opponent. */
  public forfeit(playerId: string): GameState {
    const player = this.state.players.find(p => p.id === playerId);
    if (!player || this.state.gamePhase === 'gameEnd') return this.getState();
    this.log(player, 'forfeit');
    const winner = this.state.players.find(p => p.id !== playerId);
    if (winner) {
      winner.sets = Math.max(winner.sets, SETS_TO_WIN);
      this.state.winner = winner;
    }
    this.state.gamePhase = 'gameEnd';
    return this.getState();
  }

  public nextTurn(): GameState {
    if (this.state.players.every(p => p.isStanding)) {
      return this.endRound();
    }
    for (let i = 0; i < this.state.players.length; i++) {
      this.state.currentPlayerIndex = (this.state.currentPlayerIndex + 1) % this.state.players.length;
      if (!this.state.players[this.state.currentPlayerIndex].isStanding) break;
    }
    this.state.turnHasDrawn = false;
    this.state.turnUsedSideCard = false;
    return this.getState();
  }

  /**
   * Settle the round. `forcedWinnerId` is used for an instant win (full board of 9 cards).
   */
  private endRound(forcedWinnerId?: string): GameState {
    const roundResult: RoundResult = {
      roundNumber: this.state.round,
      winnerId: undefined,
      isDraw: false,
      isVoid: false,
      playerScores: {},
    };
    this.state.players.forEach(p => { roundResult.playerScores[p.id] = p.score; });

    let winner: Player | undefined;
    if (forcedWinnerId) {
      winner = this.state.players.find(p => p.id === forcedWinnerId);
    } else {
      const validPlayers = this.state.players.filter(p => p.score <= 20);
      if (validPlayers.length > 0) {
        const maxScore = Math.max(...validPlayers.map(p => p.score));
        const leaders = validPlayers.filter(p => p.score === maxScore);
        if (leaders.length === 1) {
          winner = leaders[0];
        } else {
          // Tie: a single tiebreaker holder wins it, otherwise the round is void
          const withTiebreaker = leaders.filter(p => p.tiebreaker);
          if (withTiebreaker.length === 1) winner = withTiebreaker[0];
          else roundResult.isDraw = true;
        }
      }
    }

    if (winner) {
      winner.sets++;
      roundResult.winnerId = winner.id;
      if (winner.id !== 'ai-player') soundEffects.playWin();
    } else {
      roundResult.isVoid = true;
    }
    this.state.roundResults.push(roundResult);

    // Initiative alternates every round (including void rounds) so neither player keeps the first-move advantage
    if (this.state.players.length > 0) {
      const idx = this.state.players.findIndex(p => p.id === this.state.startingPlayerId);
      const nextIdx = idx >= 0 ? (idx + 1) % this.state.players.length : 0;
      this.state.nextRoundStarterId = this.state.players[nextIdx]?.id;
    }

    const gameWinner = this.state.players.find(p => p.sets >= SETS_TO_WIN);
    if (gameWinner) {
      this.state.gamePhase = 'gameEnd';
      this.state.winner = gameWinner;
    } else {
      this.state.gamePhase = 'roundEnd';
    }
    this.state.turnHasDrawn = false;
    this.state.turnUsedSideCard = false;
    return this.getState();
  }

  public startNextRound(): GameState {
    if (this.state.gamePhase !== 'roundEnd') {
      return this.getState();
    }

    const lastResult = this.state.roundResults[this.state.roundResults.length - 1];
    this.state.players.forEach(p => {
      p.hand = [];
      p.score = 0;
      p.isStanding = false;
      p.tiebreaker = false;
    });
    // Void rounds are replayed under the same round number
    if (!lastResult?.isVoid) {
      this.state.round++;
    }

    this.state.startingPlayerId = this.state.nextRoundStarterId ?? this.state.startingPlayerId ?? this.state.players[0]?.id;
    this.state.nextRoundStarterId = undefined;
    const starterIdx = this.state.players.findIndex(p => p.id === this.state.startingPlayerId);
    this.state.currentPlayerIndex = starterIdx >= 0 ? starterIdx : 0;
    this.state.players.forEach(p => { p.isStartingPlayer = (p.id === this.state.startingPlayerId); });
    this.state.gamePhase = 'playing';
    this.state.cardsDealtThisRound = 0;
    this.state.aiLastAction = undefined;
    this.state.mainDeck = this.createMainDeck();
    this.state.turnHasDrawn = false;
    this.state.turnUsedSideCard = false;

    return this.getState();
  }

  /** Returns a deep copy so callers (React state, network sync) can never mutate the engine. */
  public getState(): GameState {
    return structuredClone(this.state);
  }

  public getCurrentPlayer(): Player | undefined {
    return this.state.players[this.state.currentPlayerIndex];
  }

  /**
   * TEST-ONLY helper (no effect in production builds): force the active player index and optionally the draw flag.
   * Rationale: getState() returns a shallow copy; mutating its top-level fields in tests does not affect internal state.
   * This avoids flaky tests that previously tried to set currentPlayerIndex / turnHasDrawn directly on the snapshot.
   */
  public _forceTurn(playerId: string, turnHasDrawn?: boolean): void {
    const idx = this.state.players.findIndex(p => p.id === playerId);
    if (idx >= 0) this.state.currentPlayerIndex = idx;
    if (typeof turnHasDrawn === 'boolean') this.state.turnHasDrawn = turnHasDrawn;
  }

  /** TEST-ONLY: direct access to the live internal state for arranging scenarios. */
  public _debugState(): GameState {
    return this.state;
  }
}

export const MAX_BOARD_CARDS = 9;
export const SETS_TO_WIN = 3;

/** Human-readable description of a side card play, e.g. "-3", "±1/2 as +2", "Flip 2&4". */
export function describeSideCardPlay(card: SideCard, modifier?: 'positive' | 'negative', magnitude?: number): string {
  const sign = modifier === 'negative' ? '-' : '+';
  switch (card.variant) {
    case 'positive': return `+${Math.abs(card.value)}`;
    case 'negative': return `-${Math.abs(card.value)}`;
    case 'dual': return `±${Math.abs(card.value)} as ${sign}${Math.abs(card.value)}`;
    case 'variable': return `±1/2 as ${sign}${magnitude === 2 ? 2 : 1}`;
    case 'tiebreaker': return `Tiebreaker as ${sign}1`;
    case 'double': return 'Double';
    case 'flip_2_4': return 'Flip 2&4';
    case 'flip_3_6': return 'Flip 3&6';
  }
}
