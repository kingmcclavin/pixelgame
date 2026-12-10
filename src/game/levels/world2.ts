import { LevelBuilder } from '../builder';
import { TileMap } from '../tilemap';
import { block, gazebo, house, stall } from '../prefabs/buildings';
import { bench, bush, flowerbed, hedge, lamp, lilypads, pine, rock, tree } from '../prefabs/nature';
import { balloonCart, busStop, canopy, car, clockTower, fountain, hydrant, kiosk, planter, platform, statue, trafficLight, train } from '../prefabs/props';
import { cafeTable, cropRow, climbingFrame, mailbox, parkedCar, phoneBox, picnicTable, reeds, signpost, slide, swingSet, bridge } from '../prefabs/extras';
import { sidewalks, streets } from './citykit';
import type { LevelEntry } from '../types';

const W = 'city';

/** 1 · A downtown grid of offices around a clock-tower square. */
function downtown() {
  const m = streets(new TileMap(22, 22), [7, 15], [7, 15]);
  m.rect(10, 10, 4, 4, 'p'); // town square
  m.rect(10, 3, 4, 3, 'p'); // office forecourt
  const b = new LevelBuilder('t1', 'Downtown Street', W, m.rows(), undefined, { chunk: [6, 12] });
  b.phase(1);
  block(b, 0, 0, { w: 2, d: 2, floors: 3, color: 'plasterBlue' });
  block(b, 3, 0, { w: 3, d: 2, floors: 5, color: 'metal', glass: true });
  block(b, 0, 3, { w: 2, d: 3, floors: 2, color: 'plasterYellow', shopfront: true, awning: 'red', sign: 'red' });
  block(b, 3, 3, { w: 3, d: 3, floors: 4, color: 'brick', trim: 'cream' });
  block(b, 10, 0, { w: 4, d: 2, floors: 6, color: 'teal', glass: true });
  block(b, 18, 0, { w: 2, d: 3, floors: 3, color: 'stone', trim: 'woodLight' });
  block(b, 20, 0, { w: 2, d: 2, floors: 2, color: 'plasterPink', shopfront: true, awning: 'teal' });
  block(b, 18, 3, { w: 4, d: 3, floors: 4, color: 'brickDark', trim: 'white' });
  block(b, 0, 10, { w: 3, d: 2, floors: 2, color: 'plasterGreen', shopfront: true, awning: 'orange', sign: 'orange' });
  block(b, 3, 10, { w: 3, d: 4, floors: 3, color: 'cream', trim: 'teal' });
  block(b, 0, 12, { w: 3, d: 2, floors: 1, color: 'plasterW', shopfront: true, awning: 'green' });
  block(b, 18, 10, { w: 2, d: 4, floors: 5, color: 'blue', glass: true });
  block(b, 20, 10, { w: 2, d: 4, floors: 3, color: 'plasterBlue', trim: 'yellow' });
  block(b, 0, 18, { w: 3, d: 4, floors: 3, color: 'plasterYellow', trim: 'woodDark' });
  block(b, 3, 18, { w: 3, d: 2, floors: 2, color: 'plasterPink', shopfront: true, awning: 'purple', sign: 'purple' });
  block(b, 10, 18, { w: 4, d: 2, floors: 2, color: 'brick', shopfront: true, awning: 'yellow', sign: 'blue' });
  block(b, 18, 18, { w: 4, d: 4, floors: 8, color: 'metalDark', glass: true });
  clockTower(b, 11, 11);
  b.phase(2);
  fountain(b, 12, 12);
  statue(b, 10, 13);
  tree(b, 13, 10, 'round', { s: 0.75 });
  tree(b, 10, 10, 'lime', { s: 0.7 });
  bench(b, 10, 12, 'y');
  planter(b, 10, 3);
  planter(b, 13, 3);
  kiosk(b, 12, 4, 'red');
  bench(b, 11, 5, 'x');
  trafficLight(b, 6, 6);
  trafficLight(b, 17, 9);
  trafficLight(b, 9, 17);
  trafficLight(b, 14, 14);
  lamp(b, 6, 2);
  lamp(b, 17, 2);
  lamp(b, 2, 9);
  lamp(b, 20, 14);
  lamp(b, 12, 17);
  hydrant(b, 9, 3);
  hydrant(b, 14, 20);
  busStop(b, 4, 6);
  mailbox(b, 17, 12, { color: 'red' });
  phoneBox(b, 9, 12);
  car(b, 2, 7, 'red');
  car(b, 12, 8, 'blue');
  car(b, 19, 7, 'yellow', { kind: 'taxi' });
  car(b, 7, 3, 'green', { axis: 'y' });
  car(b, 16, 12, 'white', { axis: 'y', kind: 'van' });
  car(b, 4, 15, 'orange', { kind: 'bus' });
  car(b, 8, 20, 'purple', { axis: 'y' });
  tree(b, 14, 19, 'round', { s: 0.7 });
  tree(b, 6, 21, 'oak', { s: 0.7 });
  return b.build();
}

/** 2 · A pedestrian shopping street with a market square. */
function shopping() {
  const m = streets(new TileMap(22, 22), [3], [3, 17]);
  m.rect(6, 6, 16, 10, 'p'); // pedestrian precinct
  m.rect(11, 9, 6, 4, 'k'); // market square cobbles
  m.rect(6, 20, 16, 2, 'a'); // car park
  const b = new LevelBuilder('t2', 'Shopping District', W, m.rows(), undefined, { chunk: [6, 12] });
  b.phase(1);
  // north row of shops
  const north: [number, number, string, string, number][] = [
    [6, 2, 'plasterPink', 'pink', 2],
    [8, 3, 'plasterYellow', 'teal', 3],
    [11, 3, 'plasterBlue', 'red', 2],
    [14, 3, 'brick', 'green', 3],
    [17, 2, 'plasterGreen', 'orange', 1],
    [19, 3, 'cream', 'blue', 2],
  ];
  for (const [x, w, c, a, f] of north) block(b, x, 0, { w, d: 2, floors: f, color: c, shopfront: true, awning: a, sign: a });
  block(b, 6, 18, { w: 4, d: 2, floors: 2, color: 'metal', glass: true, shopfront: true, sign: 'red' });
  block(b, 0, 6, { w: 2, d: 4, floors: 4, color: 'brickDark', trim: 'cream' });
  block(b, 0, 11, { w: 2, d: 3, floors: 2, color: 'plasterW', shopfront: true, awning: 'red' });
  block(b, 0, 20, { w: 3, d: 2, floors: 3, color: 'stone' });
  block(b, 19, 6, { w: 3, d: 3, floors: 3, color: 'plasterPink', trim: 'white', shopfront: true, awning: 'pink' });
  block(b, 19, 10, { w: 3, d: 5, floors: 2, color: 'teal', glass: true, shopfront: true, sign: 'yellow' });
  house(b, 6, 6, { w: 3, d: 2, roof: 'roofSlate', wall: 'plasterYellow', name: 'Bakery', awning: 'orange' });
  house(b, 6, 12, { w: 2, d: 3, roof: 'roofRed', wall: 'brick', wallPat: 'brick', axis: 'y', door: 'x', name: 'Bookshop' });
  b.phase(2);
  stall(b, 11, 9, 'red', { goods: 'red' });
  stall(b, 13, 9, 'blue', { goods: 'yellow' });
  stall(b, 15, 9, 'green', { goods: 'orange' });
  stall(b, 12, 11, 'yellow', { goods: 'green' });
  stall(b, 14, 11, 'purple', { goods: 'pink' });
  cafeTable(b, 9, 8, 'red');
  cafeTable(b, 9, 10, 'teal');
  cafeTable(b, 17, 7, 'yellow');
  kiosk(b, 17, 13, 'teal');
  balloonCart(b, 10, 14);
  fountain(b, 15, 13);
  bench(b, 12, 14, 'x');
  bench(b, 18, 9, 'y');
  planter(b, 6, 9);
  planter(b, 10, 6);
  planter(b, 18, 15);
  tree(b, 8, 14, 'round', { s: 0.7 });
  tree(b, 13, 7, 'blossom', { s: 0.65 });
  lamp(b, 6, 15);
  lamp(b, 17, 11);
  lamp(b, 11, 15);
  busStop(b, 2, 6);
  hydrant(b, 5, 13);
  trafficLight(b, 2, 2);
  phoneBox(b, 5, 9);
  parkedCar(b, 11, 20, 'red', 'y');
  parkedCar(b, 12, 20, 'blue', 'y', { kind: 'van' });
  parkedCar(b, 14, 20, 'yellow', 'y');
  parkedCar(b, 17, 20, 'green', 'y', { kind: 'taxi' });
  car(b, 9, 3, 'white');
  car(b, 16, 4, 'orange', { kind: 'bus' });
  car(b, 3, 12, 'purple', { axis: 'y' });
  return b.build();
}

/** 3 · A city park: lake, bandstand, playground and avenues of trees. */
function park() {
  const m = new TileMap(24, 24);
  m.roadX(0, 0, 23).roadY(0, 0, 23).roadY(23, 0, 23);
  sidewalks(m);
  m.blob(15, 7, 4.2, 3, 'w', () => 0.9);
  // winding gravel paths
  for (let i = 0; i <= 22; i++) {
    const x = Math.round(3 + i * 0.85);
    const y = Math.round(20 - i * 0.55 + Math.sin(i / 2.5) * 1.3);
    for (const [px, py] of [
      [x, y],
      [x, y + 1],
    ])
      if (m.get(px, py) === 'g') m.set(px, py, 'd');
  }
  for (let y = 2; y < 22; y++) if (m.get(7, y) === 'g') m.set(7, y, 'd');
  m.rect(3, 3, 3, 3, 'p'); // bandstand square
  m.rect(14, 15, 6, 5, 's'); // playground sand
  m.rect(9, 9, 3, 3, 'f'); // bowling lawn
  const b = new LevelBuilder('t3', 'City Park', W, m.rows(), undefined, { chunk: [3, 7] });
  b.phase(1);
  gazebo(b, 3, 3, { roof: 'roofRed' });
  bridge(b, 11, 6, 2, 'x');
  house(b, 19, 21, { w: 3, d: 2, roof: 'roofGreen', wall: 'cream', name: 'Café', awning: 'green', chimney: false });
  block(b, 1, 20, { w: 2, d: 2, floors: 1, color: 'plasterW', name: 'Toilets' });
  const kinds = ['oak', 'round', 'autumn', 'blossom', 'lime', 'oak', 'round', 'autumn'] as const;
  [
    [2, 8],
    [4, 11],
    [2, 14],
    [9, 2],
    [12, 13],
    [21, 3],
    [20, 11],
    [10, 18],
  ].forEach(([x, y], i) => tree(b, x, y, kinds[i], { s: 0.85 + ((i * 37) % 5) * 0.08 }));
  pine(b, 22, 14, { s: 1.1 });
  pine(b, 1, 17, { s: 0.9 });
  b.phase(2);
  swingSet(b, 15, 16, { color: 'red' });
  slide(b, 17, 15, { color: 'yellow' });
  climbingFrame(b, 18, 18);
  picnicTable(b, 14, 18, { color: 'woodLight' });
  bench(b, 6, 4, 'y');
  bench(b, 12, 11, 'y');
  bench(b, 19, 13, 'x');
  bench(b, 8, 15, 'x');
  lilypads(b, 14, 6);
  lilypads(b, 17, 8);
  reeds(b, 12, 9);
  reeds(b, 19, 5);
  fountain(b, 9, 5);
  statue(b, 10, 10);
  hedge(b, 8, 8, 5, 'x');
  hedge(b, 13, 9, 3, 'y');
  flowerbed(b, 3, 7, 'flowerR', { w: 2, d: 1 });
  flowerbed(b, 21, 8, 'flowerP');
  flowerbed(b, 5, 17, 'flowerY');
  flowerbed(b, 12, 21, 'flowerW', { w: 2, d: 1 });
  bush(b, 2, 11, 'leaf2', { flowers: 'flowerP' });
  bush(b, 21, 17, 'leafDark');
  bush(b, 6, 9, 'leaf');
  balloonCart(b, 13, 14);
  kiosk(b, 17, 21, 'orange');
  lamp(b, 5, 6);
  lamp(b, 13, 16);
  lamp(b, 8, 12);
  rock(b, 20, 6, { s: 1.1 });
  mailbox(b, 2, 2);
  signpost(b, 6, 20);
  car(b, 8, 0, 'red');
  car(b, 0, 12, 'blue', { axis: 'y' });
  car(b, 23, 5, 'green', { axis: 'y', kind: 'van' });
  return b.build();
}

/** 4 · A railway station with platforms, forecourt and car park. */
function station() {
  const m = new TileMap(24, 24);
  m.roadX(14, 0, 23).roadX(15, 0, 23);
  m.roadY(4, 14, 23).roadY(5, 14, 23);
  sidewalks(m);
  m.rect(0, 3, 24, 1, 'R');
  m.rect(0, 7, 24, 1, 'R');
  m.rect(0, 9, 24, 1, 'R');
  m.rect(19, 4, 1, 3, 'L');
  m.set(19, 3, 'R');
  m.rect(9, 10, 8, 3, 'p'); // forecourt
  m.rect(10, 17, 10, 6, 'a'); // car park
  const b = new LevelBuilder('t4', 'Train Station', W, m.rows(), undefined, { chunk: [4, 8] });
  b.phase(1);
  platform(b, 2, 4, 15);
  platform(b, 2, 8, 15);
  block(b, 9, 11, { w: 6, d: 2, floors: 2, color: 'brick', trim: 'cream', name: 'Station hall' });
  clockTower(b, 15, 11);
  block(b, 0, 17, { w: 3, d: 3, floors: 4, color: 'plasterBlue' });
  block(b, 0, 20, { w: 3, d: 4, floors: 2, color: 'plasterYellow', shopfront: true, awning: 'red', sign: 'red' });
  block(b, 6, 17, { w: 3, d: 3, floors: 3, color: 'metal', glass: true });
  block(b, 6, 21, { w: 3, d: 3, floors: 1, color: 'plasterPink', shopfront: true, awning: 'teal', sign: 'teal' });
  block(b, 21, 17, { w: 3, d: 3, floors: 5, color: 'stone' });
  house(b, 20, 11, { w: 3, d: 2, roof: 'roofSlate', wall: 'plasterGreen', name: 'Signal box' });
  b.phase(2);
  canopy(b, 4, 4, 9, { color: 'roofGreen' });
  canopy(b, 6, 8, 7, { color: 'roofRed' });
  train(b, 14, 3, { cars: 3, color: 'red' });
  train(b, 22, 7, { cars: 2, color: 'blue' });
  for (const [x, c, k] of [
    [11, 'red', 'car'],
    [12, 'blue', 'van'],
    [14, 'green', 'car'],
    [16, 'yellow', 'taxi'],
    [17, 'purple', 'car'],
    [18, 'white', 'van'],
  ] as const)
    parkedCar(b, x, 17, c, 'y', { kind: k });
  parkedCar(b, 12, 21, 'orange', 'y');
  parkedCar(b, 15, 21, 'teal', 'y', { kind: 'taxi' });
  car(b, 7, 14, 'yellow', { kind: 'taxi' });
  car(b, 1, 15, 'orange', { kind: 'bus' });
  car(b, 4, 19, 'red', { axis: 'y' });
  busStop(b, 9, 13);
  kiosk(b, 13, 10, 'teal');
  bench(b, 8, 4, 'x');
  bench(b, 12, 8, 'x');
  bench(b, 3, 8, 'x');
  lamp(b, 3, 5);
  lamp(b, 15, 5);
  lamp(b, 10, 9);
  lamp(b, 20, 13);
  trafficLight(b, 3, 13);
  trafficLight(b, 6, 16);
  planter(b, 10, 13);
  planter(b, 16, 13);
  phoneBox(b, 17, 10);
  mailbox(b, 8, 13, { color: 'red' });
  hydrant(b, 19, 16);
  tree(b, 21, 21, 'round', { s: 0.75 });
  tree(b, 9, 22, 'lime', { s: 0.7 });
  pine(b, 0, 11);
  pine(b, 2, 12, { s: 0.8 });
  bush(b, 23, 12, 'leafDark');
  return b.build();
}

/** 5 · Apartment blocks around shared courtyards, a playground and allotments. */
function apartments() {
  const m = streets(new TileMap(26, 24), [12], [11]);
  m.rect(2, 2, 8, 7, 'f'); // courtyard lawn
  m.rect(16, 2, 8, 7, 'F');
  m.rect(2, 15, 7, 6, 'a'); // residents' car park
  m.rect(16, 15, 4, 4, 's'); // sandpit playground
  m.rect(21, 15, 4, 6, 't'); // allotments
  m.rect(0, 0, 26, 1, 'p');
  const b = new LevelBuilder('t5', 'Apartment Complex', W, m.rows(), undefined, { chunk: [6, 11] });
  b.phase(1);
  block(b, 0, 1, { w: 2, d: 8, floors: 5, color: 'plasterBlue', trim: 'white' });
  block(b, 2, 1, { w: 8, d: 1, floors: 3, color: 'brick', trim: 'cream' });
  block(b, 16, 1, { w: 3, d: 2, floors: 6, color: 'plasterYellow', trim: 'woodDark' });
  block(b, 20, 1, { w: 4, d: 2, floors: 4, color: 'plasterPink', trim: 'white' });
  block(b, 24, 3, { w: 2, d: 6, floors: 3, color: 'plasterGreen', trim: 'teal' });
  block(b, 9, 15, { w: 2, d: 6, floors: 4, color: 'stone', trim: 'white' });
  block(b, 14, 20, { w: 5, d: 2, floors: 2, color: 'metal', glass: true, shopfront: true, sign: 'green' });
  block(b, 0, 21, { w: 8, d: 2, floors: 3, color: 'cream', trim: 'red' });
  gazebo(b, 5, 4, { roof: 'roofBlue' });
  const kinds = ['blossom', 'oak', 'lime', 'autumn', 'round'] as const;
  [
    [3, 6],
    [8, 3],
    [17, 6],
    [22, 7],
    [19, 4],
  ].forEach(([x, y], i) => tree(b, x, y, kinds[i], { s: 0.75 + i * 0.07 }));
  b.phase(2);
  swingSet(b, 16, 15, { color: 'blue' });
  slide(b, 18, 16, { color: 'red' });
  climbingFrame(b, 16, 17);
  picnicTable(b, 7, 7);
  picnicTable(b, 20, 6, { color: 'woodDark' });
  bench(b, 3, 3, 'y');
  bench(b, 18, 3, 'x');
  flowerbed(b, 8, 6, 'flowerR');
  flowerbed(b, 2, 2, 'flowerY');
  flowerbed(b, 22, 3, 'flowerP', { w: 2, d: 1 });
  hedge(b, 16, 8, 5, 'x');
  bush(b, 9, 8, 'leaf2', { flowers: 'flowerW' });
  bush(b, 23, 8, 'leaf');
  fountain(b, 18, 5);
  for (const [x, c] of [
    [2, 'red'],
    [3, 'white'],
    [5, 'blue'],
    [7, 'green'],
  ] as const)
    parkedCar(b, x, 15, c, 'y');
  parkedCar(b, 4, 19, 'yellow', 'y', { kind: 'van' });
  parkedCar(b, 6, 19, 'purple', 'y');
  car(b, 5, 11, 'orange', { kind: 'bus' });
  car(b, 19, 12, 'teal');
  car(b, 12, 4, 'red', { axis: 'y', kind: 'taxi' });
  busStop(b, 9, 10);
  lamp(b, 11, 3);
  lamp(b, 14, 8);
  lamp(b, 11, 18);
  lamp(b, 20, 10);
  mailbox(b, 14, 3, { color: 'blue' });
  hydrant(b, 15, 14);
  trafficLight(b, 11, 10);
  phoneBox(b, 14, 15);
  cropRow(b, 21, 15, 4, 'x', 'cabbage');
  cropRow(b, 21, 17, 3, 'x', 'tomato');
  cropRow(b, 21, 19, 4, 'x', 'sunflower');
  tree(b, 24, 22, 'oak', { s: 0.9 });
  rock(b, 20, 22, { s: 0.8 });
  return b.build();
}

export const WORLD2: LevelEntry[] = [
  { id: 't1', name: 'Downtown Street', world: W, build: downtown },
  { id: 't2', name: 'Shopping District', world: W, build: shopping },
  { id: 't3', name: 'City Park', world: W, build: park },
  { id: 't4', name: 'Train Station', world: W, build: station },
  { id: 't5', name: 'Apartment Complex', world: W, build: apartments },
];
