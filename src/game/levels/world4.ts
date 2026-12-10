import { LevelBuilder } from '../builder';
import { TileMap } from '../tilemap';
import { block, house, stall } from '../prefabs/buildings';
import { bench, bush, fence, flowerbed, lamp, palm, pine, rock, tree } from '../prefabs/nature';
import { animal, barrels, beachHut, boat, buoy, car, container, crane, crate, dock, flagPole, kiosk, lifeguard, lighthouse, lounger, nets, sandcastle, seagulls, stilthut, surfboards, towel, umbrella } from '../prefabs/props';
import { cafeTable, cropRow, mailbox, parkedCar, picnicTable, reeds, shed, signpost, tent, woodpile } from '../prefabs/extras';
import { sidewalks } from './citykit';
import type { LevelEntry } from '../types';

const W = 'coastal';
const BUILT = 'pcakhdx=|+:;fF';

/** Open sea below row `y0`, deepening further out. */
function sea(m: TileMap, edge: (x: number) => number, deep = 4) {
  for (let x = 0; x < m.w; x++) {
    const e = Math.round(edge(x));
    for (let y = e; y < m.h; y++) m.set(x, y, y >= e + deep ? 'W' : 'w');
  }
}

/** 1 · A working harbour: quays, warehouses, cranes and fishing boats. */
function harbor() {
  const m = new TileMap(26, 24);
  sea(m, (x) => 13 + Math.sin(x / 4) * 0.6);
  m.roadX(5, 0, 25).roadX(6, 0, 25);
  sidewalks(m);
  m.rect(0, 9, 26, 3, 'k'); // quayside
  m.rect(19, 8, 7, 1, 'k');
  m.rect(0, 12, 26, 1, 'k');
  const b = new LevelBuilder('s1', 'Harbor', W, m.rows(), undefined, { built: BUILT, chunk: [4, 8], names: { k: 'Quayside' } });
  b.phase(1);
  house(b, 0, 0, { w: 3, d: 3, roof: 'roofSlate', wall: 'plasterBlue', name: 'Harbour office', chimney: false });
  house(b, 4, 1, { w: 2, d: 2, roof: 'roofRed', wall: 'plasterW', flowerBoxes: true });
  block(b, 7, 0, { w: 3, d: 3, floors: 3, color: 'brick', trim: 'cream' });
  house(b, 11, 1, { w: 3, d: 2, roof: 'roofTeal', wall: 'plasterYellow', name: 'Fish & chips', awning: 'blue' });
  block(b, 15, 0, { w: 4, d: 3, floors: 2, color: 'plasterPink', shopfront: true, awning: 'red', sign: 'red' });
  house(b, 20, 0, { w: 2, d: 3, roof: 'roofOrange', wall: 'cream', axis: 'y' });
  house(b, 23, 1, { w: 3, d: 2, thatch: true, wall: 'plasterW' });
  block(b, 1, 7, { w: 4, d: 2, floors: 1, color: 'woodDark', trim: 'yellow', name: 'Warehouse' });
  block(b, 9, 7, { w: 5, d: 2, floors: 2, color: 'metal', trim: 'white', name: 'Fish market' });
  crane(b, 17, 11);
  crane(b, 22, 11);
  b.phase(2);
  dock(b, 3, 13, 1, 5);
  dock(b, 8, 13, 2, 3);
  dock(b, 13, 13, 1, 7);
  dock(b, 19, 13, 3, 2);
  boat(b, 4, 14, 'fishing', { color: 'red' });
  boat(b, 6, 16, 'fishing', { color: 'blue', axis: 'y' });
  boat(b, 10, 14, 'row', { color: 'yellow' });
  boat(b, 14, 17, 'sail', { color: 'white' });
  boat(b, 18, 16, 'yacht', { color: 'teal' });
  boat(b, 1, 19, 'row', { color: 'green', axis: 'y' });
  container(b, 15, 9, 'blue', { stack: 'red' });
  container(b, 18, 9, 'green');
  container(b, 21, 9, 'orange', { stack: 'teal' });
  container(b, 23, 10, 'purple');
  crate(b, 6, 10, { n: 2 });
  crate(b, 0, 11);
  barrels(b, 7, 9);
  barrels(b, 14, 11);
  nets(b, 3, 10);
  nets(b, 11, 11);
  buoy(b, 9, 19, 'red');
  buoy(b, 17, 21, 'yellow');
  buoy(b, 23, 18, 'red');
  lamp(b, 2, 4);
  lamp(b, 13, 4);
  lamp(b, 20, 7);
  lamp(b, 8, 12);
  car(b, 3, 5, 'red');
  car(b, 12, 6, 'white', { kind: 'van' });
  car(b, 21, 5, 'blue');
  bench(b, 5, 12, 'x');
  seagulls(b, 12, 10);
  seagulls(b, 24, 13);
  mailbox(b, 6, 4, { color: 'red' });
  flagPole(b, 3, 3, 'blue');
  return b.build();
}

/** 2 · A beach resort: hotels, promenade, sunbathers and a pier. */
function beachResort() {
  const m = new TileMap(28, 24);
  for (let y = 9; y < 24; y++) for (let x = 0; x < 28; x++) m.set(x, y, 's');
  sea(m, (x) => 17 + Math.sin(x / 5) * 1.1, 4);
  for (let x = 0; x < 28; x++) for (let y = 0; y < 24; y++) if (m.get(x, y) === 's' && m.get(x, y + 1) === 'w') m.set(x, y, 'b');
  m.roadX(3, 0, 27).roadX(4, 0, 27);
  sidewalks(m);
  m.rect(0, 8, 28, 1, 'h'); // boardwalk promenade
  m.rect(2, 5, 8, 3, 'p'); // hotel terrace
  m.rect(18, 5, 4, 3, 'f'); // mini-golf lawn
  const b = new LevelBuilder('s2', 'Beach Resort', W, m.rows(), undefined, { built: BUILT, chunk: [4, 8], names: { lawn: 'Mini-golf green', h: 'Promenade boardwalk' } });
  b.phase(1);
  block(b, 0, 0, { w: 4, d: 2, floors: 5, color: 'plasterW', trim: 'teal', name: 'Grand hotel' });
  block(b, 5, 0, { w: 3, d: 2, floors: 3, color: 'plasterYellow', trim: 'white' });
  block(b, 9, 0, { w: 3, d: 2, floors: 4, color: 'teal', glass: true });
  house(b, 13, 0, { w: 3, d: 2, roof: 'roofBlue', wall: 'plasterBlue', name: 'Ice-cream parlour', awning: 'pink', chimney: false });
  block(b, 17, 0, { w: 4, d: 2, floors: 2, color: 'plasterPink', shopfront: true, awning: 'yellow', sign: 'purple' });
  house(b, 22, 0, { w: 3, d: 2, roof: 'roofRed', wall: 'cream', flowerBoxes: true });
  house(b, 23, 5, { w: 3, d: 2, roof: 'roofGreen', wall: 'plasterGreen', name: 'Surf shop', awning: 'teal', chimney: false });
  for (const [x, c] of [
    [2, 'blue'],
    [3, 'red'],
    [4, 'yellow'],
    [5, 'green'],
    [6, 'purple'],
  ] as const)
    beachHut(b, x, 9, c);
  lifeguard(b, 14, 12);
  dock(b, 20, 12, 1, 9);
  palm(b, 0, 9, { s: 1.1 });
  palm(b, 9, 10, { s: 0.9 });
  palm(b, 17, 9);
  palm(b, 27, 10, { s: 1.15 });
  palm(b, 12, 6, { s: 0.85 });
  b.phase(2);
  const cols = ['red', 'blue', 'yellow', 'pink', 'teal', 'orange', 'purple', 'green'];
  [
    [3, 12],
    [7, 13],
    [11, 12],
    [16, 14],
    [23, 13],
    [26, 12],
  ].forEach(([x, y], i) => umbrella(b, x, y, cols[i]));
  [
    [4, 12],
    [8, 13],
    [24, 13],
  ].forEach(([x, y], i) => lounger(b, x, y, cols[i + 3]));
  [
    [2, 14],
    [10, 14],
    [17, 13],
  ].forEach(([x, y], i) => towel(b, x, y, cols[i + 5]));
  sandcastle(b, 6, 15);
  surfboards(b, 25, 9);
  boat(b, 22, 19, 'sail', { color: 'white' });
  boat(b, 6, 20, 'row', { color: 'red', axis: 'y' });
  buoy(b, 12, 20, 'red');
  buoy(b, 26, 21, 'yellow');
  kiosk(b, 15, 9, 'pink');
  cafeTable(b, 3, 6, 'teal');
  cafeTable(b, 6, 6, 'white');
  cafeTable(b, 8, 5, 'yellow');
  flowerbed(b, 2, 5, 'flowerR');
  bench(b, 10, 8, 'x');
  bench(b, 22, 8, 'x');
  lamp(b, 1, 8);
  lamp(b, 13, 8);
  lamp(b, 25, 8);
  car(b, 4, 3, 'red');
  car(b, 16, 4, 'yellow', { kind: 'taxi' });
  car(b, 24, 3, 'orange', { kind: 'bus' });
  seagulls(b, 18, 15);
  flagPole(b, 19, 6, 'red');
  flagPole(b, 21, 7, 'yellow');
  tent(b, 9, 12, 'orange');
  return b.build();
}

/** 3 · A lighthouse on a rocky headland above the sea. */
function lighthousePoint() {
  const m = new TileMap(26, 26);
  const hm = new TileMap(26, 26, '0');
  for (let y = 0; y < 26; y++)
    for (let x = 0; x < 26; x++) {
      const coast = 9 + x * 0.6 + Math.sin(x / 2.3) * 1.4; // land is above (north of) this line
      const d = coast - y;
      if (d < 0) m.set(x, y, d < -3 ? 'W' : 'w');
      else if (d < 1.2) m.set(x, y, x < 8 ? 's' : 'r');
      else hm.set(x, y, String(Math.max(1, Math.min(6, Math.floor(d / 2) + 1))));
    }
  // winding cliff path up to the lighthouse
  for (const [x, y] of [
    [6, 8],
    [7, 8],
    [8, 9],
    [9, 9],
    [10, 10],
    [11, 10],
    [12, 11],
    [13, 11],
    [14, 12],
    [15, 12],
    [16, 13],
    [17, 13],
    [18, 13],
    [19, 13],
    [20, 13],
    [21, 12],
    [21, 11],
  ])
    m.set(x, y, 'd');
  m.rect(19, 7, 4, 4, 'p'); // lighthouse yard
  m.rect(2, 1, 4, 3, 'x'); // campsite pitch
  const b = new LevelBuilder('s3', 'Lighthouse Point', W, m.rows(), hm.rows(), { built: BUILT, base: 'g', chunk: [3, 7] });
  b.phase(1);
  lighthouse(b, 20, 8);
  house(b, 14, 6, { w: 3, d: 2, roof: 'roofSlate', wall: 'plasterW', name: "Keeper's cottage" });
  shed(b, 17, 9, { color: 'red', roof: 'roofSlate' });
  house(b, 7, 3, { w: 2, d: 2, roof: 'roofRed', wall: 'cream', thatch: true });
  for (const [x, y, s] of [
    [0, 0, 1.05],
    [10, 0, 0.9],
    [12, 2, 1.15],
    [24, 2, 0.85],
    [4, 5, 0.95],
  ] as const)
    pine(b, x, y, { s });
  tree(b, 17, 3, 'oak', { s: 1.0 });
  tree(b, 9, 6, 'autumn', { s: 0.85 });
  b.phase(2);
  tent(b, 2, 1, 'orange');
  tent(b, 4, 2, 'green');
  picnicTable(b, 3, 3);
  bench(b, 23, 11, 'y');
  bench(b, 12, 8, 'x');
  signpost(b, 5, 8);
  animal(b, 13, 4, 'sheep');
  animal(b, 19, 4, 'sheep', { flip: true });
  animal(b, 8, 1, 'horse');
  fence(b, 11, 3, 'x', { at: 0.1, len: 10 });
  rock(b, 23, 5, { s: 1.2 });
  rock(b, 10, 8, { s: 0.9 });
  rock(b, 16, 1, { s: 1.0 });
  flowerbed(b, 14, 8, 'flowerY');
  bush(b, 22, 4, 'leafDark', { flowers: 'flowerP' });
  bush(b, 6, 4, 'leaf2');
  dock(b, 2, 12, 2, 1);
  boat(b, 1, 14, 'row', { color: 'blue' });
  boat(b, 3, 19, 'sail', { color: 'white', axis: 'y' });
  boat(b, 8, 23, 'fishing', { color: 'red' });
  buoy(b, 1, 23, 'red');
  buoy(b, 13, 24, 'yellow');
  seagulls(b, 21, 20);
  seagulls(b, 6, 15);
  house(b, 17, 16, { w: 3, d: 2, roof: 'roofRed', wall: 'plasterW', name: 'Coastguard station', chimney: false });
  flagPole(b, 21, 17, 'blue');
  picnicTable(b, 10, 13, { color: 'woodDark' });
  bench(b, 14, 15, 'x');
  pine(b, 24, 13, { s: 1.0 });
  pine(b, 12, 16, { s: 0.8 });
  tree(b, 22, 19, 'round', { s: 0.85 });
  animal(b, 8, 11, 'cow');
  rock(b, 6, 12, { s: 0.8 });
  bush(b, 16, 19, 'leaf', { flowers: 'flowerW' });
  flagPole(b, 22, 7, 'red');
  mailbox(b, 13, 7);
  return b.build();
}

/** 4 · A fishing village on a sheltered bay, with stilt huts and drying nets. */
function fishingVillage() {
  const m = new TileMap(28, 26);
  m.blob(14, 20, 11, 7, 'w');
  m.blob(14, 23, 7, 4, 'W');
  for (let x = 0; x < 28; x++) for (let y = 0; y < 26; y++) if (m.get(x, y) === 'g' && m.get(x, y + 1) === 'w') m.set(x, y, 's');
  // cobbled lane looping through the village
  for (let x = 1; x < 27; x++) m.set(x, 8, 'k');
  m.rect(13, 0, 2, 8, 'k');
  m.rect(4, 9, 1, 3, 'k');
  m.rect(23, 9, 1, 3, 'k');
  m.rect(11, 4, 6, 3, 'k'); // market square
  m.rect(1, 1, 5, 4, 't'); // vegetable plots
  const b = new LevelBuilder('s4', 'Fishing Village', W, m.rows(), undefined, { built: BUILT, chunk: [3, 7] });
  b.phase(1);
  house(b, 2, 5, { w: 2, d: 2, roof: 'roofRed', wall: 'plasterW' });
  house(b, 6, 5, { w: 3, d: 2, roof: 'roofBlue', wall: 'plasterBlue', flowerBoxes: true });
  house(b, 9, 1, { w: 2, d: 3, roof: 'roofSlate', wall: 'stone', wallPat: 'stone', axis: 'y' });
  house(b, 17, 1, { w: 3, d: 2, roof: 'roofTeal', wall: 'plasterYellow', name: 'Tavern', awning: 'red' });
  house(b, 21, 4, { w: 2, d: 3, roof: 'roofOrange', wall: 'plasterPink', axis: 'y', door: 'x' });
  house(b, 24, 1, { w: 3, d: 2, thatch: true, wall: 'cream' });
  house(b, 17, 5, { w: 2, d: 2, roof: 'roofGreen', wall: 'plasterGreen', chimney: false });
  shed(b, 1, 10, { w: 2, color: 'woodDark', roof: 'roofRed' });
  shed(b, 25, 10, { w: 2, color: 'blue', roof: 'roofSlate' });
  stilthut(b, 7, 14, 'plaster', { roof: 'roofTeal' });
  stilthut(b, 18, 13, 'woodLight', { roof: 'roofRed' });
  stilthut(b, 22, 16, 'plasterBlue', { roof: 'roofBrown' });
  b.phase(2);
  dock(b, 12, 12, 1, 6);
  dock(b, 15, 12, 3, 1);
  stall(b, 11, 4, 'blue', { goods: 'teal' });
  stall(b, 13, 5, 'red', { goods: 'orange' });
  stall(b, 15, 4, 'green', { goods: 'teal' });
  nets(b, 5, 10);
  nets(b, 9, 11);
  nets(b, 20, 10);
  barrels(b, 3, 12);
  crate(b, 24, 12, { n: 2 });
  woodpile(b, 0, 7);
  boat(b, 10, 15, 'fishing', { color: 'red', axis: 'y' });
  boat(b, 13, 18, 'row', { color: 'yellow' });
  boat(b, 15, 14, 'row', { color: 'green', axis: 'y' });
  boat(b, 18, 19, 'fishing', { color: 'blue' });
  boat(b, 4, 17, 'sail', { color: 'white' });
  buoy(b, 9, 21, 'red');
  buoy(b, 21, 22, 'yellow');
  reeds(b, 3, 14);
  reeds(b, 25, 15);
  cropRow(b, 1, 1, 5, 'x', 'cabbage');
  cropRow(b, 1, 3, 4, 'x', 'carrot');
  animal(b, 7, 1, 'chicken');
  animal(b, 26, 6, 'pig');
  palm(b, 0, 13, { s: 0.85 });
  tree(b, 20, 7, 'apple', { s: 0.75 });
  pine(b, 27, 0);
  pine(b, 0, 0, { s: 0.85 });
  bench(b, 14, 9, 'x');
  lamp(b, 12, 7);
  lamp(b, 22, 9);
  seagulls(b, 16, 10);
  signpost(b, 1, 9);
  picnicTable(b, 26, 8, { color: 'woodDark' });
  return b.build();
}

/** 5 · A marina: finger piers full of yachts, waterfront flats and a busy promenade. */
function marina() {
  const m = new TileMap(30, 26);
  sea(m, () => 10, 9);
  m.rect(0, 9, 30, 1, 'h'); // promenade boardwalk
  m.roadX(4, 0, 29).roadX(5, 0, 29);
  sidewalks(m);
  m.rect(0, 6, 30, 3, 'p');
  m.rect(24, 0, 6, 3, 'a'); // car park
  m.rect(26, 10, 4, 16, 'r'); // breakwater (natural rock)
  const b = new LevelBuilder('s5', 'Marina', W, m.rows(), undefined, { built: BUILT, chunk: [4, 8], names: { h: 'Boardwalk' } });
  b.phase(1);
  block(b, 0, 0, { w: 3, d: 3, floors: 6, color: 'plasterW', trim: 'teal' });
  block(b, 4, 0, { w: 4, d: 3, floors: 4, color: 'teal', glass: true });
  block(b, 9, 0, { w: 3, d: 3, floors: 5, color: 'plasterYellow', trim: 'white' });
  block(b, 13, 0, { w: 4, d: 2, floors: 2, color: 'plasterPink', shopfront: true, awning: 'blue', sign: 'blue', name: 'Restaurant' });
  block(b, 18, 0, { w: 3, d: 3, floors: 7, color: 'metalDark', glass: true });
  house(b, 21, 0, { w: 2, d: 2, roof: 'roofBlue', wall: 'plasterBlue', name: 'Harbour master', chimney: false });
  house(b, 13, 6, { w: 3, d: 2, roof: 'roofTeal', wall: 'plasterW', name: 'Yacht club', awning: 'teal', chimney: false });
  crane(b, 23, 6);
  b.phase(2);
  // finger piers, all different lengths
  const piers: [number, number][] = [
    [2, 6],
    [6, 8],
    [10, 5],
    [14, 9],
    [18, 7],
    [22, 4],
  ];
  piers.forEach(([x, len]) => dock(b, x, 10, 1, len));
  dock(b, 3, 16, 3, 1);
  dock(b, 15, 19, 2, 1);
  const kinds = ['yacht', 'sail', 'yacht', 'fishing', 'sail', 'yacht', 'row', 'sail', 'yacht'] as const;
  const colors = ['white', 'blue', 'teal', 'red', 'white', 'navy', 'yellow', 'purple', 'cream'];
  [
    [3, 11],
    [0, 13],
    [7, 12],
    [4, 14],
    [11, 11],
    [8, 16],
    [15, 13],
    [12, 18],
    [19, 12],
  ].forEach(([x, y], i) => boat(b, x, y, kinds[i], { color: colors[i] === 'navy' ? 'blue' : colors[i], axis: i % 3 === 1 ? 'y' : 'x' }));
  boat(b, 20, 21, 'yacht', { color: 'green' });
  buoy(b, 24, 13, 'red');
  buoy(b, 24, 22, 'yellow');
  buoy(b, 10, 23, 'red');
  cafeTable(b, 14, 3, 'blue');
  cafeTable(b, 16, 3, 'white');
  cafeTable(b, 2, 7, 'yellow');
  cafeTable(b, 9, 7, 'red');
  kiosk(b, 19, 7, 'teal');
  stall(b, 6, 7, 'orange', { goods: 'yellow' });
  bench(b, 4, 9, 'x');
  bench(b, 17, 9, 'x');
  for (const [x, s] of [
    [1, 1],
    [8, 0.9],
    [12, 1.1],
    [21, 0.85],
  ] as const)
    palm(b, x, 6, { s });
  lamp(b, 3, 8);
  lamp(b, 11, 8);
  lamp(b, 20, 8);
  flagPole(b, 26, 8, 'blue');
  flagPole(b, 27, 7, 'red');
  barrels(b, 25, 7);
  crate(b, 28, 6, { n: 2 });
  for (const [x, c, k] of [
    [24, 'red', 'car'],
    [25, 'white', 'van'],
    [27, 'blue', 'car'],
    [28, 'yellow', 'taxi'],
  ] as const)
    parkedCar(b, x, 0, c, 'y', { kind: k });
  car(b, 6, 4, 'green');
  car(b, 17, 5, 'purple');
  seagulls(b, 27, 14);
  seagulls(b, 12, 14);
  rock(b, 27, 18, { s: 1.3 });
  rock(b, 28, 12, { s: 1.0 });
  flagPole(b, 27, 24, 'green');
  return b.build();
}

export const WORLD4: LevelEntry[] = [
  { id: 's1', name: 'Harbor', world: W, build: harbor },
  { id: 's2', name: 'Beach Resort', world: W, build: beachResort },
  { id: 's3', name: 'Lighthouse Point', world: W, build: lighthousePoint },
  { id: 's4', name: 'Fishing Village', world: W, build: fishingVillage },
  { id: 's5', name: 'Marina', world: W, build: marina },
];
