import React, { useCallback, useEffect, useState } from 'react';
import { Button, Text, makeStyles, tokens } from '@fluentui/react-components';
import { ArrowRight24Regular, Book20Regular, Group20Regular } from '@fluentui/react-icons';
import { useScreenActive } from '../../screenActive';
import { SABACC_OPPONENTS } from '../../components/avatars/roster';
import { OptionPills, RankPicker, SetupScreen, SetupSection } from '../../components/setup/SetupScreen';
import { SabaccGame } from './gameLogic';
import { SabaccMatch } from './SabaccMatch';
import type { Difficulty, SabaccAction, SabaccState, SeatSetup } from './types';

const HUMAN_ID = 'player-0';
const AI_DELAY_MS = 900;

const useStyles = makeStyles({
  setupCta: {
    minHeight: 'clamp(44px, calc(3 * var(--vw)), 80px)',
    paddingInline: 'clamp(20px, calc(1.8 * var(--vw)), 48px)',
    fontSize: tokens.fontSizeBase500,
  },
});

interface SabaccGameLayoutProps {
  onExit: () => void;
  onOpenRules: () => void;
  onOpenMultiplayer?: () => void;
}

/** Sabacc against AI opponents on this device. */
const SabaccGameLayout: React.FC<SabaccGameLayoutProps> = ({ onExit, onOpenRules, onOpenMultiplayer }) => {
  const styles = useStyles();
  const [game, setGame] = useState<SabaccGame | null>(null);
  const [view, setView] = useState<SabaccState | null>(null);
  const [opponents, setOpponents] = useState(2);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [handsPerMatch, setHandsPerMatch] = useState<number | null>(10);
  const screenActive = useScreenActive();

  const refresh = useCallback((g: SabaccGame) => setView(g.getView(HUMAN_ID)), []);

  const startMatch = () => {
    const seats: SeatSetup[] = [
      { name: 'You', isAI: false },
      ...Array.from({ length: opponents }, (_, i) => ({ name: SABACC_OPPONENTS[i].name, isAI: true, aiDifficulty: difficulty })),
    ];
    const g = new SabaccGame(seats, { handsPerMatch });
    setGame(g);
    refresh(g);
  };

  // Run AI seats on a short delay so their moves are visible
  useEffect(() => {
    if (!game || !view || !screenActive || !game.isAITurn()) return;
    const t = setTimeout(() => {
      game.processAITurn();
      refresh(game);
    }, AI_DELAY_MS);
    return () => clearTimeout(t);
  }, [game, view, refresh, screenActive]);

  const dispatch = useCallback((action: SabaccAction) => {
    if (!game) return;
    game.dispatch(action);
    refresh(game);
  }, [game, refresh]);

  // ---------- setup ----------
  if (!game || !view) {
    return (
      <SetupScreen
        eyebrow="Corellian Spike Sabacc · vs AI"
        title="Take a seat at the table"
        lead="Get your hand total as close to zero as you can. Three rounds of trading, betting and a spike-dice roll, then the showdown. A total of exactly zero is a Sabacc and also wins the Sabacc pot."
        accent="#ffcc47"
        footer={(
          <>
            <Button appearance="primary" size="large" className={styles.setupCta} onClick={startMatch} icon={<ArrowRight24Regular />} iconPosition="after">
              Deal me in
            </Button>
            <Button size="large" appearance="subtle" className={styles.setupCta} icon={<Book20Regular />} onClick={onOpenRules}>How to play</Button>
            {onOpenMultiplayer && <Button size="large" appearance="subtle" className={styles.setupCta} icon={<Group20Regular />} onClick={onOpenMultiplayer}>Play online</Button>}
          </>
        )}
      >
        <SetupSection title="Opponent rank">
          <RankPicker value={difficulty} onChange={setDifficulty} />
        </SetupSection>
        <SetupSection title="Players at the table">
          <OptionPills
            label="Number of AI opponents"
            value={opponents}
            onChange={setOpponents}
            options={[1, 2, 3, 4, 5].map(n => ({ value: n, label: `${n + 1}`, hint: n === 1 ? 'Heads-up' : `You + ${n}` }))}
          />
        </SetupSection>
        <SetupSection title="Match length">
          <OptionPills
            label="Match length"
            value={handsPerMatch}
            onChange={setHandsPerMatch}
            options={[
              { value: 5, label: '5', hint: 'hands' },
              { value: 10, label: '10', hint: 'hands' },
              { value: null, label: 'All in', hint: 'Until one player has every credit' },
            ]}
          />
        </SetupSection>
        <Text size={300}>Everyone starts with 500 credits. Ante 10: each hand you pay 20 into the hand pot and 10 into the Sabacc pot.</Text>
      </SetupScreen>
    );
  }


  return (
    <SabaccMatch
      view={view}
      myId={HUMAN_ID}
      dispatch={dispatch}
      onExit={onExit}
      onOpenRules={onOpenRules}
      canControlMatch
      onPlayAgain={startMatch}
      onChangeSettings={() => { setGame(null); setView(null); }}
    />
  );
};

export default SabaccGameLayout;
