import { LevelBuilder } from '../builder';
import { M } from '../../engine/shapes';
import { block, gazebo, house, stall, tower } from '../prefabs/buildings';
import { bench, bush, flowerbed, groundPatch, hedge, lamp, lilypads, pond, tree } from '../prefabs/nature';
import { balloonCart, busStop, canopy, car, clockTower, fountain, hydrant, kiosk, planter, platform, rails, statue, trafficLight, train } from '../prefabs/props';
import type { LevelEntry } from '../types';

const W = 'city';
const ROADX = M('asphalt', 'road', { a: 0 });
const ROADY = M('asphalt', 'road', { a: 1 });
const WALK = M('concrete', 'pavers');
const CROSSX = M('asphalt', 'crosswalk', { a: 0 });
const PLAZA = M('pavers', 'pavers');

function downtown() {
  const b = new LevelBuilder('t1', 'Downtown Street', W, [
    'ccccccccccc',
    'cxxcxxcxxcc',
    'cxxcxxcxxcc',
    'ccccccccccc',
    'xxxxxxxxxxx',
    'xxxxxxxxxxx',
    'ccccccccccc',
    'cxxcxxxcxxc',
    'cxxcxxxcxxc',
    'ccccccccccc',
    'ggggggggggg',
  ]);
  b.phase(0);
  for (const x of [0, 4, 8]) {
    const w = x === 8 ? 3 : 3;
    groundPatch(b, x, 4, w, 2, 'Road', ROADX, { kind: 'road3x2' });
  }
  groundPatch(b, 3, 4, 1, 2, 'Crosswalk', CROSSX);
  groundPatch(b, 7, 4, 1, 2, 'Crosswalk', CROSSX);
  b.phase(1);
  block(b, 1, 1, { w: 2, d: 2, floors: 3, color: 'plasterBlue' });
  block(b, 4, 1, { w: 2, d: 2, floors: 4, color: 'brick', trim: 'cream' });
  block(b, 7, 1, { w: 2, d: 2, floors: 2, color: 'plasterPink', shopfront: true, awning: 'teal' });
  block(b, 1, 7, { w: 2, d: 2, floors: 2, color: 'plasterYellow', shopfront: true, awning: 'red', sign: 'red' });
  block(b, 4, 7, { w: 3, d: 2, floors: 3, color: 'metal', glass: true });
  block(b, 8, 7, { w: 2, d: 2, floors: 2, color: 'plasterGreen', shopfront: true, awning: 'orange' });
  b.phase(2);
  trafficLight(b, 3, 3);
  trafficLight(b, 7, 6);
  lamp(b, 0, 3);
  lamp(b, 10, 3);
  lamp(b, 5, 6);
  hydrant(b, 9, 3);
  car(b, 1, 4, 'red');
  car(b, 5, 5, 'blue');
  car(b, 9, 4, 'yellow', { kind: 'taxi' });
  planter(b, 3, 0);
  planter(b, 6, 0);
  planter(b, 3, 9);
  for (let x = 0; x < 11; x += 2) tree(b, x, 10, 'round', { s: 0.75 });
  return b.build();
}

function shopping() {
  const b = new LevelBuilder('t2', 'Shopping District', W, [
    'cccccccccccc',
    'cxxcxxcxxxcc',
    'cxxcxxcxxxcc',
    'cccccccccccc',
    'ccxxxxxxxxcc',
    'ccxxxxxxxxcc',
    'ccxxxxxxxxcc',
    'ccxxxxxxxxcc',
    'cccccccccccc',
    'cxxxcxxcxxxc',
    'cxxxcxxcxxxc',
    'cccccccccccc',
  ]);
  b.phase(0);
  for (let y = 4; y < 8; y += 2) for (let x = 2; x < 10; x += 2) groundPatch(b, x, y, 2, 2, 'Plaza tiles', PLAZA, { kind: 'plaza2' });
  b.phase(1);
  block(b, 1, 1, { w: 2, d: 2, floors: 2, color: 'plasterPink', shopfront: true, awning: 'pink', sign: 'purple' });
  block(b, 4, 1, { w: 2, d: 2, floors: 3, color: 'plasterYellow', shopfront: true, awning: 'teal', sign: 'teal' });
  block(b, 7, 1, { w: 3, d: 2, floors: 2, color: 'plasterBlue', shopfront: true, awning: 'red', sign: 'red' });
  block(b, 1, 9, { w: 3, d: 2, floors: 2, color: 'plasterGreen', shopfront: true, awning: 'orange', sign: 'orange' });
  block(b, 5, 9, { w: 2, d: 2, floors: 3, color: 'brick', trim: 'cream', shopfront: true, awning: 'green' });
  block(b, 8, 9, { w: 3, d: 2, floors: 2, color: 'plasterW', shopfront: true, awning: 'blue', sign: 'blue' });
  fountain(b, 5, 5);
  b.phase(2);
  kiosk(b, 2, 4, 'teal');
  kiosk(b, 9, 7, 'red');
  stall(b, 3, 7, 'yellow');
  stall(b, 8, 4, 'pink', { goods: 'orange' });
  for (const [x, y] of [
    [4, 4],
    [7, 7],
  ])
    bench(b, x, y, 'x');
  for (const [x, y] of [
    [7, 4],
    [4, 7],
  ])
    bench(b, x, y, 'y');
  for (const [x, y] of [
    [2, 6],
    [9, 5],
  ])
    tree(b, x, y, 'blossom', { s: 0.8 });
  lamp(b, 1, 3);
  lamp(b, 10, 3);
  lamp(b, 1, 8);
  lamp(b, 10, 8);
  planter(b, 0, 5);
  planter(b, 11, 6);
  return b.build();
}

function park() {
  const b = new LevelBuilder('t3', 'City Park', W, [
    'gggggggggggg',
    'gGggggggggGg',
    'ggxxxxxxxxgg',
    'ggxggggggxgg',
    'ggxggggggxgg',
    'ggxgggwwgxgg',
    'xxxxggwwgxxx',
    'ggxgggggggxg',
    'ggxggggggggg',
    'ggxxxxxxxxgg',
    'gGggggggggGg',
    'gggggggggggg',
  ]);
  b.phase(0);
  const P = M('pavers', 'pavers');
  groundPatch(b, 2, 2, 4, 1, 'Park path', P, { kind: 'pp4x' });
  groundPatch(b, 6, 2, 4, 1, 'Park path', P, { kind: 'pp4x' });
  groundPatch(b, 2, 9, 4, 1, 'Park path', P, { kind: 'pp4x' });
  groundPatch(b, 6, 9, 4, 1, 'Park path', P, { kind: 'pp4x' });
  groundPatch(b, 2, 3, 1, 3, 'Park path', P, { kind: 'pp3y' });
  groundPatch(b, 2, 7, 1, 2, 'Park path', P, { kind: 'pp2y' });
  groundPatch(b, 9, 3, 1, 3, 'Park path', P, { kind: 'pp3y' });
  groundPatch(b, 0, 6, 4, 1, 'Park path', P, { kind: 'pp4x' });
  groundPatch(b, 9, 6, 3, 1, 'Park path', P, { kind: 'pp3x' });
  groundPatch(b, 10, 7, 1, 1, 'Park path', P, { kind: 'pp1' });
  b.phase(1);
  pond(b, 5, 4, 4, 3);
  gazebo(b, 3, 7);
  statue(b, 6, 2);
  for (const [x, y, k] of [
    [0, 0, 'oak'],
    [4, 0, 'round'],
    [8, 0, 'oak'],
    [11, 2, 'autumn'],
    [0, 3, 'blossom'],
    [11, 9, 'oak'],
    [0, 10, 'round'],
    [5, 11, 'autumn'],
    [9, 11, 'oak'],
  ] as const)
    tree(b, x, y, k, { s: 0.9 });
  b.phase(2);
  lilypads(b, 6, 5);
  for (const [x, y] of [
    [4, 3],
    [7, 3],
  ])
    bench(b, x, y, 'x');
  bench(b, 3, 4, 'y');
  flowerbed(b, 3, 3, 'flowerP');
  flowerbed(b, 8, 3, 'flowerR');
  flowerbed(b, 8, 7, 'flowerY', { w: 1, d: 1 });
  hedge(b, 3, 10, 4, 'x');
  hedge(b, 7, 10, 3, 'x');
  lamp(b, 1, 5);
  lamp(b, 10, 5);
  lamp(b, 1, 9);
  balloonCart(b, 8, 8);
  bush(b, 1, 1, 'leaf', { flowers: 'pink' });
  bush(b, 10, 1, 'leaf2');
  return b.build();
}

function station() {
  const b = new LevelBuilder('t4', 'Train Station', W, [
    'ggggggggggggg',
    'gggGGggggGGgg',
    'ggggggggggggg',
    'ccccccccccccc',
    'xxxxxxxxxxxxx',
    'ccccccccccccc',
    'xxxxxxxxxxxxx',
    'ccccccccccccc',
    'ccxxxxxxxxccc',
    'ccxxxxxxxxccc',
    'aaaaaaaaaaaaa',
    'aaaaaaaaaaaaa',
  ]);
  b.phase(0);
  for (const y of [4, 6]) {
    rails(b, 0, y, 5, 'x');
    rails(b, 5, y, 4, 'x');
    rails(b, 9, y, 4, 'x');
  }
  b.phase(1);
  house(b, 2, 8, { w: 4, d: 2, h: 1.1, wall: 'brick', wallPat: 'brick', roof: 'roofSlate', trim: 'cream', name: 'Station', door: 'y', windows: 3 });
  clockTower(b, 6, 8);
  block(b, 8, 8, { w: 2, d: 2, floors: 2, color: 'plasterYellow', shopfront: true, awning: 'red', sign: 'red' });
  platform(b, 1, 3, 4);
  platform(b, 5, 3, 4);
  platform(b, 1, 5, 4);
  platform(b, 5, 5, 4);
  b.phase(2);
  canopy(b, 2, 3, 3, { color: 'roofGreen' });
  canopy(b, 6, 5, 3, { color: 'roofRed' });
  train(b, 9, 4, { cars: 2, color: 'red' });
  train(b, 4, 6, { cars: 1, color: 'blue' });
  car(b, 1, 10, 'yellow', { kind: 'taxi' });
  car(b, 4, 11, 'yellow', { kind: 'taxi' });
  car(b, 9, 10, 'green', { kind: 'bus' });
  busStop(b, 11, 9);
  for (let x = 1; x < 12; x += 2) tree(b, x, 0, x % 4 === 1 ? 'oak' : 'round', { s: 0.85 });
  for (let x = 2; x < 11; x += 4) bush(b, x, 1);
  lamp(b, 0, 9);
  lamp(b, 12, 7);
  planter(b, 11, 3);
  return b.build();
}

function apartments() {
  const b = new LevelBuilder('t5', 'Apartment Complex', W, [
    'ggggggggggggg',
    'gxxxgxxxgxxxg',
    'gxxxgxxxgxxxg',
    'gxxxgxxxgxxxg',
    'gggggggggggcg',
    'xxxxxxxxxxxxx',
    'xxxxxxxxxxxxx',
    'gggcggggggggg',
    'gaaaaaaggxxxg',
    'gaaaaaaggxxxg',
    'gaaaaaaggxxxg',
    'gaaaaaagggggg',
    'ggggggggggggg',
  ]);
  b.phase(0);
  for (const x of [0, 4, 8]) groundPatch(b, x, 5, x === 8 ? 5 : 4, 2, 'Road', ROADX, { kind: x === 8 ? 'road5' : 'road4' });
  b.phase(1);
  block(b, 1, 1, { w: 3, d: 3, floors: 4, color: 'plasterBlue' });
  block(b, 5, 1, { w: 3, d: 3, floors: 5, color: 'plasterYellow', trim: 'white' });
  block(b, 9, 1, { w: 3, d: 3, floors: 4, color: 'plasterPink' });
  block(b, 9, 8, { w: 3, d: 3, floors: 3, color: 'brick', trim: 'cream' });
  tower(b, 7, 9, { h: 1.6, color: 'plasterW', roof: 'roofTeal' });
  b.phase(2);
  for (const [x, y, c] of [
    [1, 8, 'red'],
    [3, 8, 'blue'],
    [5, 9, 'white'],
    [2, 10, 'yellow'],
    [4, 11, 'green'],
  ] as const)
    car(b, x, y, c, { axis: 'y' });
  car(b, 2, 5, 'purple');
  car(b, 9, 6, 'orange', { kind: 'van' });
  car(b, 6, 6, 'teal', { kind: 'bus' });
  for (const x of [0, 4, 8, 12]) tree(b, x, 4, 'round', { s: 0.8 });
  for (const x of [0, 7, 12]) tree(b, x, 12, 'oak');
  lamp(b, 3, 7);
  lamp(b, 9, 7);
  lamp(b, 12, 7);
  busStop(b, 5, 4);
  hedge(b, 8, 11, 4, 'x');
  hydrant(b, 11, 4);
  return b.build();
}

export const WORLD2: LevelEntry[] = [
  { id: 't1', name: 'Downtown Street', world: W, build: downtown },
  { id: 't2', name: 'Shopping District', world: W, build: shopping },
  { id: 't3', name: 'City Park', world: W, build: park },
  { id: 't4', name: 'Train Station', world: W, build: station },
  { id: 't5', name: 'Apartment Complex', world: W, build: apartments },
];

void ROADY;
void WALK;
