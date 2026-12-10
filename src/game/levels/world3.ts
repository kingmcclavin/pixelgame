import { LevelBuilder } from '../builder';
import { TileMap } from '../tilemap';
import { M, PX } from '../../engine/shapes';
import type { Prim } from '../../engine/model';
import { block, gazebo, house, stall } from '../prefabs/buildings';
import { bench, bush, flowerbed, hedge, lamp, lilypads, pine, rock, tree } from '../prefabs/nature';
import { balloonCart, boat, car, carousel, coasterCar, coasterLoop, ferrisWheel, flagPole, floodlight, fountain, funbox, gantry, goal, golfFlag, grandstand, halfpipe, kiosk, rail, ramp, scoreboard, tireStack, wall } from '../prefabs/props';
import { bridge, cafeTable, parkedCar, picnicTable, reeds, shed, signpost, tent } from '../prefabs/extras';
import { sidewalks } from './citykit';
import type { LevelEntry } from '../types';

const W = 'recreation';

/**
 * Curved track section: a quarter ring of the given outer size inside a size×size square,
 * `corner` says where the ring's centre is: 0 = top-left, 1 = top-right, 2 = bottom-right, 3 = bottom-left.
 */
function trackBend(b: LevelBuilder, x: number, y: number, size: number, width: number, corner: 0 | 1 | 2 | 3) {
  const cx = corner === 1 || corner === 2 ? size : 0;
  const cy = corner === 2 || corner === 3 ? size : 0;
  const prims: Prim[] = [];
  const N = size * 8;
  const r0 = size - width;
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const px = (i + 0.5) / 8;
      const py = (j + 0.5) / 8;
      const r = Math.hypot(px - cx, py - cy);
      if (r < r0 || r > size) continue;
      const curb = r < r0 + 0.14 || r > size - 0.14;
      const ang = Math.atan2(py - cy, px - cx);
      const m = curb ? M(Math.floor(ang * 10) % 2 ? 'white' : 'red') : M('asphalt', 'speckle', { a: 0.06 });
      prims.push({ t: 'box', x: i / 8, y: j / 8, z: -0.06, w: 1 / 8, d: 1 / 8, h: 0.06 + PX * 0.75, m });
    }
  const names = ['Hairpin', 'Sweeping bend', 'Tight corner', 'Fast corner'];
  return b.add({ name: names[(size + corner) % names.length], ground: true, phase: 0, x, y, prims, kind: `bend${x},${y},${size},${corner}` });
}

/** 1 · A Grand-Prix circuit with pits, paddock and grandstands. */
function racetrack() {
  const m = new TileMap(26, 22);
  // straights (2 lanes): T runs along x, I along y
  m.rect(5, 2, 15, 2, 'T');
  m.rect(12, 2, 1, 2, 'o');
  m.rect(22, 6, 2, 5, 'I');
  m.rect(6, 12, 15, 2, 'T');
  m.rect(2, 5, 2, 5, 'I');
  m.rect(6, 5, 13, 2, 'a'); // pit lane / paddock
  m.rect(1, 18, 24, 3, 'a'); // spectator car park
  m.blob(13, 9.2, 3.2, 1.3, 'w');
  const b = new LevelBuilder('r1', 'Racetrack', W, m.rows(), undefined, { chunk: [3, 6] });
  b.phase(0);
  trackBend(b, 2, 2, 3, 2, 2); // NW
  trackBend(b, 20, 2, 4, 2, 3); // NE, a wide sweeper
  trackBend(b, 21, 11, 3, 2, 0); // SE
  trackBend(b, 2, 10, 4, 2, 1); // SW
  b.phase(1);
  grandstand(b, 5, 0, 6, { color: 'red' });
  grandstand(b, 13, 0, 5, { color: 'blue', roof: 'white' });
  block(b, 7, 5, { w: 6, d: 1, floors: 1, color: 'plasterW', trim: 'red', shopfront: true, name: 'Pit garages' });
  block(b, 14, 5, { w: 3, d: 2, floors: 3, color: 'metal', glass: true, name: 'Race control' });
  block(b, 9, 15, { w: 5, d: 2, floors: 2, color: 'plasterYellow', glass: false, trim: 'white', name: 'Hospitality suite' });
  pine(b, 0, 0, { s: 0.95 });
  pine(b, 25, 0, { s: 1.1 });
  pine(b, 0, 14, { s: 0.85 });
  tree(b, 25, 15, 'round', { s: 0.9 });
  tree(b, 9, 9, 'oak', { s: 0.85 });
  tree(b, 18, 8, 'autumn', { s: 0.8 });
  b.phase(2);
  gantry(b, 12, 2, 1, 'y');
  car(b, 7, 2, 'red', { kind: 'race' });
  car(b, 16, 3, 'blue', { kind: 'race' });
  car(b, 22, 8, 'yellow', { kind: 'race', axis: 'y' });
  car(b, 2, 6, 'green', { kind: 'race', axis: 'y' });
  car(b, 13, 12, 'purple', { kind: 'race' });
  tireStack(b, 1, 1);
  tireStack(b, 24, 1);
  tireStack(b, 25, 11);
  tireStack(b, 1, 11);
  tireStack(b, 8, 16);
  flagPole(b, 11, 4, 'red');
  flagPole(b, 19, 4, 'yellow');
  flagPole(b, 4, 4, 'green');
  for (const [x, c, k] of [
    [2, 'red', 'car'],
    [4, 'blue', 'van'],
    [5, 'white', 'car'],
    [8, 'green', 'car'],
    [11, 'yellow', 'taxi'],
    [14, 'orange', 'car'],
    [17, 'teal', 'van'],
    [20, 'purple', 'car'],
  ] as const)
    parkedCar(b, x, 18, c, 'y', { kind: k });
  parkedCar(b, 6, 20, 'pink', 'y');
  parkedCar(b, 15, 20, 'cream', 'y', { kind: 'van' });
  tent(b, 19, 5, 'red');
  tent(b, 20, 6, 'blue');
  kiosk(b, 22, 16, 'orange');
  kiosk(b, 3, 16, 'teal');
  lilypads(b, 12, 10);
  reeds(b, 15, 9);
  floodlight(b, 25, 5);
  floodlight(b, 0, 7);
  bush(b, 20, 9, 'leafDark');
  bush(b, 7, 9, 'leaf2', { flowers: 'flowerY' });
  return b.build();
}

/** 2 · A football stadium on match day. */
function stadium() {
  const m = new TileMap(24, 24);
  for (let y = 7; y < 17; y++) for (let x = 5; x < 19; x++) m.set(x, y, (x >> 1) % 2 ? 'f' : 'F');
  m.rect(3, 5, 18, 1, 'n'); // running track / concourse
  m.rect(3, 17, 18, 1, 'n');
  m.rect(3, 6, 1, 11, 'n');
  m.rect(20, 6, 1, 11, 'n');
  m.rect(0, 19, 24, 2, 'c'); // south concourse
  m.rect(2, 21, 20, 3, 'a'); // car park
  const b = new LevelBuilder('r2', 'Football Stadium', W, m.rows(), undefined, { chunk: [4, 8], names: { lawn: 'Pitch turf', n: 'Running track' } });
  b.phase(1);
  grandstand(b, 3, 2, 6, { color: 'red' });
  grandstand(b, 9, 2, 6, { color: 'red', roof: 'white' });
  grandstand(b, 15, 2, 6, { color: 'blue' });
  block(b, 0, 7, { w: 2, d: 4, floors: 2, color: 'plasterW', trim: 'red', name: 'Clubhouse' });
  block(b, 22, 7, { w: 2, d: 3, floors: 1, color: 'plasterBlue', shopfront: true, awning: 'blue', name: 'Club shop' });
  block(b, 22, 12, { w: 2, d: 3, floors: 2, color: 'brick', trim: 'white', name: 'Changing rooms' });
  for (const [x, y] of [
    [1, 1],
    [22, 1],
    [1, 17],
    [22, 17],
  ])
    floodlight(b, x, y);
  b.phase(2);
  goal(b, 5, 11);
  goal(b, 18, 11);
  scoreboard(b, 11, 18);
  flagPole(b, 2, 19, 'red');
  flagPole(b, 21, 19, 'blue');
  bench(b, 9, 17, 'x');
  bench(b, 14, 17, 'x');
  kiosk(b, 5, 19, 'orange');
  kiosk(b, 17, 19, 'teal');
  stall(b, 8, 19, 'red', { goods: 'yellow' });
  stall(b, 14, 19, 'blue', { goods: 'red' });
  balloonCart(b, 11, 20);
  for (const [x, c, k] of [
    [3, 'red', 'car'],
    [5, 'blue', 'car'],
    [6, 'yellow', 'taxi'],
    [9, 'white', 'van'],
    [12, 'green', 'car'],
    [15, 'orange', 'car'],
    [18, 'purple', 'van'],
  ] as const)
    parkedCar(b, x, 21, c, 'y', { kind: k });
  car(b, 20, 22, 'red', { kind: 'bus' });
  tree(b, 0, 13, 'round', { s: 0.8 });
  tree(b, 1, 3, 'lime', { s: 0.75 });
  tree(b, 23, 4, 'oak', { s: 0.85 });
  pine(b, 0, 23);
  pine(b, 23, 23, { s: 0.9 });
  hedge(b, 0, 18, 6, 'x');
  hedge(b, 18, 18, 6, 'x');
  lamp(b, 3, 20);
  lamp(b, 20, 20);
  return b.build();
}

/** 3 · An amusement park with a coaster, big wheel and boating lake. */
function amusementPark() {
  const m = new TileMap(26, 26);
  // promenade loop + spokes
  m.rect(2, 12, 22, 2, 'p');
  m.rect(12, 2, 2, 22, 'p');
  m.rect(4, 4, 1, 18, 'p');
  m.rect(21, 4, 1, 18, 'p');
  m.rect(4, 4, 18, 1, 'p');
  m.rect(4, 21, 18, 1, 'p');
  m.rect(10, 10, 6, 6, 'k'); // central plaza
  m.blob(18, 17.5, 2.4, 2.2, 'w');
  m.rect(0, 23, 26, 3, 'a'); // entrance car park
  const b = new LevelBuilder('r3', 'Amusement Park', W, m.rows(), undefined, { chunk: [4, 8] });
  b.phase(1);
  ferrisWheel(b, 6, 6);
  carousel(b, 15, 6);
  const loop = coasterLoop(
    b,
    [
      [6, 15, 0.5],
      [7, 15, 0.9],
      [8, 15, 1.5],
      [9, 15, 2.2],
      [9, 16, 2.6],
      [9, 17, 2.1],
      [9, 18, 1.4],
      [9, 19, 1.0],
      [8, 19, 1.3],
      [7, 19, 1.8],
      [6, 19, 1.2],
      [6, 18, 0.8],
      [6, 17, 0.6],
      [6, 16, 0.5],
    ],
    { color: 'red' },
  );
  house(b, 0, 0, { w: 3, d: 2, roof: 'roofPurple', wall: 'plasterPink', name: 'Fun house', awning: 'yellow' });
  house(b, 23, 0, { w: 3, d: 2, roof: 'roofTeal', wall: 'plasterW', name: 'Arcade', awning: 'purple', chimney: false });
  gazebo(b, 17, 9, { roof: 'roofRed' });
  block(b, 14, 23, { w: 3, d: 1, floors: 1, color: 'plasterYellow', shopfront: true, awning: 'red', name: 'Ticket office' });
  b.phase(2);
  coasterCar(b, 8, 15, 1.5, 'x', { deps: loop });
  fountain(b, 12, 12);
  stall(b, 10, 10, 'red', { goods: 'pink' });
  stall(b, 15, 10, 'blue', { goods: 'yellow' });
  stall(b, 10, 15, 'yellow', { goods: 'orange' });
  stall(b, 15, 15, 'green', { goods: 'red' });
  balloonCart(b, 11, 6);
  balloonCart(b, 19, 13);
  kiosk(b, 5, 12, 'pink');
  kiosk(b, 22, 12, 'purple');
  tent(b, 2, 18, 'red');
  tent(b, 2, 15, 'yellow');
  cafeTable(b, 13, 18, 'teal');
  cafeTable(b, 11, 19, 'orange');
  boat(b, 17, 17, 'row', { color: 'red' });
  boat(b, 19, 18, 'row', { color: 'yellow', axis: 'y' });
  bench(b, 22, 16, 'y');
  bench(b, 7, 12, 'x');
  bench(b, 16, 21, 'x');
  flowerbed(b, 10, 2, 'flowerR', { w: 2, d: 1 });
  flowerbed(b, 14, 2, 'flowerP', { w: 2, d: 1 });
  flowerbed(b, 2, 9, 'flowerY');
  hedge(b, 0, 22, 12, 'x');
  hedge(b, 17, 22, 9, 'x');
  lamp(b, 5, 9);
  lamp(b, 20, 6);
  lamp(b, 11, 21);
  lamp(b, 22, 19);
  flagPole(b, 12, 22, 'red');
  flagPole(b, 13, 22, 'blue');
  for (const [x, c] of [
    [2, 'red'],
    [4, 'blue'],
    [7, 'white'],
    [19, 'green'],
    [22, 'yellow'],
  ] as const)
    parkedCar(b, x, 24, c, 'y');
  tree(b, 0, 5, 'blossom', { s: 0.85 });
  tree(b, 24, 6, 'round');
  tree(b, 1, 10, 'autumn', { s: 0.8 });
  tree(b, 23, 15, 'lime', { s: 0.9 });
  pine(b, 24, 20);
  reeds(b, 16, 19);
  return b.build();
}

/** 4 · A golf course: fairways, greens, bunkers and a lakeside clubhouse. */
function golfCourse() {
  const m = new TileMap(28, 24);
  const fair = (pts: [number, number][], r: number) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[i + 1];
      const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
      for (let k = 0; k <= n; k++) m.blob(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, r, r, 'F');
    }
  };
  fair(
    [
      [4, 20],
      [6, 14],
      [9, 9],
    ],
    1.3,
  );
  fair(
    [
      [12, 4],
      [18, 3],
      [23, 4],
    ],
    1.2,
  );
  fair(
    [
      [24, 9],
      [21, 14],
      [19, 19],
    ],
    1.25,
  );
  m.blob(9.5, 7.5, 1.7, 1.5, 'f'); // greens
  m.blob(24, 4.5, 1.6, 1.4, 'f');
  m.blob(18.5, 20, 1.6, 1.4, 'f');
  m.blob(11.5, 6.5, 0.9, 0.9, 's'); // bunkers
  m.blob(22, 2, 1.1, 0.7, 's');
  m.blob(21, 21, 0.8, 1.0, 's');
  m.blob(7, 12.5, 0.8, 0.8, 's');
  m.blob(14, 13, 3.4, 2.6, 'w'); // water hazard
  m.rect(1, 1, 7, 4, 'p'); // clubhouse terrace
  m.rect(3, 21, 2, 2, 'c'); // tees
  m.rect(11, 3, 2, 2, 'c');
  m.rect(24, 8, 2, 2, 'c');
  for (let x = 8; x < 27; x++) if (m.get(x, 22) === 'g') m.set(x, 22, 'd'); // buggy path
  const b = new LevelBuilder('r4', 'Golf Course', W, m.rows(), undefined, {
    chunk: [4, 8],
    names: { lawn: 'Fairway', s: 'Bunker', c: 'Tee box', p: 'Terrace', d: 'Buggy path' },
  });
  b.phase(1);
  house(b, 1, 1, { w: 4, d: 2, roof: 'roofGreen', wall: 'cream', name: 'Clubhouse', awning: 'green' });
  shed(b, 6, 1);
  bridge(b, 11, 15, 2, 'y');
  const trees: [number, number, 'oak' | 'round' | 'autumn' | 'blossom' | 'lime'][] = [
    [1, 8, 'oak'],
    [2, 12, 'round'],
    [10, 19, 'autumn'],
    [15, 8, 'blossom'],
    [19, 7, 'lime'],
    [26, 13, 'oak'],
    [16, 1, 'round'],
    [25, 19, 'autumn'],
  ];
  trees.forEach(([x, y, k], i) => tree(b, x, y, k, { s: 0.85 + (i % 3) * 0.12 }));
  for (const [x, y, s] of [
    [0, 16, 1.1],
    [1, 18, 0.85],
    [27, 0, 1.0],
    [8, 0, 0.9],
    [27, 23, 1.15],
    [13, 23, 0.8],
  ] as const)
    pine(b, x, y, { s });
  b.phase(2);
  golfFlag(b, 9, 7);
  golfFlag(b, 24, 4);
  golfFlag(b, 18, 20);
  car(b, 9, 22, 'white', { kind: 'cart' });
  car(b, 20, 22, 'green', { kind: 'cart' });
  bench(b, 3, 19, 'y');
  bench(b, 12, 2, 'x');
  bench(b, 23, 10, 'x');
  cafeTable(b, 2, 3, 'green');
  cafeTable(b, 4, 3, 'white');
  flagPole(b, 6, 4, 'yellow');
  lilypads(b, 15, 12);
  reeds(b, 12, 11);
  reeds(b, 17, 14);
  signpost(b, 5, 20);
  signpost(b, 25, 7);
  flowerbed(b, 0, 5, 'flowerR', { w: 2, d: 1 });
  bush(b, 7, 5, 'leaf2', { flowers: 'flowerW' });
  bush(b, 27, 9, 'leafDark');
  rock(b, 21, 11, { s: 1.1 });
  rock(b, 6, 17, { s: 0.8 });
  hedge(b, 0, 6, 7, 'x');
  return b.build();
}

/** 5 · A skate park with a bowl, half-pipe, street section and courts. */
function skatePark() {
  const m = new TileMap(24, 22);
  m.roadX(21, 0, 23);
  sidewalks(m);
  m.rect(2, 2, 9, 7, 'n'); // bowl / ramps area
  m.rect(13, 2, 9, 7, 'c'); // street plaza
  m.rect(2, 11, 9, 7, 'n'); // half-pipe zone
  m.rect(13, 11, 9, 7, 'a'); // basketball court
  m.rect(11, 0, 2, 19, 'p'); // central walkway
  const b = new LevelBuilder('r5', 'Skate Park', W, m.rows(), undefined, { chunk: [4, 8], names: { n: 'Skate concrete', a: 'Court surface' } });
  b.phase(1);
  halfpipe(b, 4, 13);
  block(b, 0, 19, { w: 3, d: 1, floors: 1, color: 'plasterW', shopfront: true, awning: 'orange', name: 'Skate shop' });
  house(b, 20, 18, { w: 3, d: 1, roof: 'roofSlate', wall: 'brick', wallPat: 'brick', name: 'Snack bar', awning: 'red', chimney: false });
  wall(b, 2, 1, 9, 'x', { name: 'Graffiti wall', mat: M('concrete', 'graffiti'), h: 0.6 });
  wall(b, 13, 1, 9, 'x', { name: 'Ledge wall', h: 0.35 });
  tree(b, 0, 3, 'round', { s: 0.85 });
  tree(b, 0, 8, 'lime', { s: 0.8 });
  tree(b, 23, 3, 'oak', { s: 0.9 });
  tree(b, 23, 9, 'autumn', { s: 0.8 });
  b.phase(2);
  ramp(b, 3, 3, '-x', { h: 0.7 });
  ramp(b, 9, 3, '+x', { h: 0.5, w: 2 });
  ramp(b, 5, 6, '+y', { h: 0.4, len: 2 });
  funbox(b, 6, 4);
  rail(b, 8, 7, 'x');
  ramp(b, 2, 15, '-y', { h: 0.45, w: 2 });
  ramp(b, 9, 12, '+x', { h: 0.6, len: 1, w: 3 });
  rail(b, 15, 4, 'x');
  rail(b, 18, 6, 'y');
  funbox(b, 15, 6);
  ramp(b, 20, 3, '+x', { h: 0.35 });
  ramp(b, 14, 7, '-y', { h: 0.3, w: 2 });
  bench(b, 17, 3, 'x');
  goal(b, 13, 13, {});
  floodlight(b, 22, 11);
  floodlight(b, 1, 11);
  bench(b, 11, 9, 'y');
  bench(b, 12, 15, 'y');
  picnicTable(b, 22, 15);
  cafeTable(b, 19, 19, 'yellow');
  lamp(b, 11, 2);
  lamp(b, 12, 12);
  lamp(b, 1, 18);
  flagPole(b, 22, 1, 'orange');
  bush(b, 23, 14, 'leaf2');
  bush(b, 0, 15, 'leafDark', { flowers: 'flowerR' });
  car(b, 4, 21, 'red');
  car(b, 15, 21, 'blue', { kind: 'van' });
  parkedCar(b, 6, 20, 'yellow', 'x');
  kiosk(b, 12, 19, 'teal');
  return b.build();
}

export const WORLD3: LevelEntry[] = [
  { id: 'r1', name: 'Racetrack', world: W, build: racetrack },
  { id: 'r2', name: 'Football Stadium', world: W, build: stadium },
  { id: 'r3', name: 'Amusement Park', world: W, build: amusementPark },
  { id: 'r4', name: 'Golf Course', world: W, build: golfCourse },
  { id: 'r5', name: 'Skate Park', world: W, build: skatePark },
];
