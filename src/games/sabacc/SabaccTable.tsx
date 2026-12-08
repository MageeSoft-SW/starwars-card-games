import React, { useLayoutEffect, useRef, useState } from 'react';
import { Tooltip } from '@fluentui/react-components';
import { CardBack, ChipStack, DeckStack, GameCard, SabaccCardFace, SpikeDie } from '../../components/svg';
import { DroidIcon, ThinkingIcon } from '../../components/icons/GameIcons';
import { SpeciesAvatar } from '../../components/avatars/SpeciesAvatar';
import { speciesFor } from '../../components/avatars/roster';
import { describeCard } from './deck';
import { clampBox, extentAlong, opponentSeats, tableGeometry, type TableGeometry, type Vec } from './tableGeometry';
import type { HandEvaluation, SabaccCard, SabaccPlayer, SabaccState } from './types';
import './sabaccTable.css';

// Sizes in table units (`u`, see tableGeometry): kept here so the geometry and CSS agree.
const OPP_PLATE = { w: 19, h: 5.6 };
const OPP_CARD_W = 4;
const OPP_CARD_STEP = 2.7;
const HUMAN_CARD_W = 7.4;
const HUMAN_CARD_GAP = 0.7;
const HUMAN_PLATE = { w: 17, h: 10.4 };
const BET = { w: 7, h: 3.4 };
const CARD_RATIO = 1.4;

export interface SabaccTableProps {
  view: SabaccState;
  humanId: string;
  evaluation: HandEvaluation | null;
  selectedCardId: string | null;
  /** True while the human may pick cards / use the piles (their trade turn) */
  canTrade: boolean;
  onToggleCard: (cardId: string) => void;
  onDrawPile: () => void;
  onDiscardPile: () => void;
  /** Absolutely positioned content drawn over the table box (e.g. the log drawer) */
  overlay?: React.ReactNode;
  /** Small controls tucked into the empty top corners outside the rail */
  cornerLeft?: React.ReactNode;
  cornerRight?: React.ReactNode;
}

const SabaccCardView: React.FC<{ card: SabaccCard; width: string; selected?: boolean; onClick?: () => void }> = ({ card, width, selected, onClick }) => (
  <GameCard width={width} label={describeCard(card)} title={describeCard(card)} interactive={Boolean(onClick)} selected={selected} onClick={onClick}>
    <SabaccCardFace value={card.value} suit={card.suit} />
  </GameCard>
);

/** Measure an element's content box. */
function useBoxSize<T extends HTMLElement>(): [React.RefObject<T | null>, { w: number; h: number }] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setSize(prev => {
      const w = Math.round(el.clientWidth);
      const h = Math.round(el.clientHeight);
      return prev.w === w && prev.h === h ? prev : { w, h };
    });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size];
}

const at = (p: Vec, extra?: React.CSSProperties): React.CSSProperties => ({ left: p.x, top: p.y, ...extra });
const add = (p: Vec, n: Vec, d: number): Vec => ({ x: p.x + n.x * d, y: p.y + n.y * d });

/** Chips a player has pushed in during the current betting round. */
const BetStack: React.FC<{ amount: number; pos: Vec; u: number; name: string }> = ({ amount, pos, u, name }) => (
  <div className="sb-bet" style={at(pos)} aria-label={`${name} bet ${amount}`}>
    <ChipStack amount={amount} color="red" label={`${name} bet`} size={Math.round(2.4 * u)} />
    <span className="sb-bet-amount">{amount}</span>
  </div>
);

const statusLabel = (p: SabaccPlayer) => (p.status === 'junked' ? 'Junked' : p.status === 'out' ? 'Out' : null);

/** Top-down Corellian Spike Sabacc table: stadium felt, seats around the rail, piles/pots/dice in the middle. */
export const SabaccTable: React.FC<SabaccTableProps> = ({
  view, humanId, evaluation, selectedCardId, canTrade, onToggleCard, onDrawPile, onDiscardPile, overlay, cornerLeft, cornerRight,
}) => {
  const [boxRef, size] = useBoxSize<HTMLDivElement>();
  const g: TableGeometry | null = size.w > 0 && size.h > 0 ? tableGeometry(size.w, size.h) : null;
  const u = g?.u ?? 10;

  const me = view.players.find(p => p.id === humanId);
  const opponents = view.players.filter(p => p.id !== humanId);
  const acting = view.phase === 'trade' || view.phase === 'bet';
  const current = acting ? view.players[view.currentPlayerIndex] : undefined;
  const dealerId = view.players[view.dealerIndex]?.id;
  const topDiscard = view.discardPile.at(-1);
  const revealed = new Map((view.phase === 'handEnd' && view.showdown ? view.showdown.entries : []).map(e => [e.playerId, e.hand]));
  const showBets = view.phase === 'bet';

  let body: React.ReactNode = null;
  if (g && me) {
    const seats = opponentSeats(g, opponents.length);
    const oppCardW = OPP_CARD_W * u;
    const oppCardH = oppCardW * CARD_RATIO;

    const oppNodes = opponents.map((p, i) => {
      const seat = seats[i];
      const plateW = OPP_PLATE.w * u;
      const plateH = OPP_PLATE.h * u;
      const plate = clampBox(g, seat.rim, plateW, plateH, 0.3 * u);
      const inward: Vec = { x: -seat.normal.x, y: -seat.normal.y };
      const cardsAt = add(plate, inward, extentAlong(seat.normal, plateW, plateH) + 1.6 * u + oppCardH / 2);
      const isCurrent = current?.id === p.id;
      const shown = revealed.get(p.id);
      const count = shown ? shown.length : p.status === 'active' ? p.handCount : 0;
      const fanW = oppCardW + Math.max(0, count - 1) * OPP_CARD_STEP * u;
      // Bets sit beside the cards (along the rail), away from the centre piles: to the right on
      // the top edge, below the cards on the ends.
      let tangent: Vec = { x: -seat.normal.y, y: seat.normal.x };
      if (tangent.y < -0.01 || (Math.abs(tangent.y) <= 0.01 && tangent.x < 0)) tangent = { x: -tangent.x, y: -tangent.y };
      const betAt = add(cardsAt, tangent, fanW / 2 + 0.8 * u + extentAlong(tangent, BET.w * u, BET.h * u));
      const status = statusLabel(p);
      const species = p.isAI ? speciesFor(p.name) : undefined;
      return (
        <React.Fragment key={p.id}>
          {isCurrent && <div className="sb-spot" style={at(cardsAt)} aria-hidden="true" />}
          <div
            className="sb-fan"
            style={at(cardsAt, { width: fanW, height: oppCardH, transform: `translate(-50%, -50%) rotate(${seat.rotation}deg)` })}
            aria-label={shown ? `${p.name}'s hand` : `${p.name}: ${count} hidden cards`}
            role="img"
          >
            {Array.from({ length: count }, (_, c) => (
              <div key={shown?.[c]?.id ?? c} className="sb-fan-card" style={{ left: c * OPP_CARD_STEP * u, width: oppCardW }}>
                {shown
                  ? <SabaccCardView card={shown[c]} width="100%" />
                  : <GameCard width="100%" label="Hidden card"><CardBack tint="#ffcc47" /></GameCard>}
              </div>
            ))}
          </div>
          {showBets && p.committedThisPhase > 0 && <BetStack amount={p.committedThisPhase} pos={betAt} u={u} name={p.name} />}
          <div
            className={`sb-plate sb-plate--seat ${isCurrent ? 'sb-plate--active' : ''} ${p.status !== 'active' ? 'sb-plate--idle' : ''}`}
            style={at(plate, { width: plateW, height: plateH })}
            aria-label={`${p.name}, ${p.credits} credits${status ? `, ${status}` : ''}${isCurrent ? ', to act' : ''}`}
          >
            {species && <SpeciesAvatar species={species} size="calc(var(--u) * 4.3)" className="sb-avatar" />}
            <div className="sb-plate-body">
            <div className="sb-plate-row">
              {p.isAI && !species && <DroidIcon className="sb-plate-icon" aria-hidden="true" />}
              <span className="sb-plate-name">{p.name}</span>
              {dealerId === p.id && <Tooltip content="Dealer" relationship="label"><span className="sb-dealer">D</span></Tooltip>}
            </div>
            <div className="sb-plate-row">
              <span className="sb-credits">{p.credits}<small> cr</small></span>
              {status
                ? <span className={`sb-tag ${p.status === 'junked' ? 'sb-tag--bad' : ''}`}>{status}</span>
                : isCurrent
                  ? <span className="sb-plate-action sb-plate-action--live"><ThinkingIcon title="Thinking" /> {view.phase === 'trade' ? 'trading' : 'betting'}</span>
                  : <span className="sb-plate-action" title={p.lastAction}>{p.lastAction ?? ''}</span>}
            </div>
            </div>
          </div>
        </React.Fragment>
      );
    });

    // ---- Human seat: bottom centre ----
    const hw = HUMAN_CARD_W * u;
    const hh = hw * CARD_RATIO;
    const handBottom = g.height - 1.1 * u;
    const handCenter: Vec = { x: g.cx, y: handBottom - hh / 2 };
    const maxHandW = 5 * hw + 4 * HUMAN_CARD_GAP * u;
    const plateW = HUMAN_PLATE.w * u;
    const plateH = HUMAN_PLATE.h * u;
    const handW = Math.max(3, me.status === 'active' ? me.hand.length : 0) * (hw + HUMAN_CARD_GAP * u) - HUMAN_CARD_GAP * u;
    const myPlate = clampBox(g, { x: g.cx - handW / 2 - 2 * u - plateW / 2, y: handBottom - plateH / 2 }, plateW, plateH, 0.3 * u);
    const myBet: Vec = { x: g.cx, y: handBottom - hh - 1.2 * u - (BET.h * u) / 2 };
    const myTurn = current?.id === humanId;
    const myStatus = statusLabel(me);

    // ---- Centre: between the top seats and the human's bet line ----
    const topZone = 15 * u;
    const bottomZone = myBet.y - (BET.h * u) / 2 - 0.5 * u;
    const centre: Vec = { x: g.cx, y: Math.max(topZone, (topZone + bottomZone) / 2) };
    const pileW = `calc(var(--u) * 5.2)`;

    body = (
      <>
        <div className="sb-centre" style={at(centre)}>
          <div className="sb-centre-group">
            <div className="sb-centre-item">
              <DeckStack count={view.drawCount} label="Draw pile" width={pileW} onClick={canTrade ? onDrawPile : undefined} />
              <span className="sb-label">Draw</span>
            </div>
            <div className="sb-centre-item">
              {topDiscard ? (
                <Tooltip
                  content={selectedCardId ? 'Swap your selected card for this one (D)' : `Buy for ${2 * view.config.ante} (B), or select a hand card to swap`}
                  relationship="description"
                >
                  <SabaccCardView card={topDiscard} width={pileW} onClick={canTrade ? onDiscardPile : undefined} />
                </Tooltip>
              ) : <div className="sb-empty-pile" style={{ width: pileW }} />}
              <span className="sb-label">Discard</span>
            </div>
          </div>
          <div className="sb-centre-group">
            <div className="sb-centre-item sb-pot">
              <ChipStack amount={view.handPot} color="blue" label="Hand pot" size={Math.round(3.4 * u)} />
              <span className="sb-pot-amount">{view.handPot}</span>
              <span className="sb-label">Hand pot</span>
            </div>
            <div className="sb-centre-item sb-pot">
              <ChipStack amount={view.sabaccPot} color="gold" label="Sabacc pot" size={Math.round(3.4 * u)} />
              <span className="sb-pot-amount">{view.sabaccPot}</span>
              <span className="sb-label">Sabacc pot</span>
            </div>
          </div>
          <div className="sb-centre-item sb-round">
            <div className="sb-dice">
              <SpikeDie key={`a${view.rollCount}`} face={view.lastDice?.[0] ?? 'spike'} rolling={view.rollCount > 0} highlight={view.lastShift} size="calc(var(--u) * 3.3)" />
              <SpikeDie key={`b${view.rollCount}`} face={view.lastDice?.[1] ?? 'spike'} rolling={view.rollCount > 0} highlight={view.lastShift} size="calc(var(--u) * 3.3)" />
            </div>
            {view.lastShift && <span className="sb-shift">Sabacc shift</span>}
            <div className="sb-rounds" aria-label={`Round ${view.round} of 3`}>
              {[1, 2, 3].map(r => <span key={r} className={`sb-round-pip ${r < view.round ? 'sb-round-pip--done' : r === view.round ? 'sb-round-pip--on' : ''}`} />)}
            </div>
            <span className="sb-phase">
              {view.phase === 'trade' ? 'Trading' : view.phase === 'bet' ? 'Betting' : view.phase === 'handEnd' ? 'Showdown' : 'Match over'} · Round {view.round}/3
            </span>
            <span className="sb-label">Hand {view.handNumber}{view.config.handsPerMatch ? ` of ${view.config.handsPerMatch}` : ''}</span>
          </div>
        </div>

        {oppNodes}

        {/* Human */}
        {myTurn && <div className="sb-spot sb-spot--wide" style={at(handCenter, { width: maxHandW + 4 * u })} aria-hidden="true" />}
        {showBets && me.committedThisPhase > 0 && <BetStack amount={me.committedThisPhase} pos={myBet} u={u} name="You" />}
        <div className="sb-hand" style={at(handCenter, { height: hh })} aria-label="Your hand">
          {me.status === 'active'
            ? me.hand.map((card, i) => (
              <Tooltip key={card.id} content={canTrade ? `Select to swap (${i + 1})` : describeCard(card)} relationship="description">
                <SabaccCardView
                  card={card}
                  width={`calc(var(--u) * ${HUMAN_CARD_W})`}
                  selected={selectedCardId === card.id}
                  onClick={canTrade ? () => onToggleCard(card.id) : undefined}
                />
              </Tooltip>
            ))
            : <span className="sb-hand-note">{me.status === 'junked' ? 'You junked this hand' : 'You are out of the match'}</span>}
        </div>
        <div
          className={`sb-plate sb-plate--me ${myTurn ? 'sb-plate--active' : ''} ${me.status !== 'active' ? 'sb-plate--idle' : ''}`}
          style={at(myPlate, { width: plateW, height: plateH })}
        >
          <div className="sb-plate-row">
            <span className="sb-plate-name">{me.name}</span>
            {dealerId === me.id && <Tooltip content="Dealer" relationship="label"><span className="sb-dealer">D</span></Tooltip>}
            {myTurn && <span className="sb-turn-tag">Your turn</span>}
            {myStatus && <span className={`sb-tag ${me.status === 'junked' ? 'sb-tag--bad' : ''}`}>{myStatus}</span>}
          </div>
          {evaluation ? (
            <div className="sb-plate-total">
              <span className={`sb-total ${evaluation.total === 0 ? 'sb-total--zero' : ''}`} aria-label={`Hand total ${evaluation.total}`}>
                {evaluation.total > 0 ? '+' : ''}{evaluation.total}
              </span>
              <span className="sb-hand-name">{evaluation.name}</span>
            </div>
          ) : <div className="sb-plate-total" />}
          <span className="sb-credits">{me.credits}<small> credits</small></span>
        </div>
      </>
    );
  }

  return (
    <div className="sb-stage">
      <div ref={boxRef} className="sb-table" style={{ ['--u' as string]: `${u}px` } as React.CSSProperties}>
        <div className="sb-rail" style={g ? { inset: g.railInset } : undefined} aria-hidden="true">
          <div className="sb-felt" style={g ? { inset: g.railWidth } : undefined}>
            <div className="sb-felt-ring" />
            <div className="sb-felt-ring sb-felt-ring--inner" />
          </div>
        </div>
        {body}
        {cornerLeft && <div className="sb-corner sb-corner--left">{cornerLeft}</div>}
        {cornerRight && <div className="sb-corner sb-corner--right">{cornerRight}</div>}
        {overlay}
      </div>
    </div>
  );
};

export default SabaccTable;
