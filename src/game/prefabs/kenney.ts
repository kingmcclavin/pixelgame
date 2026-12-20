/**
 * Every object in the game, made from Kenney's 3D kits (CC0, www.kenney.nl).
 * The functions keep the names and arguments of the old hand-built prefabs,
 * so level scripts only choose where things go.
 */
import type { LevelBuilder } from '../builder';
import type { ImgItem } from '../types';
import { foot, makeKey, requested } from '../kenney/catalog';

type O = { deps?: string[] };
type Opt = O & { s?: number; ox?: number; oy?: number };
type Axis = 'x' | 'y';

const NAT = 'nature-kit';
const SUB = 'city-kit-suburban';
const COM = 'city-kit-commercial';
const ROAD = 'city-kit-roads';
const FAN = 'fantasy-town-kit';
const CAR = 'car-kit';
const TRAIN = 'train-kit';
const SEA = 'watercraft-kit';
const PIR = 'pirate-kit';
const RACE = 'racing-kit';
const FUN = 'coaster-kit';
const HOL = 'holiday-kit';
const MINI = 'mini-characters';
const PETS = 'cube-pets';

/** Sprite key, remembered so the asset build renders it. */
function K(kit: string, model: string, rot = 0, tex?: string, label?: number): string {
  const key = makeKey(kit, model, rot, tex);
  if (!requested.has(key) || label !== undefined) requested.set(key, { label: label ?? requested.get(key)?.label });
  return key;
}

interface FitOpts {
  /** fixed scale (× rendered size) instead of fitting */
  k?: number;
  /** most scale allowed when fitting */
  max?: number;
  /** extra height (tiles) */
  lift?: number;
  /** ground height to stand on (default: terrain under the centre) */
  z?: number;
  /** anchor inside the box: 0 = low side, 0.5 = centre, 1 = high side */
  ax?: number;
  ay?: number;
}

/** A model standing in the box (x, y, w, d) tiles: scaled to fit unless `k` is given. */
function fit(b: LevelBuilder, key: string, x: number, y: number, w: number, d: number, o: FitOpts = {}): ImgItem {
  const f = foot(key);
  const fw = Math.max(0.05, f.fx1 - f.fx0);
  const fd = Math.max(0.05, f.fy1 - f.fy0);
  let k = o.k ?? Math.min(w / fw, d / fd);
  if (o.max) k = Math.min(k, o.max);
  const ax = o.ax ?? 0.5;
  const ay = o.ay ?? 0.5;
  // footprint position inside the box
  const fx = x + (w - fw * k) * ax;
  const fy = y + (d - fd * k) * ay;
  const z = (o.z ?? b.height(x + w / 2, y + d / 2)) + (o.lift ?? 0);
  return {
    key,
    x: fx - f.fx0 * k,
    y: fy - f.fy0 * k,
    z: z - f.z0 * k,
    k,
    f: [fx, fy, fx + fw * k, fy + fd * k],
  };
}

function add(b: LevelBuilder, name: string, items: ImgItem[], o: O & { roof?: unknown; walk?: Parameters<LevelBuilder['addImg']>[0]['walk'] } = {}) {
  return b.addImg({ name, items, deps: o.deps, roof: o.roof === true, walk: o.walk });
}

/** One model filling a box, as a whole object. */
function one(b: LevelBuilder, name: string, key: string, x: number, y: number, w: number, d: number, o: O & FitOpts & { roof?: unknown } = {}) {
  return add(b, name, [fit(b, key, x, y, w, d, o)], o);
}

/** Next item of a list each time (so repeats differ). */
const counters = new WeakMap<LevelBuilder, Map<string, number>>();
function next<T>(b: LevelBuilder, tag: string, a: readonly T[]): T {
  let m = counters.get(b);
  if (!m) counters.set(b, (m = new Map()));
  const n = m.get(tag) ?? Math.floor(b.rand() * a.length);
  m.set(tag, n + 1);
  return a[n % a.length];
}
const turn = (b: LevelBuilder) => Math.floor(b.rand() * 4);

// ------------------------------------------------------------------ nature --
export type TreeKind = 'oak' | 'round' | 'autumn' | 'blossom' | 'apple' | 'orange' | 'lime';
const TREES: Record<TreeKind, string[]> = {
  oak: ['tree_oak', 'tree_default', 'tree_detailed'],
  round: ['tree_fat', 'tree_default', 'tree_blocks'],
  autumn: ['tree_oak_fall', 'tree_default_fall', 'tree_fat_fall', 'tree_detailed_fall'],
  blossom: ['tree_plateau', 'tree_simple', 'tree_thin'],
  apple: ['tree_detailed', 'tree_oak', 'tree_blocks'],
  orange: ['tree_blocks_fall', 'tree_plateau_fall', 'tree_simple_fall'],
  lime: ['tree_default_dark', 'tree_oak_dark', 'tree_fat_darkh'],
};

export function tree(b: LevelBuilder, x: number, y: number, kind: TreeKind = 'oak', o: Opt = {}) {
  const key = K(NAT, next(b, 'tree' + kind, TREES[kind]), turn(b));
  const s = o.s ?? 1;
  return one(b, 'Tree', key, x + (o.ox ?? 0), y + (o.oy ?? 0), 1, 1, { k: 1.1 * s, deps: o.deps });
}

const PINES = ['tree_pineDefaultA', 'tree_pineRoundA', 'tree_pineTallA', 'tree_pineDefaultB', 'tree_pineRoundC', 'tree_pineTallC', 'tree_cone', 'tree_pineRoundE', 'tree_pineTallB', 'tree_pineRoundD'];
export function pine(b: LevelBuilder, x: number, y: number, o: Opt = {}) {
  const key = K(NAT, next(b, 'pine', PINES), turn(b));
  return one(b, 'Pine tree', key, x + (o.ox ?? 0), y + (o.oy ?? 0), 1, 1, { k: 1.15 * (o.s ?? 1), deps: o.deps });
}

const PALMS = ['tree_palm', 'tree_palmTall', 'tree_palmBend', 'tree_palmShort', 'tree_palmDetailedTall', 'tree_palmDetailedShort'];
export function palm(b: LevelBuilder, x: number, y: number, o: Opt = {}) {
  const key = K(NAT, next(b, 'palm', PALMS), turn(b));
  return one(b, 'Palm tree', key, x + (o.ox ?? 0), y + (o.oy ?? 0), 1, 1, { k: 1.05 * (o.s ?? 1), deps: o.deps });
}

const BUSHES = ['plant_bushLarge', 'plant_bushDetailed', 'plant_bush', 'plant_bushLargeTriangle', 'plant_bushTriangle'];
export function bush(b: LevelBuilder, x: number, y: number, _color = 'leaf', o: Opt & { flowers?: string } = {}) {
  const items = [fit(b, K(NAT, next(b, 'bush', BUSHES), turn(b)), x, y, 1, 1, { max: 2.2 * (o.s ?? 1) })];
  if (o.flowers) items.push(fit(b, K(NAT, flowerModel(o.flowers, 0)), x + 0.55, y + 0.55, 0.4, 0.4, { k: 1.2 }));
  return add(b, o.flowers ? 'Flowering bush' : 'Bush', items, o);
}

export function hedge(b: LevelBuilder, x: number, y: number, len: number, axis: Axis, o: Opt = {}) {
  const items: ImgItem[] = [];
  for (let i = 0; i < len; i++) {
    const key = K(FAN, 'hedge-large', axis === 'x' ? 1 : 0);
    items.push(axis === 'x' ? fit(b, key, x + i, y + 0.25, 1, 0.5, { k: 0.95 }) : fit(b, key, x + 0.25, y + i, 0.5, 1, { k: 0.95 }));
  }
  return add(b, 'Hedge', items, o);
}

function flowerModel(color: string, i: number) {
  const c = /Y/.test(color) ? 'yellow' : /P/.test(color) ? 'purple' : /W/.test(color) ? 'yellow' : 'red';
  return `flower_${c}${'ABC'[i % 3]}`;
}

export function flowerbed(b: LevelBuilder, x: number, y: number, color = 'flowerR', o: Opt & { w?: number; d?: number } = {}) {
  const w = o.w ?? 1;
  const d = o.d ?? 1;
  const items: ImgItem[] = [];
  for (let i = 0; i < w * 3; i++)
    for (let j = 0; j < d * 3; j++) {
      if (b.rand() < 0.2) continue;
      items.push(fit(b, K(NAT, flowerModel(color, i + j * 2)), x + i / 3 + 0.04 + b.rand() * 0.1, y + j / 3 + 0.04 + b.rand() * 0.1, 0.2, 0.2, { k: 1.25 }));
    }
  if (!items.length) items.push(fit(b, K(NAT, flowerModel(color, 0)), x, y, 1, 1, { k: 1.4 }));
  return add(b, 'Flower bed', items, o);
}

const ROCKS = ['rock_largeA', 'rock_largeC', 'rock_largeE', 'rock_tallA', 'rock_largeB', 'rock_largeD', 'stone_largeA', 'stone_largeC', 'rock_tallC', 'stone_tallB'];
export function rock(b: LevelBuilder, x: number, y: number, o: Opt = {}) {
  return one(b, 'Rock', K(NAT, next(b, 'rock', ROCKS), turn(b)), x, y, 1, 1, { max: 1.1 * (o.s ?? 1), deps: o.deps });
}

export function fence(b: LevelBuilder, x: number, y: number, axis: Axis, o: Opt & { white?: boolean; at?: number; len?: number } = {}) {
  const len = o.len ?? 1;
  const at = o.at ?? 0.5;
  const items: ImgItem[] = [];
  const model = o.white ? 'fence_simple' : 'fence_planks';
  for (let i = 0; i < len; i++) {
    const key = K(NAT, model, axis === 'x' ? 0 : 1);
    items.push(axis === 'x' ? fit(b, key, x + i, y + at - 0.1, 1, 0.2, { k: 0.8, ay: 0.5 }) : fit(b, key, x + at - 0.1, y + i, 0.2, 1, { k: 0.8, ax: 0.5 }));
  }
  return add(b, o.white ? 'Picket fence' : 'Wooden fence', items, o);
}

export function lamp(b: LevelBuilder, x: number, y: number, o: Opt = {}) {
  const city = b.world === 'city' || b.world === 'recreation';
  const key = city ? K(ROAD, 'light-curved', next(b, 'lamp', [0, 1, 2, 3])) : K(FAN, 'lantern');
  return one(b, 'Street lamp', key, x + 0.3, y + 0.3, 0.4, 0.4, { k: city ? 0.9 : 0.75, deps: o.deps });
}

export function bench(b: LevelBuilder, x: number, y: number, axis: Axis = 'x', o: Opt = {}) {
  const key = K(FUN, 'bench', axis === 'x' ? 0 : 1);
  return one(b, 'Bench', key, x + 0.1, y + 0.1, 0.8, 0.8, { k: 0.85, deps: o.deps });
}

export function lilypads(b: LevelBuilder, x: number, y: number, o: Opt = {}) {
  const items = [0, 1, 2, 3].map((i) => fit(b, K(NAT, i % 2 ? 'lily_small' : 'lily_large', i), x + 0.1 + (i % 2) * 0.45 + b.rand() * 0.1, y + 0.1 + (i >> 1) * 0.45, 0.3, 0.3, { k: 1.2, lift: 0.02 }));
  return add(b, 'Lily pads', items, o);
}

export function reeds(b: LevelBuilder, x: number, y: number, o: O = {}) {
  const items = [0, 1, 2].map((i) => fit(b, K(NAT, i === 1 ? 'grass_leafsLarge' : 'grass_large', i), x + 0.1 + i * 0.25, y + 0.15 + ((i * 37) % 5) * 0.12, 0.35, 0.35, { k: 1.5 }));
  return add(b, 'Reeds', items, o);
}

// --------------------------------------------------------------- buildings --
const HOUSES = ['building-type-a', 'building-type-c', 'building-type-g', 'building-type-h', 'building-type-i', 'building-type-m', 'building-type-e', 'building-type-k', 'building-type-o', 'building-type-t', 'building-type-d', 'building-type-u', 'building-type-j', 'building-type-f'];
const HOUSE_TEX = [undefined, 'variation-a', 'variation-b', 'variation-c'];

export interface HouseOpts {
  w?: number;
  d?: number;
  roof?: string;
  wall?: string;
  axis?: Axis;
  door?: Axis;
  name?: string;
  deps?: string[];
  [k: string]: unknown;
}

function roofTex(roof?: string): string | undefined {
  if (!roof) return undefined;
  if (/Red|Orange|Brown/.test(roof)) return 'variation-b';
  if (/Slate|Purple/.test(roof)) return 'variation-c';
  if (/Blue|Teal/.test(roof)) return 'variation-a';
  return undefined;
}

export function house(b: LevelBuilder, x: number, y: number, o: HouseOpts = {}) {
  const w = o.w ?? 2;
  const d = o.d ?? 2;
  const model = next(b, 'house', HOUSES);
  const tex = roofTex(o.roof) ?? next(b, 'houseTex', HOUSE_TEX);
  // the long side of the model follows the long side of the plot; the door faces the viewer
  const rot = w >= d ? 0 : 1;
  const key = K(SUB, model, rot, tex, 0.45);
  return one(b, o.name ?? 'House', key, x, y, w, d, { deps: o.deps, roof: true, max: 1.25 });
}

export function barn(b: LevelBuilder, x: number, y: number, o: { w?: number; d?: number; deps?: string[] } = {}) {
  const w = o.w ?? 3;
  const d = o.d ?? 2;
  const key = K(SUB, 'building-type-m', w >= d ? 0 : 1, 'variation-b', 0.45);
  return one(b, 'Barn', key, x, y, w, d, { deps: o.deps, roof: true });
}

export function silo(b: LevelBuilder, x: number, y: number, o: { deps?: string[]; h?: number } = {}) {
  return one(b, 'Grain tower', K(PIR, 'tower-complete-small'), x, y, 1, 1, { k: 0.6 * (o.h ? Math.min(1.3, o.h / 2.5) : 1), deps: o.deps });
}

export function windmill(b: LevelBuilder, x: number, y: number, o: { deps?: string[] } = {}) {
  // a round tower with the sails on its front, near the top
  const body = fit(b, K(PIR, 'tower-complete-large'), x - 0.1, y - 0.1, 1.2, 1.2);
  const tf = foot(body.key);
  const top = body.z + (tf.z0 + tf.hz * 0.72) * body.k;
  const sailKey = K(FAN, 'windmill', 1);
  const sf = foot(sailKey);
  const k = 0.75;
  const cx = (body.f[0] + body.f[2]) / 2;
  const fy = body.f[3] + 0.02;
  const sails: ImgItem = {
    key: sailKey,
    x: cx - ((sf.fx0 + sf.fx1) / 2) * k,
    y: fy - sf.fy0 * k,
    z: top,
    k,
    f: [cx - ((sf.fx1 - sf.fx0) / 2) * k, fy, cx + ((sf.fx1 - sf.fx0) / 2) * k, fy + (sf.fy1 - sf.fy0) * k],
  };
  return add(b, 'Windmill', [body, sails], o);
}

export function well(b: LevelBuilder, x: number, y: number, o: { deps?: string[] } = {}) {
  return one(b, 'Stone well', K(FAN, 'fountain-round-detail'), x, y, 1, 1, { deps: o.deps });
}

const BLOCKS_LOW = ['building-a', 'building-b', 'building-c', 'building-d', 'building-e', 'building-f', 'building-g'];
const BLOCKS_MID = ['building-h', 'building-i', 'building-j', 'building-k', 'building-l', 'building-m', 'building-n'];
const TOWERS = ['building-skyscraper-a', 'building-skyscraper-b', 'building-skyscraper-c', 'building-skyscraper-d', 'building-skyscraper-e'];

export function block(
  b: LevelBuilder,
  x: number,
  y: number,
  o: { w?: number; d?: number; floors?: number; color?: string; glass?: boolean; shopfront?: boolean; name?: string; deps?: string[]; [k: string]: unknown } = {},
) {
  const w = o.w ?? 2;
  const d = o.d ?? 2;
  const floors = o.floors ?? 3;
  const list = o.glass || floors >= 6 ? TOWERS : floors >= 4 ? BLOCKS_MID : BLOCKS_LOW;
  const model = next(b, 'block' + list[0], list);
  const tex = o.color && /brick|Yellow|cream|orange/i.test(o.color) ? 'variation-a' : o.color && /Blue|teal|green|metal/i.test(o.color) ? 'variation-b' : undefined;
  const f = foot(K(COM, model));
  const long = f.fx1 - f.fx0 > (f.fy1 - f.fy0) * 1.05;
  const rot = (w >= d) === long ? 0 : 1;
  const key = K(COM, model, rot, tex);
  const name = o.name ?? (o.shopfront ? 'Shop' : list === TOWERS ? 'Tower block' : 'Office block');
  return one(b, name, key, x, y, w, d, { deps: o.deps, max: 1.4 });
}

const STALLS: Record<string, string> = { red: 'stall-red', green: 'stall-green', blue: 'stall', yellow: 'stall-red', orange: 'stall-red', teal: 'stall-green', purple: 'stall' };
export function stall(b: LevelBuilder, x: number, y: number, color = 'red', o: { deps?: string[]; goods?: string } = {}) {
  return one(b, 'Market stall', K(FAN, STALLS[color] ?? 'stall', next(b, 'stallRot', [0, 1])), x, y, 1, 1, { deps: o.deps, max: 1 });
}

export function gazebo(b: LevelBuilder, x: number, y: number, o: { deps?: string[]; roof?: string } = {}) {
  return one(b, 'Gazebo', K(PIR, 'structure-roof'), x, y, 2, 2, { deps: o.deps, max: 0.6 });
}

export function tower(b: LevelBuilder, x: number, y: number, o: { deps?: string[]; h?: number; color?: string; roof?: string } = {}) {
  return one(b, 'Tower', K(PIR, 'tower-complete-large'), x, y, 2, 2, { deps: o.deps, max: 0.5 });
}

// ------------------------------------------------------------------ extras --
type CropKind = 'cabbage' | 'carrot' | 'pumpkin' | 'corn' | 'wheat' | 'sunflower' | 'tomato';
const CROPS: Record<CropKind, [string, string]> = {
  cabbage: ['crops_leafsStageB', 'Cabbages'],
  carrot: ['crop_carrot', 'Carrots'],
  pumpkin: ['crop_pumpkin', 'Pumpkins'],
  corn: ['crops_cornStageD', 'Sweetcorn'],
  wheat: ['crops_wheatStageB', 'Wheat'],
  sunflower: ['crops_cornStageC', 'Tall corn'],
  tomato: ['crop_melon', 'Melons'],
};

export function cropRow(b: LevelBuilder, x: number, y: number, len: number, axis: Axis, kind: CropKind, o: O = {}) {
  const [model, name] = CROPS[kind];
  const items: ImgItem[] = [];
  for (let i = 0; i < len; i++) {
    const tx = x + (axis === 'x' ? i : 0);
    const ty = y + (axis === 'y' ? i : 0);
    items.push(fit(b, K(NAT, 'crops_dirtRow', axis === 'x' ? 0 : 1), tx, ty, 1, 1, { k: 0.8 }));
    for (const t of [0.25, 0.75]) {
      const px = axis === 'x' ? tx + t - 0.2 : tx + 0.3;
      const py = axis === 'y' ? ty + t - 0.2 : ty + 0.3;
      items.push(fit(b, K(NAT, model, (i * 2 + (t > 0.5 ? 1 : 0)) & 3), px, py, 0.4, 0.4, { k: 0.8, lift: 0.02 }));
    }
  }
  return add(b, name + ' row', items, o);
}

export function shed(b: LevelBuilder, x: number, y: number, o: O & { color?: string; roof?: string; w?: number; d?: number } = {}) {
  const w = o.w ?? 1;
  const d = o.d ?? 1;
  return one(b, 'Shed', K(SUB, 'building-type-h', w >= d ? 0 : 1, roofTex(o.roof) ?? 'variation-c', 0.45), x, y, w, d, { deps: o.deps, roof: true });
}

export function greenhouse(b: LevelBuilder, x: number, y: number, o: O & { w?: number; d?: number } = {}) {
  const w = o.w ?? 2;
  const d = o.d ?? 1;
  return one(b, 'Greenhouse', K(RACE, 'tentClosedLong', w >= d ? 0 : 1), x, y, w, d, { deps: o.deps });
}

export function church(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Watermill', K(FAN, 'watermill-wide', 1), x, y, 3, 3, { deps: o.deps, max: 1.2 });
}

export function bridge(b: LevelBuilder, x: number, y: number, len: number, axis: Axis, o: O & { stone?: boolean } = {}) {
  const items: ImgItem[] = [];
  const z = Math.max(b.height(x + 0.5, y + 0.5), b.height(x + (axis === 'x' ? len - 0.5 : 0.5), y + (axis === 'y' ? len - 0.5 : 0.5)));
  for (let i = 0; i < len; i++) {
    const end = i === 0 || i === len - 1;
    const model = o.stone ? (end ? 'bridge_stone' : 'bridge_center_stone') : end ? 'bridge_wood' : 'bridge_center_wood';
    const key = K(NAT, model, axis === 'x' ? 1 : 0);
    items.push(fit(b, key, x + (axis === 'x' ? i : 0), y + (axis === 'y' ? i : 0), 1, 1, { k: 0.8, z }));
  }
  return add(b, o.stone ? 'Stone bridge' : 'Wooden bridge', items, o);
}

export function swingSet(b: LevelBuilder, x: number, y: number, o: O & { color?: string } = {}) {
  return one(b, 'Climbing frame', K(PIR, 'structure-fence'), x, y, 2, 1, { deps: o.deps });
}

export function slide(b: LevelBuilder, x: number, y: number, o: O & { color?: string } = {}) {
  return one(b, 'Slide', K(SEA, 'ramp', 1), x, y, 2, 1, { deps: o.deps });
}

export function climbingFrame(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Play tower', K(PIR, 'structure-platform'), x, y, 1, 1, { deps: o.deps });
}

export function picnicTable(b: LevelBuilder, x: number, y: number, o: O & { color?: string } = {}) {
  return one(b, 'Picnic bench', K(HOL, 'bench', next(b, 'picnic', [0, 1])), x + 0.1, y + 0.1, 0.8, 0.8, { deps: o.deps });
}

export function mailbox(b: LevelBuilder, x: number, y: number, o: O & { color?: string } = {}) {
  return one(b, 'Street sign', K(ROAD, 'road-sign-street', next(b, 'mail', [0, 1])), x + 0.3, y + 0.3, 0.4, 0.4, { k: 0.85, deps: o.deps });
}

export function signpost(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Signpost', K(NAT, 'sign', next(b, 'sign', [0, 1])), x + 0.2, y + 0.2, 0.6, 0.6, { k: 1.4, deps: o.deps });
}

export function phoneBox(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Information booth', K(FUN, 'stall-information'), x, y, 1, 1, { deps: o.deps });
}

export function coop(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Hen house', K(NAT, 'tent_smallClosed', 1), x, y, 1, 1, { k: 1.25, deps: o.deps });
}

export function beehives(b: LevelBuilder, x: number, y: number, o: O = {}) {
  const items = [0, 1].map((i) => fit(b, K(PIR, 'barrel', i), x + 0.05 + i * 0.45, y + 0.05 + i * 0.4, 0.5, 0.5, { k: 0.75 }));
  return add(b, 'Water barrels', items, o);
}

export function woodpile(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Woodpile', K(NAT, next(b, 'wood', ['log_stackLarge', 'log_stack']), 1), x, y, 1, 1, { k: 1.25, deps: o.deps });
}

export function wheelbarrow(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Hand cart', K(FAN, 'cart', next(b, 'cart', [0, 1])), x, y, 1, 1, { k: 0.75, deps: o.deps });
}

export function tent(b: LevelBuilder, x: number, y: number, _color = 'orange', o: O = {}) {
  return one(b, 'Tent', K(NAT, next(b, 'tent', ['tent_detailedOpen', 'tent_detailedClosed', 'tent_smallOpen']), next(b, 'tentRot', [0, 1])), x, y, 1, 1, { max: 1.4, deps: o.deps });
}

const CARS: Record<string, string> = { red: 'sedan-sports', orange: 'sedan', yellow: 'suv-luxury', green: 'suv', blue: 'van', white: 'police', black: 'hatchback-sports', teal: 'hatchback-sports', purple: 'van', pink: 'sedan' };
function carModel(color: string, kind?: string): [string, string] {
  switch (kind) {
    case 'van':
      return ['van', 'Van'];
    case 'taxi':
      return ['taxi', 'Taxi'];
    case 'race':
      return [next2(color, ['race', 'race-future']), 'Race car'];
    case 'bus':
      return ['delivery', 'Delivery truck'];
    case 'cart':
      return ['kart-oobi', 'Go-kart'];
    default:
      return [CARS[color] ?? 'sedan', 'Car'];
  }
}
function next2(color: string, a: string[]) {
  return a[color.length % a.length];
}

export function car(b: LevelBuilder, x: number, y: number, color = 'red', o: O & { axis?: Axis; kind?: 'car' | 'van' | 'race' | 'bus' | 'taxi' | 'cart' } = {}) {
  const axis = o.axis ?? 'x';
  const [model, name] = carModel(color, o.kind);
  const key = K(CAR, model, axis === 'x' ? 1 : 3);
  const len = o.kind === 'bus' ? 2 : 1.6;
  return axis === 'x' ? one(b, name, key, x, y + 0.1, len, 0.8, { deps: o.deps, max: 1.2 }) : one(b, name, key, x + 0.1, y, 0.8, len, { deps: o.deps, max: 1.2 });
}

export function parkedCar(b: LevelBuilder, x: number, y: number, color: string, axis: Axis, o: O & { kind?: 'car' | 'van' | 'taxi' } = {}) {
  const [model, name] = carModel(color, o.kind);
  const key = K(CAR, model, axis === 'x' ? 1 : 0);
  return axis === 'x' ? one(b, name, key, x, y + 0.1, 1.6, 0.8, { deps: o.deps, max: 1.2 }) : one(b, name, key, x + 0.1, y, 0.8, 1.6, { deps: o.deps, max: 1.2 });
}

export function cafeTable(b: LevelBuilder, x: number, y: number, _color = 'red', o: O = {}) {
  return one(b, 'Café table', K(COM, next(b, 'parasol', ['detail-parasol-a', 'detail-parasol-b'])), x + 0.1, y + 0.1, 0.8, 0.8, { deps: o.deps, max: 1.1 });
}

export function turbine(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Mast', K(PIR, 'mast'), x, y, 1, 1, { deps: o.deps, max: 0.45 });
}

export function hayCart(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Hay cart', K(FAN, 'cart-high', next(b, 'hay', [0, 1])), x, y, 1, 1.5, { deps: o.deps, max: 1 });
}

// ------------------------------------------------------------------- props --
export function haybale(b: LevelBuilder, x: number, y: number, o: O = {}) {
  const items = [0, 1, 2].map((i) => fit(b, K(NAT, 'crops_wheatStageB', i), x + 0.05 + (i % 2) * 0.45, y + 0.1 + (i >> 1) * 0.4, 0.45, 0.45, { k: 0.85 }));
  return add(b, 'Wheat sheaves', items, o);
}

const ANIMALS: Record<string, [string, string]> = { cow: ['animal-cow', 'Cow'], sheep: ['animal-pig', 'Pig'], pig: ['animal-pig', 'Pig'], chicken: ['animal-chick', 'Chick'], horse: ['animal-dog', 'Farm dog'] };
export function animal(b: LevelBuilder, x: number, y: number, kind: 'cow' | 'sheep' | 'pig' | 'chicken' | 'horse', o: O & { flip?: boolean } = {}) {
  const [model, name] = ANIMALS[kind];
  const k = kind === 'chicken' ? 0.6 : kind === 'cow' ? 1.25 : 1;
  return one(b, name, K(PETS, model, o.flip ? 1 : 0), x, y, 1, 1, { k, deps: o.deps });
}

export function trough(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Feed crate', K(PIR, 'crate', 1), x, y, 1, 1, { k: 0.8, deps: o.deps });
}

export function scarecrow(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Farmer', K(MINI, 'character-worker'), x, y, 1, 1, { k: 1, deps: o.deps });
}

export function tractor(b: LevelBuilder, x: number, y: number, o: O & { color?: string } = {}) {
  return one(b, 'Tractor', K(CAR, 'tractor', 1), x, y, 1.6, 1, { deps: o.deps, max: 1.2 });
}

export function trafficLight(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Traffic light', K(ROAD, 'traffic-light', next(b, 'tl', [0, 1, 2, 3])), x + 0.3, y + 0.3, 0.4, 0.4, { k: 1, deps: o.deps });
}

export function hydrant(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Traffic cone', K(CAR, 'cone'), x + 0.3, y + 0.3, 0.4, 0.4, { k: 1, deps: o.deps });
}

export function busStop(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Bus shelter', K(RACE, 'tentRoof', 1), x, y, 1, 1, { deps: o.deps });
}

export function fountain(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Fountain', K(FAN, 'fountain-round-detail'), x, y, 2, 2, { deps: o.deps });
}

export function statue(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Statue', K(NAT, next(b, 'statue', ['statue_obelisk', 'statue_column', 'statue_head', 'statue_ring'])), x, y, 1, 1, { k: 1.3, deps: o.deps });
}

export function planter(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Planter', K(SUB, 'planter', next(b, 'planter', [0, 1])), x + 0.1, y + 0.1, 0.8, 0.8, { deps: o.deps, max: 1 });
}

export function kiosk(b: LevelBuilder, x: number, y: number, color = 'teal', o: O = {}) {
  const m = /pink|red|orange/.test(color) ? 'stall-food' : /purple|blue/.test(color) ? 'stall-drinks' : 'stall-information';
  return one(b, 'Kiosk', K(FUN, m), x, y, 1, 1, { deps: o.deps });
}

export function rails(b: LevelBuilder, x: number, y: number, len: number, axis: Axis, o: O = {}) {
  const items: ImgItem[] = [];
  for (let i = 0; i < len; i++) items.push(fit(b, K(TRAIN, 'track', axis === 'x' ? 1 : 0), x + (axis === 'x' ? i : 0), y + (axis === 'y' ? i : 0), 1, 1, { k: 1.82 }));
  return b.addImg({ name: 'Rail track', items, deps: o.deps, ground: true });
}

export function train(b: LevelBuilder, x: number, y: number, o: O & { cars?: number; color?: string } = {}) {
  // along x, the locomotive at the front (+x), carriages behind it
  const items: ImgItem[] = [fit(b, K(TRAIN, 'train-locomotive-a', 1), x, y, 1.6, 1, { k: 1.1, ax: 0 })];
  const cars = ['train-carriage-box', 'train-carriage-wood', 'train-carriage-coal', 'train-carriage-lumber'];
  for (let i = 0; i < (o.cars ?? 1); i++) items.push(fit(b, K(TRAIN, cars[i % cars.length], 1), x - 1.6 * (i + 1), y, 1.6, 1, { k: 1.1 }));
  return add(b, 'Train', items, o);
}

export function platform(b: LevelBuilder, x: number, y: number, len: number, o: O = {}) {
  const items: ImgItem[] = [];
  for (let i = 0; i < len; i++) items.push(fit(b, K(PIR, 'platform', i & 1), x + i - 0.01, y, 1.02, 1));
  return add(b, 'Platform', items, o);
}

export function canopy(b: LevelBuilder, x: number, y: number, len: number, o: O & { color?: string } = {}) {
  const items: ImgItem[] = [];
  for (let i = 0; i < len; i++) items.push(fit(b, K(RACE, 'tentRoof', 1), x + i, y, 1, 1, { k: 1 }));
  return add(b, 'Canopy', items, o);
}

export function clockTower(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Clock tower', K(PIR, 'tower-complete-small'), x, y, 2, 2, { deps: o.deps, max: 0.55 });
}

export function grandstand(b: LevelBuilder, x: number, y: number, len: number, o: O & { color?: string; roof?: string } = {}) {
  const items: ImgItem[] = [];
  for (let i = 0; i < len; i++) items.push(fit(b, K(RACE, 'grandStandCovered', 0), x + i, y, 1, 1.4, { k: 1 }));
  return add(b, 'Grandstand', items, o);
}

export function tireStack(b: LevelBuilder, x: number, y: number, o: O = {}) {
  const items = [0, 1, 2].map((i) => fit(b, K(CAR, 'wheel-truck', 1), x + 0.25, y + 0.3, 0.5, 0.4, { k: 1, lift: i * 0.3 }));
  return add(b, 'Tyre stack', items, o);
}

export function flagPole(b: LevelBuilder, x: number, y: number, color = 'red', o: O = {}) {
  const m = /green|teal/.test(color) ? 'flagGreen' : /white|black/.test(color) ? 'flagCheckers' : /blue|purple/.test(color) ? 'flagTankco' : 'flagRed';
  return one(b, 'Flag', K(RACE, m, next(b, 'flag', [0, 1])), x + 0.3, y + 0.3, 0.4, 0.4, { k: 1, deps: o.deps });
}

export function gantry(b: LevelBuilder, x: number, y: number, span: number, axis: Axis, o: O = {}) {
  const key = K(RACE, 'overheadLights', axis === 'x' ? 0 : 1);
  return axis === 'x' ? one(b, 'Start gantry', key, x, y, span, 1, { deps: o.deps }) : one(b, 'Start gantry', key, x, y, 1, span, { deps: o.deps });
}

export function goal(b: LevelBuilder, x: number, y: number, o: O & { facing?: Axis } = {}) {
  const key = K(RACE, 'fenceStraight', o.facing === 'x' ? 1 : 0);
  return o.facing === 'x' ? one(b, 'Goal', key, x, y, 1, 2, { deps: o.deps }) : one(b, 'Goal', key, x, y, 2, 1, { deps: o.deps });
}

export function floodlight(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Floodlight', K(RACE, 'lightPostLarge', next(b, 'flood', [0, 1])), x + 0.2, y + 0.2, 0.6, 0.6, { k: 1.4, deps: o.deps });
}

export function scoreboard(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Scoreboard', K(RACE, 'billboard'), x, y, 2, 1, { deps: o.deps });
}

export function ferrisWheel(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Loop-the-loop', K(FUN, 'coaster-steel-looping', 1), x, y, 4, 2, { deps: o.deps, max: 0.9 });
}

export function carousel(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Carousel', K(PIR, 'structure-roof', 1), x, y, 3, 3, { deps: o.deps, max: 0.75 });
}

export function coasterLoop(b: LevelBuilder, pts: [number, number, number][], o: O & { color?: string } = {}) {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  const w = Math.max(...xs) - x0 + 1;
  const d = Math.max(...ys) - y0 + 1;
  const items = [fit(b, K(FUN, 'coaster-steel-straight-hill-complete'), x0, y0, 1, d, { k: 1, ax: 0.5, ay: 0.5 }), fit(b, K(FUN, 'coaster-steel-straight-hill-complete'), x0 + w - 1, y0, 1, d, { k: 1 })];
  return [add(b, 'Roller coaster', items, o)];
}

export function coasterCar(b: LevelBuilder, x: number, y: number, _h: number, axis: Axis, o: O = {}) {
  return one(b, 'Coaster train', K(FUN, 'train-monorail', axis === 'x' ? 1 : 0), x, y, 1, 1, { deps: o.deps, k: 0.9 });
}

export function balloonCart(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Snack stall', K(FUN, 'stall-food', next(b, 'snack', [0, 1])), x, y, 1, 1, { deps: o.deps });
}

export function golfFlag(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Golf flag', K(RACE, 'flagRed'), x + 0.3, y + 0.3, 0.4, 0.4, { k: 0.9, deps: o.deps });
}

export function ramp(b: LevelBuilder, x: number, y: number, dir: '+x' | '-x' | '+y' | '-y', o: O & { h?: number; len?: number; w?: number } = {}) {
  const rot = { '+y': 0, '+x': 1, '-y': 2, '-x': 3 }[dir];
  const L = o.len ?? 1;
  const W = o.w ?? 1;
  const ax = dir[1] === 'x';
  return one(b, 'Ramp', K(RACE, 'ramp', rot), x, y, ax ? L : W, ax ? W : L, { deps: o.deps });
}

export function funbox(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Fun box', K(RACE, 'roadRampWall', 1), x, y, 2, 1, { deps: o.deps });
}

export function rail(b: LevelBuilder, x: number, y: number, axis: Axis, o: O = {}) {
  const key = K(RACE, 'rail', axis === 'x' ? 0 : 1);
  return axis === 'x' ? one(b, 'Grind rail', key, x, y + 0.3, 2, 0.4, { deps: o.deps }) : one(b, 'Grind rail', key, x + 0.3, y, 0.4, 2, { deps: o.deps });
}

export function wall(b: LevelBuilder, x: number, y: number, len: number, axis: Axis, o: O & { h?: number; name?: string; [k: string]: unknown } = {}) {
  const items: ImgItem[] = [];
  for (let i = 0; i < len; i++) {
    const key = K(FAN, i % 3 === 1 ? 'wall-detail-cross' : 'wall', axis === 'x' ? 1 : 0);
    items.push(axis === 'x' ? fit(b, key, x + i, y + 0.4, 1, 0.2, { k: 0.8 }) : fit(b, key, x + 0.4, y + i, 0.2, 1, { k: 0.8 }));
  }
  return add(b, o.name ?? 'Wall', items, o);
}

export function halfpipe(b: LevelBuilder, x: number, y: number, o: O = {}) {
  const items = [fit(b, K(RACE, 'roadRampWall', 3), x, y, 1, 2, { k: 1.3 }), fit(b, K(RACE, 'roadRampWall', 1), x + 2, y, 1, 2, { k: 1.3 })];
  return add(b, 'Half-pipe', items, o);
}

// ----------------------------------------------------------------- coastal --
export function dock(b: LevelBuilder, x: number, y: number, w: number, d: number, o: O & { z?: number } = {}) {
  const items: ImgItem[] = [];
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) items.push(fit(b, K(PIR, 'platform', (i + j) & 1), x + i - 0.01, y + j - 0.01, 1.02, 1.02, { z: o.z ?? 0 }));
  return b.addImg({ name: 'Jetty', items, deps: o.deps, ground: true });
}

const BOATS: Record<string, string[]> = {
  row: ['boat-row-small', 'boat-row-large'],
  fishing: ['boat-fishing-small', 'boat-tug-a', 'boat-tow-a', 'boat-tug-b'],
  sail: ['boat-sail-a', 'boat-sail-b'],
  yacht: ['boat-speed-a', 'boat-speed-c', 'boat-speed-e', 'boat-speed-g', 'boat-speed-b', 'boat-speed-h', 'boat-speed-j'],
};
export function boat(b: LevelBuilder, x: number, y: number, kind: 'row' | 'fishing' | 'sail' | 'yacht', o: O & { color?: string; axis?: Axis } = {}) {
  const axis = o.axis ?? 'x';
  const key = K(SEA, next(b, 'boat' + kind, BOATS[kind]), axis === 'x' ? 1 : 0);
  const name = { row: 'Rowing boat', fishing: 'Fishing boat', sail: 'Sailing boat', yacht: 'Speedboat' }[kind];
  const lift = kind === 'row' ? -0.05 : -0.1;
  return axis === 'x' ? one(b, name, key, x, y, 2, 1, { deps: o.deps, lift, max: 1.1 }) : one(b, name, key, x, y, 1, 2, { deps: o.deps, lift, max: 1.1 });
}

export function lighthouse(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Lighthouse', K(PIR, 'tower-complete-large'), x, y, 2, 2, { deps: o.deps, max: 0.55 });
}

export function crate(b: LevelBuilder, x: number, y: number, o: O & { n?: number } = {}) {
  const n = o.n ?? 2;
  const items: ImgItem[] = [];
  for (let i = 0; i < n; i++) items.push(fit(b, K(PIR, i % 2 ? 'crate-bottles' : 'crate', i & 1), x + 0.05 + (i % 2) * 0.45, y + 0.1 + ((i >> 1) % 2) * 0.4, 0.5, 0.5, { k: 0.65 }));
  return add(b, 'Crates', items, o);
}

export function barrels(b: LevelBuilder, x: number, y: number, o: O = {}) {
  const items = [0, 1, 2].map((i) => fit(b, K(PIR, 'barrel', i), x + 0.05 + (i % 2) * 0.45, y + 0.05 + (i >> 1) * 0.45, 0.5, 0.5, { k: 0.6 }));
  return add(b, 'Barrels', items, o);
}

export function buoy(b: LevelBuilder, x: number, y: number, _color = 'red', o: O = {}) {
  return one(b, 'Buoy', K(SEA, next(b, 'buoy', ['buoy', 'buoy-flag'])), x, y, 1, 1, { k: 0.9, deps: o.deps, lift: -0.1 });
}

export function umbrella(b: LevelBuilder, x: number, y: number, _color = 'red', o: O = {}) {
  return one(b, 'Beach umbrella', K(COM, 'detail-parasol-b'), x, y, 1, 1, { max: 1.2, deps: o.deps });
}

export function lounger(b: LevelBuilder, x: number, y: number, _color = 'blue', o: O = {}) {
  return one(b, 'Sun lounger', K(NAT, 'bed', next(b, 'bed', [0, 1])), x, y, 1, 1, { k: 1.2, deps: o.deps });
}

export function towel(b: LevelBuilder, x: number, y: number, _color = 'pink', o: O = {}) {
  return one(b, 'Beach towel', K(NAT, 'bed_floor', 1), x, y, 1, 1, { k: 1.3, deps: o.deps });
}

export function beachHut(b: LevelBuilder, x: number, y: number, _color = 'blue', o: O = {}) {
  return one(b, 'Beach hut', K(RACE, 'tentClosed'), x, y, 1, 1, { deps: o.deps });
}

export function lifeguard(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Lifeguard tower', K(RACE, 'bannerTowerRed'), x, y, 1, 1, { k: 1.4, deps: o.deps });
}

export function sandcastle(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Sandcastle', K(PIR, 'castle-gate'), x, y, 1, 1, { max: 0.22, deps: o.deps });
}

export function surfboards(b: LevelBuilder, x: number, y: number, o: O = {}) {
  const items = [0, 1, 2].map((i) => fit(b, K(PIR, 'tool-paddle', 0), x + 0.15 + i * 0.25, y + 0.3, 0.25, 0.3, { k: 0.8 }));
  return add(b, 'Paddles', items, o);
}

export function nets(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Net mast', K(PIR, 'mast-ropes', next(b, 'nets', [0, 1])), x, y, 2, 1, { max: 0.35, deps: o.deps });
}

export function crane(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Cargo mast', K(PIR, 'mast-ropes'), x, y, 2, 2, { max: 0.5, deps: o.deps });
}

const CONTAINERS: Record<string, string> = { red: 'cargo-container-a', orange: 'cargo-container-a', blue: 'cargo-container-b', teal: 'cargo-container-b', green: 'cargo-container-c', yellow: 'cargo-container-c' };
export function container(b: LevelBuilder, x: number, y: number, color = 'blue', o: O & { stack?: string } = {}) {
  const items = [fit(b, K(SEA, CONTAINERS[color] ?? 'cargo-container-b', 1), x, y, 2, 1, { max: 1.2 })];
  if (o.stack) items.push(fit(b, K(SEA, CONTAINERS[o.stack] ?? 'cargo-container-a', 1), x, y, 2, 1, { max: 1.2, lift: items[0].k * 1.1 * 0.5 }));
  return add(b, 'Shipping container', items, o);
}

export function stilthut(b: LevelBuilder, x: number, y: number, _color = 'plaster', o: O & { roof?: string } = {}) {
  return one(b, 'Stilt hut', K(PIR, 'structure-roof', next(b, 'stilt', [0, 1])), x, y, 2, 2, { max: 0.6, deps: o.deps });
}

export function seagulls(b: LevelBuilder, x: number, y: number, o: O = {}) {
  return one(b, 'Parrot', K(PETS, 'animal-parrot', next(b, 'gull', [0, 1, 2, 3])), x, y, 1, 1, { k: 0.8, deps: o.deps });
}

// ------------------------------------------------------------------ people --
const FOLK = ['character-female-a', 'character-male-a', 'character-female-b', 'character-male-b', 'character-female-c', 'character-male-c', 'character-female-d', 'character-male-d', 'character-female-e', 'character-male-e', 'character-female-f', 'character-male-f', 'character-male-g'];

/** A person who strolls up and down their bit of path once built. */
export function person(b: LevelBuilder, x: number, y: number, n: number, walk: { axis: Axis; a: number; b: number }) {
  const model = FOLK[(n * 5 + Math.floor(b.rand() * FOLK.length)) % FOLK.length];
  // facing the way they walk: +y as made, a quarter turn faces +x
  const key = K(MINI, model, walk.axis === 'x' ? 1 : 0);
  const item = fit(b, key, x + 0.2, y + 0.2, 0.6, 0.6, { k: 1 });
  return add(b, 'Person', [item], { walk });
}
