import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Card, FluentProvider, Switch, Text, Title3, Tooltip, makeStyles, tokens } from '@fluentui/react-components';
import { ArrowRight24Regular, Book20Regular, Flag20Regular, Home20Regular } from '@fluentui/react-icons';
import { tableTheme } from '../../theme/appTheme';
import { FLUID_TYPE, TableSurface } from '../../components/svg';
import { OptionPills, RankPicker, SetupScreen, SetupSection } from '../../components/setup/SetupScreen';
import { rankFor, type Difficulty } from '../../components/setup/ranks';
import { GameLog, type LogEntry, type LogTone } from '../../components/GameLog';
import ResultBanner from '../../components/ResultBanner';
import { SpeciesAvatar } from '../../components/avatars/SpeciesAvatar';
import { speciesFor } from '../../components/avatars/roster';
import { BustIcon, DotIcon, ThinkingIcon, VictoryIcon, VoidIcon, EndTurnIcon } from '../../components/icons/GameIcons';
import { useScreenActive } from '../../screenActive';
import { sfx } from '../../audio/sfx';
import { useNewEntries } from '../../audio/useNewEntries';
import { TEAM, TYPES, TYPE_INFO, creatureName, other, type PieceType, type Side } from './board';
import { pieceOptions, reasonText, threatenedSpaces, type DejarikLogItem, type DejarikPiece, type DejarikState, type PlayerSlot } from './engine';
import { DejarikGame } from './gameLogic';
import { DejarikBoard } from './DejarikBoard';
import { CreatureIcon, TEAM_COLOR } from './DejarikArt';
import { LAST_PIECE_TURNS } from './core';
import './dejarik.css';

const AI_DELAY_MS = 750;
const AI_CHAIN_DELAY_MS = 650;

type Mode = 'ai' | 'local';
type FirstChoice = 'you' | 'them' | 'random';

const useStyles = makeStyles({
  root: { ...FLUID_TYPE, position: 'relative', height: '100%', width: '100%', overflow: 'hidden', backgroundColor: '#05090f', color: tokens.colorNeutralForeground1 },
  setupCta: { minHeight: 'clamp(44px, calc(3 * var(--vw)), 80px)', paddingInline: 'clamp(20px, calc(1.8 * var(--vw)), 48px)', fontSize: tokens.fontSizeBase500 },
  overlay: {
    position: 'absolute', inset: 0, zIndex: 20, display: 'flex', alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(2, 5, 10, 0.72)', backdropFilter: 'blur(3px)', padding: 'calc(2 * var(--vw))',
  },
  overlayCard: { maxWidth: 'min(720px, calc(92 * var(--vw)))', padding: 'clamp(16px, calc(1.6 * var(--vw)), 40px)', display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM, alignItems: 'center' },
  row: { display: 'flex', gap: tokens.spacingHorizontalS, flexWrap: 'wrap', justifyContent: 'center' },
});

const LOG_STYLE: Record<DejarikLogItem['kind'], { icon: React.ReactNode; tone: LogTone }> = {
  start: { icon: <DotIcon />, tone: 'neutral' },
  move: { icon: <EndTurnIcon />, tone: 'brand' },
  capture: { icon: <BustIcon />, tone: 'bad' },
  chain: { icon: <BustIcon />, tone: 'gold' },
  pass: { icon: <VoidIcon />, tone: 'neutral' },
  warn: { icon: <VoidIcon />, tone: 'gold' },
  win: { icon: <VictoryIcon />, tone: 'good' },
  draw: { icon: <DotIcon />, tone: 'neutral' },
};

interface Props { onExit: () => void; onOpenRules: () => void }

const DejarikGameLayout: React.FC<Props> = ({ onExit, onOpenRules }) => {
  const styles = useStyles();
  const screenActive = useScreenActive();
  const [game, setGame] = useState<DejarikGame | null>(null);
  const [view, setView] = useState<DejarikState | null>(null);
  const [mode, setMode] = useState<Mode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [first, setFirst] = useState<FirstChoice>('you');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showDanger, setShowDanger] = useState(true);
  const [chartPick, setChartPick] = useState<PieceType>('brute');

  const refresh = useCallback((g: DejarikGame) => setView(g.getState()), []);

  const start = () => {
    const opponentName = rankFor(difficulty).opponentName;
    const players: Record<Side, PlayerSlot> = mode === 'ai'
      ? { blue: { name: 'You', isAI: false }, red: { name: opponentName, isAI: true, difficulty } }
      : { blue: { name: 'Blue', isAI: false }, red: { name: 'Red', isAI: false } };
    const firstSide: Side = first === 'you' ? 'blue' : first === 'them' ? 'red' : Math.random() < 0.5 ? 'blue' : 'red';
    const g = new DejarikGame(players, firstSide);
    setGame(g);
    setSelectedId(null);
    refresh(g);
  };

  // ---- Sound ----
  const isMine = (side: Side | null) => side !== null && view !== null && !view.players[side].isAI;
  useNewEntries(view?.log, e => String(e.id), e => {
    if (!screenActive) return;
    switch (e.kind) {
      case 'move': sfx.cardPlace(); break;
      case 'capture': sfx.bust(); break;
      case 'chain': sfx.bust(); setTimeout(() => sfx.perfect(), 180); break;
      case 'warn': sfx.voided(); break;
      case 'win': if (mode === 'local' || isMine(e.side)) sfx.win(); else sfx.lose(); break;
      default: break;
    }
  });
  const humanTurn = Boolean(view && !view.over && !view.players[view.toMove].isAI);
  const prevHuman = React.useRef(false);
  useEffect(() => {
    if (screenActive && mode === 'ai' && humanTurn && !prevHuman.current) sfx.yourTurn();
    prevHuman.current = humanTurn;
  }, [humanTurn, screenActive, mode]);

  // ---- AI ----
  useEffect(() => {
    if (!game || !view || !screenActive || !game.isAITurn()) return;
    const t = setTimeout(() => { game.processAIStep(); refresh(game); }, view.pending ? AI_CHAIN_DELAY_MS : AI_DELAY_MS);
    return () => clearTimeout(t);
  }, [game, view, refresh, screenActive]);

  // A chain locks selection to the capturing piece
  const activeId = view?.pending?.pieceId ?? selectedId;
  const opts = useMemo(() => (view && activeId && humanTurn ? pieceOptions(view, activeId) : { moves: [], attacks: [] }), [view, activeId, humanTurn]);
  const danger = useMemo(() => (view && showDanger && humanTurn ? threatenedSpaces(view, other(view.toMove)) : null), [view, showDanger, humanTurn]);

  const dispatch = useCallback((action: Parameters<DejarikGame['dispatch']>[0]) => {
    if (!game) return;
    const next = game.dispatch(action);
    if (!next.error) setSelectedId(null);
    refresh(game);
  }, [game, refresh]);

  const selectable = useCallback((p: DejarikPiece) => Boolean(view && humanTurn && p.side === view.toMove && (!view.pending || view.pending.pieceId === p.id)), [view, humanTurn]);

  const onSpace = (space: number) => {
    if (!view || !humanTurn) return;
    if (activeId && opts.attacks.includes(space)) { dispatch({ type: 'ATTACK', pieceId: activeId, to: space }); return; }
    if (activeId && opts.moves.includes(space)) { dispatch({ type: 'MOVE', pieceId: activeId, to: space }); return; }
    const p = view.pieces.find(x => x.space === space);
    if (p && selectable(p)) { sfx.click(); setSelectedId(prev => (prev === p.id ? null : p.id)); return; }
    if (!view.pending) setSelectedId(null);
  };

  // Keyboard: 1–4 select Brute/Predator/Scout/Guardian, E ends an unfinished turn, Esc clears the selection
  useEffect(() => {
    if (!screenActive || !view || !humanTurn) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      const k = e.key.toLowerCase();
      if (k === 'escape' && !view.pending) setSelectedId(null);
      else if (k === 'e' && view.pending) dispatch({ type: 'END_TURN' });
      else if (/^[1-4]$/.test(k) && !view.pending) {
        const type = TYPES[Number(k) - 1];
        const p = view.pieces.find(x => x.side === view.toMove && x.type === type);
        if (p) setSelectedId(p.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, humanTurn, screenActive, dispatch]);

  // ---------- setup ----------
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

  const toMove = view.players[view.toMove];
  const selectedPiece = view.pieces.find(p => p.id === activeId);
  const chartKind: PieceType = selectedPiece?.type ?? chartPick;
  const setChartKind = setChartPick;
  const prompt = view.over
    ? 'Game over'
    : !humanTurn
      ? null
      : view.pending?.chain
        ? 'Chain attack: take another piece or end your turn'
        : view.pending?.canAttack
          ? 'Your Scout may attack now, or end your turn'
          : view.pending?.canMove
            ? 'Your Scout may move now, or end your turn'
            : selectedPiece
              ? `${creatureName(selectedPiece.side, selectedPiece.type)} (${TYPE_INFO[selectedPiece.type].name}): green to move, red to attack`
              : 'Select one of your creatures';

  const playerRow = (side: Side) => {
    const slot = view.players[side];
    const alive = view.pieces.filter(p => p.side === side);
    const species = slot.isAI ? speciesFor(slot.name) : undefined;
    const active = !view.over && view.toMove === side;
    const counter = view.lastPiece[side];
    return (
      <div className={`dj-player${active ? ' dj-player--active' : ''}`} style={{ '--team': TEAM_COLOR[side] } as React.CSSProperties}>
        {species ? <SpeciesAvatar species={species} size="2.6em" /> : <span className="dj-swatch" aria-hidden="true" />}
        <div className="dj-player-body">
          <Text weight="semibold">{slot.name}{slot.isAI ? ` · ${rankFor(slot.difficulty ?? 'medium').title}` : ''}</Text>
          <div className="dj-roster" aria-label={`${alive.length} creatures left`}>
            {TYPES.map(type => {
              const live = alive.some(p => p.type === type);
              return <span key={type} className={live ? '' : 'dj-gone'}><CreatureIcon kind={TEAM[side][type].id} color={TEAM_COLOR[side]} size="1.6em" title={`${creatureName(side, type)}${live ? '' : ' (taken)'}`} /></span>;
            })}
          </div>
          {counter > 0 && !view.over && <Text size={200} className="dj-warn">Sudden death: {LAST_PIECE_TURNS - counter} turn{LAST_PIECE_TURNS - counter === 1 ? '' : 's'} left to take a piece</Text>}
        </div>
        {active && !slot.isAI && mode === 'ai' && <span className="dj-turn-tag">Your turn</span>}
        {active && (slot.isAI || mode === 'local') && <span className="dj-turn-tag">{slot.isAI ? <><ThinkingIcon /> thinking</> : 'To move'}</span>}
      </div>
    );
  };

  const logEntries = [...view.log].reverse().slice(0, 60).map((e): LogEntry => ({
    key: String(e.id), icon: LOG_STYLE[e.kind].icon, tone: LOG_STYLE[e.kind].tone, who: e.side ? view.players[e.side].name : 'Board', text: e.text,
  }));

  const winnerIsHuman = view.over?.winner ? !view.players[view.over.winner].isAI : false;

  return (
    <FluentProvider theme={tableTheme} style={{ height: '100%', width: '100%', backgroundColor: 'transparent' }}>
      <div className={styles.root}>
        <TableSurface accent="#7fd8ff" />
        <div className="dj-shell">
          <div className="dj-layout">
            <div className="dj-board-wrap">
              <DejarikBoard state={view} selectedId={activeId} moves={opts.moves} attacks={opts.attacks} danger={danger} selectable={selectable} onSpace={onSpace} />
            </div>

            <aside className="dj-side">
              <div className="dj-panel dj-status">
                <div className="dj-tools">
                  <Tooltip content="Leave the board" relationship="label"><Button icon={<Home20Regular />} onClick={onExit} /></Tooltip>
                  <Tooltip content="Rules" relationship="label"><Button icon={<Book20Regular />} onClick={onOpenRules} /></Tooltip>
                  <Switch label="Show danger" checked={showDanger} onChange={(_, d) => setShowDanger(d.checked)} />
                  {!view.over && (
                    <Tooltip content="Resign this game" relationship="label">
                      <Button appearance="subtle" icon={<Flag20Regular />} onClick={() => dispatch({ type: 'RESIGN', side: mode === 'ai' ? 'blue' : view.toMove })} />
                    </Tooltip>
                  )}
                </div>
                {playerRow('red')}
                {playerRow('blue')}
                <div className="dj-prompt" aria-live="polite">
                  {prompt
                    ? <Text>{mode === 'local' && humanTurn ? `${toMove.name}: ` : ''}{prompt}</Text>
                    : <Text><ThinkingIcon /> {toMove.name} is deciding…</Text>}
                  {view.pending && humanTurn && <Button appearance="primary" onClick={() => dispatch({ type: 'END_TURN' })}>End turn (E)</Button>}
                </div>
              </div>

              <div className="dj-panel dj-chart" aria-label="Creature chart">
                <div className="dj-chart-grid">
                  {TYPES.map((type, i) => (
                    <button
                      key={type}
                      type="button"
                      className={`dj-chart-chip${chartKind === type ? ' dj-chart-chip--on' : ''}`}
                      onClick={() => setChartKind(type)}
                      aria-pressed={chartKind === type}
                    >
                      <CreatureIcon kind={TEAM.blue[type].id} color={TEAM_COLOR.blue} size="1.6em" />
                      <CreatureIcon kind={TEAM.red[type].id} color={TEAM_COLOR.red} size="1.6em" />
                      <span>{i + 1}. {TYPE_INFO[type].name}</span>
                    </button>
                  ))}
                </div>
                <div className="dj-chart-detail">
                  <Text size={200} block><strong>{TEAM.blue[chartKind].name} / {TEAM.red[chartKind].name}</strong></Text>
                  <Text size={200} block><strong>Move:</strong> {TYPE_INFO[chartKind].move}</Text>
                  <Text size={200} block><strong>Attack:</strong> {TYPE_INFO[chartKind].attack}</Text>
                </div>
              </div>

              <div className="dj-panel dj-logpanel">
                <Title3>Board log</Title3>
                <GameLog className="dj-log" label="Board log" entries={logEntries} />
              </div>
            </aside>
          </div>
        </div>

        {view.over && (
          <div className={styles.overlay}>
            <Card className={styles.overlayCard}>
              <ResultBanner
                icon={<VictoryIcon size="55%" />}
                tone={view.over.winner === null ? 'neutral' : mode === 'local' || winnerIsHuman ? 'gold' : 'bad'}
                title={view.over.winner === null ? 'Draw' : mode === 'local' ? `${view.players[view.over.winner].name} wins` : winnerIsHuman ? 'You win' : `${view.players[view.over.winner].name} wins`}
                subtitle={reasonText(view.over.reason)}
              />
              <div className={styles.row}>
                <Button appearance="primary" size="large" onClick={start}>Play again</Button>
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

export default DejarikGameLayout;
