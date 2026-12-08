import React, { useMemo, useState } from 'react';
import {
  Button,
  FluentProvider,
  ProgressBar,
  Text,
  Title2,
  Tooltip,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import { tableTheme } from '../../theme/appTheme';
import { ArrowShuffle20Regular, Delete20Regular, Checkmark20Filled } from '@fluentui/react-icons';
import PazaakCardComponent from '../../components/PazaakCard';
import { describeCardForA11y } from '../../components/pazaakCardText';
import { FLUID_TYPE, TableSurface } from '../../components/svg';
import type { SideCard } from './types';
import { sfx } from '../../audio/sfx';

interface SideDeckSelectionProps {
  playerName: string;
  sideCards: SideCard[];
  onSelectionComplete: (selectedCardIds: string[]) => void;
}

const DECK_SIZE = 10;
const MAX_DUAL_CARDS = 2;

/** Card widths scale with the viewport so the builder reads well from laptops to 4K. */
const COLLECTION_CARD_W = 'clamp(64px, calc(5.4 * var(--vw)), 150px)';
const DECK_CARD_W = 'clamp(56px, calc(6.2 * var(--vw)), 170px)';

const useStyles = makeStyles({
  root: {
    ...FLUID_TYPE,
    position: 'relative',
    height: '100%',
    width: '100%',
    backgroundColor: '#05090f',
    color: tokens.colorNeutralForeground1,
    overflow: 'hidden',
  },
  layout: {
    position: 'relative',
    zIndex: 1,
    height: '100%',
    display: 'grid',
    gridTemplateRows: 'auto 1fr auto',
    maxWidth: '2400px',
    margin: '0 auto',
    boxSizing: 'border-box',
    padding: 'clamp(12px, calc(1.4 * var(--vw)), 32px)',
    gap: 'clamp(10px, calc(1.2 * var(--vw)), 28px)',
  },
  header: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: tokens.spacingHorizontalL,
    flexWrap: 'wrap',
  },
  title: {
    fontSize: 'clamp(22px, calc(1.8 * var(--vw)), 44px)',
    lineHeight: 1.15,
  },
  subtitle: {
    display: 'block',
    marginTop: tokens.spacingVerticalXS,
    color: tokens.colorNeutralForeground2,
    fontSize: 'clamp(13px, calc(0.85 * var(--vw)), 20px)',
    maxWidth: '70ch',
  },
  collection: {
    minHeight: 0,
    overflowY: 'auto',
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 640px), 1fr))',
    alignContent: 'start',
    gap: 'clamp(10px, calc(1 * var(--vw)), 24px)',
    paddingRight: tokens.spacingHorizontalXS,
  },
  group: {
    backgroundColor: 'rgba(12, 22, 36, 0.62)',
    backdropFilter: 'blur(6px)',
    border: '1px solid rgba(127, 216, 255, 0.18)',
    borderRadius: tokens.borderRadiusXLarge,
    padding: 'clamp(10px, calc(1 * var(--vw)), 24px)',
    display: 'flex',
    flexDirection: 'column',
    gap: 'clamp(8px, calc(0.8 * var(--vw)), 18px)',
  },
  groupHeader: {
    display: 'flex',
    alignItems: 'baseline',
    gap: tokens.spacingHorizontalM,
    flexWrap: 'wrap',
  },
  groupTitle: {
    fontSize: 'clamp(15px, calc(1 * var(--vw)), 24px)',
    fontWeight: tokens.fontWeightSemibold,
  },
  groupHint: {
    color: tokens.colorNeutralForeground3,
    fontSize: 'clamp(12px, calc(0.75 * var(--vw)), 18px)',
  },
  accent: {
    width: '10px',
    height: '10px',
    borderRadius: '50%',
    alignSelf: 'center',
    flexShrink: 0,
  },
  tiles: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 'clamp(8px, calc(0.9 * var(--vw)), 22px)',
  },
  tile: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '6px',
  },
  copies: {
    display: 'flex',
    gap: '4px',
  },
  copyPip: {
    width: 'clamp(8px, calc(0.5 * var(--vw)), 14px)',
    height: 'clamp(8px, calc(0.5 * var(--vw)), 14px)',
    borderRadius: '50%',
    border: '1px solid rgba(207, 232, 255, 0.6)',
  },
  copyPipUsed: {
    backgroundColor: '#ffcc47',
    border: '1px solid #ffcc47',
    boxShadow: '0 0 6px rgba(255, 204, 71, 0.7)',
  },
  dock: {
    backgroundColor: 'rgba(8, 15, 26, 0.85)',
    backdropFilter: 'blur(8px)',
    border: '1px solid rgba(127, 216, 255, 0.3)',
    borderRadius: tokens.borderRadiusXLarge,
    padding: 'clamp(10px, calc(1 * var(--vw)), 24px)',
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    alignItems: 'center',
    gap: 'clamp(12px, calc(1.4 * var(--vw)), 32px)',
    '@media (max-width: 900px)': {
      gridTemplateColumns: '1fr',
    },
  },
  dockSlots: {
    display: 'flex',
    gap: 'clamp(6px, calc(0.7 * var(--vw)), 16px)',
    overflowX: 'auto',
    paddingBottom: '4px',
    paddingTop: '8px',
  },
  emptySlot: {
    width: DECK_CARD_W,
    aspectRatio: '5 / 7',
    flexShrink: 0,
    borderRadius: '9% / 6.5%',
    border: '2px dashed rgba(127, 164, 200, 0.45)',
    backgroundColor: 'rgba(11, 20, 34, 0.55)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'rgba(127, 164, 200, 0.55)',
    fontFamily: '"Orbitron", system-ui, sans-serif',
    fontWeight: 700,
    fontSize: 'clamp(14px, calc(1.2 * var(--vw)), 30px)',
  },
  dockSide: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    minWidth: 'clamp(220px, calc(16 * var(--vw)), 380px)',
  },
  count: {
    fontFamily: '"Orbitron", system-ui, sans-serif',
    fontSize: 'clamp(22px, calc(1.8 * var(--vw)), 44px)',
    fontWeight: 800,
    lineHeight: 1,
  },
  dockButtons: {
    display: 'flex',
    gap: tokens.spacingHorizontalS,
    flexWrap: 'wrap',
  },
  confirm: {
    minHeight: 'clamp(40px, calc(2.6 * var(--vw)), 60px)',
    fontSize: 'clamp(15px, calc(0.95 * var(--vw)), 22px)',
  },
});

type GroupKey = 'positive' | 'negative' | 'dual' | 'gold';

const GROUPS: Array<{ key: GroupKey; title: string; hint: string; color: string }> = [
  { key: 'positive', title: 'Plus', hint: 'Add to your total', color: '#5ab4ff' },
  { key: 'negative', title: 'Minus', hint: 'Pull back from a bust', color: '#ff6262' },
  { key: 'dual', title: 'Dual ±', hint: `Choose + or − when played · max ${MAX_DUAL_CARDS} in deck`, color: '#b98cff' },
  { key: 'gold', title: 'Gold specials', hint: 'Flip, Double, Tiebreaker and ±1/2', color: '#ffcc47' },
];

interface CardGroup {
  key: string;
  sample: SideCard;
  cards: SideCard[];
  selected: SideCard[];
}

const groupKeyOf = (variant: SideCard['variant']): GroupKey =>
  variant === 'positive' || variant === 'negative' || variant === 'dual' ? variant : 'gold';

/** A balanced starter deck: a few minus cards for safety, plus cards to close gaps, duals and a gold card. */
function quickPick(sideCards: SideCard[]): string[] {
  const want: Array<[SideCard['variant'], number]> = [
    ['negative', 3], ['negative', 4], ['negative', 5], ['positive', 2], ['positive', 3], ['positive', 4],
    ['dual', 1], ['dual', 2], ['tiebreaker', 1], ['variable', 1],
  ];
  const picked: string[] = [];
  for (const [variant, value] of want) {
    const card = sideCards.find(c => c.variant === variant && Math.abs(c.value) === value && !picked.includes(c.id));
    if (card) picked.push(card.id);
  }
  // Fill any gaps (e.g. a custom collection) with remaining non-dual cards
  for (const c of sideCards) {
    if (picked.length >= DECK_SIZE) break;
    if (!picked.includes(c.id) && c.variant !== 'dual') picked.push(c.id);
  }
  return picked.slice(0, DECK_SIZE);
}

const SideDeckSelection: React.FC<SideDeckSelectionProps> = ({ playerName, sideCards, onSelectionComplete }) => {
  const styles = useStyles();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const byId = useMemo(() => new Map(sideCards.map(c => [c.id, c])), [sideCards]);
  const selected = selectedIds.map(id => byId.get(id)!).filter(Boolean);
  const dualCount = selected.filter(c => c.variant === 'dual').length;
  const full = selected.length >= DECK_SIZE;

  const groups = useMemo(() => {
    const map = new Map<string, CardGroup>();
    for (const c of sideCards) {
      const key = `${c.variant}:${Math.abs(c.value)}`;
      if (!map.has(key)) map.set(key, { key, sample: c, cards: [], selected: [] });
      const g = map.get(key)!;
      g.cards.push(c);
      if (selectedIds.includes(c.id)) g.selected.push(c);
    }
    const byGroup: Record<GroupKey, CardGroup[]> = { positive: [], negative: [], dual: [], gold: [] };
    map.forEach(g => byGroup[groupKeyOf(g.sample.variant)].push(g));
    return byGroup;
  }, [sideCards, selectedIds]);

  const blockedReason = (g: CardGroup): string | null => {
    if (full) return 'Your deck is full: remove a card first';
    if (g.selected.length >= g.cards.length) return 'No copies left';
    if (g.sample.variant === 'dual' && dualCount >= MAX_DUAL_CARDS) return `Deck already has ${MAX_DUAL_CARDS} dual cards`;
    return null;
  };

  const add = (g: CardGroup) => {
    if (blockedReason(g)) return;
    const card = g.cards.find(c => !selectedIds.includes(c.id));
    if (card) setSelectedIds(prev => [...prev, card.id]);
  };
  const removeAt = (index: number) => setSelectedIds(prev => prev.filter((_, i) => i !== index));

  const confirm = () => {
    if (selectedIds.length !== DECK_SIZE) return;
    sfx.shuffle();
    onSelectionComplete(selectedIds);
  };

  // Deck sorted for display: grouped by type then value, but removal uses the original index
  const deckOrder = selected
    .map((card, index) => ({ card, index }))
    .sort((a, b) => {
      const order = ['positive', 'negative', 'dual', 'flip_2_4', 'flip_3_6', 'double', 'tiebreaker', 'variable'];
      return order.indexOf(a.card.variant) - order.indexOf(b.card.variant) || Math.abs(a.card.value) - Math.abs(b.card.value);
    });

  return (
    // Layout styles live on the inner div: FluentProvider copies its className onto portals (tooltips)
    <FluentProvider theme={tableTheme} style={{ height: '100%', width: '100%', backgroundColor: 'transparent' }}>
      <div className={styles.root}>
      <TableSurface />
      <div className={styles.layout}>
        <header className={styles.header}>
          <div>
            <Title2 className={styles.title}>Build your side deck</Title2>
            <Text className={styles.subtitle}>
              {playerName}, pick {DECK_SIZE} cards. Click a card to add a copy; click a card in your deck to take it out.
              When the match starts, 4 of your {DECK_SIZE} are dealt at random and last the whole match.
            </Text>
          </div>
        </header>

        <main className={styles.collection} aria-label="Card collection">
          {GROUPS.map(group => (
            <section key={group.key} className={styles.group} aria-label={group.title}>
              <div className={styles.groupHeader}>
                <span className={styles.accent} style={{ backgroundColor: group.color, boxShadow: `0 0 8px ${group.color}` }} />
                <Text className={styles.groupTitle}>{group.title}</Text>
                <Text className={styles.groupHint}>{group.hint}</Text>
              </div>
              <div className={styles.tiles}>
                {groups[group.key].map(g => {
                  const reason = blockedReason(g);
                  const label = describeCardForA11y(g.sample.variant, g.sample.value, false);
                  return (
                    <div key={g.key} className={styles.tile}>
                      <Tooltip content={reason ? `${label}. ${reason}` : `${label}. Click to add.`} relationship="description" withArrow>
                        <PazaakCardComponent
                          value={g.sample.value}
                          isMainDeck={false}
                          variant={g.sample.variant}
                          width={COLLECTION_CARD_W}
                          onClick={() => add(g)}
                          disabled={Boolean(reason)}
                        />
                      </Tooltip>
                      <div className={styles.copies} aria-label={`${g.selected.length} of ${g.cards.length} copies in deck`}>
                        {g.cards.map((c, i) => (
                          <span key={c.id} className={`${styles.copyPip} ${i < g.selected.length ? styles.copyPipUsed : ''}`} />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </main>

        <footer className={styles.dock} aria-label="Your side deck">
          <div className={styles.dockSlots}>
            {deckOrder.map(({ card, index }) => (
              <Tooltip key={card.id} content="Click to remove from deck" relationship="description" withArrow>
                <PazaakCardComponent
                  value={card.value}
                  isMainDeck={false}
                  variant={card.variant}
                  width={DECK_CARD_W}
                  onClick={() => removeAt(index)}
                />
              </Tooltip>
            ))}
            {Array.from({ length: DECK_SIZE - selected.length }, (_, i) => (
              <div key={`empty-${i}`} className={styles.emptySlot} aria-hidden="true">{selected.length + i + 1}</div>
            ))}
          </div>
          <div className={styles.dockSide}>
            <Text className={styles.count}>{selected.length} / {DECK_SIZE}</Text>
            <ProgressBar value={selected.length / DECK_SIZE} thickness="large" color={full ? 'success' : 'brand'} />
            <div className={styles.dockButtons}>
              <Button icon={<ArrowShuffle20Regular />} onClick={() => setSelectedIds(quickPick(sideCards))}>Quick pick</Button>
              <Button icon={<Delete20Regular />} onClick={() => setSelectedIds([])} disabled={selected.length === 0}>Clear</Button>
            </div>
            <Button
              appearance="primary"
              size="large"
              className={styles.confirm}
              icon={<Checkmark20Filled />}
              onClick={confirm}
              disabled={!full}
            >
              {full ? 'Confirm deck & play' : `Pick ${DECK_SIZE - selected.length} more`}
            </Button>
          </div>
        </footer>
      </div>
      </div>
    </FluentProvider>
  );
};

export default SideDeckSelection;
