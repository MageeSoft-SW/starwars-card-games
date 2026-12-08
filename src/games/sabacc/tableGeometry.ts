// Seat geometry for the top-down Sabacc table. The table is a stadium (a rectangle with
// semicircular ends) seen from above. Opponents are spread evenly along the upper rim; the human
// always sits at the bottom centre. Everything is expressed in pixels of the measured table box
// plus a scale unit `u` that the CSS also uses (`--u`), so the layout scales from laptops to 4K.

export interface Vec { x: number; y: number }

export interface SeatGeometry {
  /** Point on the rail centre line */
  rim: Vec;
  /** Unit normal pointing out of the table (towards the player) */
  normal: Vec;
  /** Rotation (deg) that turns an upright card so its bottom edge faces the player */
  rotation: number;
}

export interface TableGeometry {
  width: number;
  height: number;
  /** Scale unit in px: every size on the table is a multiple of this */
  u: number;
  /** Stadium rail centre line: centre, half-length of the straight edges and cap radius */
  cx: number;
  cy: number;
  straight: number;
  radius: number;
  /** Rail outer inset and thickness (px) */
  railInset: number;
  railWidth: number;
}

/** The scale unit: 1/100 of the width, unless the box is too short for that. */
export function tableUnit(width: number, height: number): number {
  return Math.max(4, Math.min(width / 100, height / 54));
}

export function tableGeometry(width: number, height: number): TableGeometry {
  const u = tableUnit(width, height);
  const railInset = 0.6 * u;
  const railWidth = 2.8 * u;
  const mid = railInset + railWidth / 2;
  const radius = Math.max(1, height / 2 - mid);
  const straight = Math.max(0, width / 2 - mid - radius);
  return { width, height, u, cx: width / 2, cy: height / 2, straight, radius, railInset, railWidth };
}

/**
 * A point on the rail centre line, `d` px along the perimeter from the top-middle
 * (positive = clockwise, towards the right; valid up to the far end of each cap).
 */
export function rimPoint(g: TableGeometry, d: number): SeatGeometry {
  const side = d < 0 ? -1 : 1;
  const dist = Math.abs(d);
  let rim: Vec;
  let normal: Vec;
  if (dist <= g.straight) {
    rim = { x: g.cx + d, y: g.cy - g.radius };
    normal = { x: 0, y: -1 };
  } else {
    const phi = Math.min(Math.PI, (dist - g.straight) / g.radius);
    normal = { x: side * Math.sin(phi), y: -Math.cos(phi) };
    rim = { x: g.cx + side * g.straight + normal.x * g.radius, y: g.cy + normal.y * g.radius };
  }
  const rotation = (Math.atan2(-normal.x, normal.y) * 180) / Math.PI;
  return { rim, normal, rotation };
}

/**
 * Opponent seats spread evenly along the top straight and both caps, stopping a little
 * below the horizontal so the bottom of the table stays clear for the human's hand.
 */
export function opponentSeats(g: TableGeometry, count: number): SeatGeometry[] {
  if (count <= 0) return [];
  const below = 0.42; // radians past the horizontal on each cap
  const half = g.straight + g.radius * (Math.PI / 2 + below);
  const step = (2 * half) / count;
  // Heads-up: sit straight across the table
  return Array.from({ length: count }, (_, i) => rimPoint(g, count === 1 ? 0 : -half + step * (i + 0.5)));
}

/** Clamp a centre point so a box of the given size stays inside the table box. */
export function clampBox(g: TableGeometry, p: Vec, w: number, h: number, pad = 0): Vec {
  return {
    x: Math.min(g.width - w / 2 - pad, Math.max(w / 2 + pad, p.x)),
    y: Math.min(g.height - h / 2 - pad, Math.max(h / 2 + pad, p.y)),
  };
}

/** Half the extent of a w×h box measured along a unit direction. */
export const extentAlong = (n: Vec, w: number, h: number) => (Math.abs(n.x) * w) / 2 + (Math.abs(n.y) * h) / 2;
