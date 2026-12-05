export interface AxialCoord {
  q: number;
  r: number;
}

export const HEX_RADIUS = 1.65;
const SQRT3 = Math.sqrt(3);

export const HEX_DIRS: AxialCoord[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
];

export function hexKey(q: number, r: number): string {
  return `${q},${r}`;
}

export function hexDistance(q1: number, r1: number, q2: number, r2: number): number {
  const dq = q1 - q2;
  const dr = r1 - r2;
  return (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) / 2;
}

export function hexNeighbors(q: number, r: number): AxialCoord[] {
  return HEX_DIRS.map((d) => ({ q: q + d.q, r: r + d.r }));
}

export function hexToWorld(q: number, r: number, radius = HEX_RADIUS): { x: number; z: number } {
  // Flat-top hex axial projection
  const x = radius * 1.5 * q;
  const z = radius * SQRT3 * (r + q * 0.5);
  return { x, z };
}

export function worldToHex(wx: number, wz: number, radius = HEX_RADIUS): AxialCoord {
  const qf = ((2 / 3) * wx) / radius;
  const rf = ((-1 / 3) * wx + (SQRT3 / 3) * wz) / radius;
  return axialRound(qf, rf);
}

function axialRound(qf: number, rf: number): AxialCoord {
  const sf = -qf - rf;
  let rq = Math.round(qf);
  let rr = Math.round(rf);
  const rs = Math.round(sf);

  const qDiff = Math.abs(rq - qf);
  const rDiff = Math.abs(rr - rf);
  const sDiff = Math.abs(rs - sf);

  if (qDiff > rDiff && qDiff > sDiff) {
    rq = -rr - rs;
  } else if (rDiff > sDiff) {
    rr = -rq - rs;
  }
  return { q: rq, r: rr };
}
