import { LevelBuilder } from '../builder';
import { M } from '../../engine/shapes';
import { barn, block, house } from '../prefabs/buildings';
import { bench, bush, flowerbed, groundPatch, lamp, palm, pine, rock, tree, pond } from '../prefabs/nature';
import { barrels, beachHut, boat, buoy, car, container, crane, crate, dock, kiosk, lifeguard, lighthouse, lounger, nets, sandcastle, seagulls, stilthut, surfboards, towel, umbrella } from '../prefabs/props';
import type { LevelEntry } from '../types';

const W = 'coastal';
const BOARD = M('woodLight', 'planks', { b: 3 });

function harbor() {
  const b = new LevelBuilder('s1', 'Harbor', W, [
    'kkkkkkkkkkkkkk',
    'kxxxkxxxkxxxkk',
    'kxxxkxxxkxxxkk',
    'kkkkkkkkkkkkkk',
    'kkkkkkkkkkkkkk',
    'wwwwwwwwwwwwww',
    'wwwwwwwwwwwwww',
    'WWwwwwwwwwwwWW',
    'WWWwwwwwwwwWWW',
    'WWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWW',
  ]);
  b.phase(0);
  dock(b, 1, 5, 1, 3);
  dock(b, 5, 5, 1, 3);
  dock(b, 9, 5, 1, 3);
  dock(b, 12, 5, 2, 1);
  b.phase(1);
  barn(b, 1, 1, { w: 3, d: 2 });
  block(b, 5, 1, { w: 3, d: 2, floors: 2, color: 'brick', trim: 'cream' });
  house(b, 9, 1, { w: 3, d: 2, wall: 'plasterBlue', roof: 'roofSlate', trim: 'white', chimney: false, name: 'Harbour office' });
  crane(b, 12, 3);
  b.phase(2);
  boat(b, 2, 6, 'fishing', { color: 'red' });
  boat(b, 6, 6, 'fishing', { color: 'blue' });
  boat(b, 10, 7, 'row', { color: 'yellow' });
  boat(b, 3, 8.5, 'sail', { color: 'white' });
  container(b, 3, 3, 'blue', { stack: 'red' });
  container(b, 7, 3, 'green');
  crate(b, 0, 4);
  crate(b, 11, 4);
  barrels(b, 5, 4);
  barrels(b, 9, 3);
  for (const [x, y] of [
    [8, 9],
    [12, 8],
  ])
    buoy(b, x, y, 'red');
  buoy(b, 1, 9, 'yellow');
  lamp(b, 4, 4);
  lamp(b, 8, 4);
  seagulls(b, 13, 4);
  seagulls(b, 13, 1);
  return b.build();
}

function beach() {
  const b = new LevelBuilder('s2', 'Beach Resort', W, [
    'ggggggggggggggg',
    'gxxxxggggxxxxgg',
    'gxxxxggggxxxxgg',
    'gxxxxgggggggggg',
    'pppppppppppppps',
    'sssssssssssssss',
    'sssssssssssssss',
    'sssssssssssssss',
    'sssssssssssssss',
    'bbbbbbbbbbbbbbb',
    'wwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwww',
    'WWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWW',
  ]);
  b.phase(0);
  for (let x = 0; x < 14; x += 2) groundPatch(b, x, 4, 2, 1, 'Boardwalk', BOARD, { kind: 'board2' });
  b.phase(1);
  block(b, 1, 1, { w: 4, d: 3, floors: 4, color: 'plasterW', trim: 'teal', roofColor: 'concrete', shopfront: true, awning: 'teal' });
  b.add({ name: 'Pool', x: 9, y: 1, prims: [{ t: 'box', x: 0, y: 0, z: 0, w: 4, d: 2, h: 0.12, m: M('white'), top: M('white') }, { t: 'box', x: 0.15, y: 0.15, z: 0.08, w: 3.7, d: 1.7, h: 0.05, m: M('teal', 'water'), top: M('teal', 'water') }], model: { shadow: false } });
  for (const [x, y] of [
    [6, 1],
    [6, 3],
    [13, 3],
    [0, 5],
    [14, 6],
    [7, 0],
  ])
    palm(b, x, y, { s: 0.95 });
  beachHut(b, 2, 5, 'blue');
  beachHut(b, 3, 5, 'pink');
  beachHut(b, 4, 5, 'yellow');
  lifeguard(b, 9, 6);
  b.phase(2);
  for (const [x, y, c] of [
    [2, 7, 'red'],
    [5, 7, 'blue'],
    [7, 6, 'yellow'],
    [11, 7, 'green'],
    [13, 8, 'pink'],
  ] as const) {
    umbrella(b, x, y, c);
    lounger(b, x + 1, y, c === 'yellow' ? 'orange' : c);
  }
  towel(b, 4, 8, 'pink');
  towel(b, 9, 8, 'teal');
  towel(b, 1, 8, 'yellow');
  sandcastle(b, 7, 8);
  surfboards(b, 12, 5);
  lounger(b, 10, 3, 'blue');
  lounger(b, 11, 3, 'blue');
  umbrella(b, 12, 3, 'teal');
  boat(b, 5, 11, 'sail', { color: 'red' });
  buoy(b, 10, 11, 'yellow');
  buoy(b, 2, 12, 'red');
  kiosk(b, 14, 4, 'pink');
  return b.build();
}

function lighthouseLevel() {
  const b = new LevelBuilder(
    's3',
    'Lighthouse Point',
    W,
    [
      'WWWWWWWWWWWWWW',
      'WWwwwwwwWWWWWW',
      'Wwwrrrrrwwwwww',
      'Wwrrrrrrrswwww',
      'Wwrrrrrrrsswww',
      'Wwrrggggggswww',
      'Wwrgggggggssww',
      'Wwrgxxgggggsww',
      'Wwrgxxgggggsww',
      'Wwrggggggggsww',
      'Wwwrggggggssww',
      'WWwwrrrsssswwW',
      'WWWwwwwwwwwwWW',
      'WWWWWWWWWWWWWW',
    ],
    [
      '00000000000000',
      '00000000000000',
      '00055550000000',
      '00566665000000',
      '00566665000000',
      '00544444440000',
      '00544444440000',
      '00544444400000',
      '00544444400000',
      '00544444200000',
      '00054422100000',
      '00002110000000',
      '00000000000000',
      '00000000000000',
    ],
  );
  b.phase(0);
  for (let i = 0; i < 3; i++) groundPatch(b, 3 + i * 2, 9 - i, 1, 1, 'Stone steps', M('stone', 'stoneblocks'), { kind: 'steps' });
  b.phase(1);
  lighthouse(b, 3, 2);
  house(b, 4, 7, { w: 2, d: 2, wall: 'plasterW', roof: 'roofRed', windows: 1, flowerBoxes: true, name: 'Keeper cottage' });
  for (const [x, y] of [
    [7, 6],
    [8, 8],
    [3, 9],
  ])
    pine(b, x, y, { s: 0.85 });
  b.phase(2);
  for (const [x, y] of [
    [6, 2],
    [2, 4],
    [8, 3],
    [6, 10],
  ])
    rock(b, x, y);
  boat(b, 10, 1, 'fishing', { color: 'teal' });
  boat(b, 11, 11, 'row', { color: 'red' });
  boat(b, 1, 12, 'sail', { color: 'white', axis: 'y' });
  buoy(b, 12, 4, 'red');
  buoy(b, 9, 0, 'yellow');
  seagulls(b, 5, 5);
  seagulls(b, 9, 5);
  bench(b, 6, 5, 'x');
  flowerbed(b, 6, 8, 'flowerP');
  bush(b, 3, 6);
  return b.build();
}

function fishingVillage() {
  const b = new LevelBuilder('s4', 'Fishing Village', W, [
    'ggggggggggggggg',
    'gxxxgxxxgxxxggg',
    'gxxxgxxxgxxxggg',
    'gggggggggggggGg',
    'kkkkkkkkkkkkkkk',
    'sssssssssssssss',
    'wwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwww',
    'WWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWW',
  ]);
  b.phase(0);
  dock(b, 3, 6, 1, 3);
  dock(b, 8, 6, 1, 2);
  dock(b, 12, 6, 1, 3);
  b.phase(1);
  house(b, 1, 1, { w: 3, d: 2, wall: 'plasterYellow', roof: 'roofRed', trim: 'white' });
  house(b, 5, 1, { w: 3, d: 2, wall: 'plasterBlue', roof: 'roofOrange', trim: 'white', flowerBoxes: true });
  house(b, 9, 1, { w: 3, d: 2, wall: 'plasterPink', roof: 'roofTeal', trim: 'white' });
  stilthut(b, 0, 7, 'wood', { roof: 'roofRed' });
  stilthut(b, 5, 7, 'plasterGreen', { roof: 'roofBrown' });
  stilthut(b, 9, 8, 'plasterBlue', { roof: 'roofTeal' });
  tree(b, 13, 1, 'round');
  pine(b, 12, 2, { s: 0.8 });
  b.phase(2);
  boat(b, 4, 7, 'row', { color: 'red', axis: 'y' });
  boat(b, 10, 6, 'row', { color: 'teal' });
  boat(b, 13, 7, 'fishing', { color: 'yellow', axis: 'y' });
  boat(b, 6, 9.5, 'fishing', { color: 'red' });
  nets(b, 2, 4);
  nets(b, 10, 4);
  crate(b, 6, 4);
  barrels(b, 13, 4);
  barrels(b, 0, 3);
  crate(b, 8, 3);
  for (const x of [4, 8, 12]) lamp(b, x, 3);
  buoy(b, 2, 10, 'red');
  buoy(b, 11, 11, 'yellow');
  seagulls(b, 7, 5);
  seagulls(b, 14, 3);
  return b.build();
}

function marina() {
  const b = new LevelBuilder('s5', 'Marina', W, [
    'gggggggggggggggg',
    'gxxxxggggxxxggGg',
    'gxxxxggggxxxgggg',
    'gaaaaaaaaaaaaaag',
    'kkkkkkkkkkkkkkkk',
    'wwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwww',
    'WWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWW',
  ]);
  b.phase(0);
  dock(b, 0, 7, 15, 1);
  for (const x of [2, 6, 10, 14]) dock(b, x, 5, 1, 2);
  for (const x of [2, 6, 10]) dock(b, x, 8, 1, 2);
  b.phase(1);
  block(b, 1, 1, { w: 4, d: 2, floors: 2, color: 'plasterW', trim: 'blue', shopfront: true, awning: 'blue', sign: 'blue' });
  house(b, 9, 1, { w: 3, d: 2, wall: 'plasterW', roof: 'roofBlue', name: 'Yacht club', hipRoof: true, chimney: false, awning: 'teal' });
  for (const [x, y] of [
    [6, 1],
    [7, 2],
    [13, 2],
    [15, 1],
  ])
    palm(b, x, y, { s: 0.9 });
  b.phase(2);
  boat(b, 3, 5, 'yacht', { color: 'blue' });
  boat(b, 7, 5, 'sail', { color: 'red' });
  boat(b, 11, 5, 'yacht', { color: 'teal' });
  boat(b, 3, 8, 'sail', { color: 'yellow' });
  boat(b, 7, 8, 'yacht', { color: 'purple' });
  boat(b, 11, 8, 'fishing', { color: 'white' });
  boat(b, 13, 10.5, 'sail', { color: 'orange' });
  for (const [x, y, c] of [
    [1, 3, 'red'],
    [4, 3, 'white'],
    [8, 3, 'blue'],
    [12, 3, 'yellow'],
  ] as const)
    car(b, x, y, c);
  for (const x of [0, 5, 9, 15]) lamp(b, x, 4);
  buoy(b, 1, 11, 'red');
  buoy(b, 9, 11, 'yellow');
  buoy(b, 15, 9, 'red');
  bench(b, 13, 4, 'x');
  flowerbed(b, 5, 2, 'flowerR');
  bush(b, 12, 1, 'leaf2', { flowers: 'flowerP' });
  seagulls(b, 14, 6);
  return b.build();
}

export const WORLD4: LevelEntry[] = [
  { id: 's1', name: 'Harbor', world: W, build: harbor },
  { id: 's2', name: 'Beach Resort', world: W, build: beach },
  { id: 's3', name: 'Lighthouse Point', world: W, build: lighthouseLevel },
  { id: 's4', name: 'Fishing Village', world: W, build: fishingVillage },
  { id: 's5', name: 'Marina', world: W, build: marina },
];

void pond;
void tree;
