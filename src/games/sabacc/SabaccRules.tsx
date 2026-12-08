import React from 'react';
import { Body1, Button, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow, Text, Title1, Title3, makeStyles, tokens } from '@fluentui/react-components';

interface SabaccRulesProps {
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
});

const LADDER: Array<[string, string]> = [
  ['Pure Sabacc', 'Both sylops (0 0)'],
  ['Full Sabacc', '+10 +10 −10 −10 and a sylop'],
  ['Fleet', 'Four of a kind (two +, two −) and a sylop'],
  ['Yee-Haa', 'A pair (+X −X) and a sylop'],
  ['Rhylet', 'Three of a kind of one sign and a pair of the other sign'],
  ['Squadron', 'Four of a kind (two +, two −), no sylop'],
  ['Gee Whiz', '+1 +2 +3 +4 −10 (or all signs reversed)'],
  ['Straight Khyron', 'Four cards with consecutive values, e.g. +1 −2 −3 +4'],
  ['Banthas Wild', 'Three of a kind plus cards that bring the total to zero'],
  ['Rule of Two', 'Two different pairs plus cards that bring the total to zero'],
  ['Sabacc', 'Any other hand totalling zero'],
];

const SabaccRules: React.FC<SabaccRulesProps> = ({ onBack, onPlay, embedded = false }) => {
  const styles = useStyles();
  return (
    <div className={styles.page}>
      {!embedded && (
        <div className={styles.actions}>
          <Button onClick={onBack}>Home</Button>
          <Button appearance="primary" onClick={onPlay}>Play vs AI</Button>
        </div>
      )}
      {!embedded && <Title1>Corellian Spike Sabacc rules</Title1>}
      <Body1>
        Finish with the hand closest to zero. There is no single official rule set; this game follows the Outer Rim Sabacc League's
        structure with the hand ranking printed with the Galaxy's Edge deck.
      </Body1>

      <section className={styles.section}>
        <Title3>The deck</Title3>
        <Text>62 cards: three suits (circle, triangle, square), each with +1 to +10 and −1 to −10, plus two sylops worth 0. Suits never affect scoring.</Text>
      </section>

      <section className={styles.section}>
        <Title3>A hand</Title3>
        <ol className={styles.list}>
          <li><Text>Everyone antes 20 credits into the hand pot and 10 into the Sabacc pot, then gets 2 cards. One card is turned face up to start the discard pile.</Text></li>
          <li><Text><b>Trade</b>: each player takes one action: gain the top deck card (−10), buy the top discard (−20), swap a card with the deck or the discard (free), stand, or junk.</Text></li>
          <li><Text><b>Bet</b>: check, bet/raise (up to the pot, max 3 raises per round), call, or junk. Junking folds your hand and costs a 10-credit penalty.</Text></li>
          <li><Text><b>Spike</b>: the dealer rolls two spike dice. On doubles, a <b>Sabacc Shift</b> happens: every player discards their hand and draws the same number of new cards.</Text></li>
          <li><Text>After three rounds, hands are revealed. The best hand wins the hand pot. If the winning hand totals exactly zero, it also wins the Sabacc pot; otherwise the Sabacc pot carries over.</Text></li>
        </ol>
        <Text>If everyone else junks, the last player wins the hand pot without a showdown. Hands hold at most 5 cards.</Text>
      </section>

      <section className={styles.section}>
        <Title3>Winning hands (best first)</Title3>
        <Table size="small" aria-label="Sabacc hand ranking">
          <TableHeader>
            <TableRow>
              <TableHeaderCell>#</TableHeaderCell>
              <TableHeaderCell>Hand</TableHeaderCell>
              <TableHeaderCell>Cards (total must be 0)</TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {LADDER.map(([name, desc], i) => (
              <TableRow key={name}>
                <TableCell>{i + 1}</TableCell>
                <TableCell><b>{name}</b></TableCell>
                <TableCell>{desc}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Text>Any zero hand beats any non-zero hand. Within the same named hand, lower card values win (e.g. a Fleet of 3s beats a Fleet of 7s).</Text>
      </section>

      <section className={styles.section}>
        <Title3>Non-zero hands and ties (Nulrhek)</Title3>
        <ol className={styles.list}>
          <li><Text>Closest to zero wins.</Text></li>
          <li><Text>At equal distance, a positive total beats a negative one (+2 beats −2).</Text></li>
          <li><Text>Then more cards, then a higher sum of positive cards, then the highest single positive card.</Text></li>
          <li><Text>Still tied: each tied player draws one blind card; the card nearest zero wins.</Text></li>
        </ol>
      </section>

      <section className={styles.section}>
        <Title3>The match</Title3>
        <Text>Everyone starts with 500 credits. A player who can no longer cover the ante is out. The match ends after the chosen number of hands (richest player wins) or when one player holds all the credits.</Text>
      </section>
    </div>
  );
};

export default SabaccRules;
