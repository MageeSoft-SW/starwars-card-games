import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  FluentProvider,
  Slider,
  Text,
  Title2,
  Title3,
  Tooltip,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import { tableTheme } from '../../theme/appTheme';
import { Book20Regular, Home20Regular } from '@fluentui/react-icons';
import {
  CardBack,
  ChipStack,
  DeckStack,
  FLUID_TYPE,
  GameCard,
  SabaccCardFace,
  SpikeDie,
  TableSurface,
} from '../../components/svg';
import { SabaccGame } from './gameLogic';
import { GameLog, type LogEntry, type LogTone } from '../../components/GameLog';
import ResultBanner from '../../components/ResultBanner';
import {
  BustIcon, CheckIcon, ChipsIcon, DealIcon, DiceIcon, DotIcon, GainIcon, JunkIcon, RaiseIcon,
  ShiftIcon, ShuffleIcon, StandIcon, SwapIcon, ThinkingIcon, VictoryIcon,
} from '../../components/icons/GameIcons';
import { sfx } from '../../audio/sfx';
import { useNewEntries } from '../../audio/useNewEntries';
import { legalActions } from './engine';
import { evaluateHand } from './handEvaluator';
import { describeCard } from './deck';
import type { Difficulty, SabaccAction, SabaccCard, SabaccPlayer, SabaccState, SeatSetup } from './types';

const HUMAN_ID = 'player-0';
const HAND_CARD_W = 'clamp(64px, min(7vw, 15vh), 190px)';
const PILE_CARD_W = 'clamp(54px, min(5.4vw, 12vh), 150px)';
const SEAT_CARD_W = 'clamp(26px, min(2.4vw, 5vh), 64px)';
const SHOWDOWN_CARD_W = 'clamp(40px, 3.4vw, 96px)';
const AI_NAMES = ['Lando-bot K7', 'Vexa Toll', 'Grakkus Mor', 'Ilo Venn', 'Durga-9'];
const AI_DELAY_MS = 900;
/** Chip stacks are drawn in px; scale them with the viewport width at mount. */
const chipSize = () => (typeof window === 'undefined' ? 44 : Math.round(Math.min(110, Math.max(36, window.innerWidth * 0.03))));

type LogItem = SabaccState['actionHistory'][number];

/** Icon, tone and sound for each table-log action. */
function logStyle(e: LogItem): { icon: React.ReactNode; tone: LogTone; sound?: () => void } {
  switch (e.action) {
    case 'Gains': return { icon: <GainIcon />, tone: 'brand', sound: () => sfx.cardDraw() };
    case 'Buys': return { icon: <GainIcon />, tone: 'gold', sound: () => { sfx.cardPlace(); sfx.chips(1); } };
    case 'Swaps': return { icon: <SwapIcon />, tone: 'brand', sound: () => sfx.cardPlace() };
    case 'Stands': return { icon: <StandIcon />, tone: 'neutral', sound: () => sfx.click() };
    case 'Checks': return { icon: <CheckIcon />, tone: 'neutral', sound: () => sfx.click() };
    case 'Calls': return { icon: <ChipsIcon />, tone: 'gold', sound: () => sfx.chips(2) };
    case 'Bets':
    case 'Raises': return { icon: <RaiseIcon />, tone: 'gold', sound: () => sfx.chips(4) };
    case 'Junks': return { icon: <JunkIcon />, tone: 'bad', sound: () => sfx.endTurn() };
    case 'Deals': return { icon: <DealIcon />, tone: 'neutral', sound: () => sfx.shuffle() };
    case 'Reshuffle': return { icon: <ShuffleIcon />, tone: 'neutral', sound: () => sfx.shuffle() };
    case 'Spike roll': return { icon: <DiceIcon />, tone: 'neutral', sound: () => sfx.dice() };
    case 'SABACC SHIFT': return { icon: <ShiftIcon />, tone: 'gold', sound: () => { sfx.dice(); setTimeout(() => sfx.shift(), 380); } };
    case 'Wins the hand':
    case 'Wins the hand pot': return { icon: <VictoryIcon />, tone: 'good' };
    case 'Wins the match': return { icon: <VictoryIcon />, tone: 'gold' };
    case 'Out': return { icon: <BustIcon />, tone: 'bad' };
    default: return { icon: <DotIcon />, tone: 'neutral' };
  }
}

const DARK_STYLE: React.CSSProperties = { height: '100%', width: '100%', backgroundColor: 'transparent' };

const useStyles = makeStyles({
  root: {
    ...FLUID_TYPE,
    position: 'relative',
    height: '100%',
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#05090f',
    color: tokens.colorNeutralForeground1,
  },
  table: {
    position: 'relative',
    zIndex: 1,
    height: '100%',
    boxSizing: 'border-box',
    maxWidth: '2600px',
    margin: '0 auto',
    padding: 'clamp(8px, 1vw, 28px)',
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) clamp(220px, 18vw, 460px)',
    gridTemplateRows: 'auto minmax(0, 1fr) auto',
    gap: 'clamp(8px, 1vw, 24px)',
  },
  panel: {
    backgroundColor: 'rgba(12, 22, 36, 0.62)',
    backdropFilter: 'blur(6px)',
    border: '1px solid rgba(127, 216, 255, 0.2)',
    borderRadius: tokens.borderRadiusXLarge,
    padding: 'clamp(8px, 0.9vw, 24px)',
  },
  seats: {
    gridColumn: '1 / 2',
    display: 'flex',
    gap: 'clamp(8px, 1vw, 24px)',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  seat: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '6px',
    minWidth: 'clamp(140px, 11vw, 300px)',
    position: 'relative',
  },
  seatActive: {
    boxShadow: '0 0 0 2px rgba(90, 180, 255, 0.85), 0 0 20px rgba(90, 180, 255, 0.35)',
  },
  seatOut: { opacity: 0.45 },
  seatCards: { display: 'flex', gap: '4px', minHeight: '20px' },
  seatName: { fontWeight: tokens.fontWeightSemibold, fontSize: tokens.fontSizeBase400 },
  credits: {
    fontFamily: '"Orbitron", system-ui, sans-serif',
    fontWeight: 700,
    color: '#ffe28a',
  },
  lastAction: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200, minHeight: '1.4em', textAlign: 'center' },
  dealer: {
    position: 'absolute',
    top: '6px',
    left: '8px',
    width: '1.6em',
    height: '1.6em',
    borderRadius: '50%',
    backgroundColor: '#f4f4ff',
    color: '#0b1220',
    fontWeight: 800,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: tokens.fontSizeBase200,
  },
  center: {
    gridColumn: '1 / 2',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    gap: 'clamp(12px, 2vw, 64px)',
    flexWrap: 'wrap',
    minHeight: 0,
  },
  centerBlock: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' },
  piles: { display: 'flex', gap: 'clamp(12px, 1.4vw, 36px)', alignItems: 'flex-end' },
  pots: { display: 'flex', gap: 'clamp(16px, 2vw, 56px)', alignItems: 'flex-end' },
  potAmount: { fontFamily: '"Orbitron", system-ui, sans-serif', fontWeight: 800, fontSize: tokens.fontSizeBase500, color: '#ffe28a' },
  potLabel: { fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground3, textTransform: 'uppercase', letterSpacing: '0.06em' },
  dice: { display: 'flex', gap: '10px' },
  phase: { fontSize: tokens.fontSizeBase500, fontWeight: tokens.fontWeightSemibold },
  shift: {
    fontFamily: '"Orbitron", system-ui, sans-serif',
    fontWeight: 800,
    color: '#ffcc47',
    textShadow: '0 0 12px rgba(255, 204, 71, 0.8)',
    letterSpacing: '0.12em',
  },
  player: {
    gridColumn: '1 / 2',
    display: 'grid',
    gridTemplateColumns: 'auto 1fr',
    alignItems: 'center',
    gap: 'clamp(12px, 1.6vw, 40px)',
    '@media (max-width: 900px)': { gridTemplateColumns: '1fr' },
  },
  hand: { display: 'flex', gap: 'clamp(6px, 0.8vw, 20px)', paddingTop: '10px', flexWrap: 'wrap' },
  info: { display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 },
  infoRow: { display: 'flex', alignItems: 'baseline', gap: tokens.spacingHorizontalL, flexWrap: 'wrap' },
  total: {
    fontFamily: '"Orbitron", system-ui, sans-serif',
    fontWeight: 800,
    fontSize: 'clamp(28px, 2.4vw, 64px)',
    lineHeight: 1,
    color: '#cfe8ff',
    textShadow: '0 0 12px rgba(90, 180, 255, 0.7)',
  },
  totalZero: { color: '#b9ffd6', textShadow: '0 0 14px rgba(79, 227, 154, 0.9)' },
  actions: { display: 'flex', gap: tokens.spacingHorizontalS, flexWrap: 'wrap', alignItems: 'center' },
  actionButton: { minHeight: 'clamp(34px, 2.4vw, 64px)', fontSize: tokens.fontSizeBase400 },
  raise: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalS, minWidth: 'clamp(220px, 18vw, 440px)' },
  side: {
    gridColumn: '2 / 3',
    gridRow: '1 / 4',
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
    minHeight: 0,
  },
  log: { overflowY: 'auto', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: '4px' },
  logLine: { fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2 },
  overlay: {
    position: 'absolute',
    inset: 0,
    zIndex: 20,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(2, 5, 10, 0.72)',
    backdropFilter: 'blur(3px)',
    padding: '2vw',
  },
  overlayCard: {
    maxWidth: 'min(1400px, 92vw)',
    maxHeight: '90%',
    overflowY: 'auto',
    padding: 'clamp(16px, 1.6vw, 40px)',
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
  },
  entry: { display: 'grid', gridTemplateColumns: 'minmax(120px, 14vw) 1fr auto', alignItems: 'center', gap: tokens.spacingHorizontalL },
  entryWinner: { backgroundColor: 'rgba(79, 227, 154, 0.12)', borderRadius: tokens.borderRadiusLarge, outline: '1px solid rgba(79, 227, 154, 0.5)' },
  entryCards: { display: 'flex', gap: '6px', flexWrap: 'wrap' },
  setup: {
    position: 'relative',
    zIndex: 1,
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '2vw',
    boxSizing: 'border-box',
  },
  setupCard: { width: 'min(720px, 100%)', padding: 'clamp(16px, 1.6vw, 40px)', display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalL },
  optionRow: { display: 'flex', gap: tokens.spacingHorizontalS, flexWrap: 'wrap' },
});

interface SabaccGameLayoutProps {
  onExit: () => void;
  onOpenRules: () => void;
}

const SabaccCard: React.FC<{ card: SabaccCard; width: string; selected?: boolean; onClick?: () => void; disabled?: boolean }> = ({ card, width, selected, onClick, disabled }) => (
  <GameCard width={width} label={describeCard(card)} title={describeCard(card)} interactive={Boolean(onClick)} selected={selected} disabled={disabled} onClick={onClick}>
    <SabaccCardFace value={card.value} suit={card.suit} />
  </GameCard>
);

const SabaccGameLayout: React.FC<SabaccGameLayoutProps> = ({ onExit, onOpenRules }) => {
  const styles = useStyles();
  const [game, setGame] = useState<SabaccGame | null>(null);
  const [view, setView] = useState<SabaccState | null>(null);
  const [opponents, setOpponents] = useState(2);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [handsPerMatch, setHandsPerMatch] = useState<number | null>(10);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [raiseAmount, setRaiseAmount] = useState(10);

  const refresh = useCallback((g: SabaccGame) => setView(g.getView(HUMAN_ID)), []);

  // ---- Sound: one cue per table-log entry, plus hand results ----
  useNewEntries(view?.actionHistory, e => `${e.ts}|${e.playerId}|${e.action}|${e.detail ?? ''}`, e => {
    const style = logStyle(e);
    if (e.action === 'Wins the hand' || e.action === 'Wins the hand pot' || e.action === 'Wins the match') {
      if (e.playerId === HUMAN_ID) { sfx.win(); sfx.chips(5); } else sfx.lose();
      return;
    }
    style.sound?.();
  });
  const prevTurnRef = React.useRef<string | undefined>(undefined);
  const turnId = view && (view.phase === 'trade' || view.phase === 'bet') ? view.players[view.currentPlayerIndex]?.id : undefined;
  useEffect(() => {
    if (turnId === HUMAN_ID && prevTurnRef.current && prevTurnRef.current !== HUMAN_ID) sfx.yourTurn();
    prevTurnRef.current = turnId;
  }, [turnId]);

  const startMatch = () => {
    const seats: SeatSetup[] = [
      { name: 'You', isAI: false },
      ...Array.from({ length: opponents }, (_, i) => ({ name: AI_NAMES[i], isAI: true, aiDifficulty: difficulty })),
    ];
    const g = new SabaccGame(seats, { handsPerMatch });
    setGame(g);
    setSelectedCardId(null);
    refresh(g);
  };

  // Run AI seats on a short delay so their moves are visible
  useEffect(() => {
    if (!game || !view || !game.isAITurn()) return;
    const t = setTimeout(() => {
      game.processAITurn();
      refresh(game);
    }, AI_DELAY_MS);
    return () => clearTimeout(t);
  }, [game, view, refresh]);

  const dispatch = useCallback((action: SabaccAction) => {
    if (!game) return;
    const next = game.dispatch(action);
    if (!next.error) setSelectedCardId(null);
    refresh(game);
  }, [game, refresh]);

  const me = view?.players.find(p => p.id === HUMAN_ID);
  const legal = useMemo(() => (view ? legalActions(view, HUMAN_ID) : null), [view]);
  const myTurn = Boolean(view && me && view.players[view.currentPlayerIndex]?.id === HUMAN_ID && (view.phase === 'trade' || view.phase === 'bet'));
  const evaluation = me && me.hand.length ? evaluateHand(me.hand, view!.config) : null;
  const topDiscard = view?.discardPile.at(-1);
  const raiseBounds = legal?.raise ?? null;
  const clampedRaise = raiseBounds ? Math.min(raiseBounds.max, Math.max(raiseBounds.min, raiseAmount)) : 0;

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!view || !legal) return;
      if (e.target instanceof HTMLInputElement) return;
      const k = e.key.toLowerCase();
      if (view.phase === 'handEnd' && (k === 'enter' || k === 'n')) { dispatch({ type: 'NEXT_HAND' }); return; }
      if (!myTurn) return;
      const id = HUMAN_ID;
      if (view.phase === 'trade') {
        if (k === 'g' && legal.gain) dispatch({ type: 'GAIN', playerId: id });
        else if (k === 'b' && legal.buyDiscard) dispatch({ type: 'BUY_DISCARD', playerId: id });
        else if (k === 's' && legal.swapDeck && selectedCardId) dispatch({ type: 'SWAP_DECK', playerId: id, discardCardId: selectedCardId });
        else if (k === 'd' && legal.swapDiscard && selectedCardId) dispatch({ type: 'SWAP_DISCARD', playerId: id, discardCardId: selectedCardId });
        else if (k === 't') dispatch({ type: 'STAND', playerId: id });
        else if (k === 'j') dispatch({ type: 'JUNK', playerId: id });
        else if (/^[1-5]$/.test(k) && me) {
          const card = me.hand[Number(k) - 1];
          if (card) setSelectedCardId(prev => (prev === card.id ? null : card.id));
        }
      } else if (view.phase === 'bet') {
        if (k === 'c') dispatch(legal.check ? { type: 'CHECK', playerId: id } : { type: 'CALL', playerId: id });
        else if (k === 'r' && raiseBounds) dispatch({ type: 'RAISE', playerId: id, amount: clampedRaise });
        else if (k === 'j') dispatch({ type: 'JUNK', playerId: id });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, legal, myTurn, selectedCardId, me, raiseBounds, clampedRaise, dispatch]);

  // ---------- setup ----------
  if (!game || !view || !me) {
    return (
      <FluentProvider theme={tableTheme} style={DARK_STYLE}>
        <div className={styles.root}>
          <TableSurface accent="#ffcc47" />
          <div className={styles.setup}>
            <Card className={styles.setupCard}>
              <Title2>Corellian Spike Sabacc</Title2>
              <Text>Get your hand total as close to zero as possible. Three rounds of trading, betting and a spike-dice roll, then the showdown. A total of exactly zero is a Sabacc and also wins the Sabacc pot.</Text>
              <div>
                <Text weight="semibold">Opponents</Text>
                <div className={styles.optionRow}>
                  {[1, 2, 3, 4, 5].map(n => (
                    <Button key={n} appearance={opponents === n ? 'primary' : 'secondary'} onClick={() => setOpponents(n)}>{n}</Button>
                  ))}
                </div>
              </div>
              <div>
                <Text weight="semibold">AI difficulty</Text>
                <div className={styles.optionRow}>
                  {(['easy', 'medium', 'hard'] as Difficulty[]).map(d => (
                    <Button key={d} appearance={difficulty === d ? 'primary' : 'secondary'} onClick={() => setDifficulty(d)}>{d[0].toUpperCase() + d.slice(1)}</Button>
                  ))}
                </div>
              </div>
              <div>
                <Text weight="semibold">Match length</Text>
                <div className={styles.optionRow}>
                  {([5, 10, null] as Array<number | null>).map(n => (
                    <Button key={String(n)} appearance={handsPerMatch === n ? 'primary' : 'secondary'} onClick={() => setHandsPerMatch(n)}>
                      {n === null ? 'Until one player has all the credits' : `${n} hands`}
                    </Button>
                  ))}
                </div>
              </div>
              <Text size={200}>Everyone starts with 500 credits. Ante 10: each hand you pay 20 into the hand pot and 10 into the Sabacc pot.</Text>
              <div className={styles.optionRow}>
                <Button appearance="primary" size="large" onClick={startMatch}>Start match</Button>
                <Button size="large" icon={<Book20Regular />} onClick={onOpenRules}>Rules</Button>
              </div>
            </Card>
          </div>
        </div>
      </FluentProvider>
    );
  }

  const opponentsList = view.players.filter(p => p.id !== HUMAN_ID);
  const current = view.players[view.currentPlayerIndex];
  const phaseLabel = view.phase === 'trade' ? 'Trading' : view.phase === 'bet' ? 'Betting' : view.phase === 'handEnd' ? 'Showdown' : 'Match over';
  const nameOf = (id: string) => view.players.find(p => p.id === id)?.name ?? id;

  const seatPlate = (p: SabaccPlayer) => {
    const isCurrent = current?.id === p.id && (view.phase === 'trade' || view.phase === 'bet');
    const classes = [styles.panel, styles.seat, isCurrent ? styles.seatActive : '', p.status === 'out' ? styles.seatOut : ''].join(' ');
    return (
      <div key={p.id} className={classes}>
        {view.players[view.dealerIndex]?.id === p.id && <Tooltip content="Dealer" relationship="label"><span className={styles.dealer}>D</span></Tooltip>}
        <Text className={styles.seatName}>{p.name}</Text>
        <Text className={styles.credits}>{p.credits} cr</Text>
        <div className={styles.seatCards}>
          {p.status === 'active'
            ? Array.from({ length: p.handCount }, (_, i) => <GameCard key={i} width={SEAT_CARD_W} label="Hidden card"><CardBack tint="#ffcc47" /></GameCard>)
            : <Badge color={p.status === 'junked' ? 'danger' : 'subtle'}>{p.status === 'junked' ? 'Junked' : 'Out'}</Badge>}
        </div>
        <Text className={styles.lastAction}>{isCurrent ? <ThinkingIcon title="Thinking" /> : p.lastAction ?? ''}</Text>
      </div>
    );
  };

  return (
    <FluentProvider theme={tableTheme} style={DARK_STYLE}>
      <div className={styles.root}>
        <TableSurface accent="#ffcc47" />
        <div className={styles.table}>
          {/* Opponents */}
          <div className={styles.seats}>{opponentsList.map(seatPlate)}</div>

          {/* Centre: piles, pots, dice */}
          <div className={`${styles.panel} ${styles.center}`}>
            <div className={styles.centerBlock}>
              <div className={styles.piles}>
                <div className={styles.centerBlock}>
                  <DeckStack
                    count={view.drawCount}
                    label="Draw pile"
                    onClick={myTurn && view.phase === 'trade' ? () => {
                      if (selectedCardId && legal?.swapDeck) dispatch({ type: 'SWAP_DECK', playerId: HUMAN_ID, discardCardId: selectedCardId });
                      else if (legal?.gain) dispatch({ type: 'GAIN', playerId: HUMAN_ID });
                    } : undefined}
                  />
                  <Text className={styles.potLabel}>Draw</Text>
                </div>
                <div className={styles.centerBlock}>
                  {topDiscard ? (
                    <Tooltip content={selectedCardId ? 'Swap your selected card for this one (D)' : `Buy for ${2 * view.config.ante} (B), or select a hand card to swap`} relationship="description">
                      <SabaccCard
                        card={topDiscard}
                        width={PILE_CARD_W}
                        onClick={myTurn && view.phase === 'trade' ? () => {
                          if (selectedCardId && legal?.swapDiscard) dispatch({ type: 'SWAP_DISCARD', playerId: HUMAN_ID, discardCardId: selectedCardId });
                          else if (legal?.buyDiscard) dispatch({ type: 'BUY_DISCARD', playerId: HUMAN_ID });
                        } : undefined}
                      />
                    </Tooltip>
                  ) : <div style={{ width: PILE_CARD_W }} />}
                  <Text className={styles.potLabel}>Discard</Text>
                </div>
              </div>
            </div>

            <div className={styles.pots}>
              <div className={styles.centerBlock}>
                <ChipStack amount={view.handPot} color="blue" label="Hand pot" size={chipSize()} />
                <Text className={styles.potAmount}>{view.handPot}</Text>
                <Text className={styles.potLabel}>Hand pot</Text>
              </div>
              <div className={styles.centerBlock}>
                <ChipStack amount={view.sabaccPot} color="gold" label="Sabacc pot" size={chipSize()} />
                <Text className={styles.potAmount}>{view.sabaccPot}</Text>
                <Text className={styles.potLabel}>Sabacc pot</Text>
              </div>
            </div>

            <div className={styles.centerBlock}>
              <div className={styles.dice}>
                <SpikeDie key={`a${view.rollCount}`} face={view.lastDice?.[0] ?? 'spike'} rolling={view.rollCount > 0} highlight={view.lastShift} size="clamp(40px, 3.4vw, 96px)" />
                <SpikeDie key={`b${view.rollCount}`} face={view.lastDice?.[1] ?? 'spike'} rolling={view.rollCount > 0} highlight={view.lastShift} size="clamp(40px, 3.4vw, 96px)" />
              </div>
              {view.lastShift && <Text className={styles.shift}>SABACC SHIFT</Text>}
              <Text className={styles.phase}>Hand {view.handNumber}{view.config.handsPerMatch ? ` of ${view.config.handsPerMatch}` : ''} · Round {view.round}/3</Text>
              <Text>{phaseLabel}{current && (view.phase === 'trade' || view.phase === 'bet') ? ` · ${current.id === HUMAN_ID ? 'your turn' : `${current.name} to act`}` : ''}</Text>
              {view.phase === 'bet' && view.currentBet > 0 && <Text>Current bet: {view.currentBet}</Text>}
            </div>
          </div>

          {/* Player */}
          <div className={`${styles.panel} ${styles.player}`}>
            <div className={styles.hand} aria-label="Your hand">
              {me.status === 'active' ? me.hand.map((card, i) => (
                <Tooltip key={card.id} content={view.phase === 'trade' ? `Select to swap (${i + 1})` : describeCard(card)} relationship="description">
                  <SabaccCard
                    card={card}
                    width={HAND_CARD_W}
                    selected={selectedCardId === card.id}
                    onClick={myTurn && view.phase === 'trade' ? () => setSelectedCardId(prev => (prev === card.id ? null : card.id)) : undefined}
                  />
                </Tooltip>
              )) : <Badge size="extra-large" color={me.status === 'junked' ? 'danger' : 'subtle'}>{me.status === 'junked' ? 'You junked this hand' : 'You are out of the match'}</Badge>}
            </div>
            <div className={styles.info}>
              <div className={styles.infoRow}>
                {evaluation && (
                  <span className={`${styles.total} ${evaluation.total === 0 ? styles.totalZero : ''}`} aria-label={`Hand total ${evaluation.total}`}>
                    {evaluation.total > 0 ? '+' : ''}{evaluation.total}
                  </span>
                )}
                <div>
                  {evaluation && <Text as="p" block weight="semibold" size={500} style={{ margin: 0 }}>{evaluation.name}</Text>}
                  <Text className={styles.credits}>{me.credits} credits</Text>
                </div>
              </div>

              {myTurn && view.phase === 'trade' && legal && (
                <div className={styles.actions}>
                  <Button className={styles.actionButton} appearance="primary" disabled={!legal.gain} onClick={() => dispatch({ type: 'GAIN', playerId: HUMAN_ID })}>Gain card −{view.config.ante} (G)</Button>
                  <Button className={styles.actionButton} disabled={!legal.buyDiscard} onClick={() => dispatch({ type: 'BUY_DISCARD', playerId: HUMAN_ID })}>Buy discard −{2 * view.config.ante} (B)</Button>
                  <Tooltip content={selectedCardId ? 'Discard the selected card and draw from the deck' : 'Select a card in your hand first'} relationship="description">
                    <Button className={styles.actionButton} disabled={!legal.swapDeck || !selectedCardId} onClick={() => selectedCardId && dispatch({ type: 'SWAP_DECK', playerId: HUMAN_ID, discardCardId: selectedCardId })}>Swap with deck (S)</Button>
                  </Tooltip>
                  <Tooltip content={selectedCardId ? 'Take the top discard and discard the selected card' : 'Select a card in your hand first'} relationship="description">
                    <Button className={styles.actionButton} disabled={!legal.swapDiscard || !selectedCardId} onClick={() => selectedCardId && dispatch({ type: 'SWAP_DISCARD', playerId: HUMAN_ID, discardCardId: selectedCardId })}>Swap with discard (D)</Button>
                  </Tooltip>
                  <Button className={styles.actionButton} onClick={() => dispatch({ type: 'STAND', playerId: HUMAN_ID })}>Stand (T)</Button>
                  <Button className={styles.actionButton} appearance="subtle" onClick={() => dispatch({ type: 'JUNK', playerId: HUMAN_ID })}>Junk −{view.config.ante} (J)</Button>
                </div>
              )}

              {myTurn && view.phase === 'bet' && legal && (
                <div className={styles.actions}>
                  {legal.check
                    ? <Button className={styles.actionButton} appearance="primary" onClick={() => dispatch({ type: 'CHECK', playerId: HUMAN_ID })}>Check (C)</Button>
                    : <Button className={styles.actionButton} appearance="primary" disabled={!legal.call} onClick={() => dispatch({ type: 'CALL', playerId: HUMAN_ID })}>Call {legal.callAmount} (C)</Button>}
                  {raiseBounds && (
                    <div className={styles.raise}>
                      <Slider
                        min={raiseBounds.min}
                        max={raiseBounds.max}
                        step={view.config.ante}
                        value={clampedRaise}
                        onChange={(_, d) => setRaiseAmount(d.value)}
                        aria-label="Raise amount"
                        style={{ flex: 1 }}
                      />
                      <Button className={styles.actionButton} onClick={() => dispatch({ type: 'RAISE', playerId: HUMAN_ID, amount: clampedRaise })}>
                        {legal.callAmount > 0 ? 'Raise' : 'Bet'} {clampedRaise} (R)
                      </Button>
                    </div>
                  )}
                  <Button className={styles.actionButton} appearance="subtle" onClick={() => dispatch({ type: 'JUNK', playerId: HUMAN_ID })}>Junk −{view.config.ante} (J)</Button>
                </div>
              )}

              {!myTurn && (view.phase === 'trade' || view.phase === 'bet') && (
                <Text>{current?.name} is {view.phase === 'trade' ? 'trading' : 'betting'}…</Text>
              )}
              {view.error && <Text style={{ color: tokens.colorPaletteRedForeground1 }}>{view.error}</Text>}
            </div>
          </div>

          {/* Side: log and controls */}
          <div className={`${styles.panel} ${styles.side}`}>
            <Title3>Table log</Title3>
            <GameLog
              className={styles.log}
              label="Table log"
              entries={[...view.actionHistory].reverse().slice(0, 60).map((e, i): LogEntry => {
                const st = logStyle(e);
                return { key: `${e.ts}-${i}`, icon: st.icon, tone: st.tone, who: e.playerName, text: `${e.action.toLowerCase()} ${e.detail ?? ''}` };
              })}
            />
            <Text size={200}>Keys: 1–5 select · G gain · B buy · S/D swap · T stand · C check/call · R raise · J junk</Text>
            <div className={styles.optionRow}>
              <Button icon={<Book20Regular />} onClick={onOpenRules}>Rules</Button>
              <Button icon={<Home20Regular />} onClick={onExit}>Leave table</Button>
            </div>
          </div>
        </div>

        {/* Showdown */}
        {view.phase === 'handEnd' && view.showdown && (
          <div className={styles.overlay}>
            <Card className={styles.overlayCard}>
              <ResultBanner
                icon={view.showdown.winnerId === HUMAN_ID ? <VictoryIcon size="55%" /> : <ChipsIcon size="55%" />}
                tone={view.showdown.winnerId === HUMAN_ID ? 'gold' : 'brand'}
                title={view.showdown.winnerId === HUMAN_ID ? 'You win the hand' : `${nameOf(view.showdown.winnerId)} wins the hand`}
                subtitle={`${view.showdown.reason} · Hand pot ${view.showdown.handPotWon}${view.showdown.sabaccPotWon > 0 ? ` + Sabacc pot ${view.showdown.sabaccPotWon}` : ' · Sabacc pot carries over'}`}
              />
              {view.showdown.entries.map(entry => (
                <div key={entry.playerId} className={`${styles.entry} ${entry.playerId === view.showdown!.winnerId ? styles.entryWinner : ''}`} style={{ padding: 8 }}>
                  <Text weight="semibold" size={400}>{nameOf(entry.playerId)}</Text>
                  <div className={styles.entryCards}>
                    {entry.hand.map(c => <SabaccCard key={c.id} card={c} width={SHOWDOWN_CARD_W} />)}
                  </div>
                  <Text weight="semibold">{entry.evaluation.name}</Text>
                </div>
              ))}
              {view.showdown.blindDraws && (
                <Text>Blind draw: {view.showdown.blindDraws.map(b => `${nameOf(b.playerId)} ${describeCard(b.card)}`).join(', ')}</Text>
              )}
              <div className={styles.optionRow}>
                <Button appearance="primary" size="large" onClick={() => dispatch({ type: 'NEXT_HAND' })}>Next hand (Enter)</Button>
              </div>
            </Card>
          </div>
        )}

        {/* Match end */}
        {view.phase === 'matchEnd' && (
          <div className={styles.overlay}>
            <Card className={styles.overlayCard}>
              <ResultBanner
                icon={<VictoryIcon size="55%" />}
                tone={view.matchWinnerId === HUMAN_ID ? 'gold' : 'bad'}
                title={view.matchWinnerId === HUMAN_ID ? 'You win the match' : `${nameOf(view.matchWinnerId ?? '')} wins the match`}
              />
              {[...view.players].sort((a, b) => b.credits - a.credits).map((p, i) => (
                <Text key={p.id} size={400}>{i + 1}. {p.name}: {p.credits} credits</Text>
              ))}
              <div className={styles.optionRow}>
                <Button appearance="primary" size="large" onClick={startMatch}>Play again</Button>
                <Button size="large" onClick={() => { setGame(null); setView(null); }}>Change settings</Button>
                <Button size="large" icon={<Home20Regular />} onClick={onExit}>Home</Button>
              </div>
            </Card>
          </div>
        )}
      </div>
    </FluentProvider>
  );
};

export default SabaccGameLayout;
