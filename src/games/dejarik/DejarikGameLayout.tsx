// Dejarik on this device: vs the AI, or two players taking turns on one screen.

import React, { useCallback, useEffect, useState } from 'react';
import { Button, makeStyles, tokens } from '@fluentui/react-components';
import { ArrowRight24Regular, Book20Regular, Group20Regular } from '@fluentui/react-icons';
import { OptionPills, RankPicker, SetupScreen, SetupSection } from '../../components/setup/SetupScreen';
import { rankFor, type Difficulty } from '../../components/setup/ranks';
import { useScreenActive } from '../../screenActive';
import type { Side } from './board';
import type { DejarikAction, DejarikState, PlayerSlot } from './engine';
import { DejarikGame } from './gameLogic';
import { DejarikMatch } from './DejarikMatch';

const AI_DELAY_MS = 750;
const AI_CHAIN_DELAY_MS = 650;

type Mode = 'ai' | 'local';
type FirstChoice = 'you' | 'them' | 'random';

const useStyles = makeStyles({
  setupCta: { minHeight: 'clamp(44px, calc(3 * var(--vw)), 80px)', paddingInline: 'clamp(20px, calc(1.8 * var(--vw)), 48px)', fontSize: tokens.fontSizeBase500 },
});

interface Props { onExit: () => void; onOpenRules: () => void; onOpenMultiplayer?: () => void }

const DejarikGameLayout: React.FC<Props> = ({ onExit, onOpenRules, onOpenMultiplayer }) => {
  const styles = useStyles();
  const screenActive = useScreenActive();
  const [game, setGame] = useState<DejarikGame | null>(null);
  const [view, setView] = useState<DejarikState | null>(null);
  const [mode, setMode] = useState<Mode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [first, setFirst] = useState<FirstChoice>('you');

  const refresh = useCallback((g: DejarikGame) => setView(g.getState()), []);

  const start = () => {
    const players: Record<Side, PlayerSlot> = mode === 'ai'
      ? { blue: { name: 'You', isAI: false }, red: { name: rankFor(difficulty).opponentName, isAI: true, difficulty } }
      : { blue: { name: 'Blue', isAI: false }, red: { name: 'Red', isAI: false } };
    const firstSide: Side = first === 'you' ? 'blue' : first === 'them' ? 'red' : Math.random() < 0.5 ? 'blue' : 'red';
    const g = new DejarikGame(players, firstSide);
    setGame(g);
    refresh(g);
  };

  // The AI plays its turn one visible step at a time
  useEffect(() => {
    if (!game || !view || !screenActive || !game.isAITurn()) return;
    const t = setTimeout(() => { game.processAIStep(); refresh(game); }, view.pending ? AI_CHAIN_DELAY_MS : AI_DELAY_MS);
    return () => clearTimeout(t);
  }, [game, view, refresh, screenActive]);

  const dispatch = useCallback((action: DejarikAction) => {
    if (!game) return;
    game.dispatch(action);
    refresh(game);
  }, [game, refresh]);

  if (!game || !view) {
    return (
      <SetupScreen
        eyebrow="Dejarik · holo-board"
        title="Activate the holo-board"
        lead="Four creatures a side on a round board: a Brute, a Predator, a Scout and a Guardian. On your turn, move one piece or attack with it. Attacks can chain. Take every opposing piece to win."
        accent="#7fd8ff"
        footer={(
          <>
            <Button appearance="primary" size="large" className={styles.setupCta} onClick={start} icon={<ArrowRight24Regular />} iconPosition="after">Start the board</Button>
            <Button size="large" appearance="subtle" className={styles.setupCta} icon={<Book20Regular />} onClick={onOpenRules}>How to play</Button>
            {onOpenMultiplayer && <Button size="large" appearance="subtle" className={styles.setupCta} icon={<Group20Regular />} onClick={onOpenMultiplayer}>Play online</Button>}
          </>
        )}
      >
        <SetupSection title="Opponent">
          <OptionPills label="Opponent" value={mode} onChange={setMode} options={[
            { value: 'ai', label: 'vs AI', hint: 'Play the computer' },
            { value: 'local', label: '2 players', hint: 'Take turns on this screen' },
          ]} />
        </SetupSection>
        {mode === 'ai' && (
          <SetupSection title="Opponent rank">
            <RankPicker value={difficulty} onChange={setDifficulty} />
          </SetupSection>
        )}
        <SetupSection title="Who goes first">
          <OptionPills label="Who goes first" value={first} onChange={setFirst} options={[
            { value: 'you', label: mode === 'ai' ? 'You' : 'Blue', hint: 'The sheet says the youngest player' },
            { value: 'them', label: mode === 'ai' ? 'Opponent' : 'Red' },
            { value: 'random', label: 'Random' },
          ]} />
        </SetupSection>
      </SetupScreen>
    );
  }

  return (
    <DejarikMatch
      view={view}
      mySides={mode === 'ai' ? ['blue'] : ['blue', 'red']}
      dispatch={dispatch}
      onExit={onExit}
      onOpenRules={onOpenRules}
      onPlayAgain={start}
      onChangeSettings={() => { setGame(null); setView(null); }}
    />
  );
};

export default DejarikGameLayout;
