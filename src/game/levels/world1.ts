import { LevelBuilder } from '../builder';
import { TileMap } from '../tilemap';
import { barn, house, silo, stall, well, windmill } from '../prefabs/buildings';
import { bench, bush, fence, flowerbed, hedge, lilypads, pine, rock, tree } from '../prefabs/nature';
import { animal, car, haybale, scarecrow, tractor, trough } from '../prefabs/props';
import { beehives, bridge, church, coop, cropRow, greenhouse, hayCart, mailbox, phoneBox, picnicTable, reeds, shed, signpost, wheelbarrow, woodpile } from '../prefabs/extras';
import type { LevelEntry } from '../types';

const W = 'countryside';
const BUILT = 'pcakftFxd=|+:;';

/** 1 · A farmhouse with its orchard, kitchen garden and duck pond. */
function farmhouse() {
  const m = new TileMap(18, 18);
  m.rect(9, 9, 1, 9, 'd'); // lane from the road
  m.rect(6, 8, 6, 2, 'k'); // cobbled yard
  m.rect(12, 4, 4, 4, 't'); // vegetable beds
  m.blob(13.5, 13.5, 2.4, 1.8, 'w');
  m.rect(1, 14, 5, 3, 'G'); // meadow (natural)
  const b = new LevelBuilder('c1', 'Farmhouse', W, m.rows(), undefined, { built: BUILT });
  b.phase(1);
  house(b, 6, 4, { w: 3, d: 3, roof: 'roofRed', flowerBoxes: true });
  shed(b, 3, 9, { color: 'woodDark', roof: 'roofGreen' });
  coop(b, 4, 12);
  well(b, 11, 10);
  const fruit = ['apple', 'orange', 'lime', 'blossom', 'autumn', 'oak'] as const;
  [
    [1, 2],
    [3, 1],
    [1, 5],
    [3, 4],
    [1, 8],
    [3, 7],
  ].forEach(([x, y], i) => tree(b, x, y, fruit[i], { s: 0.8 + (i % 3) * 0.1 }));
  pine(b, 16, 1, { s: 1.1 });
  pine(b, 17, 9, { s: 0.85 });
  pine(b, 0, 17, { s: 0.95 });
  b.phase(2);
  cropRow(b, 12, 4, 4, 'x', 'cabbage');
  cropRow(b, 12, 5, 4, 'x', 'carrot');
  cropRow(b, 12, 6, 3, 'x', 'tomato');
  cropRow(b, 12, 7, 4, 'x', 'pumpkin');
  scarecrow(b, 15, 6);
  fence(b, 12, 3, 'x', { white: true, at: 0.9, len: 4 });
  fence(b, 16, 4, 'y', { white: true, at: 0.1, len: 4 });
  fence(b, 1, 13, 'x', { at: 0.9, len: 5 });
  fence(b, 6, 14, 'y', { at: 0.1, len: 3 });
  animal(b, 2, 15, 'sheep');
  animal(b, 4, 14, 'cow');
  animal(b, 3, 16, 'horse', { flip: true });
  lilypads(b, 13, 13);
  reeds(b, 11, 14);
  reeds(b, 15, 12);
  woodpile(b, 2, 10);
  beehives(b, 0, 11);
  wheelbarrow(b, 11, 8);
  mailbox(b, 10, 16);
  signpost(b, 8, 17);
  flowerbed(b, 5, 8, 'flowerY');
  flowerbed(b, 9, 3, 'flowerP');
  bush(b, 5, 7, 'leaf2', { flowers: 'flowerR' });
  bush(b, 9, 7, 'leafDark');
  haybale(b, 7, 12);
  rock(b, 16, 16, { s: 1.2 });
  rock(b, 6, 17, { s: 0.7 });
  bench(b, 12, 11, 'y');
  return b.build();
}

/** 2 · A windmill on a hill above patchwork fields. */
function windmillHill() {
  const m = new TileMap(20, 20);
  const hm = new TileMap(20, 20, '0');
  for (let y = 0; y < 20; y++)
    for (let x = 0; x < 20; x++) {
      const d = Math.hypot(x + 0.5 - 9, y + 0.5 - 8);
      hm.set(x, y, String(Math.max(0, Math.min(4, Math.round(4.6 - d * 0.62)))));
    }
  for (const [x, y] of [
    [13, 19],
    [13, 18],
    [13, 17],
    [12, 17],
    [12, 16],
    [12, 15],
    [11, 15],
    [11, 14],
    [11, 13],
    [11, 12],
    [10, 12],
    [10, 11],
  ])
    m.set(x, y, 'd');
  m.rect(14, 3, 5, 4, 't'); // wheat field
  m.rect(14, 8, 5, 3, 't'); // sunflowers
  m.rect(2, 13, 6, 3, 't'); // corn
  m.rect(1, 2, 4, 5, 'G');
  const b = new LevelBuilder('c2', 'Windmill Hill', W, m.rows(), hm.rows(), { built: BUILT });
  b.phase(1);
  windmill(b, 8, 7);
  house(b, 11, 5, { w: 2, d: 2, roof: 'roofBrown', wall: 'cream', chimney: true });
  barn(b, 3, 9, { w: 3, d: 2 });
  for (const [x, y, s] of [
    [0, 0, 1],
    [2, 0, 0.8],
    [0, 3, 1.15],
    [5, 1, 0.9],
    [17, 15, 1.05],
    [19, 13, 0.85],
  ] as const)
    pine(b, x, y, { s });
  tree(b, 16, 17, 'oak', { s: 1.1 });
  tree(b, 7, 18, 'autumn', { s: 0.9 });
  b.phase(2);
  cropRow(b, 14, 3, 5, 'x', 'wheat');
  cropRow(b, 14, 4, 4, 'x', 'wheat');
  cropRow(b, 14, 5, 5, 'x', 'wheat');
  cropRow(b, 15, 6, 3, 'x', 'wheat');
  cropRow(b, 14, 8, 5, 'x', 'sunflower');
  cropRow(b, 14, 10, 4, 'x', 'sunflower');
  cropRow(b, 2, 13, 6, 'x', 'corn');
  cropRow(b, 2, 15, 5, 'x', 'corn');
  haybale(b, 18, 7);
  haybale(b, 13, 9);
  hayCart(b, 10, 9);
  scarecrow(b, 16, 9);
  fence(b, 1, 1, 'x', { at: 0.1, len: 4 });
  fence(b, 1, 7, 'x', { at: 0.1, len: 4 });
  fence(b, 5, 2, 'y', { at: 0.1, len: 5 });
  animal(b, 2, 3, 'sheep');
  animal(b, 3, 5, 'sheep', { flip: true });
  animal(b, 1, 5, 'horse');
  hedge(b, 14, 11, 5, 'x');
  hedge(b, 13, 3, 4, 'y');
  bench(b, 7, 10, 'x');
  signpost(b, 14, 18);
  bush(b, 10, 16, 'leaf2');
  bush(b, 14, 14, 'lime', { flowers: 'flowerW' });
  flowerbed(b, 13, 7, 'flowerR');
  rock(b, 6, 4, { s: 1 });
  rock(b, 1, 18, { s: 1.3 });
  rock(b, 18, 1, { s: 0.75 });
  woodpile(b, 13, 5);
  return b.build();
}

/** 3 · A working farmyard around the big red barn. */
function redBarn() {
  const m = new TileMap(20, 20);
  m.rect(5, 6, 9, 6, 'd'); // farmyard
  m.rect(9, 12, 2, 8, 'd'); // track out
  m.rect(1, 13, 7, 5, 'x'); // paddock floor
  m.blob(16, 16, 2.2, 1.8, 'w');
  m.rect(15, 1, 4, 6, 't');
  const b = new LevelBuilder('c3', 'Red Barn', W, m.rows(), undefined, { built: BUILT });
  b.phase(1);
  barn(b, 6, 2, { w: 4, d: 3 });
  silo(b, 11, 2, { h: 2.4 });
  silo(b, 12, 4, { h: 1.7 });
  house(b, 1, 4, { w: 3, d: 2, roof: 'roofSlate', wall: 'plasterW', axis: 'y', door: 'x' });
  shed(b, 14, 9, { w: 2, color: 'red', roof: 'roofSlate' });
  coop(b, 3, 8);
  tree(b, 1, 0, 'oak', { s: 1.15 });
  tree(b, 3, 1, 'round', { s: 0.9 });
  tree(b, 18, 9, 'autumn');
  pine(b, 19, 19, { s: 1.1 });
  pine(b, 0, 19, { s: 0.9 });
  b.phase(2);
  tractor(b, 8, 8, { color: 'green' });
  tractor(b, 12, 10, { color: 'red' });
  hayCart(b, 6, 10);
  haybale(b, 10, 6);
  haybale(b, 11, 7);
  haybale(b, 5, 7);
  trough(b, 2, 14);
  trough(b, 6, 16);
  fence(b, 1, 12, 'x', { at: 0.9, len: 7 });
  fence(b, 8, 13, 'y', { at: 0.1, len: 5 });
  fence(b, 1, 18, 'x', { at: 0.1, len: 7 });
  animal(b, 3, 15, 'cow');
  animal(b, 5, 14, 'cow', { flip: true });
  animal(b, 2, 16, 'pig');
  animal(b, 4, 17, 'horse');
  animal(b, 6, 13, 'sheep');
  animal(b, 13, 7, 'chicken');
  cropRow(b, 15, 1, 4, 'x', 'corn');
  cropRow(b, 15, 3, 4, 'x', 'pumpkin');
  cropRow(b, 15, 5, 3, 'x', 'cabbage');
  lilypads(b, 16, 16);
  reeds(b, 14, 17);
  well(b, 4, 11);
  woodpile(b, 1, 7);
  wheelbarrow(b, 13, 12);
  mailbox(b, 11, 18);
  signpost(b, 8, 19);
  bush(b, 17, 12, 'leaf');
  bush(b, 0, 10, 'leafDark', { flowers: 'flowerY' });
  flowerbed(b, 4, 6, 'flowerR');
  rock(b, 18, 13);
  return b.build();
}

/** 4 · Allotments: plots, greenhouses, sheds and a Saturday market. */
function vegetableGarden() {
  const m = new TileMap(22, 20);
  m.rect(0, 9, 22, 2, 'k'); // main path
  m.rect(10, 0, 2, 20, 'k'); // cross path
  const plots: [number, number, number, number][] = [
    [1, 1, 4, 3],
    [5, 1, 4, 3],
    [1, 5, 8, 3],
    [13, 1, 3, 3],
    [17, 1, 4, 3],
    [13, 5, 4, 3],
    [1, 12, 3, 4],
    [5, 12, 4, 4],
    [13, 12, 8, 3],
    [13, 16, 5, 3],
  ];
  for (const [x, y, w, h] of plots) m.rect(x, y, w, h, 't');
  m.rect(1, 17, 8, 3, 'p'); // market square
  const b = new LevelBuilder('c4', 'Vegetable Garden', W, m.rows(), undefined, { built: BUILT });
  b.phase(1);
  greenhouse(b, 18, 5, { w: 3, d: 2 });
  greenhouse(b, 4, 4, { w: 2, d: 1 });
  shed(b, 9, 5, { color: 'blue', roof: 'roofRed' });
  shed(b, 19, 16, { w: 2, color: 'green', roof: 'roofSlate' });
  shed(b, 12, 7, { color: 'plasterYellow', roof: 'roofTeal' });
  tree(b, 0, 0, 'apple', { s: 0.95 });
  tree(b, 21, 0, 'orange', { s: 0.85 });
  tree(b, 21, 19, 'blossom');
  tree(b, 12, 19, 'lime', { s: 0.8 });
  b.phase(2);
  const crops = ['cabbage', 'carrot', 'pumpkin', 'corn', 'tomato', 'sunflower', 'wheat'] as const;
  let ci = 0;
  for (const [x, y, w, h] of plots) {
    for (let r = 0; r < h; r += 2) {
      const len = Math.max(2, w - ((ci + r) % 2));
      cropRow(b, x, y + r, len, 'x', crops[ci % crops.length]);
      ci++;
    }
  }
  scarecrow(b, 8, 13);
  scarecrow(b, 20, 13);
  stall(b, 2, 18, 'red', { goods: 'red' });
  stall(b, 4, 18, 'blue', { goods: 'orange' });
  stall(b, 6, 18, 'yellow', { goods: 'green' });
  picnicTable(b, 8, 18);
  beehives(b, 19, 9);
  woodpile(b, 9, 3);
  wheelbarrow(b, 16, 11);
  hedge(b, 0, 0, 9, 'x');
  hedge(b, 21, 4, 4, 'y');
  flowerbed(b, 9, 11, 'flowerP', { w: 1, d: 1 });
  flowerbed(b, 12, 11, 'flowerY');
  flowerbed(b, 9, 8, 'flowerR');
  bench(b, 12, 8, 'x');
  bush(b, 0, 11, 'leaf2', { flowers: 'flowerP' });
  bush(b, 21, 11, 'leafDark');
  signpost(b, 11, 19);
  return b.build();
}

/** 5 · A village where the country road meets the river. */
function countryRoad() {
  const m = new TileMap(24, 24);
  m.roadX(11, 0, 23);
  m.roadY(13, 0, 23);
  for (let y = 0; y < 24; y++) {
    const x = Math.round(4 + y * 0.35 + Math.sin(y / 3) * 1.2);
    for (const dx of [0, 1]) if (m.get(x + dx, y) === 'g') m.set(x + dx, y, 'w');
  }
  m.rect(15, 13, 6, 5, 'G'); // village green
  m.rect(15, 3, 6, 6, 'x'); // church yard
  m.rect(14, 12, 1, 6, 'p');
  m.rect(15, 18, 7, 1, 'p');
  const b = new LevelBuilder('c5', 'Country Road', W, m.rows(), undefined, { built: BUILT, chunk: [3, 6] });
  b.phase(1);
  church(b, 16, 4);
  house(b, 17, 13, { w: 2, d: 2, roof: 'roofRed', wall: 'plasterYellow', flowerBoxes: true });
  house(b, 20, 13, { w: 2, d: 2, thatch: true, wall: 'cream', hipRoof: true });
  house(b, 14, 19, { w: 3, d: 2, roof: 'roofSlate', wallPat: 'brick', wall: 'brick', name: 'Inn', awning: 'green' });
  house(b, 19, 19, { w: 2, d: 3, roof: 'roofBlue', wall: 'plasterBlue', axis: 'y', door: 'y' });
  house(b, 9, 13, { w: 3, d: 2, roof: 'roofTeal', wall: 'plasterPink', name: 'Shop', awning: 'red' });
  house(b, 9, 6, { w: 2, d: 3, roof: 'roofOrange', wallPat: 'stone', wall: 'stone', axis: 'y' });
  house(b, 14, 7, { w: 1, d: 2, roof: 'roofPurple', wall: 'plasterGreen', axis: 'y', chimney: false });
  house(b, 0, 13, { w: 2, d: 2, thatch: true, wall: 'plasterW' });
  barn(b, 0, 5, { w: 3, d: 2 });
  bridge(b, 6, 11, 3, 'x', { stone: true });
  tree(b, 22, 1, 'oak', { s: 1.2 });
  tree(b, 2, 18, 'autumn');
  tree(b, 18, 16, 'round', { s: 0.8 });
  tree(b, 11, 2, 'blossom', { s: 0.9 });
  tree(b, 22, 9, 'lime');
  pine(b, 0, 0, { s: 1.1 });
  pine(b, 2, 2, { s: 0.85 });
  pine(b, 23, 23);
  b.phase(2);
  car(b, 3, 11, 'red');
  car(b, 19, 11, 'blue', { kind: 'van' });
  car(b, 13, 17, 'yellow', { axis: 'y', kind: 'taxi' });
  car(b, 13, 3, 'green', { axis: 'y' });
  tractor(b, 2, 8, { color: 'orange' });
  phoneBox(b, 12, 12);
  mailbox(b, 16, 17);
  signpost(b, 12, 10);
  bench(b, 15, 15, 'y');
  picnicTable(b, 18, 15);
  well(b, 20, 16);
  lilypads(b, 8, 20);
  reeds(b, 4, 4);
  reeds(b, 10, 22);
  hedge(b, 15, 2, 6, 'x');
  hedge(b, 21, 3, 6, 'y');
  fence(b, 0, 9, 'x', { white: true, at: 0.9, len: 3 });
  fence(b, 0, 15, 'x', { white: true, at: 0.1, len: 3 });
  flowerbed(b, 17, 9, 'flowerR');
  flowerbed(b, 11, 9, 'flowerY');
  flowerbed(b, 22, 18, 'flowerW');
  bush(b, 8, 16, 'leaf2', { flowers: 'flowerP' });
  bush(b, 23, 12, 'leafDark');
  haybale(b, 3, 4);
  rock(b, 7, 1, { s: 1.1 });
  rock(b, 10, 19, { s: 0.8 });
  return b.build();
}

export const WORLD1: LevelEntry[] = [
  { id: 'c1', name: 'Farmhouse', world: W, build: farmhouse },
  { id: 'c2', name: 'Windmill Hill', world: W, build: windmillHill },
  { id: 'c3', name: 'Red Barn', world: W, build: redBarn },
  { id: 'c4', name: 'Vegetable Garden', world: W, build: vegetableGarden },
  { id: 'c5', name: 'Country Road', world: W, build: countryRoad },
];
