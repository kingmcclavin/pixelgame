import { LevelBuilder } from '../builder';
import { M } from '../../engine/shapes';
import { barn, house, silo, well, windmill, stall } from '../prefabs/buildings';
import { bush, fence, flowerbed, groundPatch, hedge, pine, rock, tree } from '../prefabs/nature';
import { animal, car, crop, haybale, scarecrow, tractor, trough } from '../prefabs/props';
import type { LevelEntry } from '../types';

const W = 'countryside';
const PATH = M('cobble', 'cobble');
const DIRT = M('dirt', 'pebbles');

function farmhouse() {
  const b = new LevelBuilder('c1', 'Farmhouse', W, [
    'gggggggg', //
    'gggggggg',
    'ggxxgggg',
    'ggxxgggg',
    'ggxggggg',
    'ggxggggg',
    'ggxggGgg',
    'ggxggggg',
  ]);
  b.phase(0);
  groundPatch(b, 2, 4, 1, 2, 'Garden path', PATH);
  groundPatch(b, 2, 6, 1, 2, 'Garden path', PATH);
  b.phase(1);
  house(b, 2, 2, { w: 2, d: 2, roof: 'roofRed', windows: 1 });
  tree(b, 5, 1, 'oak');
  tree(b, 5, 5, 'apple');
  b.phase(2);
  bush(b, 1, 4);
  bush(b, 4, 4, 'leaf2', { flowers: 'flowerP' });
  flowerbed(b, 0, 2, 'flowerR');
  return b.build();
}

function windmillLevel() {
  const b = new LevelBuilder('c2', 'Windmill Hill', W, [
    'ggggggggg',
    'ggggggggg',
    'gggxxgggg',
    'gggxxgggg',
    'gggxgtttt',
    'gggxgtttt',
    'gggxgtttt',
    'gggxggggg',
    'ggGxggggg',
  ]);
  b.phase(0);
  groundPatch(b, 3, 4, 1, 3, 'Dirt track', DIRT);
  groundPatch(b, 3, 7, 1, 2, 'Dirt track', DIRT);
  b.phase(1);
  windmill(b, 3, 2);
  pine(b, 0, 1);
  pine(b, 1, 0, { s: 0.85 });
  tree(b, 7, 1, 'round');
  b.phase(2);
  for (let y = 4; y < 7; y++) for (let x = 5; x < 9; x += 1) if ((x + y) % 2 === 0) crop(b, x, y, 'wheat');
  for (let i = 0; i < 4; i++) fence(b, 5 + i, 7, 'x', { at: 0.1 });
  haybale(b, 1, 5);
  haybale(b, 6, 2);
  return b.build();
}

function barnLevel() {
  const b = new LevelBuilder('c3', 'Red Barn', W, [
    'gggggggggg',
    'gxxxgggggg',
    'gxxxgxgggg',
    'ggdggggggg',
    'ggdgGGGGGg',
    'ggdgGGGGGg',
    'ggdgGGGGGg',
    'ggdgGGGGGg',
    'ggdggggggg',
    'ggdggggggg',
  ]);
  b.phase(0);
  groundPatch(b, 2, 3, 1, 3, 'Dirt lane', DIRT);
  groundPatch(b, 2, 6, 1, 4, 'Dirt lane', DIRT, { kind: 'lane4' });
  b.phase(1);
  barn(b, 1, 1, { w: 3, d: 2 });
  silo(b, 5, 2);
  tree(b, 7, 1, 'oak');
  tree(b, 0, 7, 'oak', { s: 1.1 });
  pine(b, 8, 9);
  b.phase(2);
  for (let i = 0; i < 5; i++) fence(b, 4 + i, 4, 'x', { at: 0.05 });
  for (let i = 0; i < 5; i++) fence(b, 4 + i, 8, 'x', { at: 0.05 });
  for (let i = 0; i < 4; i++) fence(b, 4, 4 + i, 'y', { at: 0.05 });
  animal(b, 5, 5, 'cow');
  animal(b, 7, 6, 'cow', { flip: true });
  animal(b, 6, 7, 'horse');
  trough(b, 8, 5);
  haybale(b, 0, 3);
  haybale(b, 6, 1);
  tractor(b, 3, 7, { color: 'green' });
  return b.build();
}

function gardenLevel() {
  const b = new LevelBuilder('c4', 'Vegetable Garden', W, [
    'gggggggggg',
    'gxxgtttttg',
    'gxxgtttttg',
    'ggdgggggdg',
    'ggdttttgdg',
    'ggdttttgdg',
    'ggddddddgg',
    'gtttgGGggg',
    'gtttgggxgg',
    'gggggggggg',
  ]);
  b.phase(0);
  groundPatch(b, 2, 3, 1, 3, 'Garden path', DIRT);
  groundPatch(b, 2, 6, 3, 1, 'Garden path', DIRT, { kind: 'gp3x' });
  groundPatch(b, 5, 6, 3, 1, 'Garden path', DIRT, { kind: 'gp3x' });
  groundPatch(b, 8, 3, 1, 3, 'Garden path', DIRT);
  b.phase(1);
  house(b, 1, 1, { w: 2, d: 2, thatch: true, wall: 'plaster', windows: 1, flowerBoxes: true });
  well(b, 7, 8);
  tree(b, 5, 7, 'apple');
  tree(b, 8, 0, 'orange', { s: 0.9 });
  b.phase(2);
  const rows: [number, number, 'cabbage' | 'carrot' | 'pumpkin' | 'corn' | 'sunflower' | 'tomato'][] = [
    [4, 1, 'corn'],
    [5, 1, 'corn'],
    [6, 1, 'sunflower'],
    [7, 1, 'sunflower'],
    [8, 1, 'corn'],
    [4, 2, 'tomato'],
    [5, 2, 'tomato'],
    [6, 2, 'tomato'],
    [7, 2, 'carrot'],
    [8, 2, 'carrot'],
    [3, 4, 'cabbage'],
    [4, 4, 'cabbage'],
    [5, 4, 'pumpkin'],
    [6, 4, 'pumpkin'],
    [3, 5, 'carrot'],
    [4, 5, 'carrot'],
    [5, 5, 'cabbage'],
    [6, 5, 'cabbage'],
    [1, 7, 'pumpkin'],
    [2, 7, 'pumpkin'],
    [3, 7, 'pumpkin'],
    [1, 8, 'cabbage'],
    [2, 8, 'carrot'],
    [3, 8, 'cabbage'],
  ];
  for (const [x, y, k] of rows) crop(b, x, y, k);
  scarecrow(b, 9, 4);
  flowerbed(b, 0, 4, 'flowerY');
  bush(b, 0, 9);
  return b.build();
}

function countryRoad() {
  const b = new LevelBuilder('c5', 'Country Road', W, [
    'ggggggggwwgg',
    'gxxgggggwwgg',
    'gxxgggggwwgg',
    'gggggttttwwg',
    'xxxxxxxxxwwx',
    'gggggttttwwg',
    'ggxxgttttgwg',
    'ggxxgggggwwg',
    'gggggGGgwwgg',
    'gttttggggwgg',
    'gttttgggwwgg',
    'ggggggggwwgg',
  ]);
  b.phase(0);
  // road pieces sit on the asphalt strip, bridge over the stream
  for (let x = 0; x < 12; x += 3) {
    if (x === 9) continue;
    groundPatch(b, x, 4, 3, 1, 'Road', M('asphalt', 'road', { a: 0, r2: 'white' }), { kind: 'road3' });
  }
  const br = b.add({
    name: 'Bridge',
    x: 9,
    y: 4,
    z: 0,
    prims: [
      { t: 'box', x: 0, y: -0.1, z: -0.12, w: 3, d: 1.2, h: 0.12, m: M('wood', 'planks', { b: 3, a: 1 }) },
      { t: 'box', x: 0, y: -0.12, z: 0, w: 3, d: 0.08, h: 0.25, m: M('woodDark') },
      { t: 'box', x: 0, y: 1.04, z: 0, w: 3, d: 0.08, h: 0.25, m: M('woodDark') },
    ],
  });
  b.phase(1);
  house(b, 1, 1, { w: 2, d: 2, roof: 'roofBlue', wall: 'plasterYellow', door: 'y' });
  house(b, 2, 6, { w: 2, d: 2, roof: 'roofGreen', wall: 'plasterW', axis: 'y', door: 'x' });
  stall(b, 4, 2, 'red', { goods: 'red' });
  for (const [x, y] of [
    [5, 0],
    [7, 1],
    [0, 8],
    [6, 7],
    [7, 9],
    [10, 8],
  ])
    tree(b, x, y, (x + y) % 3 === 0 ? 'autumn' : 'oak', { s: 0.9 });
  pine(b, 11, 1);
  pine(b, 11, 10, { s: 0.8 });
  b.phase(2);
  for (const x of [5, 6, 7, 8]) {
    crop(b, x, 3, 'corn');
    crop(b, x, 5, 'wheat');
  }
  for (const x of [5, 6, 7, 8]) crop(b, x, 6, 'sunflower');
  for (let y = 9; y < 11; y++) for (let x = 1; x < 5; x++) crop(b, x, y, (x + y) % 2 ? 'cabbage' : 'pumpkin');
  car(b, 2, 4, 'red', { deps: [br] });
  tractor(b, 6, 4, { color: 'green' });
  haybale(b, 4, 8);
  rock(b, 11, 6);
  fence(b, 5, 2, 'x', { white: true, at: 0.9, len: 4 });
  hedge(b, 0, 3, 4, 'x');
  return b.build();
}

export const WORLD1: LevelEntry[] = [
  { id: 'c1', name: 'Farmhouse', world: W, build: farmhouse },
  { id: 'c2', name: 'Windmill Hill', world: W, build: windmillLevel },
  { id: 'c3', name: 'Red Barn', world: W, build: barnLevel },
  { id: 'c4', name: 'Vegetable Garden', world: W, build: gardenLevel },
  { id: 'c5', name: 'Country Road', world: W, build: countryRoad },
];


