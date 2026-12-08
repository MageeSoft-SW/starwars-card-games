import React from 'react';
import { Body1, Button, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow, Text, Title1, Title3, makeStyles, tokens } from '@fluentui/react-components';
import { TEAM, TYPES, TYPE_INFO } from './board';
import { LAST_PIECE_TURNS, QUIET_LIMIT } from './core';
import { CreatureIcon, TEAM_COLOR } from './DejarikArt';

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
  name: { display: 'flex', alignItems: 'center', gap: '6px' },
  creatures: { display: 'flex', flexDirection: 'column', gap: '4px' },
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
        A two-player strategy game on a round holo-board, played with the Galaxy's Edge rules (June 2019). Take every one of your opponent's pieces to win.
      </Body1>

      <section className={styles.section}>
        <Title3>The board</Title3>
        <ul className={styles.list}>
          <li>25 spaces in three rings called <strong>Orbits</strong>: the Outer Orbit (12 spaces), the Middle Orbit (12) and the centre space, called <strong>The Dejarik</strong>. No piece may ever move into The Dejarik.</li>
          <li>12 <strong>Rays</strong> run straight across the board. Moving "in Ray" goes in or out along one; moving "in Orbit" goes round a ring.</li>
          <li><strong>Orthogonal</strong>: one space in Orbit or in Ray. <strong>Diagonal</strong>: the other Orbit, one Ray to either side.</li>
          <li>Each player has 4 pieces: Blue starts on the Outer Orbit at the bottom, Red at the top. The youngest player goes first; the app lets you choose.</li>
        </ul>
      </section>

      <section className={styles.section}>
        <Title3>Your turn</Title3>
        <ul className={styles.list}>
          <li>Make one action with one piece: <strong>Move</strong> or <strong>Attack</strong>. You must act.</li>
          <li>A move must use the piece's full Movement, and never ends on an occupied space.</li>
          <li>An attack takes an opposing piece in the attacker's Attack Range: the attacker moves onto its space.</li>
          <li><strong>Chain attacks:</strong> after an attack, if another opposing piece is in the same attacker's range, it may attack again for free, as many times as that holds. You may also stop.</li>
          <li>The <strong>Scout</strong> can attack before or after moving in the same turn, but only attacks once.</li>
        </ul>
      </section>

      <section className={styles.section}>
        <Title3>Ability chart</Title3>
        <Table size="small" aria-label="Ability chart">
          <TableHeader>
            <TableRow>
              <TableHeaderCell>Type</TableHeaderCell>
              <TableHeaderCell>Teams</TableHeaderCell>
              <TableHeaderCell>Movement</TableHeaderCell>
              <TableHeaderCell>Attack range</TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {TYPES.map(type => (
              <TableRow key={type}>
                <TableCell><strong>{TYPE_INFO[type].name}</strong></TableCell>
                <TableCell>
                  <span className={styles.creatures}>
                    {(['blue', 'red'] as const).map(side => (
                      <span key={side} className={styles.name}><CreatureIcon kind={TEAM[side][type].id} color={TEAM_COLOR[side]} size="1.8em" /> {TEAM[side][type].name}</span>
                    ))}
                  </span>
                </TableCell>
                <TableCell>{TYPE_INFO[type].move}</TableCell>
                <TableCell>{TYPE_INFO[type].attack}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Text size={200}>In the game, select a piece to see its moves in green and the pieces it can attack in red. "Show danger" hatches every space the opponent could attack.</Text>
      </section>

      <section className={styles.section}>
        <Title3>Winning</Title3>
        <ul className={styles.list}>
          <li>Take all of your opponent's pieces.</li>
          <li><strong>Sudden death:</strong> if you have only one piece left and fail to take an opposing piece within {LAST_PIECE_TURNS} turns, you lose. Each piece you take resets the count.</li>
          <li>App house rules: {QUIET_LIMIT} turns in a row with no piece taken is a draw, and a player with no legal action passes.</li>
        </ul>
      </section>
    </div>
  );
};

export default DejarikRules;
