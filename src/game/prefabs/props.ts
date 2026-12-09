import type { Prim } from '../../engine/model';
import { box, cone, cyl, ell, M, PX, quad, sphere, panelY, hip, gable, frus, shadowOnly, noShadow, occ } from '../../engine/shapes';
import { windowPrim } from './buildings';
import type { LevelBuilder } from '../builder';

type O = { deps?: string[] };

// ---------------------------------------------------------------- farm ------
export function haybale(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return b.add({ name: 'Hay bale', x, y, deps: o.deps, prims: [box(0.2, 0.28, 0, 0.6, 0.44, 0.32, M('hay', 'thatch')), box(0.2, 0.42, 0.0, 0.6, 0.04, 0.33, M('rope')), box(0.2, 0.58, 0.0, 0.6, 0.04, 0.33, M('rope'))] });
}

export function crop(b: LevelBuilder, x: number, y: number, kind: 'cabbage' | 'carrot' | 'pumpkin' | 'corn' | 'wheat' | 'sunflower' | 'tomato', o: O = {}) {
  const prims: Prim[] = [];
  const pts: [number, number][] = [
    [0.25, 0.25],
    [0.75, 0.25],
    [0.25, 0.75],
    [0.75, 0.75],
  ];
  const names = { cabbage: 'Cabbages', carrot: 'Carrots', pumpkin: 'Pumpkins', corn: 'Corn', wheat: 'Wheat', sunflower: 'Sunflowers', tomato: 'Tomatoes' };
  for (const [px, py] of pts) {
    switch (kind) {
      case 'cabbage':
        prims.push(ell(px, py, 0.08, 0.16, 0.16, 0.12, M('cabbage', 'leaves')));
        break;
      case 'carrot':
        prims.push(cone(px, py, 0, 0.05, 0.06, M('orange')), ...[-1, 0, 1].map((k) => cone(px + k * 0.04, py, 0.04, 0.03, 0.22, M('carrotTop'))));
        break;
      case 'pumpkin':
        prims.push(ell(px, py, 0.1, 0.17, 0.15, 0.11, M('pumpkin', 'vstripes', { a: 3, r2: 'orange' })), box(px - PX / 2, py - PX / 2, 0.19, PX, PX, PX * 2, M('leafDark')));
        break;
      case 'corn':
        prims.push(cyl(px, py, 0, 0.035, 0.85, M('carrotTop')), ell(px + 0.06, py, 0.45, 0.04, 0.04, 0.12, M('corn')), ell(px, py, 0.6, 0.14, 0.06, 0.05, M('leaf2')), ell(px, py, 0.35, 0.06, 0.14, 0.05, M('leaf2')));
        break;
      case 'sunflower':
        prims.push(cyl(px, py, 0, 0.025, 0.7, M('carrotTop')), quad([px - 0.13, py + 0.02, 0.62], [0.26, 0, 0], [0, 0, 0.26], M('flowerY'), { shape: 'disc' }), quad([px - 0.05, py + 0.03, 0.7], [0.1, 0, 0], [0, 0, 0.1], M('woodDark'), { shape: 'disc' }));
        break;
      case 'tomato':
        prims.push(cyl(px, py, 0, 0.02, 0.5, M('wood')), ell(px, py, 0.3, 0.12, 0.12, 0.18, M('leaf', 'fruit', { r2: 'red', a: 0.25 })));
        break;
      case 'wheat':
        break;
    }
  }
  if (kind === 'wheat') prims.push(box(0.08, 0.08, 0, 0.84, 0.84, 0.36, M('hay', 'thatch'), { top: M('corn', 'speckle', { a: 0.3 }) }));
  return b.add({ name: names[kind], x, y, deps: o.deps, prims });
}

export function animal(b: LevelBuilder, x: number, y: number, kind: 'cow' | 'sheep' | 'pig' | 'chicken' | 'horse', o: O & { flip?: boolean } = {}) {
  const p: Prim[] = [];
  const leg = (lx: number, ly: number, h: number, m = M('black')) => box(lx, ly, 0, PX * 1.5, PX * 1.5, h, m);
  if (kind === 'cow' || kind === 'horse') {
    const body = kind === 'cow' ? M('cow', 'blobs', { r2: 'black', a: 0.6 }) : M('woodDark');
    p.push(leg(0.25, 0.4, 0.22), leg(0.25, 0.58, 0.22), leg(0.68, 0.4, 0.22), leg(0.68, 0.58, 0.22));
    p.push(box(0.2, 0.38, 0.2, 0.6, 0.3, 0.26, body));
    p.push(box(0.76, 0.42, 0.34, 0.2, 0.22, 0.2, kind === 'cow' ? M('cow') : M('woodDark')));
    p.push(box(0.92, 0.44, 0.34, 0.08, 0.18, 0.09, kind === 'cow' ? M('pig') : M('bark')));
    if (kind === 'horse') p.push(box(0.74, 0.5, 0.42, 0.06, 0.06, 0.2, M('black')));
  } else if (kind === 'sheep') {
    p.push(leg(0.35, 0.42, 0.16), leg(0.35, 0.56, 0.16), leg(0.62, 0.42, 0.16), leg(0.62, 0.56, 0.16));
    p.push(ell(0.5, 0.5, 0.3, 0.24, 0.17, 0.15, M('wool', 'leaves')));
    p.push(box(0.7, 0.45, 0.3, 0.14, 0.12, 0.14, M('black')));
  } else if (kind === 'pig') {
    p.push(leg(0.35, 0.44, 0.1, M('pig')), leg(0.35, 0.56, 0.1, M('pig')), leg(0.62, 0.44, 0.1, M('pig')), leg(0.62, 0.56, 0.1, M('pig')));
    p.push(ell(0.5, 0.5, 0.2, 0.22, 0.14, 0.13, M('pig')));
    p.push(box(0.7, 0.46, 0.15, 0.06, 0.08, 0.08, M('pig', undefined, { k: -1 })));
  } else {
    p.push(ell(0.5, 0.5, 0.12, 0.1, 0.08, 0.08, M('white')), sphere(0.58, 0.5, 0.22, 0.05, M('white')), box(0.57, 0.49, 0.26, PX, PX * 2, PX * 1.5, M('red')), box(0.63, 0.495, 0.21, PX * 1.5, PX, PX, M('yellow')));
  }
  const names = { cow: 'Cow', sheep: 'Sheep', pig: 'Pig', chicken: 'Chicken', horse: 'Horse' };
  const prims = o.flip ? flipXY(p) : p;
  return b.add({ name: names[kind], x, y, deps: o.deps, prims });
}

/** Swap x/y so an object faces the other axis. */
export function flipXY(prims: Prim[]): Prim[] {
  return prims.map((p) => {
    switch (p.t) {
      case 'box':
        return { ...p, x: p.y, y: p.x, w: p.d, d: p.w, fx: p.fy, fy: p.fx };
      case 'frus':
        return { ...p, x: p.y, y: p.x, sq: p.sq ? 1 / p.sq : undefined, r0: p.sq ? p.r0 * p.sq : p.r0, r1: p.sq ? p.r1 * p.sq : p.r1 };
      case 'ell':
        return { ...p, x: p.y, y: p.x, rx: p.ry, ry: p.rx };
      case 'quad':
        return { ...p, o: [p.o[1], p.o[0], p.o[2]], u: [p.u[1], p.u[0], p.u[2]], v: [p.v[1], p.v[0], p.v[2]] };
    }
  });
}

export function trough(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return b.add({ name: 'Water trough', x, y, deps: o.deps, prims: [box(0.15, 0.3, 0, 0.7, 0.4, 0.22, M('wood', 'planks', { b: 2 }), { top: M('water', 'water') })] });
}

export function scarecrow(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return b.add({
    name: 'Scarecrow',
    x,
    y,
    deps: o.deps,
    prims: [box(0.47, 0.47, 0, PX * 1.5, PX * 1.5, 0.9, M('wood')), box(0.2, 0.47, 0.62, 0.6, PX * 1.5, PX * 1.5, M('wood')), box(0.38, 0.42, 0.42, 0.24, 0.16, 0.28, M('blue', 'checker', { a: 2, r2: 'red' })), sphere(0.5, 0.5, 0.82, 0.1, M('hay')), cone(0.5, 0.5, 0.88, 0.16, 0.16, M('woodLight'))],
  });
}

// ---------------------------------------------------------- vehicles --------
function wheelsY(xs: number[], yFace: number, r: number, z = 0): Prim[] {
  return xs.map((wx) => quad([wx - r, yFace + 0.005, z], [2 * r, 0, 0], [0, 0, 2 * r], M('rubber', 'wheel'), { shape: 'disc' }));
}

export function tractor(b: LevelBuilder, x: number, y: number, o: O & { color?: string } = {}) {
  const c = o.color ?? 'red';
  return b.add({
    name: 'Tractor',
    x,
    y,
    deps: o.deps,
    prims: [
      box(0.12, 0.3, 0.12, 0.42, 0.4, 0.3, M(c), { top: M(c) }),
      box(0.12, 0.32, 0.42, 0.3, 0.36, 0.32, M('glass', 'glass'), { top: M(c) }),
      box(0.08, 0.3, 0.74, 0.38, 0.4, PX * 1.5, M(c)),
      box(0.54, 0.34, 0.12, 0.34, 0.32, 0.22, M(c)),
      cyl(0.72, 0.4, 0.34, 0.03, 0.22, M('black')),
      cyl(0.25, 0.3, 0.2, 0.2, 0.1, M('rubber'), undefined, { sq: 0.3 }),
      ...wheelsY([0.26], 0.71, 0.21),
      ...wheelsY([0.76], 0.67, 0.12),
    ],
  });
}

export function car(b: LevelBuilder, x: number, y: number, color = 'red', o: O & { axis?: 'x' | 'y'; kind?: 'car' | 'van' | 'race' | 'bus' | 'taxi' | 'cart' } = {}) {
  const k = o.kind ?? 'car';
  let p: Prim[] = [];
  if (k === 'car' || k === 'taxi') {
    p = [
      box(0.1, 0.3, 0.06, 0.8, 0.4, 0.18, M(color), { fx: M(color, 'dots', { r2: 'yellow', a: 0.0 }) }),
      box(0.28, 0.32, 0.24, 0.42, 0.36, 0.16, M('glass', 'glass'), { top: M(color) }),
      box(0.88, 0.33, 0.1, PX, 0.08, 0.06, M('lamp', 'glow')),
      box(0.88, 0.59, 0.1, PX, 0.08, 0.06, M('lamp', 'glow')),
      ...wheelsY([0.26, 0.74], 0.7, 0.09),
    ];
    if (k === 'taxi') p.push(box(0.43, 0.45, 0.4, 0.14, 0.1, 0.06, M('white')));
  } else if (k === 'van') {
    p = [box(0.08, 0.3, 0.06, 0.84, 0.42, 0.42, M(color)), box(0.74, 0.32, 0.26, 0.19, 0.38, 0.16, M('glass', 'glass')), ...wheelsY([0.26, 0.74], 0.72, 0.1)];
  } else if (k === 'race') {
    p = [
      box(0.08, 0.36, 0.05, 0.84, 0.28, 0.1, M(color), { top: M(color, 'stripes', { a: 3, r2: 'white' }) }),
      ell(0.45, 0.5, 0.16, 0.12, 0.08, 0.07, M('black')),
      box(0.04, 0.3, 0.2, 0.1, 0.4, PX * 1.5, M(color)),
      box(0.86, 0.32, 0.05, 0.08, 0.36, PX * 1.5, M(color)),
      ...wheelsY([0.24, 0.76], 0.7, 0.08),
    ];
  } else if (k === 'bus') {
    p = [box(0.05, 0.28, 0.06, 1.9, 0.46, 0.55, M(color, 'facade', { a: 7, b: 9, r2: color })), box(0.05, 0.28, 0.6, 1.9, 0.46, PX * 2, M('white')), ...wheelsY([0.35, 1.6], 0.74, 0.1)];
  } else if (k === 'cart') {
    p = [box(0.15, 0.32, 0.08, 0.7, 0.36, 0.16, M('white')), box(0.2, 0.32, 0.24, 0.3, 0.36, 0.16, M('wood')), box(0.15, 0.3, 0.55, 0.72, 0.4, PX, M(color)), box(0.18, 0.32, 0.24, PX, PX, 0.32, M('white')), box(0.8, 0.32, 0.24, PX, PX, 0.32, M('white')), ...wheelsY([0.28, 0.72], 0.68, 0.07)];
  }
  if (o.axis === 'y') p = flipXY(p);
  const names = { car: 'Car', van: 'Van', race: 'Race car', bus: 'Bus', taxi: 'Taxi', cart: 'Golf cart' };
  return b.add({ name: names[k], x, y, deps: o.deps, prims: p });
}

// -------------------------------------------------------------- city --------
export function trafficLight(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return b.add({
    name: 'Traffic light',
    x,
    y,
    deps: o.deps,
    prims: [cyl(0.5, 0.5, 0, 0.035, 1.0, M('black')), box(0.44, 0.5, 0.78, 0.12, 0.1, 0.3, M('black'), { fy: M('black') }), sphere(0.5, 0.6, 1.0, 0.035, M('red', 'glow')), sphere(0.5, 0.6, 0.92, 0.035, M('yellow')), sphere(0.5, 0.6, 0.84, 0.035, M('green', 'glow'))],
  });
}

export function hydrant(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return b.add({ name: 'Hydrant', x, y, deps: o.deps, prims: [cyl(0.5, 0.5, 0, 0.08, 0.22, M('red')), sphere(0.5, 0.5, 0.22, 0.08, M('red')), box(0.4, 0.46, 0.12, 0.2, 0.08, 0.05, M('red'))] });
}

export function busStop(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return b.add({
    name: 'Bus stop',
    x,
    y,
    deps: o.deps,
    prims: [box(0.1, 0.2, 0, PX * 1.5, PX * 1.5, 0.75, M('metal')), box(0.88, 0.2, 0, PX * 1.5, PX * 1.5, 0.75, M('metal')), panelY(0.1, 0.2, 0.1, 0.8, 0.6, M('glass', 'glass')), box(0.05, 0.15, 0.75, 0.9, 0.5, PX * 1.5, M('teal')), box(0.2, 0.3, 0.2, 0.6, 0.15, PX * 1.5, M('wood'))],
  });
}

export function fountain(b: LevelBuilder, x: number, y: number, o: O = {}) {
  // 2x2 fountain: basin → water → spout
  const g = b.group();
  const basin = b.add({ name: 'Fountain basin', group: g, x, y, deps: o.deps, prims: [cyl(1, 1, 0, 0.92, 0.22, M('stone', 'stoneblocks'), M('stone')), cyl(1, 1, 0.22, 0.92, PX, M('stoneDark'))], model: { shadow: false } });
  const water = b.add({ name: 'Fountain water', group: g, x, y, deps: [basin], prims: [...occ([cyl(1, 1, 0, 0.92, 0.22, M('stone'))]), cyl(1, 1, 0.12, 0.78, 0.12, M('water', 'water'), M('water', 'water'))], model: { shadow: false } });
  b.add({
    name: 'Fountain spout',
    group: g,
    x,
    y,
    deps: [water],
    prims: [cyl(1, 1, 0.2, 0.12, 0.5, M('stone', 'stoneblocks')), cyl(1, 1, 0.7, 0.34, 0.08, M('stone')), cyl(1, 1, 0.78, 0.06, 0.25, M('stone')), ell(1, 1, 1.0, 0.1, 0.1, 0.12, M('foam')), ell(1, 1, 0.82, 0.3, 0.3, 0.05, M('water', 'water'))],
  });
}

export function statue(b: LevelBuilder, x: number, y: number, o: O = {}) {
  const g = b.group();
  const p = b.add({ name: 'Plinth', group: g, x, y, deps: o.deps, prims: [box(0.2, 0.2, 0, 0.6, 0.6, 0.4, M('stone', 'stoneblocks')), box(0.16, 0.16, 0.4, 0.68, 0.68, 0.06, M('stone'))] });
  b.add({ name: 'Statue', group: g, x, y, deps: [p], prims: [box(0.42, 0.44, 0.46, 0.16, 0.12, 0.3, M('teal')), box(0.4, 0.42, 0.76, 0.2, 0.16, 0.22, M('teal')), sphere(0.5, 0.5, 1.06, 0.08, M('teal')), box(0.6, 0.47, 0.9, 0.18, PX * 2, PX * 2, M('teal'))] });
}

export function planter(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return b.add({ name: 'Planter', x, y, deps: o.deps, prims: [box(0.25, 0.25, 0, 0.5, 0.5, 0.25, M('concrete'), { top: M('soil') }), ell(0.5, 0.5, 0.42, 0.24, 0.24, 0.22, M('leaf2', 'leaves'))] });
}

export function kiosk(b: LevelBuilder, x: number, y: number, color = 'teal', o: O = {}) {
  const roof = hip(0.1, 0.1, 0.7, 0.8, 0.8, 0.3, M(color, 'shingles'), 0.08);
  return b.add({ name: 'Kiosk', x, y, deps: o.deps, prims: [box(0.12, 0.12, 0, 0.76, 0.76, 0.7, M(color), { fy: M('glass', 'window', { a: 12, b: 9, r2: 'white' }), fx: M(color, 'planks', { a: 1 }) }), ...roof] });
}

// ------------------------------------------------------------- tracks -------
export function rails(b: LevelBuilder, x: number, y: number, len: number, axis: 'x' | 'y', o: O = {}) {
  const w = axis === 'x' ? len : 1;
  const d = axis === 'x' ? 1 : len;
  return b.add({ name: 'Rail track', ground: true, x, y, deps: o.deps, kind: `rails${axis}${len}`, prims: [box(0, 0, -0.06, w, d, 0.06 + PX, M('stoneDark', 'rails', { a: axis === 'x' ? 0 : 1 }))] });
}

export function train(b: LevelBuilder, x: number, y: number, o: O & { cars?: number; color?: string } = {}) {
  // along x
  const g = b.group();
  const c = o.color ?? 'red';
  const loco = b.add({
    name: 'Locomotive',
    group: g,
    x,
    y,
    deps: o.deps,
    prims: [
      box(0.05, 0.28, 0.12, 1.5, 0.44, 0.1, M('black')),
      box(0.05, 0.3, 0.22, 0.55, 0.4, 0.55, M(c), { fy: M(c, 'facade', { a: 9, b: 9, r2: c }) }),
      box(0.0, 0.27, 0.77, 0.65, 0.46, PX * 2, M('black')),
      cyl(1.05, 0.5, 0.22, 0.2, 0.32, M('black'), M('black')),
      box(0.6, 0.31, 0.22, 0.95, 0.38, 0.3, M('black')),
      cyl(1.35, 0.5, 0.52, 0.06, 0.25, M('black')),
      box(1.52, 0.3, 0.12, PX * 2, 0.4, 0.14, M('red')),
      ...wheelsY([0.3, 0.75, 1.2], 0.72, 0.12, 0),
    ],
  });
  for (let i = 0; i < (o.cars ?? 1); i++) {
    const ox = -1.25 * (i + 1);
    b.add({
      name: 'Carriage',
      group: g,
      x,
      y,
      deps: [loco],
      prims: [box(ox + 0.1, 0.3, 0.14, 1.1, 0.4, 0.5, M('green', 'facade', { a: 8, b: 8, r2: 'cream' }), { top: M('roofSlate') }), box(ox + 0.06, 0.27, 0.64, 1.18, 0.46, PX * 2, M('roofSlate')), ...wheelsY([ox + 0.3, ox + 0.95], 0.71, 0.1)],
    });
  }
  return loco;
}

export function platform(b: LevelBuilder, x: number, y: number, len: number, o: O = {}) {
  // along x, 1 deep
  return b.add({ name: 'Platform', x, y, deps: o.deps, prims: [box(0, 0.05, 0, len, 0.9, 0.22, M('concrete', 'stoneblocks'), { top: M('pavers', 'pavers') }), box(0, 0.85, 0.22, len, 0.1, PX * 0.5, M('yellow'))], kind: `platform${len}` });
}

export function canopy(b: LevelBuilder, x: number, y: number, len: number, o: O & { color?: string } = {}) {
  const prims: Prim[] = [];
  for (let i = 0; i <= len; i++) prims.push(cyl(Math.min(i, len - 0.15) + 0.08, 0.5, 0.22, 0.035, 0.9, M('metal')));
  prims.push(...gable(-0.05, 0.1, 1.12, len + 0.1, 0.8, 0.22, 'x', M(o.color ?? 'roofGreen', 'shingles'), M('metal'), 0.05));
  return b.add({ name: 'Platform canopy', x, y, deps: o.deps, prims, kind: `canopy${len}${o.color}` });
}

export function clockTower(b: LevelBuilder, x: number, y: number, o: O = {}) {
  const g = b.group();
  const roof = hip(0.15, 0.15, 2.4, 0.7, 0.7, 0.55, M('roofGreen', 'shingles'), 0.06);
  const t = b.add({ name: 'Clock tower', group: g, x, y, deps: o.deps, prims: [box(0.15, 0.15, 0, 0.7, 0.7, 2.4, M('brick', 'brick')), box(0.1, 0.1, 2.3, 0.8, 0.8, 0.1, M('stone')), ...shadowOnly(roof)] });
  const r = b.add({ name: 'Tower roof', group: g, x, y, deps: [t], prims: noShadow(roof) });
  b.add({ name: 'Clock faces', group: g, x, y, deps: [t], prims: [quad([0.3, 0.86, 1.75], [0.4, 0, 0], [0, 0, 0.4], M('white', 'clock')), quad([0.86, 0.3, 1.75], [0, 0.4, 0], [0, 0, 0.4], M('white', 'clock'))] });
  return r;
}

// ---------------------------------------------------------- recreation ------
export function grandstand(b: LevelBuilder, x: number, y: number, len: number, o: O & { color?: string; roof?: string } = {}) {
  // along x, rising toward -y (spectators face +y)
  const g = b.group();
  const steps: Prim[] = [];
  for (let i = 0; i < 4; i++) steps.push(box(0, 0.2 + i * 0.4 * 0 + (3 - i) * 0.0, 0, len, 1.6 - i * 0.4, 0.22 * (i + 1), M('concrete', 'seats', { r2: o.color ?? 'red', b: i }), { top: M('concrete', 'seats', { r2: o.color ?? 'red', b: i }) }));
  const roofP: Prim[] = [quad([-0.05, -0.05, 1.7], [len + 0.1, 0, 0], [0, 1.1, -0.15], M(o.roof ?? 'white', 'stripes', { a: 6, r2: o.color ?? 'red' }))];
  const base = b.add({ name: 'Grandstand', group: g, x, y, deps: o.deps, prims: [...steps, ...shadowOnly(roofP)], kind: `stand${len}${o.color}` });
  const posts: Prim[] = [];
  for (let i = 0; i <= len; i += 2) posts.push(box(Math.min(i, len - 0.1), 0.05, 0.88, PX * 1.5, PX * 1.5, 0.82, M('metal')));
  b.add({ name: 'Stand roof', group: g, x, y, deps: [base], prims: [...posts, ...noShadow(roofP)], kind: `standroof${len}${o.color}` });
  return base;
}

export function tireStack(b: LevelBuilder, x: number, y: number, o: O = {}) {
  const p: Prim[] = [];
  for (const [tx, ty] of [
    [0.3, 0.5],
    [0.7, 0.5],
  ])
    for (let i = 0; i < 3; i++) p.push(cyl(tx, ty, i * 0.1, 0.18, 0.1, M(i === 1 ? 'red' : 'rubber'), M('rubber', undefined, { k: -1 })));
  return b.add({ name: 'Tire barrier', x, y, deps: o.deps, prims: p });
}

export function flagPole(b: LevelBuilder, x: number, y: number, color = 'red', o: O = {}) {
  return b.add({ name: 'Flag', x, y, deps: o.deps, prims: [cyl(0.5, 0.5, 0, 0.03, 1.3, M('white')), quad([0.5, 0.5, 1.0], [0.4, 0.05, 0], [0, 0, 0.26], M(color))] });
}

export function gantry(b: LevelBuilder, x: number, y: number, span: number, axis: 'x' | 'y', o: O = {}) {
  const p: Prim[] =
    axis === 'y'
      ? [box(0.4, 0, 0, 0.12, 0.12, 1.2, M('metal')), box(0.4, span - 0.12, 0, 0.12, 0.12, 1.2, M('metal')), box(0.38, 0, 1.0, 0.16, span, 0.3, M('white', 'checker', { a: 3 }))]
      : [box(0, 0.4, 0, 0.12, 0.12, 1.2, M('metal')), box(span - 0.12, 0.4, 0, 0.12, 0.12, 1.2, M('metal')), box(0, 0.38, 1.0, span, 0.16, 0.3, M('white', 'checker', { a: 3 }))];
  return b.add({ name: 'Start gantry', x, y, deps: o.deps, prims: p });
}

export function goal(b: LevelBuilder, x: number, y: number, o: O & { facing?: 'x' | 'y' } = {}) {
  // goal along y (opening faces +x)
  let p: Prim[] = [box(0.4, 0, 0, PX * 1.5, PX * 1.5, 0.55, M('white')), box(0.4, 1.9, 0, PX * 1.5, PX * 1.5, 0.55, M('white')), box(0.4, 0, 0.55, PX * 1.5, 2, PX * 1.5, M('white')), quad([0.1, 0, 0], [0, 2, 0], [0.3, 0, 0.55], M('white', 'lattice', { a: 2, b: 100 }))];
  if (o.facing === 'y') p = flipXY(p);
  return b.add({ name: 'Goal', x, y, deps: o.deps, prims: p });
}

export function floodlight(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return b.add({ name: 'Floodlight', x, y, deps: o.deps, prims: [cyl(0.5, 0.5, 0, 0.06, 2.4, M('metal')), box(0.25, 0.45, 2.3, 0.5, 0.12, 0.35, M('metalDark'), { fy: M('lamp', 'checker', { a: 2, r2: 'white' }) })] });
}

export function scoreboard(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return b.add({ name: 'Scoreboard', x, y, deps: o.deps, prims: [box(0.3, 0.4, 0, 0.1, 0.1, 1.0, M('metal')), box(1.6, 0.4, 0, 0.1, 0.1, 1.0, M('metal')), box(0.1, 0.38, 1.0, 1.8, 0.14, 0.7, M('black'), { fy: M('black', 'dots', { r2: 'yellow', a: 0.3 }) })] });
}

export function ferrisWheel(b: LevelBuilder, x: number, y: number, o: O = {}) {
  // 3 wide along x, wheel in x-z plane at y = 1
  const g = b.group();
  const cx = 1.5;
  const cz = 1.75;
  const R = 1.35;
  const py = 1.0;
  const frame: Prim[] = [
    box(0.2, 0.6, 0, 0.2, 0.8, 0.15, M('stone')),
    box(2.6, 0.6, 0, 0.2, 0.8, 0.15, M('stone')),
    quad([0.25, py - 0.12, 0.1], [0.08, 0, 0], [cx - 0.29, 0, cz - 0.1], M('white')),
    quad([2.75, py - 0.12, 0.1], [-0.08, 0, 0], [-(cx - 0.29), 0, cz - 0.1], M('white')),
    box(cx - 0.1, py - 0.2, cz - 0.1, 0.2, 0.4, 0.2, M('metalDark')),
  ];
  const base = b.add({ name: 'Wheel stand', group: g, x, y, deps: o.deps, prims: frame });
  const wheel: Prim[] = [quad([cx - R, py, cz - R], [2 * R, 0, 0], [0, 0, 2 * R], M('pink'), { shape: 'ring', sk: 0.93 }), quad([cx - R * 0.55, py, cz - R * 0.55], [1.1 * R, 0, 0], [0, 0, 1.1 * R], M('white'), { shape: 'ring', sk: 0.9 })];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI;
    const ux = Math.cos(a);
    const uz = Math.sin(a);
    wheel.push(quad([cx - ux * R - uz * 0.02, py, cz - uz * R + ux * 0.02], [ux * 2 * R, 0, uz * 2 * R], [uz * 0.04, 0, -ux * 0.04], M('white')));
  }
  const w = b.add({ name: 'Wheel', group: g, x, y, deps: [base], prims: wheel });
  const cabs: Prim[] = [];
  const cols = ['red', 'yellow', 'teal', 'purple', 'orange', 'blue', 'green', 'pink'];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const px = cx + Math.cos(a) * R;
    const pz = cz + Math.sin(a) * R;
    cabs.push(box(px - 0.13, py - 0.08, pz - 0.3, 0.26, 0.24, 0.22, M(cols[i]), { top: M('white') }));
  }
  b.add({ name: 'Gondolas', group: g, x, y, deps: [w], prims: cabs });
}

export function carousel(b: LevelBuilder, x: number, y: number, o: O = {}) {
  const g = b.group();
  const roof = [cone(1, 1, 1.15, 0.98, 0.55, M('red', 'stripes', { a: 5, r2: 'cream' })), sphere(1, 1, 1.72, 0.07, M('gold'))];
  const base = b.add({ name: 'Carousel base', group: g, x, y, deps: o.deps, prims: [cyl(1, 1, 0, 0.9, 0.16, M('purple', 'stripes', { a: 4, r2: 'gold' }), M('woodLight', 'planks')), cyl(1, 1, 0.16, 0.16, 1.0, M('gold'))] });
  const horses: Prim[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const hx = 1 + Math.cos(a) * 0.62;
    const hy = 1 + Math.sin(a) * 0.62;
    horses.push(cyl(hx, hy, 0.16, 0.02, 1.0, M('gold')), box(hx - 0.12, hy - 0.05, 0.45 + (i % 2) * 0.1, 0.24, 0.1, 0.13, M(i % 2 ? 'white' : 'cream')), box(hx + 0.08, hy - 0.04, 0.55 + (i % 2) * 0.1, 0.07, 0.08, 0.12, M(i % 2 ? 'white' : 'cream')));
  }
  const h = b.add({ name: 'Carousel horses', group: g, x, y, deps: [base], prims: [...horses, ...shadowOnly(roof)] });
  b.add({ name: 'Carousel roof', group: g, x, y, deps: [h], prims: noShadow(roof) });
}

/** Roller-coaster loop: one piece per segment between consecutive tile centres. */
export function coasterLoop(b: LevelBuilder, pts: [number, number, number][], o: O & { color?: string } = {}) {
  const c = o.color ?? 'red';
  const ids: string[] = [];
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay, ah] = pts[i];
    const [bx, by, bh] = pts[(i + 1) % pts.length];
    const dx = bx - ax;
    const dy = by - ay;
    const L = Math.hypot(dx, dy) || 1;
    const px = (-dy / L) * 0.14;
    const py = (dx / L) * 0.14;
    const p: Prim[] = [];
    // support pillar with a cross brace
    p.push(box(0.46, 0.46, 0, 0.08, 0.08, ah - 0.06, M('white')), box(0.4, 0.4, 0, 0.2, 0.2, 0.06, M('concrete')));
    if (ah > 0.9) p.push(box(0.46 - px * 0.9, 0.46 - py * 0.9, ah * 0.5, Math.abs(px) * 1.8 + 0.06, Math.abs(py) * 1.8 + 0.06, 0.05, M('white')));
    for (const s of [-1, 1]) {
      p.push(quad([0.5 + px * s - (px / 0.14) * 0.025, 0.5 + py * s - (py / 0.14) * 0.025, ah], [dx, dy, bh - ah], [(px / 0.14) * 0.05, (py / 0.14) * 0.05, 0], M(c)));
      p.push(quad([0.5 + px * s, 0.5 + py * s, ah - 0.07], [dx, dy, bh - ah], [0, 0, 0.07], M(c)));
    }
    for (let k = 0; k < 3; k++) {
      const t = (k + 0.5) / 3;
      p.push(box(0.5 + dx * t - Math.abs(px) - 0.03, 0.5 + dy * t - Math.abs(py) - 0.03, ah + (bh - ah) * t - 0.05, Math.abs(px) * 2 + 0.06, Math.abs(py) * 2 + 0.06, 0.035, M('woodDark')));
    }
    ids.push(b.add({ name: 'Coaster track', x: ax, y: ay, deps: o.deps, prims: p }));
  }
  return ids;
}

export function coasterCar(b: LevelBuilder, x: number, y: number, h: number, axis: 'x' | 'y', o: O = {}) {
  let p: Prim[] = [box(0.1, 0.34, h + 0.02, 0.8, 0.32, 0.18, M('yellow'), { top: M('black') }), box(0.15, 0.36, h + 0.2, 0.08, 0.28, 0.1, M('yellow')), box(0.5, 0.36, h + 0.2, 0.08, 0.28, 0.1, M('yellow')), sphere(0.32, 0.5, h + 0.28, 0.06, M('skin')), sphere(0.68, 0.5, h + 0.28, 0.06, M('skin'))];
  if (axis === 'y') p = flipXY(p);
  return b.add({ name: 'Coaster car', x, y, deps: o.deps, prims: p, model: { shadow: false } });
}

export function balloonCart(b: LevelBuilder, x: number, y: number, o: O = {}) {
  const cols = ['red', 'yellow', 'blue', 'pink', 'green'];
  const p: Prim[] = [box(0.3, 0.35, 0, 0.4, 0.3, 0.3, M('white', 'stripes', { a: 2, r2: 'teal' }))];
  cols.forEach((c, i) => {
    const a = i * 1.3;
    const bx = 0.5 + Math.cos(a) * 0.15;
    const by = 0.5 + Math.sin(a) * 0.15;
    p.push(box(0.5, 0.5, 0.3, PX * 0.5, PX * 0.5, 0.5 + (i % 2) * 0.1, M('white')), ell(bx, by, 0.95 + (i % 3) * 0.12, 0.1, 0.1, 0.12, M(c)));
  });
  return b.add({ name: 'Balloon cart', x, y, deps: o.deps, prims: p });
}

export function golfFlag(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return b.add({ name: 'Flag pin', x, y, deps: o.deps, prims: [cyl(0.5, 0.5, 0, 0.06, PX * 0.5, M('black')), cyl(0.5, 0.5, 0, 0.015, 1.0, M('white', 'vstripes', { a: 3, r2: 'red' })), quad([0.5, 0.5, 0.75], [0.32, 0.04, 0], [0, 0, 0.22], M('red'))] });
}

export function ramp(b: LevelBuilder, x: number, y: number, dir: '+x' | '-x' | '+y' | '-y', o: O & { h?: number; len?: number; w?: number } = {}) {
  // skate ramp rising toward `dir`
  const h = o.h ?? 0.6;
  const L = o.len ?? 1;
  const W = o.w ?? 1;
  const m = M('concrete', 'speckle', { a: 0.05 });
  const side = M('woodLight', 'planks', { b: 2 });
  let p: Prim[];
  if (dir === '+x') p = [quad([0, 0, 0], [0, W, 0], [L, 0, h], m), box(L - 0.04, 0, 0, 0.04, W, h, side), quad([0, W, 0], [L, 0, 0], [L, 0, h], side, { shape: 'tri' }), quad([L, 0, h], [0, W, 0], [0.12, 0, 0], M('metal'))];
  else if (dir === '-x') p = [quad([L, 0, 0], [0, W, 0], [-L, 0, h], m), box(0, 0, 0, 0.04, W, h, side), quad([L, W, 0], [-L, 0, 0], [-L, 0, h], side, { shape: 'tri' })];
  else if (dir === '+y') p = [quad([0, 0, 0], [W, 0, 0], [0, L, h], m), box(0, L - 0.04, 0, W, 0.04, h, side), quad([W, 0, 0], [0, L, 0], [0, L, h], side, { shape: 'tri' }), quad([0, L, h], [W, 0, 0], [0, 0.12, 0], M('metal'))];
  else p = [quad([0, L, 0], [W, 0, 0], [0, -L, h], m), box(0, 0, 0, W, 0.04, h, side), quad([W, L, 0], [0, -L, 0], [0, -L, h], side, { shape: 'tri' })];
  return b.add({ name: 'Ramp', x, y, deps: o.deps, prims: p });
}

export function funbox(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return b.add({ name: 'Fun box', x, y, deps: o.deps, prims: [box(0, 0.1, 0, 2, 0.8, 0.3, M('concrete', 'speckle'), { fy: M('white', 'graffiti'), fx: M('white', 'graffiti') }), box(0.2, 0.48, 0.3, 1.6, PX * 1.5, PX * 1.5, M('metal')), box(0.3, 0.48, 0.3, PX, PX, 0.0001, M('metal'))] });
}

export function rail(b: LevelBuilder, x: number, y: number, axis: 'x' | 'y', o: O = {}) {
  const p: Prim[] = axis === 'x' ? [box(0.1, 0.48, 0, PX, PX, 0.3, M('metal')), box(1.85, 0.48, 0, PX, PX, 0.3, M('metal')), box(0.05, 0.47, 0.3, 1.9, PX * 1.5, PX * 1.5, M('yellow'))] : [box(0.48, 0.1, 0, PX, PX, 0.3, M('metal')), box(0.48, 1.85, 0, PX, PX, 0.3, M('metal')), box(0.47, 0.05, 0.3, PX * 1.5, 1.9, PX * 1.5, M('yellow'))];
  return b.add({ name: 'Grind rail', x, y, deps: o.deps, prims: p });
}

export function wall(b: LevelBuilder, x: number, y: number, len: number, axis: 'x' | 'y', o: O & { mat?: ReturnType<typeof M>; h?: number; name?: string } = {}) {
  const h = o.h ?? 0.7;
  const m = o.mat ?? M('concrete', 'speckle');
  const p = axis === 'x' ? [box(0, 0.4, 0, len, 0.2, h, m, { fy: M('white', 'graffiti') })] : [box(0.4, 0, 0, 0.2, len, h, m, { fx: M('white', 'graffiti') })];
  return b.add({ name: o.name ?? 'Graffiti wall', x, y, deps: o.deps, prims: p });
}

export function halfpipe(b: LevelBuilder, x: number, y: number, o: O = {}) {
  // 3 (x) by 2 (y): two curved sides approximated with stepped slopes, facing each other along x
  const g = b.group();
  const m = M('concrete', 'speckle', { a: 0.05 });
  const side = M('woodLight', 'planks', { b: 2 });
  const left: Prim[] = [quad([0.8, 0, 0], [0, 2, 0], [-0.4, 0, 0.3], m), quad([0.4, 0, 0.3], [0, 2, 0], [-0.3, 0, 0.6], m), box(0, 0, 0, 0.1, 2, 0.9, side), quad([0, 2, 0], [0.8, 0, 0], [0, 0, 0.9], side, { shape: 'tri' }), box(0, 0, 0.9, 0.2, 2, PX, M('metal'))];
  const right: Prim[] = [quad([2.2, 0, 0], [0, 2, 0], [0.4, 0, 0.3], m), quad([2.6, 0, 0.3], [0, 2, 0], [0.3, 0, 0.6], m), box(2.9, 0, 0, 0.1, 2, 0.9, side), quad([3, 2, 0], [-0.8, 0, 0], [0, 0, 0.9], side, { shape: 'tri' }), quad([2.2, 2, 0], [0.8, 0, 0], [0.7, 0, 0.9], side, { shape: 'tri' }), box(2.8, 0, 0.9, 0.2, 2, PX, M('metal'))];
  const a = b.add({ name: 'Half-pipe deck', group: g, x, y, deps: o.deps, prims: [box(0.8, 0, 0, 1.4, 2, PX, M('concrete', 'speckle'))] });
  b.add({ name: 'Half-pipe wall', group: g, x, y, deps: [a], prims: left });
  b.add({ name: 'Half-pipe wall', group: g, x, y, deps: [a], prims: right });
}

// -------------------------------------------------------------- coastal -----
export function dock(b: LevelBuilder, x: number, y: number, w: number, d: number, o: O & { z?: number } = {}) {
  const p: Prim[] = [box(0, 0, 0.12, w, d, 0.1, M('wood', 'planks', { b: 3, a: w >= d ? 0 : 1 }))];
  for (let i = 0; i <= Math.ceil(w); i++)
    for (let j = 0; j <= Math.ceil(d); j++) {
      const px = Math.min(i, w - 0.12);
      const py = Math.min(j, d - 0.12);
      if (i === 0 || j === 0 || i >= w || j >= d) p.push(cyl(px + 0.06, py + 0.06, -0.3, 0.06, 0.55, M('woodDark', 'bark')));
    }
  return b.add({ name: 'Dock', x, y, z: o.z, deps: o.deps, prims: p, kind: `dock${w}x${d}` });
}

export function boat(b: LevelBuilder, x: number, y: number, kind: 'row' | 'fishing' | 'sail' | 'yacht', o: O & { color?: string; axis?: 'x' | 'y' } = {}) {
  const c = o.color ?? 'red';
  const g = b.group();
  const below = (pr: Prim[]): Prim[] => [box(-0.05, 0.1, -0.45, 2.1, 0.8, 0.45, M('white'), { occ: true, ns: true }), ...pr];
  const flip = (p: Prim[]) => (o.axis === 'y' ? flipXY(p) : p);
  const z = -0.12;
  if (kind === 'row') {
    return b.add({ name: 'Rowboat', group: g, x, y, z, deps: o.deps, prims: flip(below([ell(0.5, 0.5, 0.12, 0.42, 0.2, 0.2, M(c, 'hull', { r2: 'white' })), ell(0.5, 0.5, 0.2, 0.36, 0.15, 0.13, M('woodLight', 'planks')), box(0.45, 0.35, 0.2, 0.1, 0.3, PX, M('woodDark'))])) });
  }
  if (kind === 'fishing') {
    const hull = b.add({
      name: 'Boat hull',
      group: g,
      x,
      y,
      z,
      deps: o.deps,
      prims: flip(below([box(0.15, 0.3, -0.05, 1.3, 0.5, 0.35, M(c, 'hull', { r2: 'white' }), { top: M('woodLight', 'planks') }), ell(1.45, 0.55, 0.12, 0.3, 0.25, 0.18, M(c, 'hull', { r2: 'white' })), ell(1.45, 0.55, 0.12, 0.28, 0.23, 0.17, M('woodLight'))])),
    });
    const cab = b.add({ name: 'Wheelhouse', group: g, x, y, z, deps: [hull], prims: flip([box(0.35, 0.37, 0.3, 0.45, 0.36, 0.38, M('white'), { fy: M('glass', 'window', { a: 7, b: 6 }), fx: M('glass', 'window', { a: 5.7, b: 6 }) }), box(0.32, 0.34, 0.68, 0.51, 0.42, PX * 2, M(c))]) });
    b.add({ name: 'Mast', group: g, x, y, z, deps: [cab], prims: flip([cyl(1.0, 0.55, 0.3, 0.03, 1.0, M('white')), box(1.0, 0.55, 0.9, 0.5, PX, PX, M('white')), quad([1.0, 0.55, 0.9], [0.45, 0, -0.55], [0, 0.02, 0], M('rope', 'lattice', { a: 2, b: 100 }))]) });
    return cab;
  }
  // sail / yacht
  const big = kind === 'yacht';
  const L = big ? 1.8 : 1.3;
  const hull = b.add({
    name: big ? 'Yacht hull' : 'Sailboat hull',
    group: g,
    x,
    y,
    z,
    deps: o.deps,
    prims: flip(below([ell(L / 2 + 0.1, 0.5, 0.12, L / 2, 0.26, 0.24, M('white', 'hull', { r2: c, b: 2 })), ell(L / 2 + 0.1, 0.5, 0.18, L / 2 - 0.06, 0.2, 0.18, M('woodLight', 'planks')), ...(big ? [box(0.4, 0.38, 0.25, 0.6, 0.24, 0.2, M('white'), { fy: M('glassDark', 'glass') })] : [])])),
  });
  const mx = L * 0.5;
  b.add({
    name: 'Sail',
    group: g,
    x,
    y,
    z,
    deps: [hull],
    prims: flip([cyl(mx, 0.5, 0.25, 0.025, big ? 1.9 : 1.4, M('white')), quad([mx + 0.04, 0.5, 0.35], [L * 0.45, 0, 0], [0, 0, big ? 1.7 : 1.25], M('canvas'), { shape: 'tri', dz: true }), quad([mx - 0.04, 0.5, 0.35], [-L * 0.32, 0, 0], [0, 0, big ? 1.4 : 1.0], M(c === 'white' ? 'canvas' : c), { shape: 'tri' })]),
  });
  return hull;
}

export function lighthouse(b: LevelBuilder, x: number, y: number, o: O = {}) {
  const g = b.group();
  const base = b.add({ name: 'Lighthouse base', group: g, x, y, deps: o.deps, prims: [cyl(1, 1, 0, 0.8, 0.3, M('stone', 'stoneblocks'), M('stone'))] });
  const capP = [cone(1, 1, 3.55, 0.42, 0.45, M('red')), sphere(1, 1, 4.02, 0.06, M('gold'))];
  const tw = b.add({ name: 'Lighthouse tower', group: g, x, y, deps: [base], prims: [frus(1, 1, 0.3, 0.6, 0.4, 2.6, M('white', 'vstripes', { a: 10, r2: 'red' })), windowPrim('y', 0.82, 1.52, 1.2, 'black', 5, 6), ...shadowOnly(capP)] });
  const gal = b.add({ name: 'Gallery', group: g, x, y, deps: [tw], prims: [cyl(1, 1, 2.9, 0.55, 0.08, M('black')), cyl(1, 1, 2.98, 0.55, 0.12, M('black', 'lattice', { a: 2, b: 2 }))] });
  const lampR = b.add({ name: 'Lamp room', group: g, x, y, deps: [gal], prims: [cyl(1, 1, 2.98, 0.34, 0.55, M('lamp', 'glow'), M('red')), cyl(1, 1, 3.15, 0.18, 0.25, M('white', 'glow'))] });
  b.add({ name: 'Lighthouse cap', group: g, x, y, deps: [lampR], prims: noShadow(capP) });
}

export function crate(b: LevelBuilder, x: number, y: number, o: O & { n?: number } = {}) {
  const p: Prim[] = [box(0.15, 0.2, 0, 0.36, 0.36, 0.32, M('wood', 'planks', { b: 3 }), { top: M('woodLight', 'planks') }), box(0.55, 0.35, 0, 0.32, 0.32, 0.3, M('wood', 'planks', { b: 3 }), { top: M('woodLight', 'planks') })];
  if ((o.n ?? 3) > 2) p.push(box(0.3, 0.3, 0.32, 0.3, 0.3, 0.28, M('woodDark', 'planks', { b: 3 }), { top: M('wood', 'planks') }));
  return b.add({ name: 'Crates', x, y, deps: o.deps, prims: p });
}

export function barrels(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return b.add({ name: 'Barrels', x, y, deps: o.deps, prims: [cyl(0.35, 0.45, 0, 0.16, 0.4, M('wood', 'vstripes', { a: 3, r2: 'woodDark' }), M('woodDark')), cyl(0.68, 0.6, 0, 0.16, 0.4, M('wood', 'vstripes', { a: 3, r2: 'woodDark' }), M('woodDark')), cyl(0.35, 0.45, 0.12, 0.165, 0.04, M('metalDark')), cyl(0.68, 0.6, 0.25, 0.165, 0.04, M('metalDark'))] });
}

export function buoy(b: LevelBuilder, x: number, y: number, color = 'red', o: O = {}) {
  return b.add({ name: 'Buoy', x, y, z: -0.12, deps: o.deps, prims: [ell(0.5, 0.5, 0.06, 0.14, 0.14, 0.12, M(color, 'vstripes', { a: 3 })), cone(0.5, 0.5, 0.12, 0.08, 0.3, M(color)), sphere(0.5, 0.5, 0.42, 0.04, M('lamp', 'glow'))], model: { shadow: false } });
}

export function umbrella(b: LevelBuilder, x: number, y: number, color = 'red', o: O = {}) {
  return b.add({ name: 'Parasol', x, y, deps: o.deps, prims: [cyl(0.5, 0.5, 0, 0.02, 0.85, M('white')), cone(0.5, 0.5, 0.7, 0.5, 0.26, M(color, 'stripes', { a: 4, r2: 'white' }))] });
}

export function lounger(b: LevelBuilder, x: number, y: number, color = 'blue', o: O = {}) {
  return b.add({ name: 'Sun lounger', x, y, deps: o.deps, prims: [box(0.15, 0.32, 0, 0.7, 0.36, 0.1, M('white')), box(0.18, 0.34, 0.1, 0.5, 0.32, PX, M(color, 'stripes', { a: 2 })), quad([0.68, 0.34, 0.11], [0, 0.32, 0], [0.18, 0, 0.22], M(color, 'stripes', { a: 2 }))] });
}

export function towel(b: LevelBuilder, x: number, y: number, color = 'pink', o: O = {}) {
  return b.add({ name: 'Beach towel', x, y, deps: o.deps, prims: [box(0.2, 0.3, 0, 0.6, 0.4, PX * 0.5, M(color, 'stripes', { a: 3, r2: 'white' }))], model: { shadow: false } });
}

export function beachHut(b: LevelBuilder, x: number, y: number, color = 'blue', o: O = {}) {
  const g = b.group();
  const roof = gable(0.1, 0.1, 0.85, 0.8, 0.8, 0.35, 'y', M('white'), M(color, 'vstripes', { a: 3 }), 0.06);
  const w = b.add({ name: 'Beach hut', group: g, x, y, deps: o.deps, prims: [box(0.1, 0.1, 0, 0.8, 0.8, 0.85, M(color, 'stripes', { a: 3, r2: 'white' })), ...shadowOnly(roof)] });
  b.add({ name: 'Hut roof', group: g, x, y, deps: [w], prims: noShadow(roof) });
  b.add({ name: 'Hut door', group: g, x, y, deps: [w], prims: [doorPrimY(0.3, 0.9, 0)] });
}

function doorPrimY(pos: number, plane: number, z: number): Prim {
  return box(pos, plane, z, 0.4, PX, 0.65, M('white'), { fy: M('white', 'door', { a: 6.4, b: 10.4, r2: 'white' }) });
}

export function lifeguard(b: LevelBuilder, x: number, y: number, o: O = {}) {
  const g = b.group();
  const roof = hip(0.15, 0.15, 1.55, 0.7, 0.7, 0.25, M('red', 'stripes', { a: 3 }), 0.08);
  const st = b.add({ name: 'Lifeguard stilts', group: g, x, y, deps: o.deps, prims: ([0.15, 0.78].flatMap((px) => [0.15, 0.78].map((py) => box(px, py, 0, 0.07, 0.07, 0.95, M('white')))) as Prim[]).concat([quad([0.3, 0.85, 0], [0.4, 0, 0], [0, 0.4, 0.9], M('woodLight', 'planks'))]) });
  b.add({ name: 'Lifeguard hut', group: g, x, y, deps: [st], prims: [box(0.15, 0.15, 0.95, 0.7, 0.7, 0.6, M('yellow', 'planks', { a: 1 }), { fy: M('yellow', 'window', { a: 11, b: 6, r2: 'white' }) }), ...roof] });
}

export function sandcastle(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return b.add({ name: 'Sandcastle', x, y, deps: o.deps, prims: [box(0.25, 0.25, 0, 0.5, 0.5, 0.2, M('sandDark', 'speckle')), cyl(0.3, 0.3, 0, 0.1, 0.35, M('sandDark', 'speckle')), cyl(0.7, 0.7, 0, 0.1, 0.35, M('sandDark', 'speckle')), cone(0.5, 0.5, 0.2, 0.15, 0.3, M('sandDark')), quad([0.3, 0.3, 0.35], [0, 0, 0.2], [0.12, 0, 0.0], M('red'))] });
}

export function surfboards(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return b.add({ name: 'Surfboards', x, y, deps: o.deps, prims: [ell(0.3, 0.5, 0.45, 0.07, 0.03, 0.45, M('teal', 'vstripes', { a: 4, r2: 'white' })), ell(0.5, 0.52, 0.42, 0.07, 0.03, 0.42, M('orange')), ell(0.7, 0.5, 0.48, 0.07, 0.03, 0.48, M('yellow', 'vstripes', { a: 5, r2: 'red' }))] });
}

export function nets(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return b.add({ name: 'Fishing nets', x, y, deps: o.deps, prims: [box(0.1, 0.45, 0, PX * 1.5, PX * 1.5, 0.7, M('wood')), box(0.85, 0.45, 0, PX * 1.5, PX * 1.5, 0.7, M('wood')), panelY(0.12, 0.47, 0.1, 0.75, 0.58, M('rope', 'lattice', { a: 2, b: 2 })), sphere(0.3, 0.5, 0.12, 0.07, M('orange')), sphere(0.6, 0.5, 0.1, 0.07, M('orange'))] });
}

export function crane(b: LevelBuilder, x: number, y: number, o: O = {}) {
  const g = b.group();
  const base = b.add({ name: 'Crane base', group: g, x, y, deps: o.deps, prims: [box(0.1, 0.1, 0, 0.8, 0.8, 0.25, M('yellow', 'checker', { a: 4, r2: 'black' })), box(0.3, 0.3, 0.25, 0.4, 0.4, 1.9, M('yellow', 'lattice', { a: 3, b: 3 }))] });
  b.add({ name: 'Crane arm', group: g, x, y, deps: [base], prims: [box(0.25, 0.25, 2.15, 0.5, 0.5, 0.35, M('yellow'), { fy: M('glass', 'glass') }), box(0.35, -1.6, 2.5, 0.3, 2.6, 0.15, M('yellow', 'lattice', { a: 3, b: 3 })), box(0.47, -1.4, 1.4, PX, PX, 1.1, M('black')), box(0.4, -1.47, 1.3, 0.15, 0.15, 0.12, M('red'))] });
}

export function container(b: LevelBuilder, x: number, y: number, color = 'blue', o: O & { stack?: string } = {}) {
  const p: Prim[] = [box(0.05, 0.15, 0, 1.9, 0.7, 0.6, M(color, 'vstripes', { a: 2, r2: color }), { fy: M(color, 'stripes', { a: 2, r2: color }), fx: M(color, 'shutter') })];
  if (o.stack) p.push(box(0.05, 0.15, 0.6, 1.9, 0.7, 0.6, M(o.stack, 'stripes', { a: 2 }), { fx: M(o.stack, 'shutter'), top: M(o.stack) }));
  return b.add({ name: 'Container', x, y, deps: o.deps, prims: p });
}

export function stilthut(b: LevelBuilder, x: number, y: number, color = 'plaster', o: O & { roof?: string } = {}) {
  const g = b.group();
  const roof = gable(0.05, 0.05, 1.3, 1.4, 0.9, 0.42, 'x', M(o.roof ?? 'roofTeal', 'shingles'), M(color, 'planks', { a: 1 }), 0.08);
  const st = b.add({ name: 'Stilts', group: g, x, y, z: -0.12, deps: o.deps, prims: [...[0.1, 0.65, 1.35].flatMap((px) => [0.1, 0.85].map((py) => cyl(px, py, -0.3, 0.05, 0.95, M('woodDark', 'bark')))), box(0, 0, 0.6, 1.5, 1, 0.1, M('wood', 'planks'))] });
  const w = b.add({ name: 'Fishing hut', group: g, x, y, z: -0.12, deps: [st], prims: [box(0.05, 0.05, 0.7, 1.4, 0.9, 0.6, M(color, 'planks', { a: 1 }), { fy: M(color, 'planks', { a: 1 }) }), ...shadowOnly(roof)] });
  b.add({ name: 'Hut roof', group: g, x, y, z: -0.12, deps: [w], prims: noShadow(roof) });
  b.add({ name: 'Window', group: g, x, y, z: -0.12, deps: [w], prims: [windowPrim('y', 0.3, 0.95, 0.85), windowPrim('x', 0.3, 1.45, 0.85)] });
}

export function seagulls(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return b.add({ name: 'Seagull', x, y, deps: o.deps, prims: [ell(0.5, 0.5, 0.1, 0.08, 0.06, 0.06, M('white')), sphere(0.56, 0.5, 0.18, 0.04, M('white')), box(0.6, 0.49, 0.17, PX * 1.5, PX, PX, M('yellow'))] });
}

export { frus, cone };
