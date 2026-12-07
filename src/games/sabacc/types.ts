// Corellian Spike Sabacc types. Rules: docs/sabacc/corellian-spike-rules.md

export type Suit = 'circle' | 'triangle' | 'square';

export interface SabaccCard {
  id: string;
  /** -10..10; 0 is a sylop */
  value: number;
  /** null for sylops */
  suit: Suit | null;
}

export type DieFace = 'spike' | 'circle' | 'triangle' | 'square' | 'sylop' | 'star';
export const DIE_FACES: DieFace[] = ['spike', 'circle', 'triangle', 'square', 'sylop', 'star'];

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface SabaccConfig {
  /** Base ante A: the hand pot receives 2A and the Sabacc pot A from every player */
  ante: number;
  startingCredits: number;
  maxRaisesPerPhase: number;
  /** 'pot' caps each raise at the hand pot */
  raiseCap: 'pot' | 'none';
  shift: 'doubles-redraw' | 'off';
  sameClassTiebreak: 'lower' | 'higher';
  /** Only a total of exactly zero without a pair still counts as "Sabacc" when true */
  plainZeroIsSabacc: boolean;
  /** null = play until one player holds every credit */
  handsPerMatch: number | null;
}

export const DEFAULT_CONFIG: SabaccConfig = {
  ante: 10,
  startingCredits: 500,
  maxRaisesPerPhase: 3,
  raiseCap: 'pot',
  shift: 'doubles-redraw',
  sameClassTiebreak: 'lower',
  plainZeroIsSabacc: true,
  handsPerMatch: 10,
};

export type PlayerStatus = 'active' | 'junked' | 'out';

export interface SabaccPlayer {
  id: string;
  name: string;
  isAI: boolean;
  aiDifficulty?: Difficulty;
  hand: SabaccCard[];
  /** Number of cards in hand; always set (hand may be hidden in a player view) */
  handCount: number;
  credits: number;
  status: PlayerStatus;
  committedThisPhase: number;
  hasActedThisPhase: boolean;
  lastAction?: string;
}

export type Phase = 'setup' | 'trade' | 'bet' | 'handEnd' | 'matchEnd';

export interface HandEvaluation {
  total: number;
  /** 1 = Pure Sabacc … 11 = Sabacc; 99 = Nulrhek (not zero) */
  classRank: number;
  name: string;
  /** Same-class tiebreak values (already oriented so bigger is better) */
  classKey: number[];
  /** [-|total|, positive?, cardCount, positiveSum, maxPositive] */
  tiebreak: number[];
}

export interface ShowdownEntry {
  playerId: string;
  hand: SabaccCard[];
  evaluation: HandEvaluation;
}

export interface ShowdownResult {
  entries: ShowdownEntry[];
  winnerId: string;
  /** Explanation of why the winner won (e.g. "Tiebreak: more cards") */
  reason: string;
  handPotWon: number;
  sabaccPotWon: number;
  blindDraws?: Array<{ playerId: string; card: SabaccCard }>;
  /** True when everyone else junked and no cards were shown */
  uncontested: boolean;
}

export interface ActionLogEntry {
  ts: number;
  playerId: string;
  playerName: string;
  action: string;
  detail?: string;
}

export interface SabaccState {
  config: SabaccConfig;
  rngState: number;
  players: SabaccPlayer[];
  dealerIndex: number;
  currentPlayerIndex: number;
  phase: Phase;
  round: 1 | 2 | 3;
  handNumber: number;
  drawPile: SabaccCard[];
  /** Number of cards in the draw pile (drawPile may be hidden in a player view) */
  drawCount: number;
  /** Top of the discard pile is the last element */
  discardPile: SabaccCard[];
  handPot: number;
  sabaccPot: number;
  currentBet: number;
  raisesThisPhase: number;
  lastDice?: [DieFace, DieFace];
  lastShift?: boolean;
  /** Increments on every spike roll so the UI can animate it */
  rollCount: number;
  showdown?: ShowdownResult;
  matchWinnerId?: string;
  actionHistory: ActionLogEntry[];
  error?: string;
}

export type SabaccAction =
  | { type: 'START_HAND' }
  | { type: 'GAIN'; playerId: string }
  | { type: 'BUY_DISCARD'; playerId: string }
  | { type: 'SWAP_DECK'; playerId: string; discardCardId: string }
  | { type: 'SWAP_DISCARD'; playerId: string; discardCardId: string }
  | { type: 'STAND'; playerId: string }
  | { type: 'CHECK'; playerId: string }
  | { type: 'CALL'; playerId: string }
  | { type: 'RAISE'; playerId: string; amount: number }
  | { type: 'JUNK'; playerId: string }
  | { type: 'NEXT_HAND' };

export interface SeatSetup {
  name: string;
  isAI: boolean;
  aiDifficulty?: Difficulty;
}
