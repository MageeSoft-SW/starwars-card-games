import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  FluentProvider,
  Slider,
  Text,
  Title3,
  Tooltip,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import { tableTheme } from '../../theme/appTheme';
import { ArrowRight24Regular, Book20Regular, Dismiss20Regular, Home20Regular, TextBulletListLtr20Regular } from '@fluentui/react-icons';
import { FLUID_TYPE, GameCard, SabaccCardFace, TableSurface } from '../../components/svg';
import { SabaccTable } from './SabaccTable';
import { useScreenActive } from '../../screenActive';
import { SABACC_OPPONENTS } from '../../components/avatars/roster';
import { SabaccGame } from './gameLogic';
import { OptionPills, RankPicker, SetupScreen, SetupSection } from '../../components/setup/SetupScreen';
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
import type { Difficulty, SabaccAction, SabaccCard, SabaccState, SeatSetup } from './types';

const HUMAN_ID = 'player-0';
const SHOWDOWN_CARD_W = 'clamp(40px, calc(3.4 * var(--vw)), 96px)';
const AI_DELAY_MS = 900;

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
  actionButton: { minHeight: 'clamp(34px, calc(2.4 * var(--vw)), 64px)', fontSize: tokens.fontSizeBase400 },
  log: { overflowY: 'auto', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: '4px' },
  drawerHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  overlay: {
    position: 'absolute',
    inset: 0,
    zIndex: 20,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(2, 5, 10, 0.72)',
    backdropFilter: 'blur(3px)',
    padding: 'calc(2 * var(--vw))',
  },
  overlayCard: {
    maxWidth: 'min(1400px, calc(92 * var(--vw)))',
    maxHeight: '90%',
    overflowY: 'auto',
    padding: 'clamp(16px, calc(1.6 * var(--vw)), 40px)',
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
  },
  entry: { display: 'grid', gridTemplateColumns: 'minmax(120px, calc(14 * var(--vw))) 1fr auto', alignItems: 'center', gap: tokens.spacingHorizontalL },
  entryWinner: { backgroundColor: 'rgba(79, 227, 154, 0.12)', borderRadius: tokens.borderRadiusLarge, outline: '1px solid rgba(79, 227, 154, 0.5)' },
  entryCards: { display: 'flex', gap: '6px', flexWrap: 'wrap' },
  setupCta: {
    minHeight: 'clamp(44px, calc(3 * var(--vw)), 80px)',
    paddingInline: 'clamp(20px, calc(1.8 * var(--vw)), 48px)',
    fontSize: tokens.fontSizeBase500,
  },
  optionRow: { display: 'flex', gap: tokens.spacingHorizontalS, flexWrap: 'wrap' },
});

interface SabaccGameLayoutProps {
  onExit: () => void;
  onOpenRules: () => void;
}

/** Log verbs are third person ("Stands"); the human's own lines read "You stand". */
const logVerb = (action: string, isYou: boolean) => {
  const lower = action.toLowerCase();
  if (!isYou) return lower;
  if (lower === 'out') return 'are out';
  return lower.replace(/^(\w+?)s\b/, '$1');
};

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
  const [logOpen, setLogOpen] = useState(false);
  const screenActive = useScreenActive();

  const refresh = useCallback((g: SabaccGame) => setView(g.getView(HUMAN_ID)), []);

  // ---- Sound: one cue per table-log entry, plus hand results ----
  useNewEntries(view?.actionHistory, e => `${e.ts}|${e.playerId}|${e.action}|${e.detail ?? ''}`, e => {
    if (!screenActive) return;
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
    if (screenActive && turnId === HUMAN_ID && prevTurnRef.current && prevTurnRef.current !== HUMAN_ID) sfx.yourTurn();
    prevTurnRef.current = turnId;
  }, [turnId, screenActive]);

  const startMatch = () => {
    const seats: SeatSetup[] = [
      { name: 'You', isAI: false },
      ...Array.from({ length: opponents }, (_, i) => ({ name: SABACC_OPPONENTS[i].name, isAI: true, aiDifficulty: difficulty })),
    ];
    const g = new SabaccGame(seats, { handsPerMatch });
    setGame(g);
    setSelectedCardId(null);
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
    const next = game.dispatch(action);
    if (!next.error) setSelectedCardId(null);
    refresh(game);
  }, [game, refresh]);

  const me = view?.players.find(p => p.id === HUMAN_ID);
  const legal = useMemo(() => (view ? legalActions(view, HUMAN_ID) : null), [view]);
  const myTurn = Boolean(view && me && view.players[view.currentPlayerIndex]?.id === HUMAN_ID && (view.phase === 'trade' || view.phase === 'bet'));
  const evaluation = me && me.hand.length ? evaluateHand(me.hand, view!.config) : null;
  const raiseBounds = legal?.raise ?? null;
  const clampedRaise = raiseBounds ? Math.min(raiseBounds.max, Math.max(raiseBounds.min, raiseAmount)) : 0;

  // Keyboard shortcuts
  useEffect(() => {
    if (!screenActive) return;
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
  }, [view, legal, myTurn, selectedCardId, me, raiseBounds, clampedRaise, dispatch, screenActive]);

  // ---------- setup ----------
  if (!game || !view || !me) {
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

  const current = view.players[view.currentPlayerIndex];
  const nameOf = (id: string) => view.players.find(p => p.id === id)?.name ?? id;
  const canTrade = myTurn && view.phase === 'trade';
  const toggleCard = (id: string) => setSelectedCardId(prev => (prev === id ? null : id));
  const onDrawPile = () => {
    if (selectedCardId && legal?.swapDeck) dispatch({ type: 'SWAP_DECK', playerId: HUMAN_ID, discardCardId: selectedCardId });
    else if (legal?.gain) dispatch({ type: 'GAIN', playerId: HUMAN_ID });
  };
  const onDiscardPile = () => {
    if (selectedCardId && legal?.swapDiscard) dispatch({ type: 'SWAP_DISCARD', playerId: HUMAN_ID, discardCardId: selectedCardId });
    else if (legal?.buyDiscard) dispatch({ type: 'BUY_DISCARD', playerId: HUMAN_ID });
  };

  const log = (
    <GameLog
      className={styles.log}
      label="Table log"
      entries={[...view.actionHistory].reverse().slice(0, 60).map((e, i): LogEntry => {
        const st = logStyle(e);
        return { key: `${e.ts}-${i}`, icon: st.icon, tone: st.tone, who: e.playerName, text: `${logVerb(e.action, e.playerId === HUMAN_ID)} ${e.detail ?? ''}` };
      })}
    />
  );
  const keysHint = <Text size={200} className="sb-keys">Keys: 1–5 select · G gain · B buy · S/D swap · T stand · C check/call · R raise · J junk</Text>;

  return (
    <FluentProvider theme={tableTheme} style={DARK_STYLE}>
      <div className={styles.root}>
        <TableSurface accent="#ffcc47" />
        <div className="sb-shell">
          <div className="sb-layout">
          <div className="sb-main">
            <SabaccTable
              view={view}
              humanId={HUMAN_ID}
              evaluation={evaluation}
              selectedCardId={selectedCardId}
              canTrade={canTrade}
              onToggleCard={toggleCard}
              onDrawPile={onDrawPile}
              onDiscardPile={onDiscardPile}
              overlay={logOpen ? (
                <div className="sb-panel sb-drawer" role="dialog" aria-label="Table log">
                  <div className={styles.drawerHead}>
                    <Title3>Table log</Title3>
                    <Button appearance="subtle" icon={<Dismiss20Regular />} aria-label="Close log" onClick={() => setLogOpen(false)} />
                  </div>
                  {log}
                  {keysHint}
                </div>
              ) : undefined}
              cornerLeft={(
                <>
                  <Tooltip content="Leave table" relationship="label"><Button size="large" icon={<Home20Regular />} onClick={onExit} /></Tooltip>
                  <Tooltip content="Rules" relationship="label"><Button size="large" icon={<Book20Regular />} onClick={onOpenRules} /></Tooltip>
                </>
              )}
              cornerRight={(
                <Tooltip content={logOpen ? 'Hide table log' : 'Show table log'} relationship="label">
                  <Button className="sb-log-toggle" size="large" appearance={logOpen ? 'primary' : 'secondary'} icon={<TextBulletListLtr20Regular />} onClick={() => setLogOpen(o => !o)} />
                </Tooltip>
              )}
            />

            {/* Action bar */}
            <div className="sb-panel sb-bar">
              <div className="sb-bar-actions">
                {canTrade && legal && (
                  <>
                    <Button className={styles.actionButton} appearance="primary" disabled={!legal.gain} onClick={() => dispatch({ type: 'GAIN', playerId: HUMAN_ID })}>Gain −{view.config.ante} (G)</Button>
                    <Button className={styles.actionButton} disabled={!legal.buyDiscard} onClick={() => dispatch({ type: 'BUY_DISCARD', playerId: HUMAN_ID })}>Buy discard −{2 * view.config.ante} (B)</Button>
                    <Tooltip content={selectedCardId ? 'Discard the selected card and draw from the deck' : 'Select a card in your hand first'} relationship="description">
                      <Button className={styles.actionButton} disabled={!legal.swapDeck || !selectedCardId} onClick={() => selectedCardId && dispatch({ type: 'SWAP_DECK', playerId: HUMAN_ID, discardCardId: selectedCardId })}>Swap deck (S)</Button>
                    </Tooltip>
                    <Tooltip content={selectedCardId ? 'Take the top discard and discard the selected card' : 'Select a card in your hand first'} relationship="description">
                      <Button className={styles.actionButton} disabled={!legal.swapDiscard || !selectedCardId} onClick={() => selectedCardId && dispatch({ type: 'SWAP_DISCARD', playerId: HUMAN_ID, discardCardId: selectedCardId })}>Swap discard (D)</Button>
                    </Tooltip>
                    <Button className={styles.actionButton} onClick={() => dispatch({ type: 'STAND', playerId: HUMAN_ID })}>Stand (T)</Button>
                    <Button className={styles.actionButton} appearance="subtle" onClick={() => dispatch({ type: 'JUNK', playerId: HUMAN_ID })}>Junk −{view.config.ante} (J)</Button>
                  </>
                )}

                {myTurn && view.phase === 'bet' && legal && (
                  <>
                    {legal.check
                      ? <Button className={styles.actionButton} appearance="primary" onClick={() => dispatch({ type: 'CHECK', playerId: HUMAN_ID })}>Check (C)</Button>
                      : <Button className={styles.actionButton} appearance="primary" disabled={!legal.call} onClick={() => dispatch({ type: 'CALL', playerId: HUMAN_ID })}>Call {legal.callAmount} (C)</Button>}
                    {raiseBounds && (
                      <div className="sb-raise">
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
                    {view.currentBet > 0 && <Text className="sb-status">Current bet {view.currentBet}</Text>}
                  </>
                )}

                {!myTurn && (view.phase === 'trade' || view.phase === 'bet') && (
                  <Text size={400} className="sb-status"><ThinkingIcon /> {current?.name} is {view.phase === 'trade' ? 'trading' : 'betting'}…</Text>
                )}
                {view.error && <Text style={{ color: tokens.colorPaletteRedForeground1 }}>{view.error}</Text>}
              </div>
            </div>
          </div>

          {/* Wide screens: the log as a side panel */}
          <aside className="sb-panel sb-aside" aria-label="Table log">
            <Title3>Table log</Title3>
            {log}
            {keysHint}
          </aside>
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
