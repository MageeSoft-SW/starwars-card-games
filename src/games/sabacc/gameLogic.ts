// Thin stateful wrapper around the pure Sabacc reducer, mirroring the PazaakGame API.

import { SabaccAI } from './aiLogic';
import { newSeed } from './deck';
import { applyAction, createInitialState, toPlayerView } from './engine';
import type { Difficulty, SabaccAction, SabaccConfig, SabaccState, SeatSetup } from './types';

export class SabaccGame {
  private state: SabaccState;
  private ais = new Map<string, SabaccAI>();

  constructor(seats: SeatSetup[], config: Partial<SabaccConfig> = {}, seed: number = newSeed()) {
    this.state = createInitialState(seats, seed, config);
    this.state.players.forEach(p => {
      if (p.isAI) this.ais.set(p.id, new SabaccAI(p.aiDifficulty ?? 'medium'));
    });
    this.state = applyAction(this.state, { type: 'START_HAND' });
  }

  /** Full state (engine only). UI should use getView() for the human seat. */
  getState(): SabaccState {
    return this.state;
  }

  getView(playerId: string): SabaccState {
    return toPlayerView(this.state, playerId);
  }

  dispatch(action: SabaccAction): SabaccState {
    this.state = applyAction(this.state, action);
    return this.state;
  }

  isAITurn(): boolean {
    const p = this.state.players[this.state.currentPlayerIndex];
    return (this.state.phase === 'trade' || this.state.phase === 'bet') && Boolean(p?.isAI) && p.status === 'active';
  }

  /** Hand a seat to the AI (e.g. an online player disconnected). The seat keeps its id, name and credits. */
  convertToAI(playerId: string, difficulty: Difficulty = 'medium'): SabaccState {
    const p = this.state.players.find(x => x.id === playerId);
    if (!p || p.isAI) return this.state;
    this.state = {
      ...this.state,
      players: this.state.players.map(x => (x.id === playerId ? { ...x, isAI: true, aiDifficulty: difficulty } : x)),
    };
    this.ais.set(playerId, new SabaccAI(difficulty));
    return this.state;
  }

  /** One AI step, decided from that AI's redacted view. */
  processAITurn(): SabaccState {
    if (!this.isAITurn()) return this.state;
    const p = this.state.players[this.state.currentPlayerIndex];
    const ai = this.ais.get(p.id)!;
    const action = ai.decide(toPlayerView(this.state, p.id), p.id);
    const next = applyAction(this.state, action);
    // Safety net: an illegal AI action must never stall the table
    this.state = next.error
      ? applyAction(this.state, this.state.phase === 'trade' ? { type: 'STAND', playerId: p.id } : { type: 'JUNK', playerId: p.id })
      : next;
    return this.state;
  }
}
