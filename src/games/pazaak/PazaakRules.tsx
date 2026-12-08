import React from 'react';
import { Body1, Button, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow, Text, Title1, Title3, makeStyles, tokens } from '@fluentui/react-components';

interface PazaakRulesProps {
  onBack: () => void;
  onPlayAI: () => void;
  onPlayPvP: () => void;
  /** Rendered inside the rules dialog: no page navigation buttons or page title */
  embedded?: boolean;
}

// Same reading column and type scale as the Sabacc rules page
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
});

const SIDE_CARDS: Array<[string, string]> = [
  ['Plus (+1 to +6)', 'Adds its value to your total.'],
  ['Minus (−1 to −6)', 'Subtracts its value from your total.'],
  ['Dual (±1 to ±6)', 'Choose + or − when you play it. A deck may hold at most 2.'],
  ['Variable (±1/2)', 'Choose +1, −1, +2 or −2 when you play it.'],
  ['Flip 2&4 / Flip 3&6', 'Inverts the sign of every matching card on both boards.'],
  ['Double', 'Adds the value of your last main-deck card again.'],
  ['Tiebreaker (±1)', 'Counts as ±1, and wins the round if the totals end up tied.'],
];

const PazaakRules: React.FC<PazaakRulesProps> = ({ onBack, onPlayAI, onPlayPvP, embedded = false }) => {
  const styles = useStyles();
  return (
    <div className={styles.page}>
      {!embedded && (
        <div className={styles.actions}>
          <Button onClick={onBack}>Home</Button>
          <Button appearance="primary" onClick={onPlayAI}>Play vs AI</Button>
          <Button onClick={onPlayPvP}>Multiplayer</Button>
        </div>
      )}
      {!embedded && <Title1>Pazaak rules</Title1>}
      <Body1>Finish each round with a total closer to 20 than your opponent without going over. The first player to win 3 rounds wins the match.</Body1>

      <section className={styles.section}>
        <Title3>The cards</Title3>
        <Text>The shared main deck has 40 cards: four each of 1 to 10. Before the match you build a side deck of 10 cards; 4 of them are dealt to you at random and form your hand for the whole match. Each side card can be used once.</Text>
      </section>

      <section className={styles.section}>
        <Title3>Your turn</Title3>
        <ol className={styles.list}>
          <li><Text>Draw one card from the main deck onto your board.</Text></li>
          <li><Text>Optionally play one side card from your hand.</Text></li>
          <li><Text><b>Stand</b> to lock in your total, or <b>end your turn</b> to draw again next turn.</Text></li>
        </ol>
        <Text>Once your opponent stands, you keep taking turns until you stand or bust. The starting player alternates each round.</Text>
      </section>

      <section className={styles.section}>
        <Title3>Side cards</Title3>
        <Table size="small" aria-label="Side card types">
          <TableHeader>
            <TableRow>
              <TableHeaderCell>Card</TableHeaderCell>
              <TableHeaderCell>Effect</TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {SIDE_CARDS.map(([name, desc]) => (
              <TableRow key={name}>
                <TableCell><b>{name}</b></TableCell>
                <TableCell>{desc}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      <section className={styles.section}>
        <Title3>Standing and busting</Title3>
        <ol className={styles.list}>
          <li><Text>Hitting exactly 20 stands you automatically.</Text></li>
          <li><Text>Drawing over 20 is not yet a bust: you can still play a side card that turn to get back to 20 or under. If you are still over 20 when your turn ends, you bust and lose the round.</Text></li>
          <li><Text>Filling all 9 board spaces without going over 20 wins the round outright.</Text></li>
        </ol>
      </section>

      <section className={styles.section}>
        <Title3>Winning a round</Title3>
        <Text>When both players have stood, the higher total wins. A tie goes to the player who played a Tiebreaker; otherwise the round is void and replayed.</Text>
      </section>

      <section className={styles.section}>
        <Title3>Multiplayer</Title3>
        <Text>Your side-card hand is hidden from your opponent until you play a card. The turn structure is the same as against the AI.</Text>
      </section>
    </div>
  );
};

export default PazaakRules;
