import React from 'react';
import { Body1, Button, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow, Text, Title1, Title3, makeStyles, tokens } from '@fluentui/react-components';
import { CREATURES, KINDS } from './board';
import { LAST_PIECE_TURNS, QUIET_LIMIT } from './core';
import { CreatureIcon } from './DejarikArt';

interface DejarikRulesProps {
  onBack: () => void;
  onPlay: () => void;
  /** Rendered inside the rules dialog: no page navigation buttons or page title */
  embedded?: boolean;
}

const useStyles = makeStyles({
  page: {
    maxWidth: '1100px',
    margin: '0 auto',
    padding: 'clamp(16px, calc(2 * var(--vw)), 48px)',
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
  },
  section: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS },
  list: { margin: 0, paddingLeft: '1.4em', display: 'flex', flexDirection: 'column', gap: '4px' },
  actions: { display: 'flex', gap: tokens.spacingHorizontalS, flexWrap: 'wrap' },
  name: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalS },
});

const DejarikRules: React.FC<DejarikRulesProps> = ({ onBack, onPlay, embedded = false }) => {
  const styles = useStyles();
  return (
    <div className={styles.page}>
      {!embedded && (
        <div className={styles.actions}>
          <Button onClick={onBack}>Home</Button>
          <Button appearance="primary" onClick={onPlay}>Play</Button>
        </div>
      )}
      {!embedded && <Title1>Dejarik rules</Title1>}
      <Body1>
        A two-player strategy game on a round holo-board. These rules follow the instruction sheet that comes with the
        Galaxy's Edge Dejarik board game. The sheet's creature chart was not available, so the moves and attacks below are our own.
      </Body1>

      <section className={styles.section}>
        <Title3>The board</Title3>
        <ul className={styles.list}>
          <li>Three circles. The middle and outer circles have 12 tiles each.</li>
          <li>The centre circle, split into four tiles, is the projector. Nothing can stand on it or move across it.</li>
          <li>Each side has 4 creatures on coloured bases: Blue starts on the outer tiles at the bottom and Red on the outer tiles at the top.</li>
          <li><strong>Orthogonal</strong> means the next tile round the same circle, or the tile straight across on the other circle. <strong>Diagonal</strong> means the other circle, one tile to either side.</li>
        </ul>
      </section>

      <section className={styles.section}>
        <Title3>Your turn</Title3>
        <ul className={styles.list}>
          <li>Pick one creature and either <strong>move</strong> it or <strong>attack</strong> with it. You must always act.</li>
          <li>Moves go through empty tiles only, and only one creature can stand on a tile.</li>
          <li>Ghhhk and Houjix move exactly 2 tiles, so they can step off their tile and straight back.</li>
          <li>An attack takes an enemy creature inside the attacker's attack zone. The attacker moves onto that tile.</li>
          <li><strong>Chain attacks:</strong> if another enemy is in the attacker's zone from its new tile, you may take it too, and keep going. You can also stop and end your turn.</li>
        </ul>
      </section>

      <section className={styles.section}>
        <Title3>Creature chart</Title3>
        <Table size="small" aria-label="Creature chart">
          <TableHeader>
            <TableRow>
              <TableHeaderCell>Creature</TableHeaderCell>
              <TableHeaderCell>Move</TableHeaderCell>
              <TableHeaderCell>Attack</TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {KINDS.map(kind => (
              <TableRow key={kind}>
                <TableCell><span className={styles.name}><CreatureIcon kind={kind} color="#5cc8ff" size="2em" /> {CREATURES[kind].name}</span></TableCell>
                <TableCell>{CREATURES[kind].move}</TableCell>
                <TableCell>{CREATURES[kind].attack}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Text size={200}>In the game, select a creature to see its moves in green and the enemies it can attack in red. "Show danger" hatches every tile the opponent can attack.</Text>
      </section>

      <section className={styles.section}>
        <Title3>Winning</Title3>
        <ul className={styles.list}>
          <li>Capture all of your opponent's creatures.</li>
          <li>If you are down to one creature and it fails to capture within {LAST_PIECE_TURNS} of your turns, you lose. Each capture resets the count.</li>
          <li>House rules for this app: if {QUIET_LIMIT} turns in a row pass with no capture, the game is a draw. A player with no legal move passes.</li>
        </ul>
      </section>
    </div>
  );
};

export default DejarikRules;
