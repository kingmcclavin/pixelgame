import { LevelBuilder } from '../builder';
import { M } from '../../engine/shapes';
import type { Prim } from '../../engine/model';
import { block, house, stall } from '../prefabs/buildings';
import { bench, bush, flowerbed, groundPatch, hedge, lamp, pine, tree, pond, rock } from '../prefabs/nature';
import { balloonCart, car, carousel, coasterLoop, coasterCar, ferrisWheel, flagPole, floodlight, funbox, gantry, goal, golfFlag, grandstand, halfpipe, kiosk, rail, ramp, scoreboard, tireStack, wall } from '../prefabs/props';
import type { LevelBuilder as LB } from '../builder';
import type { LevelEntry } from '../types';

const W = 'recreation';

/** Race track straight (curbs on both edges). */
function trackStraight(b: LB, x: number, y: number, len: number, axis: 'x' | 'y') {
  const w = axis === 'x' ? len : 1;
  const d = axis === 'x' ? 1 : len;
  return groundPatch(b, x, y, w, d, 'Track', M('asphalt', 'track', { a: axis === 'x' ? 0 : 1, b: 1 }), { kind: `track${axis}${len}` });
}

/** Quarter-circle corner tile (2×2) centred on a given corner. */
function trackCorner(b: LB, x: number, y: number, corner: 0 | 1 | 2 | 3) {
  // corner: which corner of the 2x2 square is the circle centre: 0=(0,0) 1=(2,0) 2=(2,2) 3=(0,2)
  const cx = corner === 1 || corner === 2 ? 2 : 0;
  const cy = corner === 2 || corner === 3 ? 2 : 0;
  const prims: Prim[] = [];
  // approximate the ring with small boxes (pixel-accurate quarter ring)
  const N = 16;
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const px = (i + 0.5) / 8;
      const py = (j + 0.5) / 8;
      const r = Math.hypot(px - cx, py - cy);
      if (r < 1 || r > 2) continue;
      const curb = r < 1.12 || r > 1.88;
      const ang = Math.atan2(py - cy, px - cx);
      const m = curb ? M(Math.floor(ang * 8) % 2 ? 'white' : 'red') : M('asphalt', 'speckle', { a: 0.06 });
      prims.push({ t: 'box', x: i / 8, y: j / 8, z: -0.06, w: 1 / 8, d: 1 / 8, h: 0.06 + 0.047, m });
    }
  return b.add({ name: 'Track bend', ground: true, x, y, prims, kind: `bend${corner}` });
}

function racetrack() {
  const b = new LevelBuilder('r1', 'Racetrack', W, [
    'gggggggggggggg',
    'gggggggggggggg',
    'ggxxxxxxxxxxgg',
    'ggxxxxxxxxxxgg',
    'ggxxGGGGGGxxgg',
    'ggxxGGGGGGxxgg',
    'ggxxGGGGGGxxgg',
    'ggxxxxxxxxxxgg',
    'ggxxxxxxxxxxgg',
    'gggggggggggggg',
    'gccccccccccccg',
    'gggggggggggggg',
  ]);
  b.phase(0);
  trackCorner(b, 2, 2, 2);
  trackCorner(b, 10, 2, 3);
  trackCorner(b, 10, 7, 0);
  trackCorner(b, 2, 7, 1);
  trackStraight(b, 4, 2, 3, 'x');
  trackStraight(b, 7, 2, 3, 'x');
  trackStraight(b, 4, 8, 3, 'x');
  trackStraight(b, 7, 8, 3, 'x');
  trackStraight(b, 2, 4, 3, 'y');
  trackStraight(b, 11, 4, 3, 'y');
  // inner edge fillers
  groundPatch(b, 4, 3, 6, 1, 'Run-off', M('grass', 'grass'), { kind: 'runoff6' });
  groundPatch(b, 4, 7, 6, 1, 'Run-off', M('grass', 'grass'), { kind: 'runoff6' });
  groundPatch(b, 3, 4, 1, 3, 'Run-off', M('grass', 'grass'), { kind: 'runoff3' });
  groundPatch(b, 10, 4, 1, 3, 'Run-off', M('grass', 'grass'), { kind: 'runoff3' });
  b.phase(1);
  grandstand(b, 3, 0, 4, { color: 'red' });
  grandstand(b, 8, 0, 4, { color: 'blue', roof: 'white' });
  block(b, 5, 4, { w: 4, d: 2, floors: 1, color: 'plasterW', trim: 'red', shopfront: true, awning: 'red' });
  for (const x of [0, 13]) for (const y of [1, 5, 9]) pine(b, x, y, { s: 0.85 });
  b.phase(2);
  gantry(b, 6, 2, 1, 'y');
  car(b, 4, 2, 'red', { kind: 'race' });
  car(b, 8, 8, 'blue', { kind: 'race' });
  car(b, 2, 5, 'yellow', { kind: 'race', axis: 'y' });
  car(b, 11, 4, 'green', { kind: 'race', axis: 'y' });
  for (const [x, y] of [
    [1, 2],
    [12, 2],
    [1, 8],
    [12, 8],
    [1, 5],
    [12, 6],
  ])
    tireStack(b, x, y);
  flagPole(b, 4, 6, 'red');
  flagPole(b, 9, 6, 'yellow');
  for (let x = 1; x < 13; x += 3) tree(b, x, 10, 'round', { s: 0.75 });
  car(b, 3, 11, 'white', { kind: 'van' });
  return b.build();
}

function stadium() {
  const b = new LevelBuilder('r2', 'Football Stadium', W, [
    'cccccccccccccc',
    'cccccccccccccc',
    'cccccccccccccc',
    'ccxxxxxxxxxxcc',
    'ccxxxxxxxxxxcc',
    'ccxxxxxxxxxxcc',
    'ccxxxxxxxxxxcc',
    'ccxxxxxxxxxxcc',
    'ccxxxxxxxxxxcc',
    'cccccccccccccc',
    'cccccccccccccc',
    'cccccccccccccc',
  ]);
  b.phase(0);
  for (let y = 3; y < 9; y += 2)
    for (let x = 2; x < 12; x += 2) {
      // pitch pieces with painted markings
      const centre = x === 6 || x === 4;
      void centre;
      b.add({
        name: 'Pitch',
        ground: true,
        x,
        y,
        kind: `pitch${x}${y}`,
        prims: [{ t: 'box', x: 0, y: 0, z: -0.06, w: 2, d: 2, h: 0.06 + 0.047, m: M('lawn', 'pitch') }],
      });
    }
  b.phase(1);
  grandstand(b, 2, 0, 5, { color: 'red' });
  grandstand(b, 7, 0, 5, { color: 'red' });
  for (const [x, y] of [
    [0, 0],
    [13, 0],
    [0, 11],
    [13, 11],
  ])
    floodlight(b, x, y);
  b.phase(2);
  goal(b, 1, 5);
  goal(b, 12, 5);
  scoreboard(b, 6, 10);
  flagPole(b, 1, 10, 'blue');
  flagPole(b, 12, 10, 'red');
  for (let x = 2; x < 12; x += 3) bench(b, x, 9, 'x');
  kiosk(b, 4, 10, 'orange');
  kiosk(b, 9, 10, 'teal');
  for (const [x, y] of [
    [0, 3],
    [0, 8],
    [13, 3],
    [13, 8],
  ])
    tree(b, x, y, 'round', { s: 0.75 });
  return b.build();
}

function amusement() {
  const b = new LevelBuilder('r3', 'Amusement Park', W, [
    'gggggggggggggg',
    'gGggGggggggggg',
    'gggggggggggggg',
    'ggggGggggggggg',
    'ggppppppppppgg',
    'ggpgggggggggpg',
    'ggpgxxgggxxgpg',
    'ggpgxxgggxxgpg',
    'ggpggggggggppg',
    'ggppppppppppgg',
    'gggggggggggggg',
    'gGgxxgggxxgggg',
    'gggxxgggxxgGgg',
    'gggggggggggggg',
  ]);
  b.phase(0);
  const P = M('pink', 'pavers');
  groundPatch(b, 2, 4, 5, 1, 'Promenade', P, { kind: 'prom5' });
  groundPatch(b, 7, 4, 5, 1, 'Promenade', P, { kind: 'prom5' });
  groundPatch(b, 2, 9, 5, 1, 'Promenade', P, { kind: 'prom5' });
  groundPatch(b, 7, 9, 5, 1, 'Promenade', P, { kind: 'prom5' });
  groundPatch(b, 2, 5, 1, 4, 'Promenade', P, { kind: 'prom4y' });
  groundPatch(b, 12, 5, 1, 4, 'Promenade', P, { kind: 'prom4y' });
  b.phase(1);
  ferrisWheel(b, 1, 1);
  carousel(b, 4, 6);
  const loop = coasterLoop(b, [
    [9, 1, 0.5],
    [10, 1, 0.9],
    [11, 1, 1.5],
    [12, 1, 2.1],
    [12, 2, 1.6],
    [12, 3, 1.0],
    [11, 3, 0.7],
    [10, 3, 1.1],
    [9, 3, 0.8],
    [9, 2, 0.55],
  ]);
  b.phase(2);
  coasterCar(b, 10.5, 1, 1.12, 'x', { deps: loop });
  stall(b, 9, 6, 'red');
  stall(b, 10, 6, 'blue', { goods: 'pink' });
  stall(b, 9, 7, 'yellow', { goods: 'orange' });
  stall(b, 10, 7, 'green');
  balloonCart(b, 7, 5);
  balloonCart(b, 6, 8);
  kiosk(b, 3, 11, 'pink');
  kiosk(b, 8, 11, 'purple');
  stall(b, 4, 12, 'teal');
  stall(b, 9, 12, 'orange', { goods: 'yellow' });
  for (const [x, y] of [
    [0, 0],
    [6, 0],
    [8, 1],
    [0, 5],
    [13, 4],
    [0, 10],
    [13, 10],
    [6, 12],
  ])
    tree(b, x, y, (x + y) % 2 ? 'round' : 'blossom', { s: 0.8 });
  for (const [x, y] of [
    [3, 5],
    [11, 5],
    [3, 8],
    [11, 8],
  ])
    lamp(b, x, y);
  bench(b, 7, 3, 'x');
  flowerbed(b, 7, 7, 'flowerP');
  return b.build();
}

function golf() {
  const b = new LevelBuilder('r4', 'Golf Course', W, [
    'GGGGGGGGGGGGGG',
    'GgggggggggggGG',
    'GgxxxgggggggGG',
    'GgxxxgggwwwgGG',
    'GgggggggwwwgGG',
    'GggggggggggggG',
    'GGggggsggggggG',
    'GGgggssgggxxgG',
    'GGggggggggxxgG',
    'GGgwwgggggggGG',
    'GGgwwggggsggGG',
    'GGGgggggggggGG',
    'GxxxGGGGGGGGGG',
    'GxxxGGGGGGGGGG',
  ]);
  b.phase(0);
  const GREEN = M('lawn2', 'bands', { a: 6 });
  b.add({ name: 'Putting green', ground: true, x: 2, y: 2, prims: [{ t: 'frus', x: 1.5, y: 1, z: -0.06, r0: 1.4, r1: 1.4, h: 0.06 + 0.06, sq: 0.7, m: GREEN, top: GREEN, dz: false }], kind: 'green3' });
  b.add({ name: 'Putting green', ground: true, x: 10, y: 7, prims: [{ t: 'frus', x: 1, y: 1, z: -0.06, r0: 0.95, r1: 0.95, h: 0.06 + 0.06, sq: 1, m: GREEN, top: GREEN, dz: false }], kind: 'green2' });
  b.add({ name: 'Sand bunker', ground: true, x: 5, y: 6, prims: [{ t: 'frus', x: 1, y: 1, z: -0.06, r0: 0.9, r1: 0.9, h: 0.06 + 0.05, sq: 0.8, m: M('sand', 'speckle'), top: M('sand', 'speckle', { a: 0.1 }), dz: false }], kind: 'bunker2' });
  b.add({ name: 'Sand bunker', ground: true, x: 8, y: 9, prims: [{ t: 'frus', x: 1.5, y: 1.5, z: -0.06, r0: 0.6, r1: 0.6, h: 0.06 + 0.05, m: M('sand', 'speckle'), top: M('sand', 'speckle', { a: 0.1 }), dz: false }], kind: 'bunker1' });
  for (let i = 0; i < 4; i++) groundPatch(b, 1 + i * 2, 11, 2, 1, 'Cart path', M('concrete', 'pavers'), { kind: 'cartpath' });
  b.phase(1);
  house(b, 1, 12, { w: 3, d: 2, wall: 'plasterW', roof: 'roofGreen', name: 'Clubhouse', hipRoof: true, awning: 'green', chimney: false });
  for (const [x, y] of [
    [0, 0],
    [3, 0],
    [7, 0],
    [12, 1],
    [13, 5],
    [0, 7],
    [13, 9],
    [11, 12],
    [7, 13],
  ])
    pine(b, x, y, { s: 0.9 });
  for (const [x, y] of [
    [5, 3],
    [1, 5],
    [11, 4],
    [5, 10],
  ])
    tree(b, x, y, 'oak', { s: 0.85 });
  b.phase(2);
  golfFlag(b, 3, 2);
  golfFlag(b, 10, 7);
  car(b, 4, 11, 'teal', { kind: 'cart' });
  car(b, 7, 11, 'white', { kind: 'cart' });
  bench(b, 6, 4, 'y');
  bench(b, 9, 6, 'x');
  rock(b, 2, 9);
  bush(b, 6, 9);
  bush(b, 12, 11, 'leaf2', { flowers: 'pink' });
  flowerbed(b, 4, 12, 'flowerR');
  flowerbed(b, 4, 13, 'flowerY');
  return b.build();
}

function skate() {
  const b = new LevelBuilder('r5', 'Skate Park', W, [
    'ggggggggggggg',
    'gcccccccccccg',
    'gcxxxccccxxcg',
    'gcxxxccccxxcg',
    'gcccccccccccg',
    'gccccxxcccccg',
    'gcccccccccccg',
    'gccxxccccxxcg',
    'gccxxccccxxcg',
    'gcccccccccccg',
    'gcccccccccccg',
    'gcccccccccccg',
    'ggggggggggggg',
  ]);
  b.phase(0);
  b.phase(1);
  halfpipe(b, 2, 2);
  ramp(b, 9, 2, '-x');
  ramp(b, 10, 2, '+x');
  ramp(b, 9, 3, '-x');
  ramp(b, 10, 3, '+x');
  funbox(b, 5, 5);
  ramp(b, 3, 7, '-y');
  ramp(b, 4, 7, '-y');
  ramp(b, 3, 8, '+y');
  ramp(b, 4, 8, '+y');
  ramp(b, 9, 7, '+x', { h: 0.4 });
  ramp(b, 10, 7, '-x', { h: 0.4 });
  ramp(b, 9, 8, '+x', { h: 0.4 });
  ramp(b, 10, 8, '-x', { h: 0.4 });
  wall(b, 1, 1, 5, 'x');
  wall(b, 6, 1, 5, 'x');
  wall(b, 1, 1, 5, 'y', { name: 'Graffiti wall' });
  b.phase(2);
  rail(b, 6, 9, 'x');
  rail(b, 7, 2, 'y');
  rail(b, 2, 10, 'x');
  for (const [x, y] of [
    [0, 4],
    [0, 9],
    [12, 4],
    [12, 9],
    [5, 12],
    [9, 12],
  ])
    tree(b, x, y, 'round', { s: 0.85 });
  for (const [x, y] of [
    [6, 11],
    [11, 11],
  ])
    bench(b, x, y, 'x');
  lamp(b, 1, 6);
  lamp(b, 11, 5);
  lamp(b, 8, 11);
  hedge(b, 1, 12, 3, 'x');
  hedge(b, 10, 12, 3, 'x');
  kiosk(b, 11, 10, 'yellow');
  return b.build();
}

export const WORLD3: LevelEntry[] = [
  { id: 'r1', name: 'Racetrack', world: W, build: racetrack },
  { id: 'r2', name: 'Football Stadium', world: W, build: stadium },
  { id: 'r3', name: 'Amusement Park', world: W, build: amusement },
  { id: 'r4', name: 'Golf Course', world: W, build: golf },
  { id: 'r5', name: 'Skate Park', world: W, build: skate },
];

void pond;
void hedge;
