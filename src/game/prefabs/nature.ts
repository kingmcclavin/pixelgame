import type { Prim } from '../../engine/model';
import { box, cone, cyl, ell, M, PX, quad, shadowOnly, sphere, noShadow } from '../../engine/shapes';
import type { LevelBuilder } from '../builder';

export type TreeKind = 'oak' | 'round' | 'autumn' | 'blossom' | 'apple' | 'orange' | 'lime';

const LEAF: Record<TreeKind, string> = {
  oak: 'leaf',
  round: 'leaf2',
  autumn: 'autumn',
  blossom: 'blossom',
  apple: 'leaf',
  orange: 'leafDark',
  lime: 'lime',
};

interface Opt {
  s?: number;
  deps?: string[];
  ox?: number;
  oy?: number;
}

/** Deciduous tree: trunk → crown → treetop (→ fruit). */
export function tree(b: LevelBuilder, x: number, y: number, kind: TreeKind = 'oak', o: Opt = {}) {
  const s = o.s ?? 1;
  const cx = 0.5 + (o.ox ?? 0);
  const cy = 0.5 + (o.oy ?? 0);
  const leaf = M(LEAF[kind], 'leaves');
  const crown: Prim[] = [ell(cx, cy, 0.95 * s, 0.47 * s, 0.47 * s, 0.4 * s, leaf), ell(cx + 0.18 * s, cy + 0.12 * s, 0.82 * s, 0.26 * s, 0.26 * s, 0.24 * s, leaf)];
  const top: Prim[] = [ell(cx - 0.05 * s, cy, 1.38 * s, 0.33 * s, 0.33 * s, 0.3 * s, leaf)];
  const g = b.group();
  const th = 0.85 * (0.88 + b.rand() * 0.3);
  const br = b.rand() < 0.5 ? 1 : -1;
  const trunk = b.add({
    name: 'Tree trunk',
    group: g,
    x,
    y,
    deps: o.deps,
    prims: [
      cyl(cx, cy, 0, 0.11 * s, th * s, M('bark', 'bark')),
      br > 0 ? box(cx - 0.05 * s, cy + 0.05 * s, 0.5 * s, 0.22 * s, 0.05 * s, 0.05 * s, M('bark')) : box(cx + 0.05 * s, cy - 0.05 * s, 0.6 * s, 0.05 * s, 0.22 * s, 0.05 * s, M('bark')),
      ...shadowOnly([...crown, ...top]),
    ],
  });
  const c = b.add({ name: 'Leafy crown', group: g, x, y, deps: [trunk], prims: noShadow(crown) });
  const t = b.add({ name: 'Treetop', group: g, x, y, deps: [c], prims: noShadow(top) });
  if (kind === 'apple' || kind === 'orange') {
    const col = kind === 'apple' ? 'red' : 'orange';
    const fr: Prim[] = [
      [0.42, 0.22, 0.95],
      [0.1, 0.42, 0.8],
      [0.3, 0.35, 1.25],
      [-0.25, 0.38, 1.0],
      [0.38, -0.05, 1.12],
      [0.05, 0.3, 1.5],
    ].map(([dx, dy, dz]) => sphere(cx + dx * s, cy + dy * s, dz * s, 0.065, M(col)));
    b.add({ name: kind === 'apple' ? 'Apples' : 'Oranges', group: g, x, y, deps: [t], prims: noShadow(fr) });
  }
  return t;
}

/** Conifer: trunk → lower boughs → upper boughs. */
export function pine(b: LevelBuilder, x: number, y: number, o: Opt = {}) {
  const s = o.s ?? 1;
  const g = b.group();
  const low = [cone(0.5, 0.5, 0.3 * s, 0.44 * s, 0.85 * s, M('pine', 'leaves'))];
  const up = [cone(0.5, 0.5, 0.8 * s, 0.33 * s, 0.8 * s, M('pine', 'leaves'))];
  const t = b.add({ name: 'Pine trunk', group: g, x, y, deps: o.deps, prims: [cyl(0.5, 0.5, 0, 0.09 * s, 0.5 * s, M('bark', 'bark')), ...shadowOnly([...low, ...up])] });
  const l = b.add({ name: 'Lower boughs', group: g, x, y, deps: [t], prims: noShadow(low) });
  return b.add({ name: 'Upper boughs', group: g, x, y, deps: [l], prims: noShadow(up) });
}

/** Palm: curved trunk → fronds → coconuts. */
export function palm(b: LevelBuilder, x: number, y: number, o: Opt = {}) {
  const s = o.s ?? 1;
  const g = b.group();
  const seg: Prim[] = [];
  for (let i = 0; i < 7; i++) {
    const k = i / 6;
    seg.push(cyl(0.5 - k * k * 0.18, 0.5 + k * k * 0.12, i * 0.25 * s, (0.1 - k * 0.025) * s, 0.25 * s, M('woodLight', 'shingles', { a: 3 })));
  }
  const tx = 0.32;
  const ty = 0.62;
  const tz = 1.75 * s;
  const fronds: Prim[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const L = (0.8 + (i % 2) * 0.12) * s;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const top: [number, number, number] = [tx, ty, tz];
    const tip: [number, number, number] = [ux * L, uy * L, -0.42 * s];
    const w = 0.17 * s;
    const ml: [number, number, number] = [ux * L * 0.45 - uy * w, uy * L * 0.45 + ux * w, 0.04];
    const mr: [number, number, number] = [ux * L * 0.45 + uy * w, uy * L * 0.45 - ux * w, 0.04];
    const m = M(i % 2 ? 'leaf' : 'leaf2', 'leaves');
    fronds.push(quad(top, ml, tip, m, { shape: 'tri', dz: true }));
    fronds.push(quad(top, mr, tip, m, { shape: 'tri', dz: true }));
  }
  fronds.push(sphere(tx, ty, tz, 0.12 * s, M('leaf', 'leaves')));
  const t = b.add({ name: 'Palm trunk', group: g, x, y, deps: o.deps, prims: [...seg, ...shadowOnly(fronds)] });
  const f = b.add({ name: 'Palm fronds', group: g, x, y, deps: [t], prims: noShadow(fronds) });
  b.add({
    name: 'Coconuts',
    group: g,
    x,
    y,
    deps: [f],
    prims: noShadow([sphere(tx + 0.08, ty + 0.1, tz - 0.12, 0.07, M('woodDark')), sphere(tx - 0.08, ty + 0.12, tz - 0.14, 0.07, M('woodDark')), sphere(tx + 0.1, ty - 0.04, tz - 0.12, 0.07, M('woodDark'))]),
  });
  return f;
}

export function bush(b: LevelBuilder, x: number, y: number, color = 'leaf', o: Opt & { flowers?: string } = {}) {
  const m = o.flowers ? M(color, 'fruit', { r2: o.flowers, a: 0.12 }) : M(color, 'leaves');
  return b.add({
    name: o.flowers ? 'Flowering bush' : 'Bush',
    x,
    y,
    deps: o.deps,
    prims: [ell(0.45, 0.5, 0.2, 0.32, 0.32, 0.26, m), ell(0.7, 0.62, 0.14, 0.2, 0.2, 0.17, m)],
  });
}

export function hedge(b: LevelBuilder, x: number, y: number, len: number, axis: 'x' | 'y', o: Opt = {}) {
  const w = axis === 'x' ? len : 0.5;
  const d = axis === 'x' ? 0.5 : len;
  return b.add({
    name: 'Hedge',
    x,
    y,
    deps: o.deps,
    prims: [box(axis === 'x' ? 0.05 : 0.25, axis === 'x' ? 0.25 : 0.05, 0, w - 0.1, d - 0.1, 0.42, M('leafDark', 'leaves'), { dz: true })],
  });
}

export function flowerbed(b: LevelBuilder, x: number, y: number, color = 'flowerR', o: Opt & { w?: number; d?: number } = {}) {
  const w = o.w ?? 1;
  const d = o.d ?? 1;
  return b.add({
    name: 'Flower bed',
    x,
    y,
    deps: o.deps,
    prims: [
      box(0.08, 0.08, 0, w - 0.16, d - 0.16, 0.12, M('woodLight', 'planks', { b: 2 }), { top: M('soil', 'speckle') }),
      box(0.14, 0.14, 0.12, w - 0.28, d - 0.28, 0.1, M('leaf', 'fruit', { r2: color, a: 0.45, b: 3 }), { dz: true }),
    ],
  });
}

export function rock(b: LevelBuilder, x: number, y: number, o: Opt = {}) {
  const s = o.s ?? 1;
  return b.add({
    name: 'Boulder',
    x,
    y,
    deps: o.deps,
    prims: [ell(0.5, 0.5, 0.05, 0.34 * s, 0.28 * s, 0.26 * s, M('rock', 'speckle', { a: 0.12, b: 1 })), ell(0.75, 0.65, 0.02, 0.17 * s, 0.15 * s, 0.13 * s, M('rock', 'speckle', { a: 0.1 }))],
  });
}

/** Fence segment one tile long along an axis, at tile edge offset `at` (0..1). */
export function fence(b: LevelBuilder, x: number, y: number, axis: 'x' | 'y', o: Opt & { white?: boolean; at?: number; len?: number } = {}) {
  const m = o.white ? M('white') : M('wood', 'planks', { b: 2 });
  const at = o.at ?? 0.5;
  const len = o.len ?? 1;
  const prims: Prim[] = [];
  const posts = Math.round(len * 2);
  for (let i = 0; i <= posts; i++) {
    const t = (i / posts) * len;
    const px = axis === 'x' ? t : at;
    const py = axis === 'x' ? at : t;
    prims.push(box(px - PX, py - PX, 0, PX * 2, PX * 2, o.white ? 0.42 : 0.5, m, { top: o.white ? M('white') : M('woodDark') }));
  }
  for (const zz of o.white ? [0.14, 0.3] : [0.18, 0.36]) {
    if (axis === 'x') prims.push(box(0, at - PX * 0.5, zz, len, PX, PX * 1.5, m));
    else prims.push(box(at - PX * 0.5, 0, zz, PX, len, PX * 1.5, m));
  }
  return b.add({ name: o.white ? 'Picket fence' : 'Wooden fence', x, y, deps: o.deps, prims });
}

export function lamp(b: LevelBuilder, x: number, y: number, o: Opt = {}) {
  return b.add({
    name: 'Street lamp',
    x,
    y,
    deps: o.deps,
    prims: [
      cyl(0.5, 0.5, 0, 0.07, 0.12, M('black')),
      cyl(0.5, 0.5, 0, 0.035, 1.15, M('black')),
      box(0.42, 0.42, 1.1, 0.16, 0.16, 0.18, M('lamp', 'glow'), { top: M('black') }),
      cone(0.5, 0.5, 1.28, 0.13, 0.1, M('black')),
    ],
  });
}

export function bench(b: LevelBuilder, x: number, y: number, axis: 'x' | 'y' = 'x', o: Opt = {}) {
  const prims: Prim[] =
    axis === 'x'
      ? [
          box(0.15, 0.38, 0, PX * 2, 0.24, 0.16, M('black')),
          box(0.8, 0.38, 0, PX * 2, 0.24, 0.16, M('black')),
          box(0.1, 0.36, 0.16, 0.8, 0.28, PX * 1.5, M('wood', 'planks', { b: 2 })),
          box(0.1, 0.34, 0.16, 0.8, PX * 1.5, 0.22, M('wood', 'planks', { b: 2 })),
        ]
      : [
          box(0.38, 0.15, 0, 0.24, PX * 2, 0.16, M('black')),
          box(0.38, 0.8, 0, 0.24, PX * 2, 0.16, M('black')),
          box(0.36, 0.1, 0.16, 0.28, 0.8, PX * 1.5, M('wood', 'planks', { b: 2, a: 1 })),
          box(0.34, 0.1, 0.16, PX * 1.5, 0.8, 0.22, M('wood', 'planks', { b: 2, a: 1 })),
        ];
  return b.add({ name: 'Bench', x, y, deps: o.deps, prims });
}

/** A flat ground patch piece (path, road, plaza...) covering a rectangle of tiles. */
export function groundPatch(b: LevelBuilder, x: number, y: number, w: number, d: number, name: string, m: ReturnType<typeof M>, o: Opt & { kind?: string; lift?: number } = {}) {
  return b.add({
    name,
    ground: true,
    x,
    y,
    deps: o.deps,
    kind: o.kind ?? `${name}:${w}x${d}:${JSON.stringify(m)}`,
    prims: [box(0, 0, -0.06, w, d, 0.06 + (o.lift ?? PX * 0.75), m)],
  });
}

export function pond(b: LevelBuilder, x: number, y: number, w: number, d: number, o: Opt = {}) {
  return b.add({
    name: 'Pond',
    x,
    y,
    deps: o.deps,
    prims: [
      cyl(w / 2, d / 2, 0, w / 2 - 0.02, PX * 1.5, M('stone', 'speckle'), M('stone'), { sq: d / w }),
      cyl(w / 2, d / 2, PX * 1.5, w / 2 - 0.16, PX * 0.5, M('water', 'water'), M('water', 'water'), { sq: d / w }),
    ],
    model: { shadow: false },
  });
}

export function lilypads(b: LevelBuilder, x: number, y: number, o: Opt = {}) {
  return b.add({
    name: 'Lily pads',
    x,
    y,
    deps: o.deps,
    prims: [
      cyl(0.3, 0.4, 0.1, 0.12, PX, M('leaf2'), undefined, { sq: 0.7 }),
      cyl(0.7, 0.6, 0.1, 0.1, PX, M('leaf2'), undefined, { sq: 0.7 }),
      sphere(0.7, 0.6, 0.18, 0.05, M('pink')),
      cyl(0.5, 0.75, 0.1, 0.09, PX, M('leaf'), undefined, { sq: 0.7 }),
    ],
    model: { shadow: false },
  });
}
