// Difficulty presented as in-universe ranks. Shared by every game's vs-AI setup.

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface Rank {
  difficulty: Difficulty;
  title: string;
  tagline: string;
  description: string;
  /** 1–3 pips shown on the tile */
  pips: number;
  color: string;
  /** Name given to an AI opponent of this rank (original characters) */
  opponentName: string;
}

export const RANKS: Rank[] = [
  {
    difficulty: 'easy',
    title: 'Padawan',
    tagline: 'Still learning the table',
    description: 'Plays loose, misjudges risk and often holds side cards too long. A good opponent while you learn.',
    pips: 1,
    color: '#4fe39a',
    opponentName: 'Padawan Tal',
  },
  {
    difficulty: 'medium',
    title: 'Knight',
    tagline: 'A steady, seasoned player',
    description: 'Reads the odds well and plays side cards when they matter. Rarely makes a careless move.',
    pips: 2,
    color: '#5ab4ff',
    opponentName: 'Knight Varro',
  },
  {
    difficulty: 'hard',
    title: 'Master',
    tagline: 'Sees every move ahead',
    description: 'Calculates the odds of every option, saves side cards for the moment they win, and never plays without a reason.',
    pips: 3,
    color: '#ffcc47',
    opponentName: 'Master Okeda',
  },
];

export const rankFor = (d: Difficulty): Rank => RANKS.find(r => r.difficulty === d) ?? RANKS[1];
