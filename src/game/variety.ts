import type { Mat, Prim } from '../engine/model';

/**
 * Colour families. When a level repeats a prefab, each repeat is shifted to
 * the next colour in its family so no two objects (and so no two tray
 * pieces) look the same.
 */
const CYCLES: string[][] = [
  ['leaf', 'leaf2', 'leafDark', 'lime', 'autumn', 'blossom', 'autumn2'],
  ['pine', 'leafDark', 'leaf2', 'leaf'],
  ['plaster', 'plasterW', 'plasterPink', 'plasterBlue', 'plasterGreen', 'plasterYellow', 'cream'],
  ['roofRed', 'roofBlue', 'roofTeal', 'roofBrown', 'roofSlate', 'roofGreen', 'roofOrange', 'roofPurple'],
  ['red', 'blue', 'yellow', 'green', 'white', 'orange', 'pink', 'purple', 'teal', 'black'],
  ['wood', 'woodDark', 'woodLight'],
  ['flowerR', 'flowerY', 'flowerP', 'flowerW'],
  ['brick', 'brickDark'],
  ['stone', 'stoneDark'],
  ['metal', 'metalDark'],
  ['canvas', 'cream', 'plasterW'],
  ['cabbage', 'carrotTop', 'corn', 'pumpkin'],
  ['cow', 'wool', 'pig'],
  ['thatch', 'hay'],
];

const shiftOf = new Map<string, { cycle: string[]; i: number }>();
for (const cycle of CYCLES) cycle.forEach((r, i) => !shiftOf.has(r) && shiftOf.set(r, { cycle, i }));

function shiftRamp(r: string | undefined, v: number): string | undefined {
  if (!r) return r;
  const c = shiftOf.get(r);
  return c ? c.cycle[(c.i + v) % c.cycle.length] : r;
}

function shiftMat(m: Mat | undefined, v: number): Mat | undefined {
  if (!m) return m;
  return { ...m, r: shiftRamp(m.r, v)!, r2: shiftRamp(m.r2, v) };
}

/** Recolour a prim to colour variant `v`. */
export function recolor(p: Prim, v: number): Prim {
  const q = { ...p, m: shiftMat(p.m, v)! } as Prim;
  if (q.t === 'box' || q.t === 'frus') {
    if (q.top) q.top = shiftMat(q.top, v);
  }
  if (q.t === 'box') {
    if (q.fx) q.fx = shiftMat(q.fx, v);
    if (q.fy) q.fy = shiftMat(q.fy, v);
  }
  return q;
}

/** Scale a prim by `k` about the ground point (cx, cy, 0). */
export function scalePrim(p: Prim, k: number, cx: number, cy: number): Prim {
  const X = (x: number) => cx + (x - cx) * k;
  const Y = (y: number) => cy + (y - cy) * k;
  switch (p.t) {
    case 'box':
      return { ...p, x: X(p.x), y: Y(p.y), z: p.z * k, w: p.w * k, d: p.d * k, h: p.h * k };
    case 'quad':
      return { ...p, o: [X(p.o[0]), Y(p.o[1]), p.o[2] * k], u: [p.u[0] * k, p.u[1] * k, p.u[2] * k], v: [p.v[0] * k, p.v[1] * k, p.v[2] * k] };
    case 'frus':
      return { ...p, x: X(p.x), y: Y(p.y), z: p.z * k, r0: p.r0 * k, r1: p.r1 * k, h: p.h * k };
    case 'ell':
      return { ...p, x: X(p.x), y: Y(p.y), z: p.z * k, rx: p.rx * k, ry: p.ry * k, rz: p.rz * k };
  }
}

/** Does any prim use a colour that has variants? */
export function canRecolor(prims: Prim[]): boolean {
  return prims.some((p) => shiftOf.has(p.m.r) || (p.m.r2 && shiftOf.has(p.m.r2)));
}

export const SCALES = [1, 0.84, 1.14, 0.74, 1.24, 0.92, 1.06];
