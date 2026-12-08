import React from 'react';
import PazaakCardComponent from '../../components/PazaakCard';
import DualCardSelection from '../../components/DualCardSelection';
import { CardBack, DeckStack, GameCard } from '../../components/svg';
import { DroidIcon, ThinkingIcon } from '../../components/icons/GameIcons';
import { SpeciesAvatar } from '../../components/avatars/SpeciesAvatar';
import { speciesFor } from '../../components/avatars/roster';
import type { PazaakCard, Player } from './types';
import { MAX_BOARD_CARDS, SETS_TO_WIN } from './gameLogic';
import './terminal.css';

type DisplayVariant = 'positive' | 'negative' | 'dual' | 'flip_2_4' | 'flip_3_6' | 'double' | 'tiebreaker' | 'variable' | undefined;

export interface PazaakTerminalProps {
  me: Player;
  opponent: Player;
  myTurn: boolean;
  playing: boolean;
  round: number;
  deckCount: number;
  canDraw: boolean;
  canEndTurn: boolean;
  canStand: boolean;
  canUseSideCard: boolean;
  /** Is the opponent an AI (shows the droid status line) */
  opponentIsAI?: boolean;
  opponentThinking?: boolean;
  /** Latest status message for the readout (AI action, prompts) */
  status?: string;
  onDraw: () => void;
  onEndTurn: () => void;
  onStand: () => void;
  onUseSideCard: (cardId: string) => void;
  onChooseSideCard: (cardId: string, modifier: 'positive' | 'negative', magnitude?: number) => void;
  /** Optional side panel content (e.g. the action log) */
  aside?: React.ReactNode;
}

const mapVariant = (card: PazaakCard): DisplayVariant => {
  if (card.isMainDeck) return undefined;
  if (card.variant === 'side') return card.value > 0 ? 'positive' : 'negative';
  return card.variant as DisplayVariant;
};

const Lamps: React.FC<{ won: number; label: string }> = ({ won, label }) => (
  <div className="pz-lamps" role="img" aria-label={`${label}: ${won} of ${SETS_TO_WIN} sets won`}>
    {Array.from({ length: SETS_TO_WIN }, (_, i) => <span key={i} className={`pz-lamp ${i < won ? 'pz-lamp--on' : ''}`} />)}
  </div>
);

const Board: React.FC<{ player: Player; active: boolean; label: string }> = ({ player, active, label }) => {
  const state = player.score > 20 ? 'bust' : player.isStanding ? 'standing' : active ? 'active' : '';
  return (
    <div className={`pz-screen pz-board ${state ? `pz-board--${state}` : ''}`} aria-label={`${label} board`}>
      {Array.from({ length: MAX_BOARD_CARDS }, (_, i) => {
        const card = player.hand[i];
        return card
          ? <PazaakCardComponent key={card.id + i} value={card.value} isMainDeck={card.isMainDeck} variant={mapVariant(card)} width="var(--pz-card)" onBoard />
          : <div key={`slot-${i}`} className="pz-slot" aria-hidden="true">{i + 1}</div>;
      })}
    </div>
  );
};

const statusChip = (p: Player) => {
  if (p.score > 20) return <span className="pz-chip" style={{ color: 'var(--red)' }}>{p.isStanding ? 'Bust' : 'Over 20'}</span>;
  if (p.isStanding) return <span className="pz-chip" style={{ color: 'var(--green)' }}>Standing</span>;
  return null;
};

/** The Pazaak play field rendered as a worn cantina terminal. */
export const PazaakTerminal: React.FC<PazaakTerminalProps> = ({
  me, opponent, myTurn, playing, round, deckCount, canDraw, canEndTurn, canStand, canUseSideCard,
  opponentIsAI, opponentThinking, status, onDraw, onEndTurn, onStand, onUseSideCard, onChooseSideCard, aside,
}) => {
  const scoreClass = (p: Player) => `pz-score pz-glow ${p.score === 20 ? 'pz-score--20' : p.score > 20 ? 'pz-score--bust' : ''}`;
  const overTwenty = me.score > 20 && !me.isStanding && playing;

  const key = (label: string, cap: string, enabled: boolean, onClick: () => void, led: string, title: string) => (
    <div
      className="pz-key"
      role="button"
      tabIndex={enabled ? 0 : -1}
      aria-disabled={!enabled}
      title={title}
      onClick={enabled ? onClick : undefined}
      onKeyDown={enabled ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } } : undefined}
    >
      <span className="pz-key-cap" style={{ color: led }}><span>{cap}</span></span>
      {label}
      <span className="pz-led" style={{ color: led }} />
    </div>
  );

  return (
    <div className="pz-shell">
    <div className={`pz-stage ${aside ? 'pz-stage--with-log' : ''}`}>
      <div
        className="pz-terminal"
        style={{ ['--pz-card' as string]: '6.4cqw', ['--pz-hand-card' as string]: '5.8cqw', ['--pz-opp-card' as string]: '4.2cqw' } as React.CSSProperties}
      >
        {/* Header: lamps, names, scores */}
        <div className="pz-header">
          <Lamps won={me.sets} label={me.name} />
          <div className="pz-screen pz-plate">
            <span className={`pz-turn-led ${myTurn && playing ? 'pz-turn-led--on' : ''}`} aria-hidden="true" />
            <span className="pz-name pz-glow">{me.name}</span>
            {statusChip(me)}
          </div>
          <div className="pz-scores">
            <span className={`pz-screen ${scoreClass(me)}`} aria-label={`Your score ${me.score}`}>{me.score}</span>
            <span className="pz-round">Round<br />{round}</span>
            <span className={`pz-screen ${scoreClass(opponent)}`} aria-label={`${opponent.name} score ${opponent.score}`}>{opponent.score}</span>
          </div>
          <div className="pz-screen pz-plate pz-plate--right">
            {statusChip(opponent)}
            {opponentIsAI && speciesFor(opponent.name) && <SpeciesAvatar species={speciesFor(opponent.name)!} size="3.2cqw" className="pz-avatar" />}
            <span className="pz-name pz-glow">{opponent.name}</span>
            <span className={`pz-turn-led ${!myTurn && playing ? 'pz-turn-led--on' : ''}`} aria-hidden="true" />
          </div>
          <Lamps won={opponent.sets} label={opponent.name} />
        </div>

        {/* Boards */}
        <div className="pz-boards">
          <Board player={me} active={myTurn && playing} label="Your" />
          <div className="pz-spine">
            <span className="pz-spine-label">Deck</span>
            <DeckStack count={deckCount} width="var(--pz-card)" onClick={onDraw} disabled={!canDraw} />
          </div>
          <Board player={opponent} active={!myTurn && playing} label={`${opponent.name}'s`} />
        </div>

        {/* Hands, controls and readout */}
        <div className="pz-lower">
          <div className="pz-screen pz-panel">
            <div className="pz-label pz-glow">Your hand</div>
            <div className="pz-hand">
              {me.dealtSideCards.length > 0 ? me.dealtSideCards.map((card, i) => {
                const disabled = !canUseSideCard || card.isUsed;
                const face = (
                  <PazaakCardComponent
                    value={card.value}
                    isMainDeck={false}
                    variant={card.variant}
                    width="var(--pz-hand-card)"
                    isUsed={card.isUsed}
                    disabled={disabled}
                    onClick={['dual', 'tiebreaker', 'variable'].includes(card.variant) ? undefined : () => onUseSideCard(card.id)}
                  />
                );
                return ['dual', 'tiebreaker', 'variable'].includes(card.variant) && !disabled
                  ? <DualCardSelection key={card.id + i} card={card} onSelect={onChooseSideCard}>{face}</DualCardSelection>
                  : <React.Fragment key={card.id + i}>{face}</React.Fragment>;
              }) : Array.from({ length: 4 }, (_, i) => (
                <GameCard key={i} width="var(--pz-hand-card)" label="Side card not dealt"><CardBack /></GameCard>
              ))}
            </div>
            <div className="pz-keys">
              {key('Draw', 'D', canDraw, onDraw, '#6dff9b', 'Draw a card from the main deck (D)')}
              {key('End turn', 'E', canEndTurn && !me.isStanding, onEndTurn, '#ffb547', 'End your turn without standing (E)')}
              {key('Stand', 'S', canStand, onStand, '#7fd8ff', 'Lock in your total (S)')}
            </div>
          </div>

          <div className="pz-screen pz-panel">
            <div className="pz-label pz-glow">{opponent.name}'s hand</div>
            <div className="pz-hand">
              {(opponent.dealtSideCards.length ? opponent.dealtSideCards : Array.from({ length: 4 }, () => null)).map((card, i) =>
                card && card.isUsed
                  ? <PazaakCardComponent key={i} value={card.value} isMainDeck={false} variant={card.variant} width="var(--pz-opp-card)" isUsed />
                  : <GameCard key={i} width="var(--pz-opp-card)" label="Hidden side card"><CardBack tint="#ffb547" /></GameCard>,
              )}
            </div>
            <div className="pz-screen pz-readout" aria-live="polite">
              {overTwenty ? (
                <div className="pz-readout-line pz-readout-line--warn pz-glow">Over 20 · play a side card or you bust</div>
              ) : myTurn && playing ? (
                <div className="pz-readout-line pz-glow"><span className="pz-caret">{canDraw ? 'Your turn · draw a card' : 'Play a side card, stand or end turn'}</span></div>
              ) : opponentThinking ? (
                <div className="pz-readout-line pz-glow">{opponentIsAI && <DroidIcon />} {opponent.name} is thinking <ThinkingIcon /></div>
              ) : (
                <div className="pz-readout-line pz-readout-dim">Waiting for {opponent.name}</div>
              )}
              {status && <div className="pz-readout-line pz-readout-dim">{opponentIsAI && <DroidIcon />} {status}</div>}
            </div>
          </div>
        </div>
      </div>
      {aside && <aside className="pz-log" aria-label="Game log">{aside}</aside>}
    </div>
    </div>
  );
};

export default PazaakTerminal;
