import type { Mat, Prim } from '../../engine/model';
import { box, cone, cyl, frus, gable, hip, M, occ, PX, panelX, quad, shadowOnly, sphere, noShadow } from '../../engine/shapes';
import type { LevelBuilder } from '../builder';

export interface HouseOpts {
  w?: number;
  d?: number;
  h?: number; // wall height
  wall?: string;
  wallPat?: string;
  roof?: string;
  roofH?: number;
  axis?: 'x' | 'y';
  door?: 'x' | 'y';
  trim?: string;
  chimney?: boolean;
  hipRoof?: boolean;
  thatch?: boolean;
  deps?: string[];
  base?: string;
  windows?: number; // windows per visible face (auto by default)
  name?: string;
  awning?: string;
  flowerBoxes?: boolean;
}

const F = 0.15; // foundation height

function wallMat(o: HouseOpts): Mat {
  return o.wallPat === 'brick' ? M(o.wall ?? 'brick', 'brick') : o.wallPat === 'planks' ? M(o.wall ?? 'wood', 'planks', { a: 1, b: 3 }) : o.wallPat === 'stone' ? M(o.wall ?? 'stone', 'stoneblocks') : M(o.wall ?? 'plaster', 'speckle', { a: 0.03 });
}

/** Window box protruding 1px from the +y face (fy) or +x face (fx). */
export function windowPrim(face: 'x' | 'y', pos: number, plane: number, z: number, trim = 'white', w = 6, h = 7): Prim {
  const m = M('glass', 'window', { a: w, b: h, r2: trim });
  if (face === 'y') return box(pos, plane, z, w / 16, PX, h / 16, M(trim), { fy: m });
  return box(plane, pos, z, PX, w / 16, h / 16, M(trim), { fx: m });
}

export function doorPrim(face: 'x' | 'y', pos: number, plane: number, z: number, color = 'woodDark', trim = 'white', w = 7, h = 11): Prim {
  const m = M(color, 'door', { a: w, b: h, r2: trim });
  if (face === 'y') return box(pos, plane, z, w / 16, PX, h / 16, M(trim), { fy: m });
  return box(plane, pos, z, PX, w / 16, h / 16, M(trim), { fx: m });
}

/** Cottage / house: foundation → walls → roof → door & windows → chimney. */
export function house(b: LevelBuilder, x: number, y: number, o: HouseOpts = {}) {
  const w = o.w ?? 2;
  const d = o.d ?? 2;
  const h = o.h ?? 0.95;
  const axis = o.axis ?? (w >= d ? 'x' : 'y');
  const rh = o.roofH ?? Math.min(w, d) * 0.42;
  const trim = o.trim ?? b.pick(['white', 'white', 'cream', 'woodLight', 'yellow', 'teal']);
  const doorCol = b.pick(['woodDark', 'red', 'blue', 'green', 'wood', 'purple']);
  const roofMat = o.thatch ? M('thatch', 'thatch') : M(o.roof ?? 'roofRed', 'shingles');
  const roof: Prim[] = o.hipRoof ? hip(0, 0, F + h, w, d, rh, roofMat, 0.12) : gable(0, 0, F + h, w, d, rh, axis, roofMat, wallMat(o), 0.12);
  const g = b.group();
  const doorFace = o.door ?? 'y';
  const dlen = doorFace === 'y' ? w : d;
  const dpos = Math.max(0.15, dlen / 2 - 0.22 - (dlen >= 2 ? 0.35 : 0));
  const wz = F + h * 0.38;
  const faceWin = (f: 'x' | 'y') => {
    const len = f === 'y' ? w : d;
    const n = o.windows ?? Math.max(1, Math.round(len * 1.1));
    const out: Prim[] = [];
    for (let i = 0; i < n; i++) {
      const pos = ((i + 0.5) / n) * len - 0.19;
      if (f === doorFace && Math.abs(pos + 0.19 - (dpos + 0.22)) < 0.5) continue;
      out.push(windowPrim(f, pos, f === 'y' ? d : w, wz, trim));
      if (o.flowerBoxes) {
        const fl = M('leaf', 'fruit', { r2: b.pick(['flowerR', 'flowerY', 'flowerP', 'flowerW']), a: 0.4 });
        out.push(f === 'y' ? box(pos - PX, d, wz - 0.12, 0.5, 0.12, 0.1, M('woodDark'), { top: fl }) : box(w, pos - PX, wz - 0.12, 0.12, 0.5, 0.1, M('woodDark'), { top: fl }));
      }
    }
    if (h > 1.4) for (let i = 0; i < n; i++) out.push(windowPrim(f, ((i + 0.5) / n) * len - 0.19, f === 'y' ? d : w, F + h * 0.72, trim));
    return out;
  };
  const side: 'x' | 'y' = doorFace === 'y' ? 'x' : 'y';
  // walls carry the foundation and the side windows, so every house's walls are their own piece
  const walls = b.add({
    name: o.name ? `${o.name} walls` : 'Walls & foundation',
    group: g,
    x,
    y,
    deps: o.deps,
    prims: [
      box(-0.04, -0.04, 0, w + 0.08, d + 0.08, F, M(o.base ?? 'stone', 'stoneblocks')),
      box(0, 0, F, w, d, h, wallMat(o)),
      box(w - PX, d - PX, F, PX * 1.5, PX * 1.5, h, M(trim)),
      ...faceWin(side),
      ...shadowOnly(roof),
    ],
  });
  const chim: Prim[] = [];
  if (o.chimney !== false) {
    const cx = axis === 'x' ? w * (0.6 + b.rand() * 0.2) : w * 0.25;
    const cy = axis === 'x' ? d * 0.25 : d * (0.6 + b.rand() * 0.2);
    chim.push(box(cx - 0.12, cy - 0.12, F + h, 0.24, 0.24, rh + 0.25, M('brick', 'brick')), box(cx - 0.15, cy - 0.15, F + h + rh + 0.2, 0.3, 0.3, 0.08, M('stoneDark')));
  }
  const roofId = b.add({ name: o.thatch ? 'Thatched roof' : chim.length ? 'Roof & chimney' : 'Roof', group: g, x, y, deps: [walls], prims: [...noShadow(roof), ...chim] });
  b.add({
    name: o.name ? `${o.name} front` : 'Front door & windows',
    group: g,
    x,
    y,
    deps: [walls],
    prims: [
      doorPrim(doorFace, dpos, doorFace === 'y' ? d : w, F, doorCol, trim),
      box(doorFace === 'y' ? dpos - 0.05 : w, doorFace === 'y' ? d : dpos - 0.05, 0, doorFace === 'y' ? 0.54 : 0.18, doorFace === 'y' ? 0.18 : 0.54, F, M('stone')),
      ...faceWin(doorFace),
    ],
  });
  if (o.awning) {
    b.add({
      name: 'Awning',
      group: g,
      x,
      y,
      deps: [walls],
      prims: doorFace === 'y' ? [quad([0.1, d, F + h * 0.82], [w - 0.2, 0, 0], [0, 0.4, -0.22], M(o.awning, 'stripes', { a: 4 }))] : [quad([w, 0.1, F + h * 0.82], [0, d - 0.2, 0], [0.4, 0, -0.22], M(o.awning, 'stripes', { a: 4 }))],
    });
  }
  return roofId;
}

/** Red barn with gambrel roof, big doors and hay loft. */
export function barn(b: LevelBuilder, x: number, y: number, o: { w?: number; d?: number; deps?: string[] } = {}) {
  const w = o.w ?? 3;
  const d = o.d ?? 2;
  const h = 1.0;
  const z0 = F + h;
  const y1 = d * 0.2;
  const h1 = 0.6;
  const h2 = 0.35;
  const ov = 0.1;
  const rm = M('roofSlate', 'shingles');
  const wm = M('red', 'planks', { a: 1, b: 3 });
  const roof: Prim[] = [
    quad([-ov, -ov, z0 - 0.05], [w + 2 * ov, 0, 0], [0, y1 + ov, h1 + 0.05], rm),
    quad([-ov, y1, z0 + h1], [w + 2 * ov, 0, 0], [0, d / 2 - y1, h2], rm),
    quad([-ov, d + ov, z0 - 0.05], [w + 2 * ov, 0, 0], [0, -(y1 + ov), h1 + 0.05], rm),
    quad([-ov, d - y1, z0 + h1], [w + 2 * ov, 0, 0], [0, -(d / 2 - y1), h2], rm),
  ];
  const end = (X: number): Prim[] => [
    quad([X, y1, z0], [0, -y1, 0], [0, 0, h1], wm, { shape: 'tri' }),
    panelX(X, y1, z0, d - 2 * y1, h1, wm),
    quad([X, d - y1, z0], [0, y1, 0], [0, 0, h1], wm, { shape: 'tri' }),
    quad([X, y1, z0 + h1], [0, d - 2 * y1, 0], [0, (d - 2 * y1) / 2, h2], wm, { shape: 'tri' }),
  ];
  const g = b.group();
  const f = b.add({ name: 'Foundation', group: g, x, y, deps: o.deps, prims: [box(-0.04, -0.04, 0, w + 0.08, d + 0.08, F, M('stone', 'stoneblocks'))] });
  const walls = b.add({
    name: 'Barn walls',
    group: g,
    x,
    y,
    deps: [f],
    prims: [box(0, 0, F, w, d, h, wm), ...end(w), ...end(0), box(w - PX, d - PX, F, PX * 2, PX * 2, h, M('white')), ...shadowOnly(roof)],
  });
  const r = b.add({ name: 'Barn roof', group: g, x, y, deps: [walls], prims: noShadow(roof) });
  b.add({ name: 'Barn doors', group: g, x, y, deps: [walls], prims: [box(w / 2 - 0.45, d, F, 0.9, PX, 0.82, M('white'), { fy: M('red', 'barndoor', { a: 14.4, b: 13.1 }) })] });
  b.add({ name: 'Hay loft', group: g, x, y, deps: [walls], prims: [box(w, d / 2 - 0.22, z0 + 0.12, PX, 0.44, 0.5, M('white'), { fx: M('hay', 'thatch') }), box(w, d / 2 - 0.26, z0 + 0.6, 0.12, 0.52, PX * 1.5, M('white'))] });
  b.add({ name: 'Weather vane', group: g, x, y, deps: [r], prims: [cyl(w / 2, d / 2, z0 + h1 + h2, 0.02, 0.4, M('black')), box(w / 2 - 0.14, d / 2 - PX / 2, z0 + h1 + h2 + 0.32, 0.28, PX, 0.12, M('gold'))] });
  return r;
}

export function silo(b: LevelBuilder, x: number, y: number, o: { deps?: string[]; h?: number } = {}) {
  const h = o.h ?? 2;
  const g = b.group();
  const dome = [sphere(0.5, 0.5, h, 0.42, M('roofRed'))];
  const body = b.add({ name: 'Silo', group: g, x, y, deps: o.deps, prims: [cyl(0.5, 0.5, 0, 0.42, h, M('metal', 'vstripes', { a: 5, r2: 'metalDark' })), ...shadowOnly(dome)] });
  return b.add({ name: 'Silo dome', group: g, x, y, deps: [body], prims: [...occ([cyl(0.5, 0.5, 0, 0.42, h, M('metal'))]), ...noShadow(dome)] });
}

/** Windmill (2×2): base → tower → cap → sails → door. */
export function windmill(b: LevelBuilder, x: number, y: number, o: { deps?: string[] } = {}) {
  const g = b.group();
  const base = b.add({ name: 'Mill base', group: g, x, y, deps: o.deps, prims: [frus(1, 1, 0, 0.9, 0.8, 0.55, M('stone', 'stoneblocks'), M('stoneDark'))] });
  const capP = [cone(1, 1, 2.15, 0.66, 0.75, M('roofBrown', 'shingles'))];
  const tower = b.add({
    name: 'Mill tower',
    group: g,
    x,
    y,
    deps: [base],
    prims: [frus(1, 1, 0.55, 0.72, 0.55, 1.6, M('plaster', 'speckle', { a: 0.04 })), box(0.94, 1.52, 1.2, PX, PX, PX, M('white')), windowPrim('y', 0.82, 1.66, 1.35), ...shadowOnly(capP)],
  });
  const cap = b.add({ name: 'Mill cap', group: g, x, y, deps: [tower], prims: noShadow(capP) });
  const hub: [number, number, number] = [1, 1.72, 2.25];
  const sails: Prim[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const L = 1.25;
    const ux = Math.cos(a);
    const uz = Math.sin(a);
    const W = 0.3;
    sails.push(quad([hub[0] + ux * 0.12 - uz * 0.02, hub[1], hub[2] + uz * 0.12 + ux * 0.02], [ux * L, 0, uz * L], [-uz * W, 0, ux * W], M('canvas', 'sail')));
    sails.push(box(hub[0] + ux * L * 0.5 - 0.03, hub[1] - PX, hub[2] + uz * L * 0.5 - 0.03, 0.06, PX * 2, 0.06, M('woodDark')));
  }
  sails.push(sphere(hub[0], hub[1] + 0.02, hub[2], 0.1, M('woodDark')));
  b.add({ name: 'Sails', group: g, x, y, deps: [cap], prims: sails });
  b.add({ name: 'Mill door', group: g, x, y, deps: [tower], prims: [doorPrim('y', 0.78, 1.72, 0.55, 'woodDark', 'woodLight')] });
  return cap;
}

export function well(b: LevelBuilder, x: number, y: number, o: { deps?: string[] } = {}) {
  const g = b.group();
  const roof = gable(0.2, 0.25, 0.95, 0.6, 0.5, 0.25, 'x', M('roofRed', 'shingles'), M('wood'), 0.06);
  const base = b.add({ name: 'Well', group: g, x, y, deps: o.deps, prims: [cyl(0.5, 0.5, 0, 0.3, 0.32, M('stone', 'stoneblocks'), M('deep', 'water')), ...shadowOnly(roof)] });
  b.add({
    name: 'Well roof',
    group: g,
    x,
    y,
    deps: [base],
    prims: [box(0.24, 0.47, 0.3, PX * 1.5, PX * 1.5, 0.66, M('wood')), box(0.74, 0.47, 0.3, PX * 1.5, PX * 1.5, 0.66, M('wood')), box(0.24, 0.48, 0.7, 0.52, PX, PX, M('rope')), ...noShadow(roof)],
  });
}

/** Multi-storey building: foundation → floors → roof → rooftop details & entrance. */
export function block(
  b: LevelBuilder,
  x: number,
  y: number,
  o: { w?: number; d?: number; floors?: number; color?: string; trim?: string; deps?: string[]; glass?: boolean; roofColor?: string; awning?: string; sign?: string; shopfront?: boolean; name?: string } = {},
) {
  const w = o.w ?? 2;
  const d = o.d ?? 2;
  const n = o.floors ?? 3;
  const fh = 0.75;
  const g = b.group();
  const fm = o.glass ? M(o.color ?? 'metal', 'curtain', { a: 6 }) : M(o.color ?? 'plasterBlue', 'facade', { a: 8, b: 12, r2: o.trim ?? 'white' });
  const top = 0.12 + n * fh;
  const trim = o.trim ?? 'white';
  // ground floor (with its foundation and entrance)
  const shop = o.shopfront;
  const gf: Prim[] = shop
    ? [
        box(0, 0, 0.12, w, d, fh, M(o.color ?? 'plasterBlue', 'speckle', { a: 0.03 }), {
          fy: M('glass', 'window', { a: w * 16, b: fh * 16 - 2, r2: trim }),
          fx: M('glass', 'window', { a: d * 16, b: fh * 16 - 2, r2: trim }),
        }),
      ]
    : [box(0, 0, 0.12, w, d, fh, fm)];
  let prev = b.add({
    name: o.name ?? (shop ? 'Shop floor' : 'Ground floor'),
    group: g,
    x,
    y,
    deps: o.deps,
    prims: [
      box(-0.04, -0.04, 0, w + 0.08, d + 0.08, 0.12, M('concrete', 'stoneblocks')),
      ...noShadow(gf),
      doorPrim('x', d / 2 - 0.25, w, 0.12, 'glassDark', trim, 8, 10),
      box(w, d / 2 - 0.33, 0.12 + 0.68, 0.2, 0.66, PX * 1.5, M(trim)),
      ...shadowOnly([box(0, 0, 0.12, w, d, n * fh + 0.2, M('white'))]),
    ],
  });
  if (n > 1) {
    const up: Prim[] = [];
    for (let i = 1; i < n; i++) up.push(box(0, 0, 0.12 + i * fh, w, d, fh, fm));
    // a ledge between storeys makes each tower read differently
    up.push(box(-0.02, -0.02, 0.12 + fh, w + 0.04, d + 0.04, PX, M(trim)));
    prev = b.add({ name: n === 2 ? 'Upper floor' : `Upper floors (${n - 1})`, group: g, x, y, deps: [prev], prims: noShadow(up) });
  }
  const roofP: Prim[] = [box(0, 0, top, w, d, 0.08, M(o.roofColor ?? 'concrete')), box(-0.03, -0.03, top + 0.08, w + 0.06, d + 0.06, 0.1, M(trim), { top: M(o.roofColor ?? 'roofSlate', 'speckle') })];
  const roof = b.add({ name: 'Flat roof', group: g, x, y, deps: [prev], prims: noShadow(roofP) });
  // rooftop clutter differs per building
  const rt = top + 0.18;
  const r = b.rand;
  const kit: Prim[][] = [
    [box(w * 0.15 + r() * 0.3, d * 0.2, rt, 0.4, 0.3, 0.25, M('metal'), { top: M('metalDark') })],
    [cyl(w * 0.7, d * (0.3 + r() * 0.3), rt, 0.2, 0.35, M('woodDark', 'planks', { a: 1 }), M('woodDark')), cone(w * 0.7, d * 0.45, rt + 0.35, 0.22, 0.14, M('roofSlate'))],
    [box(w * 0.55, d * 0.6, rt, PX, PX, 0.7, M('metalDark')), box(w * 0.5, d * 0.6, rt + 0.55, 0.12, PX, PX, M('metalDark'))],
    [box(w * 0.2, d * 0.55, rt, w * 0.45, d * 0.3, 0.12, M('woodLight', 'planks', { b: 2 }), { top: M('leaf', 'fruit', { r2: 'flowerY', a: 0.3 }) })],
    [box(w * 0.6, d * 0.15, rt, 0.3, 0.3, 0.18, M('concrete'), { top: M('metalDark', 'lattice') }), box(w * 0.6 + 0.05, d * 0.15 + 0.05, rt + 0.18, 0.2, 0.2, 0.05, M('metal'))],
    [quad([w * 0.2, d * 0.2, rt + 0.05], [w * 0.5, 0, 0], [0, d * 0.4, 0.18], M('blue', 'lattice'))],
  ];
  const pickN = 2 + Math.floor(r() * 2);
  const chosen: Prim[] = [];
  const order = kit.map((_, i) => i).sort(() => r() - 0.5);
  for (let i = 0; i < pickN; i++) chosen.push(...kit[order[i]]);
  b.add({ name: 'Rooftop gear', group: g, x, y, deps: [roof], prims: chosen });
  // the awning and sign of a shopfront are one piece, so no two shopfronts match
  const front: Prim[] = [];
  if (o.awning) front.push(quad([0.05, d, 0.12 + fh * 0.88], [w - 0.1, 0, 0], [0, 0.3 + r() * 0.15, -0.2], M(o.awning, 'stripes', { a: 3 + Math.floor(r() * 3) })));
  if (o.sign) {
    const sw = w * (0.45 + r() * 0.3);
    front.push(box((w - sw) / 2, d, 0.12 + fh + 0.04, sw, PX * 1.5, 0.3, M(o.sign), { fy: M(o.sign, 'sign', { a: sw * 16, b: 4.8 }) }));
  }
  if (front.length) b.add({ name: o.awning && o.sign ? 'Awning & sign' : o.awning ? 'Awning' : 'Shop sign', group: g, x, y, deps: [prev], prims: front });
  return roof;
}

/** Small market stall / tent with striped pyramid roof. */
const GOODS: Record<string, string> = { red: 'Tomatoes', orange: 'Oranges', yellow: 'Lemons', green: 'Greens', pink: 'Sweets', teal: 'Fresh fish', blue: 'Blueberries', purple: 'Plums' };

export function stall(b: LevelBuilder, x: number, y: number, color = 'red', o: { deps?: string[]; goods?: string } = {}) {
  const g = b.group();
  const goods = o.goods ?? 'red';
  const roof = hip(0.1, 0.1, 0.75, 0.8, 0.8, 0.3 + b.rand() * 0.2, M(color, 'stripes', { a: 2 + Math.floor(b.rand() * 3) }), 0.06);
  // the stall frame carries its own striped roof, so every stall is a different piece
  const base = b.add({
    name: 'Market stall',
    group: g,
    x,
    y,
    deps: o.deps,
    prims: [box(0.15, 0.15, 0, 0.7, 0.7, 0.4, M('wood', 'planks', { b: 2 }), { top: M('woodLight') }), ...[0.12, 0.84].flatMap((px) => [0.12, 0.84].map((py) => box(px, py, 0, PX * 1.5, PX * 1.5, 0.78, M('white')))), ...roof],
  });
  const n = 2 + Math.floor(b.rand() * 3);
  const prims: Prim[] = [];
  for (let i = 0; i < n; i++) prims.push(sphere(0.3 + i * (0.4 / n), 0.68 + (i % 2) * 0.05, 0.45, 0.065 + b.rand() * 0.02, M(i === n - 1 && b.rand() < 0.5 ? 'yellow' : goods)));
  prims.push(box(0.55 + b.rand() * 0.1, 0.25, 0.4, 0.2, 0.2, 0.1 + b.rand() * 0.08, M('woodLight'), { top: M(goods, 'dots', { r2: 'leaf', a: 0.4 }) }));
  b.add({ name: GOODS[goods] ?? 'Goods', group: g, x, y, deps: [base], prims });
}

/** Gazebo / bandstand: deck → posts → roof. */
export function gazebo(b: LevelBuilder, x: number, y: number, o: { deps?: string[]; roof?: string } = {}) {
  const g = b.group();
  const roof = [cone(1, 1, 1.05, 0.95, 0.55, M(o.roof ?? 'roofTeal', 'shingles')), sphere(1, 1, 1.62, 0.06, M('gold'))];
  const deck = b.add({ name: 'Gazebo deck', group: g, x, y, deps: o.deps, prims: [cyl(1, 1, 0, 0.85, 0.18, M('white'), M('woodLight', 'planks', { b: 2 }))] });
  const posts: Prim[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    posts.push(cyl(1 + Math.cos(a) * 0.72, 1 + Math.sin(a) * 0.72, 0.18, 0.04, 0.9, M('white')));
  }
  const p = b.add({ name: 'Gazebo posts', group: g, x, y, deps: [deck], prims: [...posts, ...shadowOnly(roof)] });
  b.add({ name: 'Gazebo roof', group: g, x, y, deps: [p], prims: noShadow(roof) });
}

export function tower(b: LevelBuilder, x: number, y: number, o: { deps?: string[]; h?: number; color?: string; roof?: string } = {}) {
  // round castle-like tower
  const h = o.h ?? 2;
  const g = b.group();
  const roofP = [cone(0.5, 0.5, h, 0.5, 0.8, M(o.roof ?? 'roofBlue', 'shingles'))];
  const body = b.add({ name: 'Tower', group: g, x, y, deps: o.deps, prims: [cyl(0.5, 0.5, 0, 0.42, h, M(o.color ?? 'stone', 'stoneblocks')), ...shadowOnly(roofP)] });
  return b.add({ name: 'Tower roof', group: g, x, y, deps: [body], prims: noShadow(roofP) });
}

