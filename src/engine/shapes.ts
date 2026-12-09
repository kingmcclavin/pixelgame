/** Helpers for composing models from primitives. */
import type { BoxPrim, EllPrim, FrusPrim, Mat, Prim, QuadPrim, Vec3 } from './model';

export const PX = 1 / 16; // one pixel in z / tile units

export function M(r: string, p?: string, extra: Partial<Mat> = {}): Mat {
  return { r, p, ...extra };
}

export function box(x: number, y: number, z: number, w: number, d: number, h: number, m: Mat, o: Partial<BoxPrim> = {}): BoxPrim {
  return { t: 'box', x, y, z, w, d, h, m, ...o };
}

export function quad(o: Vec3, u: Vec3, v: Vec3, m: Mat, x: Partial<QuadPrim> = {}): QuadPrim {
  return { t: 'quad', o, u, v, m, ...x };
}

export function cyl(x: number, y: number, z: number, r: number, h: number, m: Mat, top?: Mat, o: Partial<FrusPrim> = {}): FrusPrim {
  return { t: 'frus', x, y, z, r0: r, r1: r, h, m, top, ...o };
}

export function cone(x: number, y: number, z: number, r: number, h: number, m: Mat, o: Partial<FrusPrim> = {}): FrusPrim {
  return { t: 'frus', x, y, z, r0: r, r1: 0, h, m, ...o };
}

export function frus(x: number, y: number, z: number, r0: number, r1: number, h: number, m: Mat, top?: Mat): FrusPrim {
  return { t: 'frus', x, y, z, r0, r1, h, m, top };
}

export function ell(x: number, y: number, z: number, rx: number, ry: number, rz: number, m: Mat, o: Partial<EllPrim> = {}): EllPrim {
  return { t: 'ell', x, y, z, rx, ry, rz, m, ...o };
}

export function sphere(x: number, y: number, z: number, r: number, m: Mat): EllPrim {
  return ell(x, y, z, r, r, r, m);
}

/** Gable roof over the rect, ridge along `axis`. */
export function gable(x: number, y: number, z: number, w: number, d: number, h: number, axis: 'x' | 'y', m: Mat, end: Mat, over = 0.1): Prim[] {
  const o = over;
  if (axis === 'x') {
    return [
      quad([x - o, y - o, z], [w + 2 * o, 0, 0], [0, d / 2 + o, h], m),
      quad([x - o, y + d + o, z], [w + 2 * o, 0, 0], [0, -(d / 2 + o), h], m),
      quad([x + w, y, z], [0, d, 0], [0, d / 2, h], end, { shape: 'tri' }),
      quad([x, y, z], [0, d, 0], [0, d / 2, h], end, { shape: 'tri' }),
    ];
  }
  return [
    quad([x - o, y - o, z], [0, d + 2 * o, 0], [w / 2 + o, 0, h], m),
    quad([x + w + o, y - o, z], [0, d + 2 * o, 0], [-(w / 2 + o), 0, h], m),
    quad([x, y + d, z], [w, 0, 0], [w / 2, 0, h], end, { shape: 'tri' }),
    quad([x, y, z], [w, 0, 0], [w / 2, 0, h], end, { shape: 'tri' }),
  ];
}

/** Hip roof (pyramid when square). */
export function hip(x: number, y: number, z: number, w: number, d: number, h: number, m: Mat, over = 0.1): Prim[] {
  const o = over;
  const W = w + 2 * o;
  const D = d + 2 * o;
  const x0 = x - o;
  const y0 = y - o;
  if (W >= D) {
    const k = D / 2 / W;
    return [
      quad([x0, y0, z], [W, 0, 0], [0, D / 2, h], m, { shape: 'trap', sk: k }),
      quad([x0, y0 + D, z], [W, 0, 0], [0, -D / 2, h], m, { shape: 'trap', sk: k }),
      quad([x0 + W, y0, z], [0, D, 0], [-D / 2, D / 2, h], m, { shape: 'tri' }),
      quad([x0, y0, z], [0, D, 0], [D / 2, D / 2, h], m, { shape: 'tri' }),
    ];
  }
  const k = W / 2 / D;
  return [
    quad([x0, y0, z], [0, D, 0], [W / 2, 0, h], m, { shape: 'trap', sk: k }),
    quad([x0 + W, y0, z], [0, D, 0], [-W / 2, 0, h], m, { shape: 'trap', sk: k }),
    quad([x0, y0 + D, z], [W, 0, 0], [W / 2, -D / 2, h], m, { shape: 'tri' }),
    quad([x0, y0, z], [W, 0, 0], [W / 2, D / 2, h], m, { shape: 'tri' }),
  ];
}

/** Vertical rectangle on the +x side plane at x, spanning y..y+d, z..z+h. */
export function panelX(x: number, y: number, z: number, d: number, h: number, m: Mat, o: Partial<QuadPrim> = {}): QuadPrim {
  return quad([x, y, z], [0, d, 0], [0, 0, h], m, o);
}

/** Vertical rectangle on a +y facing plane at y, spanning x..x+w. */
export function panelY(x: number, y: number, z: number, w: number, h: number, m: Mat, o: Partial<QuadPrim> = {}): QuadPrim {
  return quad([x, y, z], [w, 0, 0], [0, 0, h], m, o);
}

/** Translate primitives. */
export function move(prims: Prim[], dx: number, dy: number, dz = 0): Prim[] {
  return prims.map((p) => {
    switch (p.t) {
      case 'box':
      case 'frus':
      case 'ell':
        return { ...p, x: p.x + dx, y: p.y + dy, z: p.z + dz };
      case 'quad':
        return { ...p, o: [p.o[0] + dx, p.o[1] + dy, p.o[2] + dz] as Vec3 };
    }
  });
}

/** Mark prims as occluders (depth only). */
export function occ(prims: Prim[]): Prim[] {
  return prims.map((p) => ({ ...p, occ: true }));
}

/** Shadow-only copies (invisible, cast shadows). */
export function shadowOnly(prims: Prim[]): Prim[] {
  return prims.map((p) => ({ ...p, so: true }));
}

/** Copies that cast no shadow. */
export function noShadow(prims: Prim[]): Prim[] {
  return prims.map((p) => ({ ...p, ns: true }));
}
