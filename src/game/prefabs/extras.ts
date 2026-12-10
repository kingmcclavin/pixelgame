/**
 * Extra prefabs for the larger maps. Each object is built from parts that are
 * visibly different from each other (a frame, then a roof, then details).
 */
import type { Prim } from '../../engine/model';
import { box, cone, cyl, ell, gable, hip, M, PX, quad, sphere, shadowOnly, noShadow, panelY, panelX } from '../../engine/shapes';
import type { LevelBuilder } from '../builder';
import { doorPrim, windowPrim } from './buildings';
import { crop, flipXY } from './props';

type O = { deps?: string[] };

/** A row of one crop along an axis, as a single piece. */
export function cropRow(b: LevelBuilder, x: number, y: number, len: number, axis: 'x' | 'y', kind: Parameters<typeof crop>[3], o: O = {}) {
  // build the single-tile crop prims via a throwaway builder call, then repeat
  const tmp = { add: (a: { prims: Prim[]; name: string }) => a } as unknown as LevelBuilder;
  const one = crop(tmp, 0, 0, kind) as unknown as { prims: Prim[]; name: string };
  const prims: Prim[] = [];
  for (let i = 0; i < len; i++)
    for (const p of one.prims) {
      const q = JSON.parse(JSON.stringify(p)) as Prim;
      const dx = axis === 'x' ? i : 0;
      const dy = axis === 'y' ? i : 0;
      if (q.t === 'quad') {
        q.o = [q.o[0] + dx, q.o[1] + dy, q.o[2]];
      } else {
        q.x += dx;
        q.y += dy;
      }
      prims.push(q);
    }
  return b.add({ name: `${one.name} row (${len})`, x, y, deps: o.deps, prims });
}

/** Garden shed: floor → walls → roof → door. */
export function shed(b: LevelBuilder, x: number, y: number, o: O & { color?: string; roof?: string; w?: number; d?: number } = {}) {
  const w = o.w ?? 1;
  const d = o.d ?? 1;
  const g = b.group();
  const roof = gable(0.1, 0.1, 0.62, w - 0.2, d - 0.2, 0.3, 'y', M(o.roof ?? 'roofSlate', 'shingles'), M(o.color ?? 'wood', 'planks', { a: 1 }), 0.08);
  const walls = b.add({
    name: 'Shed walls',
    group: g,
    x,
    y,
    deps: o.deps,
    prims: [box(0.1, 0.1, 0, w - 0.2, d - 0.2, 0.62, M(o.color ?? 'wood', 'planks', { a: 1 })), ...shadowOnly(roof)],
  });
  b.add({ name: 'Shed roof', group: g, x, y, deps: [walls], prims: noShadow(roof) });
  b.add({ name: 'Shed door', group: g, x, y, deps: [walls], prims: [doorPrim('y', w / 2 - 0.18, d - 0.1, 0, 'woodDark', 'white', 6, 9), windowPrim('x', d / 2 - 0.15, w - 0.1, 0.25, 'white', 5, 5)] });
}

/** Glass greenhouse: base → glass frame → roof → plants inside. */
export function greenhouse(b: LevelBuilder, x: number, y: number, o: O & { w?: number; d?: number } = {}) {
  const w = o.w ?? 2;
  const d = o.d ?? 1;
  const g = b.group();
  const base = b.add({ name: 'Greenhouse base', group: g, x, y, deps: o.deps, prims: [box(0.05, 0.05, 0, w - 0.1, d - 0.1, 0.15, M('brick', 'brick'))] });
  const plants: Prim[] = [];
  for (let i = 0; i < w * 2; i++) plants.push(ell(0.3 + i * 0.45, d / 2, 0.25, 0.14, 0.14, 0.14, M(i % 2 ? 'leaf' : 'lime', 'fruit', { r2: i % 3 ? 'red' : 'flowerY', a: 0.2 })));
  const inside = b.add({ name: 'Seedlings', group: g, x, y, deps: [base], prims: plants });
  const frame = b.add({
    name: 'Glass walls',
    group: g,
    x,
    y,
    deps: [inside],
    prims: [panelY(0.05, d - 0.05, 0.15, w - 0.1, 0.55, M('glass', 'window', { a: (w - 0.1) * 16, b: 8.8, r2: 'white' })), panelX(w - 0.05, 0.05, 0.15, d - 0.1, 0.55, M('glass', 'window', { a: (d - 0.1) * 16, b: 8.8, r2: 'white' }))],
  });
  b.add({ name: 'Glass roof', group: g, x, y, deps: [frame], prims: gable(0.05, 0.05, 0.7, w - 0.1, d - 0.1, 0.35, 'x', M('glass', 'lattice'), M('glass', 'glass'), 0.04) });
}

/** Village church: nave → roof → bell tower → spire. */
export function church(b: LevelBuilder, x: number, y: number, o: O = {}) {
  const g = b.group();
  const roof = gable(0, 0, 1.25, 3, 2, 0.8, 'x', M('roofSlate', 'shingles'), M('stone', 'stoneblocks'), 0.1);
  const nave = b.add({
    name: 'Church nave',
    group: g,
    x,
    y,
    deps: o.deps,
    prims: [box(0, 0, 0, 3, 2, 1.25, M('stone', 'stoneblocks')), ...[0.5, 1.3, 2.1].map((p) => windowPrim('y', p, 2, 0.4, 'stoneDark', 5, 11)), ...shadowOnly(roof)],
  });
  b.add({ name: 'Church roof', group: g, x, y, deps: [nave], prims: noShadow(roof) });
  const tower = b.add({
    name: 'Bell tower',
    group: g,
    x,
    y,
    deps: [nave],
    prims: [box(3, 0.5, 0, 1, 1, 2.3, M('stone', 'stoneblocks')), doorPrim('x', 0.75, 4, 0, 'woodDark', 'stoneDark', 7, 12), windowPrim('y', 3.3, 1.5, 1.7, 'stoneDark', 6, 8), windowPrim('x', 0.8, 4, 1.7, 'stoneDark', 6, 8)],
  });
  b.add({ name: 'Spire', group: g, x, y, deps: [tower], prims: [...hip(3, 0.5, 2.3, 1, 1, 1.3, M('roofSlate', 'shingles'), 0.06), cyl(3.5, 1, 3.6, PX, 0.35, M('gold')), box(3.5 - 0.1, 1 - PX / 2, 3.82, 0.2, PX, PX, M('gold'))] });
}

/** Stone/wood bridge over a stream: deck → railings. */
export function bridge(b: LevelBuilder, x: number, y: number, len: number, axis: 'x' | 'y', o: O & { stone?: boolean } = {}) {
  const g = b.group();
  const m = o.stone ? M('stone', 'stoneblocks') : M('wood', 'planks', { a: axis === 'x' ? 1 : 0 });
  const deck: Prim[] = axis === 'x' ? [box(0, 0.15, 0.12, len, 0.7, 0.1, m), box(0, 0.15, -0.1, 0.3, 0.7, 0.22, M('stone')), box(len - 0.3, 0.15, -0.1, 0.3, 0.7, 0.22, M('stone'))] : [box(0.15, 0, 0.12, 0.7, len, 0.1, m), box(0.15, 0, -0.1, 0.7, 0.3, 0.22, M('stone')), box(0.15, len - 0.3, -0.1, 0.7, 0.3, 0.22, M('stone'))];
  const d = b.add({ name: 'Bridge deck', group: g, x, y, deps: o.deps, prims: deck });
  const rails: Prim[] = [];
  for (const side of [0.15, 0.8]) {
    const n = Math.round(len * 2);
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * len;
      rails.push(axis === 'x' ? box(t - PX, side, 0.22, PX * 2, PX * 1.5, 0.3, m) : box(side, t - PX, 0.22, PX * 1.5, PX * 2, 0.3, m));
    }
    rails.push(axis === 'x' ? box(0, side, 0.48, len, PX * 1.5, PX * 1.5, m) : box(side, 0, 0.48, PX * 1.5, len, PX * 1.5, m));
  }
  b.add({ name: 'Bridge railings', group: g, x, y, deps: [d], prims: rails });
}

/** Swing set (frame → swings). */
export function swingSet(b: LevelBuilder, x: number, y: number, o: O & { color?: string } = {}) {
  const g = b.group();
  const c = o.color ?? 'red';
  const frame = b.add({
    name: 'Swing frame',
    group: g,
    x,
    y,
    deps: o.deps,
    prims: [quad([0.05, 0.2, 0], [0.12, 0.15, 0.9], [0.12, -0.15, 0.9], M(c), { shape: 'tri' }), quad([1.83, 0.2, 0], [0.12, 0.15, 0.9], [0.12, -0.15, 0.9], M(c), { shape: 'tri' }), box(0.15, 0.32, 0.88, 1.8, PX * 1.5, PX * 1.5, M(c))],
  });
  b.add({
    name: 'Swings',
    group: g,
    x,
    y,
    deps: [frame],
    prims: [0.55, 1.35].flatMap((sx) => [box(sx, 0.33, 0.25, PX * 0.6, PX * 0.6, 0.62, M('metal')), box(sx + 0.25, 0.33, 0.25, PX * 0.6, PX * 0.6, 0.62, M('metal')), box(sx - 0.02, 0.24, 0.22, 0.32, 0.18, PX, M('black'))]),
  });
}

/** Playground slide. */
export function slide(b: LevelBuilder, x: number, y: number, o: O & { color?: string } = {}) {
  const c = o.color ?? 'yellow';
  return b.add({
    name: 'Slide',
    x,
    y,
    deps: o.deps,
    prims: [box(0.15, 0.3, 0, 0.35, 0.35, 0.65, M('blue'), { top: M('wood') }), quad([0.5, 0.33, 0.65], [0.0, 0.3, 0], [0.45, 0, -0.62], M(c)), box(0.05, 0.38, 0, PX, 0.2, 0.7, M('metal'))],
  });
}

/** Picnic table. */
export function picnicTable(b: LevelBuilder, x: number, y: number, o: O & { color?: string } = {}) {
  const m = M(o.color ?? 'woodLight', 'planks', { b: 2 });
  return b.add({
    name: 'Picnic table',
    x,
    y,
    deps: o.deps,
    prims: [box(0.2, 0.3, 0.28, 0.6, 0.4, PX * 1.5, m), box(0.2, 0.15, 0.15, 0.6, 0.12, PX * 1.5, m), box(0.2, 0.73, 0.15, 0.6, 0.12, PX * 1.5, m), box(0.25, 0.3, 0, PX, 0.4, 0.28, M('woodDark')), box(0.72, 0.3, 0, PX, 0.4, 0.28, M('woodDark'))],
  });
}

/** Mailbox on a post. */
export function mailbox(b: LevelBuilder, x: number, y: number, o: O & { color?: string } = {}) {
  return b.add({ name: 'Mailbox', x, y, deps: o.deps, prims: [box(0.47, 0.47, 0, PX * 1.5, PX * 1.5, 0.4, M('wood')), box(0.38, 0.42, 0.4, 0.26, 0.16, 0.14, M(o.color ?? 'red')), box(0.6, 0.45, 0.46, PX, PX, 0.12, M('yellow'))] });
}

/** Wooden signpost with arrows. */
export function signpost(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return b.add({
    name: 'Signpost',
    x,
    y,
    deps: o.deps,
    prims: [box(0.47, 0.47, 0, PX * 1.5, PX * 1.5, 0.85, M('woodDark')), box(0.5, 0.42, 0.68, 0.34, PX, 0.1, M('woodLight')), box(0.42, 0.5, 0.54, PX, 0.3, 0.1, M('woodLight')), box(0.2, 0.42, 0.42, 0.3, PX, 0.09, M('woodLight'))],
  });
}

/** Red phone box. */
export function phoneBox(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return b.add({
    name: 'Phone box',
    x,
    y,
    deps: o.deps,
    prims: [box(0.3, 0.3, 0, 0.4, 0.4, 0.95, M('red'), { fy: M('red', 'window', { a: 6.4, b: 12, r2: 'red' }), fx: M('red', 'window', { a: 6.4, b: 12, r2: 'red' }) }), box(0.28, 0.28, 0.95, 0.44, 0.44, 0.08, M('red')), box(0.32, 0.7, 0.82, 0.36, PX * 0.5, 0.08, M('white'))],
  });
}

/** Chicken coop with run. */
export function coop(b: LevelBuilder, x: number, y: number, o: O = {}) {
  const g = b.group();
  const roof = gable(0.1, 0.1, 0.62, 0.8, 0.6, 0.25, 'x', M('roofRed', 'shingles'), M('cream', 'planks', { a: 1 }), 0.06);
  const house = b.add({ name: 'Coop house', group: g, x, y, deps: o.deps, prims: [box(0.15, 0.15, 0.15, 0.7, 0.5, 0.47, M('cream', 'planks', { a: 1 })), ...[0.18, 0.78].flatMap((px) => [0.18, 0.58].map((py) => box(px, py, 0, PX * 1.5, PX * 1.5, 0.16, M('woodDark')))), quad([0.6, 0.65, 0.15], [0, 0.35, -0.15], [0.15, 0, 0], M('wood', 'planks')), ...shadowOnly(roof)] });
  b.add({ name: 'Coop roof', group: g, x, y, deps: [house], prims: noShadow(roof) });
  b.add({ name: 'Hens', group: g, x, y, deps: [house], prims: [[0.3, 0.85], [0.75, 0.85], [0.9, 0.5]].flatMap(([hx, hy]) => [ell(hx, hy, 0.08, 0.07, 0.05, 0.06, M('white')), sphere(hx + 0.05, hy, 0.15, 0.03, M('white')), box(hx + 0.07, hy - PX / 2, 0.15, PX, PX, PX, M('red'))]) });
}

/** Bee hives on a stand. */
export function beehives(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return b.add({
    name: 'Beehives',
    x,
    y,
    deps: o.deps,
    prims: [box(0.1, 0.3, 0, 0.8, 0.4, 0.08, M('woodDark')), ...[0.15, 0.55].flatMap((hx) => [box(hx, 0.33, 0.08, 0.3, 0.34, 0.14, M('white')), box(hx, 0.33, 0.22, 0.3, 0.34, 0.14, M('yellow')), box(hx - 0.02, 0.31, 0.36, 0.34, 0.38, 0.04, M('roofSlate'))])],
  });
}

/** Stacked firewood. */
export function woodpile(b: LevelBuilder, x: number, y: number, o: O = {}) {
  const prims: Prim[] = [];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) prims.push(cyl(0.2 + i * 0.18 + r * 0.09, 0.5, r * 0.15, 0.08, 0.0, M('wood')), box(0.12 + i * 0.18 + r * 0.09, 0.3, r * 0.14, 0.16, 0.4, 0.14, M('woodLight', 'bark')));
  return b.add({ name: 'Woodpile', x, y, deps: o.deps, prims: prims.filter((p) => p.t === 'box') });
}

/** Wheelbarrow. */
export function wheelbarrow(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return b.add({ name: 'Wheelbarrow', x, y, deps: o.deps, prims: [box(0.25, 0.32, 0.15, 0.4, 0.36, 0.15, M('green')), cyl(0.72, 0.5, 0.0, 0.08, 0.06, M('black')), box(0.08, 0.35, 0.2, 0.2, PX, PX, M('wood')), box(0.08, 0.63, 0.2, 0.2, PX, PX, M('wood')), box(0.3, 0.35, 0, PX, PX, 0.15, M('metal')), box(0.3, 0.63, 0, PX, PX, 0.15, M('metal'))] });
}

/** Camping tent. */
export function tent(b: LevelBuilder, x: number, y: number, color = 'orange', o: O = {}) {
  return b.add({ name: 'Tent', x, y, deps: o.deps, prims: gable(0.15, 0.2, 0, 0.7, 0.6, 0.45, 'y', M(color), M(color, 'stripes', { a: 6 }), 0.02) });
}

/** Park playground climbing frame. */
export function climbingFrame(b: LevelBuilder, x: number, y: number, o: O = {}) {
  const g = b.group();
  const posts: Prim[] = [];
  for (const px of [0.1, 0.9]) for (const py of [0.1, 0.9]) posts.push(box(px, py, 0, PX * 1.5, PX * 1.5, 0.8, M('red')));
  const frame = b.add({ name: 'Climbing frame', group: g, x, y, deps: o.deps, prims: [...posts, box(0.1, 0.1, 0.45, 0.85, 0.85, PX, M('woodLight', 'planks', { b: 2 }))] });
  b.add({ name: 'Frame roof', group: g, x, y, deps: [frame], prims: hip(0.05, 0.05, 0.8, 0.95, 0.95, 0.3, M('blue', 'stripes', { a: 3 }), 0.02) });
}

/** Parking lot bay lines + a car parked in it (axis = car orientation). */
export function parkedCar(b: LevelBuilder, x: number, y: number, color: string, axis: 'x' | 'y', o: O & { kind?: 'car' | 'van' | 'taxi' } = {}) {
  const body: Prim[] = [
    box(0.1, 0.3, 0.06, 0.8, 0.4, o.kind === 'van' ? 0.42 : 0.18, M(color)),
    box(0.3, 0.32, o.kind === 'van' ? 0.26 : 0.24, 0.4, 0.36, 0.16, M('glass', 'glass'), { top: M(color) }),
    cyl(0.26, 0.3, 0.0, 0.08, 0.06, M('black')),
    cyl(0.74, 0.3, 0.0, 0.08, 0.06, M('black')),
  ];
  return b.add({ name: o.kind === 'van' ? 'Parked van' : 'Parked car', x, y, deps: o.deps, prims: axis === 'y' ? flipXY(body) : body });
}

/** Market umbrella table for cafés. */
export function cafeTable(b: LevelBuilder, x: number, y: number, color = 'red', o: O = {}) {
  return b.add({
    name: 'Café table',
    x,
    y,
    deps: o.deps,
    prims: [cyl(0.5, 0.5, 0, PX, 0.95, M('white')), cone(0.5, 0.5, 0.75, 0.45, 0.2, M(color, 'vstripes', { a: 6, r2: 'white' })), cyl(0.5, 0.5, 0.3, 0.2, PX, M('white')), box(0.2, 0.45, 0, 0.12, 0.12, 0.2, M('metalDark')), box(0.7, 0.45, 0, 0.12, 0.12, 0.2, M('metalDark'))],
  });
}

/** Wind turbine. */
export function turbine(b: LevelBuilder, x: number, y: number, o: O = {}) {
  const g = b.group();
  const mast = b.add({ name: 'Turbine mast', group: g, x, y, deps: o.deps, prims: [frus(0.5, 0.5, 0, 0.1, 0.05, 2.6, M('white')), box(0.4, 0.42, 2.55, 0.25, 0.16, 0.14, M('white'))] });
  b.add({
    name: 'Turbine blades',
    group: g,
    x,
    y,
    deps: [mast],
    prims: [0, 1, 2].map((i) => {
      const a = (i / 3) * Math.PI * 2 + 0.3;
      return quad([0.42, 0.5, 2.62], [0, Math.cos(a) * 0.9, Math.sin(a) * 0.9], [0, -Math.sin(a) * 0.06, Math.cos(a) * 0.06], M('white'));
    }),
  });
}

function frus(x: number, y: number, z: number, r0: number, r1: number, h: number, m: ReturnType<typeof M>): Prim {
  return { t: 'frus', x, y, z, r0, r1, h, m };
}

/** Haystack cart. */
export function hayCart(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return b.add({ name: 'Hay cart', x, y, deps: o.deps, prims: [box(0.1, 0.25, 0.15, 0.8, 0.5, 0.12, M('wood', 'planks')), ell(0.5, 0.5, 0.35, 0.38, 0.24, 0.22, M('hay', 'thatch')), ...[0.25, 0.75].map((wx) => cyl(wx, 0.24, 0, 0.12, PX, M('woodDark'))), box(0.9, 0.45, 0.2, 0.25, PX, PX, M('wood'))] });
}

/** Garden pond edge stones + reeds (decor). */
export function reeds(b: LevelBuilder, x: number, y: number, o: O = {}) {
  const prims: Prim[] = [];
  for (let i = 0; i < 7; i++) prims.push(cone(0.25 + (i % 4) * 0.15, 0.3 + Math.floor(i / 4) * 0.3 + (i % 2) * 0.05, 0, 0.03, 0.4 + (i % 3) * 0.12, M(i % 3 ? 'leaf2' : 'lime')));
  prims.push(ell(0.35, 0.35, 0.45, 0.03, 0.03, 0.07, M('woodDark')), ell(0.6, 0.65, 0.5, 0.03, 0.03, 0.07, M('woodDark')));
  return b.add({ name: 'Reeds', x, y, deps: o.deps, prims });
}

