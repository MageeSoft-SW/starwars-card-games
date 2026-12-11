// The round holo-board: The Dejarik at the centre (off limits), the Middle and Outer Orbits of 12 spaces,
// creature pieces on team-coloured bases, and highlights for moves, attacks and danger.

import React, { useId } from 'react';
import { RADII, SPACES, START_RAYS, TEAM, creatureName, orbitOf, rayOf, sectorPath, spaceCentre, spaceLabel, type Side } from './board';
import type { DejarikPiece, DejarikState } from './engine';
import { CreatureGlyph, TEAM_COLOR } from './DejarikArt';

export interface DejarikBoardProps {
  state: DejarikState;
  selectedId: string | null;
  moves: number[];
  attacks: number[];
  danger: Set<number> | null;
  /** Reach of the hovered creature (either side), drawn as dashed outlines */
  preview?: { moves: number[]; attacks: number[] } | null;
  hoveredId?: string | null;
  /** The space under the pointer, or null when it leaves the board */
  onHover?: (space: number | null) => void;
  /** Pieces the viewer may select */
  selectable: (piece: DejarikPiece) => boolean;
  onSpace: (space: number) => void;
  /** Turn the board half a turn so Red sits at the bottom (online Red player) */
  flipped?: boolean;
}

const SPACE_IDS = Array.from({ length: SPACES }, (_, s) => s);

export const DejarikBoard: React.FC<DejarikBoardProps> = ({ state, selectedId, moves, attacks, danger, preview, hoveredId, selectable, onSpace, onHover, flipped = false }) => {
  const uid = useId().replace(/:/g, '');
  const occupant = new Map(state.pieces.map(p => [p.space, p]));
  const startSide = (s: number): Side | null => {
    if (orbitOf(s) !== 1) return null;
    if (START_RAYS.blue.includes(rayOf(s))) return 'blue';
    if (START_RAYS.red.includes(rayOf(s))) return 'red';
    return null;
  };
  const last = state.lastMove;

  const describe = (s: number) => {
    const p = occupant.get(s);
    const who = p ? `${state.players[p.side].name === 'You' ? 'your' : `${state.players[p.side].name}'s`} ${creatureName(p.side, p.type)}` : 'empty';
    const act = attacks.includes(s) ? ', attack' : moves.includes(s) ? ', move here' : '';
    return `${spaceLabel(s)}: ${who}${act}`;
  };

  const actionable = (s: number) => {
    const p = occupant.get(s);
    return moves.includes(s) || attacks.includes(s) || Boolean(p && selectable(p));
  };

  return (
    <svg className="dj-board" viewBox="-104 -104 208 208" role="group" aria-label="Dejarik board" onPointerLeave={() => onHover?.(null)}>
      <defs>
        <radialGradient id={`${uid}-glass`} cx="0" cy="0" r="100" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#0d2238" />
          <stop offset="0.6" stopColor="#081626" />
          <stop offset="1" stopColor="#040b14" />
        </radialGradient>
        <radialGradient id={`${uid}-core`} cx="0" cy="0" r={RADII.centre} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#9fe8ff" stopOpacity="0.55" />
          <stop offset="0.35" stopColor="#3aa6d8" stopOpacity="0.25" />
          <stop offset="1" stopColor="#0a1a2a" stopOpacity="0.9" />
        </radialGradient>
        <filter id={`${uid}-glow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.4" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <pattern id={`${uid}-danger`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="4" height="4" fill="rgba(255, 90, 80, 0.07)" />
          <line x1="0" y1="0" x2="0" y2="4" stroke="rgba(255, 106, 92, 0.32)" strokeWidth="1.2" />
        </pattern>
      </defs>

      {/* Table rim */}
      <circle r="102" fill="#02060b" stroke="rgba(127, 216, 255, 0.25)" strokeWidth="1" />
      <circle r={RADII.outer + 2} onPointerEnter={() => onHover?.(null)} fill={`url(#${uid}-glass)`} stroke="rgba(127, 216, 255, 0.5)" strokeWidth="0.8" />

      <g transform={flipped ? 'rotate(180)' : undefined}>
      {/* Tiles */}
      {SPACE_IDS.map(s => {
        const dark = (orbitOf(s) + rayOf(s)) % 2 === 0;
        const start = startSide(s);
        const isMove = moves.includes(s);
        const isAttack = attacks.includes(s);
        const isLast = last && (last.from === s || last.to === s);
        const canAct = actionable(s);
        return (
          <g key={s}>
            <path
              d={sectorPath(s)}
              className={`dj-tile${canAct ? ' dj-tile--act' : ''}`}
              fill={dark ? '#0f2a40' : '#173d5a'}
              fillOpacity={dark ? 0.75 : 0.6}
              stroke="rgba(127, 216, 255, 0.45)"
              strokeWidth="0.5"
              role={canAct ? 'button' : undefined}
              tabIndex={canAct ? 0 : undefined}
              aria-label={describe(s)}
              onClick={() => onSpace(s)}
              onPointerEnter={() => onHover?.(s)}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSpace(s); } }}
            />
            {start && <path d={sectorPath(s)} fill="none" stroke={TEAM_COLOR[start]} strokeOpacity="0.35" strokeWidth="0.9" pointerEvents="none" />}
            {danger?.has(s) && <path d={sectorPath(s)} fill={`url(#${uid}-danger)`} pointerEvents="none" />}
            {isLast && <path d={sectorPath(s)} fill="rgba(255, 204, 71, 0.10)" stroke="#ffcc47" strokeOpacity="0.7" strokeWidth="0.8" pointerEvents="none" />}
            {preview?.moves.includes(s) && !isMove && <path d={sectorPath(s)} fill="rgba(79, 227, 154, 0.07)" stroke="#4fe39a" strokeOpacity="0.8" strokeWidth="0.7" strokeDasharray="2 1.5" pointerEvents="none" />}
            {preview?.attacks.includes(s) && !isAttack && <path d={sectorPath(s)} fill="rgba(255, 90, 80, 0.1)" stroke="#ff6a5c" strokeOpacity="0.85" strokeWidth="0.8" strokeDasharray="2 1.5" pointerEvents="none" />}
            {isMove && <path d={sectorPath(s)} fill="rgba(79, 227, 154, 0.16)" stroke="#4fe39a" strokeWidth="0.9" pointerEvents="none" className="dj-pulse" />}
            {isAttack && <path d={sectorPath(s)} fill="rgba(255, 90, 80, 0.22)" stroke="#ff6a5c" strokeWidth="1.1" pointerEvents="none" className="dj-pulse" />}
          </g>
        );
      })}

      {/* The Dejarik: the sealed centre space */}
      <circle r={RADII.centre} fill={`url(#${uid}-core)`} stroke="rgba(127, 216, 255, 0.6)" strokeWidth="0.8" pointerEvents="none" />
      <circle r="5" fill="#bff1ff" opacity="0.7" filter={`url(#${uid}-glow)`} className="dj-core" pointerEvents="none" />

      </g>

      {/* Pieces (placed upright even when the board is turned) */}
      {state.pieces.map(p => {
        const c = spaceCentre(p.space);
        const [x, y] = flipped ? [-c.x, -c.y] : [c.x, c.y];
        const scale = orbitOf(p.space) === 0 ? 0.78 : 1;
        const color = TEAM_COLOR[p.side];
        const selected = p.id === selectedId;
        const target = attacks.includes(p.space);
        return (
          <g
            key={p.id}
            className={`dj-piece${selected ? ' dj-piece--selected' : ''}${p.id === hoveredId ? ' dj-piece--hover' : ''}${selectable(p) ? ' dj-piece--mine' : ''}`}
            style={{ transform: `translate(${x}px, ${y}px) scale(${scale})`, color }}
            onClick={() => onSpace(p.space)}
            onPointerEnter={() => onHover?.(p.space)}
            aria-hidden="true"
          >
            <ellipse cx="0" cy="9" rx="12" ry="4.6" fill={color} fillOpacity="0.28" stroke={color} strokeWidth="1" />
            <ellipse cx="0" cy="9" rx="7" ry="2.4" fill={color} fillOpacity="0.55" />
            {selected && <ellipse cx="0" cy="9" rx="15" ry="6" fill="none" stroke="#fff" strokeWidth="0.9" className="dj-pulse" />}
            <g transform="translate(0 -4) scale(0.62)" filter={`url(#${uid}-glow)`} className="dj-holo">
              <CreatureGlyph kind={TEAM[p.side][p.type].id} />
            </g>
            {target && <circle r="13.5" cy="-1" fill="none" stroke="#ff6a5c" strokeWidth="1.2" strokeDasharray="3 2" className="dj-spin" />}
          </g>
        );
      })}
    </svg>
  );
};

export default DejarikBoard;
