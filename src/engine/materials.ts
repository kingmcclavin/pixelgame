import { makeRamp, type RGB } from './color';
import { hash2, vnoise } from './noise';
import type { Mat } from './model';

/** Named base colors. Every ramp is generated with hue-shifted shading. */
const BASES: Record<string, string | [string, number]> = {
  grass: '#69c04a',
  grass2: '#58b04b',
  meadow: '#7ccc55',
  lawn: '#5fbf57',
  lawn2: '#52ad4d',
  leaf: '#4fae4c',
  leaf2: '#7cc84e',
  leafDark: '#2f8a4d',
  pine: '#2f8f5b',
  autumn: '#e8963a',
  autumn2: '#d9612f',
  blossom: '#f5a8c8',
  bark: ['#8a5a3b', 1.1],
  wood: '#c48a52',
  woodDark: '#8d5b36',
  woodLight: '#ddb07a',
  dirt: '#b8834f',
  plot: '#c99a63',
  soil: '#7d5132',
  tilled: '#8f5d37',
  sand: '#efd595',
  sandDark: '#d9b874',
  water: '#3ea6e0',
  deep: '#2a7dc6',
  foam: '#e9f7ff',
  stone: '#a9adbd',
  stoneDark: '#7c8195',
  cobble: '#bdb3a2',
  pavers: '#d6c9ae',
  asphalt: ['#585e6e', 0.9],
  concrete: '#cdcac2',
  track: '#c9553f',
  brick: '#c4553f',
  brickDark: '#94402f',
  plaster: '#f2e2bf',
  plasterW: '#f5f1e8',
  plasterPink: '#f2bfb3',
  plasterBlue: '#b9d6ee',
  plasterGreen: '#c4e2b4',
  plasterYellow: '#f5dc8a',
  roofRed: '#d8483a',
  roofBlue: '#4b72c8',
  roofTeal: '#36a39a',
  roofBrown: '#9a5b3a',
  roofSlate: '#5d6680',
  roofGreen: '#4c9a52',
  roofOrange: '#e9783a',
  roofPurple: '#8a63c9',
  thatch: '#d9b45a',
  glass: '#8fd6f5',
  glassDark: '#4f8fc0',
  metal: '#a3adbb',
  metalDark: '#6b7486',
  gold: '#f2c14e',
  red: '#e24b4b',
  white: ['#f3f3f0', 0.8],
  black: '#3b3d4c',
  yellow: '#f6d043',
  orange: '#f28a3c',
  pink: '#f28bb8',
  purple: '#8d6bd8',
  blue: '#4a8ee8',
  teal: '#35b3a6',
  green: '#4cb46a',
  cream: '#f6e9c9',
  hay: '#e8c45e',
  wool: ['#f1eee6', 0.8],
  cow: '#f4f1ea',
  pig: '#f3a9b0',
  pumpkin: '#ef8a2e',
  corn: '#f2cf4a',
  cabbage: '#9ed36a',
  carrotTop: '#5fb85a',
  flowerR: '#ef5b6e',
  flowerY: '#f8d64e',
  flowerP: '#b68af0',
  flowerW: '#fbf6ee',
  skin: '#f0c19a',
  skin2: '#dca47a',
  skin3: '#b27a52',
  skin4: '#7a4e34',
  hairBlack: '#2b2228',
  hairBrown: '#6b4128',
  hairBlond: '#e6c25e',
  hairRed: '#c0562e',
  hairGrey: '#b9b4b0',
  denim: '#3f5f9a',
  shirt: '#4a8ee8',
  lamp: '#fff1a8',
  canvas: '#f4ecd8',
  rope: '#c9a46a',
  rubber: '#3e4150',
  lime: '#b6dd4a',
  sky: '#9fd8f5',
  rock: '#9b9a9f',
  cliff: '#a68a68',
  soilSide: ['#8c5f3d', 1.1],
  soilDeep: '#6a4a36',
  waterSide: '#2e86c8',
};

export const RAMPS: RGB[][] = [];
export const RAMP_INDEX: Record<string, number> = {};

for (const [name, v] of Object.entries(BASES)) {
  const [hex, c] = typeof v === 'string' ? [v, 1] : v;
  RAMP_INDEX[name] = RAMPS.length;
  RAMPS.push(makeRamp(hex, c));
}

export function rampOf(name: string): number {
  const i = RAMP_INDEX[name];
  if (i === undefined) throw new Error('Unknown ramp ' + name);
  return i;
}

/** Shading context handed to patterns. Mutated in place for speed. */
export interface ShadeCtx {
  ramp: number;
  lvl: number;
  u: number; // face-space px
  v: number;
  vt: number; // side faces: px measured down from the top edge (≤ 0)
  s: number; // normalized quad coordinates (0..1)
  r: number;
  gx: number; // world px coordinates
  gy: number;
  gz: number;
  sx: number; // screen px (absolute when model.world)
  sy: number;
  nz: number; // normal z component
  face: number; // 0 top, 1 +x, 2 +y, 3 curved, 4 quad
  frame: number;
}

export type Pattern = (c: ShadeCtx, m: Mat) => boolean;

const fl = Math.floor;

export const PATTERNS: Record<string, Pattern> = {
  // Grass: soft cloud variation, scattered blades and tiny flowers.
  grass(c, m) {
    const n = vnoise(c.sx / 9, c.sy / 6, 3);
    if (n > 0.68) c.lvl += 1;
    else if (n < 0.28) c.lvl -= 1;
    const h = hash2(c.sx, c.sy, 7);
    if (h < 0.05) c.lvl += 1;
    else if (h > 0.955) c.lvl -= 1;
    if (m.a && hash2(fl(c.sx / 2), fl(c.sy), 11) < m.a) {
      const fh = hash2(fl(c.sx / 2), fl(c.sy), 12);
      c.ramp = rampOf(fh < 0.33 ? 'flowerY' : fh < 0.66 ? 'flowerW' : 'flowerR');
      c.lvl = 4;
    }
    return true;
  },
  speckle(c, m) {
    const h = hash2(c.sx, c.sy, 5);
    const amt = m.a ?? 0.08;
    if (h < amt) c.lvl += 1;
    else if (h > 1 - amt) c.lvl -= 1;
    if (m.b) {
      const n = vnoise(c.sx / 7, c.sy / 5, 9);
      if (n > 0.72) c.lvl += 1;
      else if (n < 0.25) c.lvl -= 1;
    }
    return true;
  },
  pebbles(c) {
    const h = hash2(fl(c.sx / 2), c.sy, 15);
    if (h < 0.06) c.lvl -= 1;
    else if (h > 0.94) c.lvl += 1;
    if (hash2(c.sx, c.sy, 3) > 0.985) {
      c.ramp = rampOf('stone');
      c.lvl = 4;
    }
    return true;
  },
  water(c) {
    const w = Math.sin((c.gx + c.gy) * 0.35 + c.frame * 1.6 + vnoise(c.gx / 12, c.gy / 12) * 4);
    const n = vnoise(c.sx / 14 + c.frame * 0.3, c.sy / 7, 21);
    if (w > 0.93 && n > 0.45) {
      c.lvl = 5;
    } else if (n < 0.3) c.lvl -= 1;
    if (hash2(c.sx, c.sy, c.frame + 40) > 0.996) c.lvl = 5;
    return true;
  },
  brick(c, m) {
    const row = fl(c.v / 3);
    const off = row % 2 ? 4 : 0;
    const col = fl((c.u + off) / 8);
    if (c.v % 3 < 1 || (c.u + off) % 8 < 1) {
      c.lvl -= 1;
    } else if (hash2(col, row, 2) < 0.2) c.lvl -= 1;
    else if (hash2(col, row, 4) > 0.85) c.lvl += 1;
    void m;
    return true;
  },
  stoneblocks(c) {
    const row = fl(c.v / 4);
    const off = (row % 3) * 3;
    const col = fl((c.u + off) / 7);
    if (c.v % 4 < 1 || (c.u + off) % 7 < 1) c.lvl -= 1;
    else if (hash2(col, row, 9) < 0.3) c.lvl -= 1;
    else if (hash2(col, row, 8) > 0.8) c.lvl += 1;
    return true;
  },
  planks(c, m) {
    const along = m.a === 1 ? c.v : c.u;
    const across = m.a === 1 ? c.u : c.v;
    const w = m.b ?? 3;
    const row = fl(across / w);
    if (across % w < 1) c.lvl -= 1;
    else if (fl((along + row * 7) / 12) % 3 === 0 && fl(along + row * 7) % 12 === 0) c.lvl -= 1;
    else if (hash2(row, 3, 1) < 0.3) c.lvl += 0;
    else if (hash2(fl(along / 4), row, 4) < 0.15) c.lvl -= 1;
    return true;
  },
  shingles(c, m) {
    // rows run along s; v measured along the slope
    const rh = m.a ?? 3;
    const row = fl(c.v / rh);
    const off = row % 2 ? 3 : 0;
    if (c.v % rh < 1) c.lvl -= 1;
    else if ((c.u + off) % 6 < 1) c.lvl -= 1;
    else if (hash2(fl((c.u + off) / 6), row, 6) < 0.15) c.lvl += 1;
    return true;
  },
  thatch(c) {
    const row = fl(c.v / 4);
    if (c.v % 4 < 1) c.lvl -= 1;
    const h = hash2(c.sx, row, 2);
    if (h < 0.25) c.lvl -= 1;
    else if (h > 0.8) c.lvl += 1;
    return true;
  },
  stripes(c, m) {
    const w = m.a ?? 4;
    if (fl(c.u / w) % 2 === 1) c.ramp = rampOf(m.r2 ?? 'white');
    return true;
  },
  vstripes(c, m) {
    const w = m.a ?? 4;
    if (fl(c.v / w) % 2 === 1) c.ramp = rampOf(m.r2 ?? 'white');
    return true;
  },
  bands(c, m) {
    // world-space mown lawn bands
    const w = m.a ?? 16;
    const t = m.b === 1 ? c.gy : c.gx;
    if (fl(t / w) % 2 === 1) c.lvl += 1;
    PATTERNS.speckle(c, { r: '', a: 0.04 });
    return true;
  },
  bark(c) {
    const h = hash2(fl(c.u / 2), fl(c.v / 5), 3);
    if (h < 0.3) c.lvl -= 1;
    else if (h > 0.85) c.lvl += 1;
    return true;
  },
  leaves(c) {
    const n = vnoise(c.sx / 3.2, c.sy / 2.6, 17);
    if (n > 0.7) c.lvl += 1;
    else if (n < 0.3) c.lvl -= 1;
    const h = hash2(c.sx, c.sy, 19);
    if (h > 0.93) c.lvl -= 1;
    return true;
  },
  fruit(c, m) {
    PATTERNS.leaves(c, m);
    if (hash2(fl(c.sx / 2), fl(c.sy / 2), m.b ?? 5) < (m.a ?? 0.08)) {
      c.ramp = rampOf(m.r2 ?? 'red');
      c.lvl = Math.max(3, c.lvl);
    }
    return true;
  },
  glass(c) {
    c.lvl = 3;
    const d = (c.u - c.v * 0.9) % 9;
    if (d > 0 && d < 2) c.lvl = 5;
    else if (c.v < 2) c.lvl = 2;
    return true;
  },
  window(c, m) {
    // framed window filling a quad (u/v px measured on face)
    const W = m.a ?? 6;
    const H = m.b ?? 7;
    const fu = c.u;
    const fv = c.v;
    const frame = fu < 1 || fu >= W - 1 || fv < 1 || fv >= H - 1 || Math.abs(fu - W / 2) < 0.5 || Math.abs(fv - H / 2) < 0.5;
    if (frame) {
      c.ramp = rampOf(m.r2 ?? 'white');
      return true;
    }
    c.ramp = rampOf('glass');
    const g = (fu + (H - fv)) % 7;
    c.lvl = g < 1.5 ? 5 : fv > H - 3 ? 2 : 3;
    return true;
  },
  door(c, m) {
    const W = m.a ?? 6;
    const H = m.b ?? 10;
    if (c.u < 1 || c.u >= W - 1 || c.v >= H - 1) {
      c.ramp = rampOf(m.r2 ?? 'white');
      return true;
    }
    if (fl(c.u) === W - 2 && fl(c.v) === fl(H / 2)) {
      c.ramp = rampOf('gold');
      c.lvl = 5;
      return true;
    }
    if (Math.abs(c.u - W / 2) < 0.5) c.lvl -= 1;
    else if (c.v % 4 < 1) c.lvl -= 1;
    return true;
  },
  checker(c, m) {
    const w = m.a ?? 2;
    if ((fl(c.u / w) + fl(c.v / w)) % 2) c.ramp = rampOf(m.r2 ?? 'black');
    return true;
  },
  wcheck(c, m) {
    const w = m.a ?? 4;
    if ((fl(c.gx / w) + fl(c.gy / w)) % 2) c.ramp = rampOf(m.r2 ?? 'black');
    return true;
  },
  furrows(c, m) {
    const t = m.a === 1 ? c.gy : c.gx;
    const ph = ((t % 6) + 6) % 6;
    if (ph < 2) c.lvl -= 1;
    else if (ph >= 4) c.lvl += 1;
    PATTERNS.speckle(c, { r: '', a: 0.05 });
    return true;
  },
  cobble(c) {
    const row = fl(c.gy / 4);
    const off = row % 2 ? 2 : 0;
    const col = fl((c.gx + off) / 4);
    const edge = c.gy % 4 < 1 || (c.gx + off) % 4 < 1;
    if (edge) c.lvl -= 1;
    else {
      const h = hash2(col, row, 31);
      if (h < 0.3) c.lvl -= 1;
      else if (h > 0.75) c.lvl += 1;
    }
    return true;
  },
  pavers(c) {
    const edge = ((c.gx % 8) + 8) % 8 < 1 || ((c.gy % 8) + 8) % 8 < 1;
    if (edge) c.lvl -= 1;
    else if (hash2(fl(c.gx / 8), fl(c.gy / 8), 33) < 0.25) c.lvl += 1;
    return true;
  },
  /** Road top with lane markings: a=axis (0 → along x, 1 → along y). */
  road(c, m) {
    PATTERNS.speckle(c, { r: '', a: 0.06 });
    const across = m.a === 1 ? c.gx : c.gy;
    const along = m.a === 1 ? c.gy : c.gx;
    const ac = ((across % 16) + 16) % 16;
    if ((ac >= 1 && ac < 2) || (ac >= 14 && ac < 15)) {
      c.ramp = rampOf('white');
      c.lvl = 3;
    } else if (ac >= 7.5 && ac < 8.5 && ((along % 8) + 8) % 8 < 4) {
      c.ramp = rampOf(m.r2 ?? 'yellow');
      c.lvl = 4;
    }
    return true;
  },
  /** Race track: curbs on edges, alternating red/white. */
  track(c, m) {
    PATTERNS.speckle(c, { r: '', a: 0.06 });
    const across = m.a === 1 ? c.gx : c.gy;
    const along = m.a === 1 ? c.gy : c.gx;
    const ac = ((across % 16) + 16) % 16;
    if (m.b && (ac < 2 || ac >= 14)) {
      c.ramp = rampOf(fl(along / 4) % 2 ? 'white' : 'red');
      c.lvl = 3;
    }
    return true;
  },
  crosswalk(c, m) {
    PATTERNS.speckle(c, { r: '', a: 0.06 });
    const t = m.a === 1 ? c.gy : c.gx;
    if (((t % 4) + 4) % 4 < 2) {
      c.ramp = rampOf('white');
      c.lvl = 3;
    }
    return true;
  },
  fieldlines(c, m) {
    PATTERNS.bands(c, { r: '', a: 16, b: m.b });
    const t = m.b === 1 ? c.gx : c.gy;
    const lw = ((t % (m.a ?? 64)) + (m.a ?? 64)) % (m.a ?? 64);
    if (lw < 1) {
      c.ramp = rampOf('white');
      c.lvl = 4;
    }
    return true;
  },
  soilside(c) {
    // diorama cross-section strata
    const n = hash2(c.sx, fl(c.sy / 2), 4);
    if (c.vt > -2.5) {
      return true; // top lip keeps the surface ramp
    }
    c.ramp = rampOf(c.vt < -9 ? 'soilDeep' : 'soilSide');
    c.lvl = c.face === 1 ? 2 : 3;
    if (n < 0.12) c.lvl -= 1;
    else if (n > 0.93) {
      c.ramp = rampOf('stone');
      c.lvl = c.face === 1 ? 2 : 3;
    }
    if (c.vt > -4 && c.vt <= -2.5) c.lvl -= 1;
    return true;
  },
  waterside(c) {
    c.ramp = rampOf(c.vt < -9 ? 'soilDeep' : 'waterSide');
    c.lvl = c.face === 1 ? 2 : 3;
    if (c.vt < -9) return true;
    const w = Math.sin(c.u * 0.5 + c.v * 0.3);
    if (w > 0.9) c.lvl += 1;
    return true;
  },
  dots(c, m) {
    if (hash2(fl(c.sx / 2), fl(c.sy / 2), m.b ?? 1) < (m.a ?? 0.2)) {
      c.ramp = rampOf(m.r2 ?? 'white');
      c.lvl = 4;
    }
    return true;
  },
  lattice(c, m) {
    // hole pattern for fences / railings; a = spacing
    const sp = m.a ?? 4;
    const rail = c.v % 100 >= (m.b ?? 6) - 1.5 || c.v < 1.5;
    const post = c.u % sp < 1;
    return rail || post;
  },
  barndoor(c, m) {
    const W = m.a ?? 12;
    const Hh = m.b ?? 14;
    const tr = c.u < 1.5 || c.u >= W - 1.5 || c.v < 1.5 || c.v >= Hh - 1.5;
    const diag1 = Math.abs(c.u / W - c.v / Hh) * W < 1.2;
    const diag2 = Math.abs(c.u / W - (1 - c.v / Hh)) * W < 1.2;
    const mid = Math.abs(c.u - W / 2) < 0.6;
    if (tr || diag1 || diag2 || mid) {
      c.ramp = rampOf('white');
      return true;
    }
    if (fl(c.u) % 3 === 0) c.lvl -= 1;
    return true;
  },
  /** Repeating windows on a building facade (per box/floor). */
  facade(c, m) {
    const sp = m.a ?? 8;
    const fh = m.b ?? 12;
    PATTERNS.speckle(c, { r: '', a: 0.03 });
    if (c.face === 0) return true;
    const lu = ((c.u % sp) + sp) % sp;
    const lv = c.v % fh;
    if (lu >= 2 && lu < sp - 1 && lv >= 3 && lv < fh - 3) {
      const inner = lu >= 3 && lu < sp - 2 && lv >= 4 && lv < fh - 4;
      if (!inner) {
        c.ramp = rampOf(m.r2 ?? 'white');
        return true;
      }
      c.ramp = rampOf('glass');
      const lit = hash2(fl(c.u / sp), fl(c.v / fh), 3) > 0.8;
      if (lit) c.ramp = rampOf('lamp');
      c.lvl = (lu + (fh - lv)) % 5 < 1 ? 5 : c.face === 1 ? 2 : 3;
    } else if (lv < 1) c.lvl -= 1;
    return true;
  },
  /** Office glass curtain wall. */
  curtain(c, m) {
    if (c.face === 0) {
      PATTERNS.speckle(c, { r: '', a: 0.04 });
      return true;
    }
    const sp = m.a ?? 6;
    const lu = ((c.u % sp) + sp) % sp;
    if (lu < 1 || c.v % 8 < 1) {
      c.ramp = rampOf(m.r2 ?? 'metal');
      return true;
    }
    c.ramp = rampOf('glassDark');
    const g = (c.u * 0.5 + c.v + 200) % 24;
    c.lvl = g < 3 ? 5 : g < 6 ? 4 : c.face === 1 ? 2 : 3;
    return true;
  },
  sail(c) {
    const ribs = fl(c.v) % 6 === 0;
    if (ribs) c.lvl -= 1;
    return c.u % 5 < 1 || c.u % 100 > 0;
  },
  rails(c, m) {
    // gravel bed with sleepers and two steel rails; a = axis
    const across = m.a === 1 ? c.gx : c.gy;
    const along = m.a === 1 ? c.gy : c.gx;
    const ac = ((across % 16) + 16) % 16;
    const al = ((along % 4) + 4) % 4;
    PATTERNS.speckle(c, { r: '', a: 0.2 });
    if (ac >= 3 && ac < 13 && al < 2) {
      c.ramp = rampOf('woodDark');
      c.lvl = 3;
    }
    if ((ac >= 4.5 && ac < 6) || (ac >= 10 && ac < 11.5)) {
      c.ramp = rampOf('metal');
      c.lvl = 4;
    }
    return true;
  },
  sign(c, m) {
    if (c.u < 1 || c.v < 1 || c.u > (m.a ?? 12) - 1 || c.v > (m.b ?? 5) - 1) {
      c.ramp = rampOf(m.r2 ?? 'white');
      return true;
    }
    if (fl(c.v) === fl((m.b ?? 5) / 2) && hash2(fl(c.u / 2), 1, 2) > 0.35) {
      c.ramp = rampOf('white');
      c.lvl = 4;
    }
    return true;
  },
  graffiti(c) {
    const n = vnoise(c.u / 6, c.v / 4, 5);
    const n2 = vnoise(c.u / 3, c.v / 3, 8);
    if (n > 0.62) c.ramp = rampOf(n2 > 0.5 ? 'pink' : 'teal');
    else if (n < 0.3) c.ramp = rampOf(n2 > 0.5 ? 'yellow' : 'purple');
    if (Math.abs(n - 0.62) < 0.03 || Math.abs(n - 0.3) < 0.03) {
      c.ramp = rampOf('black');
      c.lvl = 3;
    }
    return true;
  },
  shutter(c) {
    if (fl(c.v) % 2 === 0) c.lvl -= 1;
    return true;
  },
  blobs(c, m) {
    const n = vnoise(c.sx / 3, c.sy / 2.5, m.b ?? 13);
    if (n > (m.a ?? 0.62)) {
      c.ramp = rampOf(m.r2 ?? 'black');
    }
    return true;
  },
  seats(c, m) {
    // stadium stand rows: coloured seats on horizontal faces
    if (c.face === 0) {
      if (hash2(fl(c.sx / 2), fl(c.sy), m.b ?? 2) > 0.45) {
        c.ramp = rampOf(hash2(fl(c.sx / 2), fl(c.sy), 9) > 0.5 ? (m.r2 ?? 'red') : 'white');
        c.lvl = 4;
      }
      return true;
    }
    c.lvl -= 1;
    return true;
  },
  clock(c) {
    const du = c.s - 0.5;
    const dv = c.r - 0.5;
    const d = Math.hypot(du, dv);
    if (d > 0.42) {
      c.ramp = rampOf('black');
      c.lvl = 2;
    } else if ((Math.abs(du) < 0.06 && dv > 0 && dv < 0.32) || (Math.abs(dv) < 0.06 && du > 0 && du < 0.22)) {
      c.ramp = rampOf('black');
      c.lvl = 1;
    } else {
      c.ramp = rampOf('white');
      c.lvl = 5;
    }
    return true;
  },
  wheel(c) {
    const d = Math.hypot(c.s - 0.5, c.r - 0.5);
    if (d < 0.18) {
      c.ramp = rampOf('metal');
      c.lvl = 4;
    } else if (d > 0.4) c.lvl -= 1;
    return true;
  },
  hull(c, m) {
    if (c.vt > -1.6 && c.face !== 0) {
      c.ramp = rampOf(m.r2 ?? 'white');
    } else if (m.b && c.v < m.b) c.ramp = rampOf('red');
    return true;
  },
  /** Football pitch markings (world coords; pitch spans x 2..12, y 3..9 tiles). */
  pitch(c) {
    PATTERNS.bands(c, { r: '', a: 16 });
    const x = c.gx / 16;
    const y = c.gy / 16;
    const lw = 1 / 16;
    const on = (v: number, t: number) => Math.abs(v - t) < lw * 0.75;
    let line = false;
    if ((on(x, 2.15) || on(x, 11.85)) && y > 3.15 && y < 8.85) line = true;
    if ((on(y, 3.15) || on(y, 8.85)) && x > 2.15 && x < 11.85) line = true;
    if (on(x, 7) && y > 3.15 && y < 8.85) line = true;
    if (Math.abs(Math.hypot((x - 7) * 1, (y - 6) * 1) - 1) < lw * 0.9) line = true;
    for (const gx of [2.15, 11.85]) {
      const dir = gx < 7 ? 1 : -1;
      const bx = gx + dir * 1.2;
      if (on(x, bx) && y > 4.5 && y < 7.5) line = true;
      if ((on(y, 4.5) || on(y, 7.5)) && (x - gx) * dir > 0 && (x - bx) * dir < 0) line = true;
    }
    if (line) {
      c.ramp = rampOf('white');
      c.lvl = 4;
    }
    return true;
  },
  glow(c) {
    c.lvl = 5;
    return true;
  },
  solid() {
    return true;
  },
};

export function applyMat(c: ShadeCtx, m: Mat): boolean {
  c.ramp = rampOf(m.r);
  if (m.k) c.lvl += m.k;
  if (m.p) {
    const p = PATTERNS[m.p];
    if (!p) throw new Error('Unknown pattern ' + m.p);
    if (!p(c, m)) return false;
  }
  if (c.lvl < 0) c.lvl = 0;
  if (c.lvl > 5) c.lvl = 5;
  return true;
}
