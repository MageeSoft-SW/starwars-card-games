// The Dejarik table for one viewer. Local play (vs AI or two players on one screen) and online
// play both drive it through props: the viewer controls `mySides` and sends actions with `dispatch`.

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Card, FluentProvider, Switch, Text, Title3, Tooltip, makeStyles, tokens } from '@fluentui/react-components';
import { Book20Regular, Flag20Regular, Home20Regular } from '@fluentui/react-icons';
import { tableTheme } from '../../theme/appTheme';
import { FLUID_TYPE, TableSurface } from '../../components/svg';
import { rankFor } from '../../components/setup/ranks';
import { GameLog, type LogEntry, type LogTone } from '../../components/GameLog';
import ResultBanner from '../../components/ResultBanner';
import { SpeciesAvatar } from '../../components/avatars/SpeciesAvatar';
import { speciesFor } from '../../components/avatars/roster';
import { BustIcon, DotIcon, ThinkingIcon, VictoryIcon, VoidIcon, EndTurnIcon } from '../../components/icons/GameIcons';
import { useScreenActive } from '../../screenActive';
import { sfx } from '../../audio/sfx';
import { useNewEntries } from '../../audio/useNewEntries';
import { TEAM, TYPES, TYPE_INFO, creatureName, other, type PieceType, type Side } from './board';
import { pieceOptions, pieceReach, reasonText, threatenedSpaces, type DejarikAction, type DejarikLogItem, type DejarikPiece, type DejarikState } from './engine';
import { DejarikBoard } from './DejarikBoard';
import { CreatureIcon, TEAM_COLOR } from './DejarikArt';
import { LAST_PIECE_TURNS } from './core';
import './dejarik.css';

const useStyles = makeStyles({
  root: { ...FLUID_TYPE, position: 'relative', height: '100%', width: '100%', overflow: 'hidden', backgroundColor: '#05090f', color: tokens.colorNeutralForeground1 },
  overlay: {
    position: 'absolute', inset: 0, zIndex: 20, display: 'flex', alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(2, 5, 10, 0.72)', backdropFilter: 'blur(3px)', padding: 'calc(2 * var(--vw))',
  },
  overlayCard: { maxWidth: 'min(720px, calc(92 * var(--vw)))', padding: 'clamp(16px, calc(1.6 * var(--vw)), 40px)', display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM, alignItems: 'center' },
  row: { display: 'flex', gap: tokens.spacingHorizontalS, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' },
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

export interface DejarikMatchProps {
  view: DejarikState;
  /** Sides this viewer moves: one side vs AI or online, both on a shared screen */
  mySides: Side[];
  dispatch: (action: DejarikAction) => void;
  onExit: () => void;
  onOpenRules: () => void;
  onPlayAgain?: () => void;
  onChangeSettings?: () => void;
  /** Shown on the game-over card when this viewer can't restart (online guest) */
  waitingText?: string;
  /** Extra status (e.g. online room info) */
  status?: React.ReactNode;
}

export const DejarikMatch: React.FC<DejarikMatchProps> = ({ view, mySides, dispatch: send, onExit, onOpenRules, onPlayAgain, onChangeSettings, waitingText, status }) => {
  const styles = useStyles();
  const screenActive = useScreenActive();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showDanger, setShowDanger] = useState(true);
  const [chartPick, setChartPick] = useState<PieceType>('brute');
  const [hoverSpace, setHoverSpace] = useState<number | null>(null);
  const shared = mySides.length > 1;
  const mySide = shared ? null : mySides[0];

  // ---- Sound ----
  useNewEntries(view.log, e => String(e.id), e => {
    if (!screenActive) return;
    switch (e.kind) {
      case 'move': sfx.cardPlace(); break;
      case 'capture': sfx.bust(); break;
      case 'chain': sfx.bust(); setTimeout(() => sfx.perfect(), 180); break;
      case 'warn': sfx.voided(); break;
      case 'win': if (shared || (e.side !== null && mySides.includes(e.side))) sfx.win(); else sfx.lose(); break;
      default: break;
    }
  });
  const myTurn = !view.over && mySides.includes(view.toMove);
  const prevMine = React.useRef(false);
  useEffect(() => {
    if (screenActive && !shared && myTurn && !prevMine.current) sfx.yourTurn();
    prevMine.current = myTurn;
  }, [myTurn, screenActive, shared]);

  // A chain or a Scout's second action locks selection to that piece
  const activeId = view.pending?.pieceId ?? selectedId;
  const opts = useMemo(() => (activeId && myTurn ? pieceOptions(view, activeId) : { moves: [], attacks: [] }), [view, activeId, myTurn]);
  // A Scout may step off its space and back again; that is its own button, so clicking the
  // selected piece only ever deselects it instead of spending the turn
  const activeSpace = view.pieces.find(p => p.id === activeId)?.space;
  const boardMoves = useMemo(() => opts.moves.filter(s => s !== activeSpace), [opts.moves, activeSpace]);
  const canStepBack = activeSpace !== undefined && opts.moves.includes(activeSpace);
  // Hovering any creature (yours or the opponent's) previews where it could move and attack
  const hoverPiece = hoverSpace === null ? undefined : view.pieces.find(p => p.space === hoverSpace && p.id !== activeId);
  const preview = useMemo(() => (hoverPiece && !view.over ? pieceReach(view, hoverPiece.id) : null), [view, hoverPiece]);
  const danger = useMemo(() => (showDanger && myTurn ? threatenedSpaces(view, other(view.toMove)) : null), [view, showDanger, myTurn]);

  const dispatch = useCallback((action: DejarikAction) => {
    send(action);
    setSelectedId(null);
  }, [send]);

  const selectable = useCallback((p: DejarikPiece) => myTurn && p.side === view.toMove && (!view.pending || view.pending.pieceId === p.id), [view, myTurn]);

  const onSpace = (space: number) => {
    if (!myTurn) return;
    if (activeId && opts.attacks.includes(space)) { dispatch({ type: 'ATTACK', pieceId: activeId, to: space }); return; }
    if (activeId && boardMoves.includes(space)) { dispatch({ type: 'MOVE', pieceId: activeId, to: space }); return; }
    const p = view.pieces.find(x => x.space === space);
    if (p && selectable(p)) { sfx.click(); setSelectedId(prev => (prev === p.id ? null : p.id)); return; }
    if (!view.pending) setSelectedId(null);
  };

  // Keyboard: 1–4 select Brute/Predator/Scout/Guardian, E ends an unfinished turn, Esc clears the selection
  useEffect(() => {
    if (!screenActive || !myTurn) return;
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
  }, [view, myTurn, screenActive, dispatch]);

  const toMove = view.players[view.toMove];
  const selectedPiece = view.pieces.find(p => p.id === activeId);
  const chartKind: PieceType = selectedPiece?.type ?? chartPick;
  const prompt = view.over
    ? 'Game over'
    : !myTurn
      ? null
      : view.pending?.chain
        ? 'Chain attack: take another piece or end your turn'
        : view.pending?.canAttack
          ? 'Your Scout may attack now, or end your turn'
          : view.pending?.canMove
            ? 'Your Scout may move now, or end your turn'
            : selectedPiece
              ? `${creatureName(selectedPiece.side, selectedPiece.type)} (${TYPE_INFO[selectedPiece.type].name}): green to move, red to attack`
              : 'Select one of your creatures. Hover any creature to see its reach';

  const playerRow = (side: Side) => {
    const slot = view.players[side];
    const alive = view.pieces.filter(p => p.side === side);
    const species = slot.isAI ? speciesFor(slot.name) : undefined;
    const active = !view.over && view.toMove === side;
    const counter = view.lastPiece[side];
    const isMe = side === mySide;
    return (
      <div className={`dj-player${active ? ' dj-player--active' : ''}`} style={{ '--team': TEAM_COLOR[side] } as React.CSSProperties}>
        {species ? <SpeciesAvatar species={species} size="2.6em" /> : <span className="dj-swatch" aria-hidden="true" />}
        <div className="dj-player-body">
          <Text weight="semibold">{slot.name}{slot.isAI ? ` · ${rankFor(slot.difficulty ?? 'medium').title}` : ''}{isMe && slot.name !== 'You' ? ' (you)' : ''}</Text>
          <div className="dj-roster" aria-label={`${alive.length} creatures left`}>
            {TYPES.map(type => {
              const live = alive.some(p => p.type === type);
              return <span key={type} className={live ? '' : 'dj-gone'}><CreatureIcon kind={TEAM[side][type].id} color={TEAM_COLOR[side]} size="1.6em" title={`${creatureName(side, type)}${live ? '' : ' (taken)'}`} /></span>;
            })}
          </div>
          {counter > 0 && !view.over && <Text size={200} className="dj-warn">Sudden death: {LAST_PIECE_TURNS - counter} turn{LAST_PIECE_TURNS - counter === 1 ? '' : 's'} left to take a piece</Text>}
        </div>
        {active && isMe && <span className="dj-turn-tag">Your turn</span>}
        {active && !isMe && <span className="dj-turn-tag">{slot.isAI ? <><ThinkingIcon /> thinking</> : shared ? 'To move' : <><ThinkingIcon /> their turn</>}</span>}
      </div>
    );
  };

  const logEntries = [...view.log].reverse().slice(0, 60).map((e): LogEntry => ({
    key: String(e.id), icon: LOG_STYLE[e.kind].icon, tone: LOG_STYLE[e.kind].tone, who: e.side ? view.players[e.side].name : 'Board', text: e.text,
  }));

  const winner = view.over?.winner ?? null;
  const iWon = winner !== null && winner === mySide;
  // The viewer's own side sits at the bottom of the board
  const flipped = mySide === 'red';
  const topSide: Side = flipped ? 'blue' : 'red';

  return (
    <FluentProvider theme={tableTheme} style={{ height: '100%', width: '100%', backgroundColor: 'transparent' }}>
      <div className={styles.root}>
        <TableSurface accent="#7fd8ff" />
        <div className="dj-shell">
          <div className="dj-layout">
            <div className="dj-board-wrap">
              <DejarikBoard state={view} flipped={flipped} selectedId={activeId} moves={boardMoves} attacks={opts.attacks} preview={preview} hoveredId={hoverPiece?.id ?? null} danger={danger} selectable={selectable} onSpace={onSpace} onHover={setHoverSpace} />
            </div>

            <aside className="dj-side">
              <div className="dj-panel dj-status">
                <div className="dj-tools">
                  <Tooltip content="Leave the board" relationship="label"><Button icon={<Home20Regular />} onClick={onExit} /></Tooltip>
                  <Tooltip content="Rules" relationship="label"><Button icon={<Book20Regular />} onClick={onOpenRules} /></Tooltip>
                  <Switch label="Show danger" checked={showDanger} onChange={(_, d) => setShowDanger(d.checked)} />
                  {!view.over && (mySide || myTurn) && (
                    <Tooltip content="Resign this game" relationship="label">
                      <Button appearance="subtle" icon={<Flag20Regular />} onClick={() => dispatch({ type: 'RESIGN', side: mySide ?? view.toMove })} />
                    </Tooltip>
                  )}
                </div>
                {playerRow(topSide)}
                {playerRow(other(topSide))}
                <div className="dj-prompt" aria-live="polite">
                  {prompt
                    ? <Text>{shared && myTurn ? `${toMove.name}: ` : ''}{prompt}</Text>
                    : <Text><ThinkingIcon /> {toMove.name} is deciding…</Text>}
                  {canStepBack && myTurn && activeId && (
                    <Tooltip content="Scouts may move off their space and straight back again. This uses your move." relationship="description">
                      <Button onClick={() => dispatch({ type: 'MOVE', pieceId: activeId, to: activeSpace! })}>Step out and back</Button>
                    </Tooltip>
                  )}
                  {view.pending && myTurn && <Button appearance="primary" onClick={() => dispatch({ type: 'END_TURN' })}>End turn (E)</Button>}
                </div>
                {status}
              </div>

              <div className="dj-panel dj-chart" aria-label="Creature chart">
                <div className="dj-chart-grid">
                  {TYPES.map((type, i) => (
                    <button
                      key={type}
                      type="button"
                      className={`dj-chart-chip${chartKind === type ? ' dj-chart-chip--on' : ''}`}
                      onClick={() => setChartPick(type)}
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
                tone={winner === null ? 'neutral' : shared || iWon ? 'gold' : 'bad'}
                title={winner === null ? 'Draw' : iWon ? 'You win' : `${view.players[winner].name} wins`}
                subtitle={reasonText(view.over.reason)}
              />
              <div className={styles.row}>
                {onPlayAgain && <Button appearance="primary" size="large" onClick={onPlayAgain}>Play again</Button>}
                {onChangeSettings && <Button size="large" onClick={onChangeSettings}>Change settings</Button>}
                {waitingText && <Text><ThinkingIcon /> {waitingText}</Text>}
                <Button size="large" icon={<Home20Regular />} onClick={onExit}>Home</Button>
              </div>
            </Card>
          </div>
        )}
      </div>
    </FluentProvider>
  );
};

export default DejarikMatch;
