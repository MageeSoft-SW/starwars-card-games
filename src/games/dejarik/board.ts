// Dejarik board topology and the ability chart, following the Galaxy's Edge rules (June 2019).
//
// The board has 25 spaces in three rings ("Orbits") cut by 12 "Rays". The centre space, The
// Dejarik, can never be entered, so 24 spaces are playable. Space id = orbit * 12 + ray, where
// orbit 0 is the Middle Orbit, orbit 1 the Outer Orbit, and ray 0–11 runs clockwise.
//
//   in Orbit:   along the same ring (ray ± n)
//   in Ray:     straight in or out along the ray (Middle ↔ Outer; the centre is closed)
//   orthogonal: one space in Orbit or one space in Ray
//   diagonal:   the other Orbit, one ray to either side

export const RAYS = 12;
export const SPACES = 24;

export type Side = 'blue' | 'red';
export type PieceType = 'brute' | 'predator' | 'scout' | 'guardian';
export const TYPES: PieceType[] = ['brute', 'predator', 'scout', 'guardian'];

export const orbitOf = (s: number) => (s >= RAYS ? 1 : 0);
export const rayOf = (s: number) => s % RAYS;
export const spaceAt = (orbit: number, ray: number) => orbit * RAYS + (((ray % RAYS) + RAYS) % RAYS);

const build = (f: (o: number, k: number) => number[]) =>
  Array.from({ length: SPACES }, (_, s) => [...new Set(f(orbitOf(s), rayOf(s)))]);

/** One space in Orbit or one in Ray. */
export const ORTHOGONAL = build((o, k) => [spaceAt(o, k - 1), spaceAt(o, k + 1), spaceAt(1 - o, k)]);
/** The other Orbit, one ray to either side. */
export const DIAGONAL = build((o, k) => [spaceAt(1 - o, k - 1), spaceAt(1 - o, k + 1)]);
/** Orthogonal or diagonal. */
export const ADJACENT = build((o, k) => [...ORTHOGONAL[spaceAt(o, k)], ...DIAGONAL[spaceAt(o, k)]]);
/** One space in Ray, then two in Orbit (an L-shape). */
export const L_SHAPE = build((o, k) => [spaceAt(1 - o, k - 2), spaceAt(1 - o, k + 2)]);
/** Two spaces in Orbit. */
export const ORBIT_TWO = build((o, k) => [spaceAt(o, k - 2), spaceAt(o, k + 2)]);
/** One space in Ray. */
export const RAY_ONE = build((o, k) => [spaceAt(1 - o, k)]);
/** Brute only: from the Outer Orbit, off the edge and round to the far end of the same Ray. */
export const RAY_WRAP = build((o, k) => (o === 1 ? [spaceAt(1, k + 6)] : []));

export interface TypeInfo {
  type: PieceType;
  name: string;
  move: string;
  attack: string;
  /** Rough worth for the AI */
  value: number;
  /** Attack range from each space */
  zone: number[][];
}

export const TYPE_INFO: Record<PieceType, TypeInfo> = {
  brute: {
    type: 'brute',
    name: 'Brute',
    move: '1 space orthogonally or diagonally. From the Outer Orbit it may instead go off the edge to the far end of its Ray',
    attack: '1 space orthogonally or diagonally. Cannot attack a piece that has not moved from its starting space',
    value: 3.5,
    zone: ADJACENT,
  },
  predator: {
    type: 'predator',
    name: 'Predator',
    move: '2 spaces in Orbit or 1 space in Ray, jumping over pieces',
    attack: 'L-shape: 1 space in Ray, then 2 in Orbit',
    value: 4,
    zone: L_SHAPE,
  },
  scout: {
    type: 'scout',
    name: 'Scout',
    move: '2 spaces in Orbit (may come back to where it started) or 1 space diagonally',
    attack: '1 space in Ray. May attack before or after moving in the same turn, but never chains',
    value: 3.5,
    zone: RAY_ONE,
  },
  guardian: {
    type: 'guardian',
    name: 'Guardian',
    move: 'L-shape: 1 space in Ray, then 2 in Orbit',
    attack: '2 spaces in Orbit',
    value: 3,
    zone: ORBIT_TWO,
  },
};

export type CreatureId = 'strider' | 'ngok' | 'houjix' | 'monnok' | 'savrip' | 'klorslug' | 'ghhhk' | 'molator';

/** Each team fields its own four creatures, one of each type. */
export const TEAM: Record<Side, Record<PieceType, { id: CreatureId; name: string }>> = {
  blue: {
    brute: { id: 'strider', name: 'Kintan Strider' },
    predator: { id: 'ngok', name: "Ng'ok" },
    scout: { id: 'houjix', name: 'Houjix' },
    guardian: { id: 'monnok', name: 'Monnok' },
  },
  red: {
    brute: { id: 'savrip', name: 'Mantellian Savrip' },
    predator: { id: 'klorslug', name: "K'lor'slug" },
    scout: { id: 'ghhhk', name: 'Ghhhk' },
    guardian: { id: 'molator', name: 'Grimtaash the Molator' },
  },
};

export const creatureName = (side: Side, type: PieceType) => TEAM[side][type].name;

/** Starting spaces on the Outer Orbit. Red mirrors Blue by turning the board half a turn. */
export const START_RAYS: Record<Side, number[]> = { blue: [0, 1, 2, 3], red: [6, 7, 8, 9] };
export const START_ORDER: PieceType[] = ['guardian', 'scout', 'brute', 'predator'];

export const other = (side: Side): Side => (side === 'blue' ? 'red' : 'blue');

// ---- Geometry for the SVG board (viewBox centred on 0,0, radius 100) ----

export const RADII = { centre: 27, inner: 61, outer: 96 } as const;

/** Angle (radians) of a ray's centre. Blue's start rays sit at the bottom, Red's at the top. */
export const rayAngle = (ray: number) => ((90 + (ray - 1.5) * 30) * Math.PI) / 180;

export const spaceCentre = (s: number): { x: number; y: number } => {
  const r = orbitOf(s) === 0 ? (RADII.centre + RADII.inner) / 2 : (RADII.inner + RADII.outer) / 2;
  const a = rayAngle(rayOf(s));
  return { x: r * Math.cos(a), y: r * Math.sin(a) };
};

/** SVG path for a space: an annular sector. */
export const sectorPath = (s: number): string => {
  const [r0, r1] = orbitOf(s) === 0 ? [RADII.centre, RADII.inner] : [RADII.inner, RADII.outer];
  const a = rayAngle(rayOf(s));
  const a0 = a - Math.PI / 12;
  const a1 = a + Math.PI / 12;
  const p = (r: number, t: number) => `${(r * Math.cos(t)).toFixed(3)} ${(r * Math.sin(t)).toFixed(3)}`;
  return `M ${p(r0, a0)} L ${p(r1, a0)} A ${r1} ${r1} 0 0 1 ${p(r1, a1)} L ${p(r0, a1)} A ${r0} ${r0} 0 0 0 ${p(r0, a0)} Z`;
};

/** Human-readable space name, e.g. "outer 3". Rays are numbered 1–12 for people. */
export const spaceLabel = (s: number) => `${orbitOf(s) === 0 ? 'middle' : 'outer'} ${rayOf(s) + 1}`;
