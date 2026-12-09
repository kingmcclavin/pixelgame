import type { Prim } from '../engine/model';

/** XY footprint (min x, min y, max x, max y) of primitives. */
export function primFootprint(prims: Prim[]): [number, number, number, number] {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of prims) {
    if (p.occ) continue;
    let b: number[];
    switch (p.t) {
      case 'box':
        b = [p.x, p.y, p.x + p.w, p.y + p.d];
        break;
      case 'quad': {
        const xs = [p.o[0], p.o[0] + p.u[0], p.o[0] + p.v[0], p.o[0] + p.u[0] + p.v[0]];
        const ys = [p.o[1], p.o[1] + p.u[1], p.o[1] + p.v[1], p.o[1] + p.u[1] + p.v[1]];
        b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
        break;
      }
      case 'frus': {
        const r = Math.max(p.r0, p.r1);
        const ry = r * (p.sq ?? 1);
        b = [p.x - r, p.y - ry, p.x + r, p.y + ry];
        break;
      }
      case 'ell':
        b = [p.x - p.rx, p.y - p.ry, p.x + p.rx, p.y + p.ry];
        break;
    }
    x0 = Math.min(x0, b[0]);
    y0 = Math.min(y0, b[1]);
    x1 = Math.max(x1, b[2]);
    y1 = Math.max(y1, b[3]);
  }
  if (x0 === Infinity) return [0, 0, 1, 1];
  return [x0, y0, x1, y1];
}
