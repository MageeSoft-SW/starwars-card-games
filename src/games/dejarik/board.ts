// Dejarik board topology and the creature chart.
//
// The board is three concentric circles. The centre circle is the holo-projector: it can't be
// entered or crossed. The middle ("inner") and outer circles each have 12 tiles, so there are
// 24 playable spaces. Space id = ring * 12 + ray, where ring 0 is the inner circle, ring 1 the
// outer circle, and ray 0–11 runs clockwise.
//
// Directions on a ring board:
//   orthogonal: the neighbours on the same ring (ray ± 1) and the tile straight across (other ring, same ray)
//   diagonal:   the tiles on the other ring one ray to either side
// The centre blocks everything, so inner tiles on opposite sides are never connected.

export const RAYS = 12;
export const SPACES = 24;

export type Side = 'blue' | 'red';
export type CreatureKind = 'ghhhk' | 'houjix' | 'savrip' | 'strider';
export const KINDS: CreatureKind[] = ['ghhhk', 'houjix', 'savrip', 'strider'];

export const ringOf = (s: number) => (s >= RAYS ? 1 : 0);
export const rayOf = (s: number) => s % RAYS;
export const spaceAt = (ring: number, ray: number) => ring * RAYS + (((ray % RAYS) + RAYS) % RAYS);

const build = (f: (ring: number, ray: number) => number[]) =>
  Array.from({ length: SPACES }, (_, s) => [...new Set(f(ringOf(s), rayOf(s)))]);

/** Same-ring neighbours and the tile straight across. */
export const ORTHOGONAL = build((r, k) => [spaceAt(r, k - 1), spaceAt(r, k + 1), spaceAt(1 - r, k)]);
/** The other ring, one ray to either side. */
export const DIAGONAL = build((r, k) => [spaceAt(1 - r, k - 1), spaceAt(1 - r, k + 1)]);
/** Every adjacent tile (orthogonal and diagonal). */
export const ADJACENT = build((r, k) => [...ORTHOGONAL[spaceAt(r, k)], ...DIAGONAL[spaceAt(r, k)]]);
/** The other ring, one or two rays to either side (Houjix). */
const POUNCE = build((r, k) => [spaceAt(1 - r, k - 2), spaceAt(1 - r, k - 1), spaceAt(1 - r, k + 1), spaceAt(1 - r, k + 2)]);
/** Exactly two rays away, on either ring (Kintan strider). */
const LUNGE = build((r, k) => [spaceAt(r, k - 2), spaceAt(r, k + 2), spaceAt(1 - r, k - 2), spaceAt(1 - r, k + 2)]);

export interface CreatureInfo {
  kind: CreatureKind;
  name: string;
  /** Short chart text */
  move: string;
  attack: string;
  /** Rough worth for the AI */
  value: number;
  /** Tiles it moves through in one move */
  steps: 1 | 2;
  /** Attack zone from each space */
  zone: number[][];
}

/**
 * The creature chart. The Galaxy's Edge instruction sheet says Ghhhk and Houjix move 2 tiles in any
 * direction and that every creature has its own move and attack. The rest of its chart was not
 * available, so the other patterns are our own.
 */
export const CREATURES: Record<CreatureKind, CreatureInfo> = {
  ghhhk: {
    kind: 'ghhhk',
    name: 'Ghhhk',
    move: '2 tiles, any direction (may end where it started)',
    attack: 'Any orthogonal tile: either neighbour on its ring, or straight across',
    value: 3,
    steps: 2,
    zone: ORTHOGONAL,
  },
  houjix: {
    kind: 'houjix',
    name: 'Houjix',
    move: '2 tiles, any direction (may end where it started)',
    attack: 'The other ring, one or two tiles to either side',
    value: 3,
    steps: 2,
    zone: POUNCE,
  },
  savrip: {
    kind: 'savrip',
    name: 'Mantellian Savrip',
    move: '1 tile, any direction',
    attack: 'Every adjacent tile',
    value: 4,
    steps: 1,
    zone: ADJACENT,
  },
  strider: {
    kind: 'strider',
    name: 'Kintan Strider',
    move: '1 tile, any direction',
    attack: 'Leaps exactly two tiles round the board, on either ring',
    value: 3.5,
    steps: 1,
    zone: LUNGE,
  },
};

/** Starting rays on the outer ring. Red mirrors Blue by rotating the board half a turn. */
export const START_RAYS: Record<Side, number[]> = { blue: [0, 1, 2, 3], red: [6, 7, 8, 9] };
export const START_ORDER: CreatureKind[] = ['strider', 'ghhhk', 'houjix', 'savrip'];

export const other = (side: Side): Side => (side === 'blue' ? 'red' : 'blue');

// ---- Geometry for the SVG board (viewBox centred on 0,0, radius 100) ----

export const RADII = { centre: 27, inner: 61, outer: 96 } as const;

/** Angle (radians) of a ray's centre. Blue's start rays sit at the bottom, Red's at the top. */
export const rayAngle = (ray: number) => ((90 + (ray - 1.5) * 30) * Math.PI) / 180;

export const spaceCentre = (s: number): { x: number; y: number } => {
  const r = ringOf(s) === 0 ? (RADII.centre + RADII.inner) / 2 : (RADII.inner + RADII.outer) / 2;
  const a = rayAngle(rayOf(s));
  return { x: r * Math.cos(a), y: r * Math.sin(a) };
};

/** SVG path for a tile: an annular sector. */
export const sectorPath = (s: number): string => {
  const [r0, r1] = ringOf(s) === 0 ? [RADII.centre, RADII.inner] : [RADII.inner, RADII.outer];
  const a = rayAngle(rayOf(s));
  const a0 = a - Math.PI / 12;
  const a1 = a + Math.PI / 12;
  const p = (r: number, t: number) => `${(r * Math.cos(t)).toFixed(3)} ${(r * Math.sin(t)).toFixed(3)}`;
  return `M ${p(r0, a0)} L ${p(r1, a0)} A ${r1} ${r1} 0 0 1 ${p(r1, a1)} L ${p(r0, a1)} A ${r0} ${r0} 0 0 0 ${p(r0, a0)} Z`;
};

/** Human-readable tile name, e.g. "outer 3". Rays are numbered 1–12 for people. */
export const spaceLabel = (s: number) => `${ringOf(s) === 0 ? 'inner' : 'outer'} ${rayOf(s) + 1}`;
