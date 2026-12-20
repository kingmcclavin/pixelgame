import type { Model, Prim } from '../engine/model';
import { box, M, PX } from '../engine/shapes';
import { rng } from '../engine/noise';
import type { GroupDef, ImgItem, LevelDef, PieceDef } from './types';
import { primFootprint } from './footprint';
import { makeChunks } from './chunks';
import { groundOffset, tileMat } from './terrain';
import { recolor, scalePrim, SCALES } from './variety';
import { person } from './prefabs/kenney';

export interface LevelOpts {
  /** Per-level names for surface families (e.g. lawn → 'Fairway'). */
  names?: Record<string, string>;
  /**
   * Map characters that are built by the player (paving, fields, plots…).
   * They become ground pieces, and the land underneath starts as `base`.
   */
  built?: string;
  /** Natural ground shown where built surfaces have not been placed yet. */
  base?: string;
  /** Size range (tiles) of the ground pieces cut from built surfaces. */
  chunk?: [number, number];
}

/** Set to true to make the player lay fields, paths and roads as pieces again. */
const BUILD_GROUND = false;

const DEFAULT_BUILT = 'pcakftFxd=|+:;TIonRLh';

/** Name of a ground piece from the surfaces it contains. */
function surfaceName(fam: string, chars: Set<string>, n: number): string {
  if (fam === 'road') {
    if (chars.has(':') || chars.has(';')) return 'Road with crossing';
    if (chars.has('+')) return n <= 2 ? 'Junction' : chars.has('=') && chars.has('|') ? 'Crossroads section' : 'Road junction';
    if (chars.has('=') && chars.has('|')) return 'Road bend';
    return 'Straight road';
  }
  if (fam === 'track') {
    if (chars.has('o')) return 'Start / finish line';
    if (chars.has('T') && chars.has('I')) return 'Track corner';
    return 'Track straight';
  }
  if (fam === 'lawn') return 'Pitch turf';
  if (fam === 'rail') return chars.has('R') && chars.has('L') ? 'Rail crossing' : 'Rail track';
  return SURFACE_NAMES[fam] ?? 'Ground';
}

const SURFACE_NAMES: Record<string, string> = {
  n: 'Concrete bowl',
  p: 'Paving',
  c: 'Concrete slabs',
  a: 'Asphalt',
  k: 'Cobblestones',
  t: 'Ploughed soil',
  f: 'Striped lawn',
  F: 'Striped lawn',
  x: 'Building plot',
  d: 'Dirt path',
  w: 'Pond water',
  s: 'Sand',
  b: 'Wet sand',
  G: 'Meadow',
  r: 'Rocky ground',
  h: 'Boardwalk',
};

const DECALS: Record<string, { mat: string; pat?: string; name: string }> = {
  road: { mat: 'metalDark', pat: 'lattice', name: 'with drain' },
  track: { mat: 'black', name: 'with skid mark' },
  a: { mat: 'metalDark', pat: 'lattice', name: 'with drain' },
  c: { mat: 'metalDark', pat: 'lattice', name: 'with drain' },
  p: { mat: 'metalDark', pat: 'lattice', name: 'with drain' },
  n: { mat: 'concrete', name: 'with patch' },
  d: { mat: 'stone', name: 'with stones' },
  t: { mat: 'stone', name: 'with stones' },
  x: { mat: 'stone', name: 'with stones' },
  lawn: { mat: 'flowerW', name: 'with daisies' },
  k: { mat: 'stoneDark', name: 'with worn stone' },
  h: { mat: 'woodDark', name: 'with new plank' },
  default: { mat: 'stone', name: 'with stones' },
};

export interface AddOpts {
  name: string;
  prims: Prim[];
  x: number;
  y: number;
  z?: number;
  deps?: string[];
  group?: number;
  ground?: boolean;
  kind?: string;
  model?: Partial<Model>;
  phase?: number;
  walk?: PieceDef['walk'];
}

function hashStr(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

const ROOF = /roof|chimney|canopy|spire|dome|awning|parasol|\bcap\b|lamp room|sails?\b/i;
const WALLY = /wall|window|door|foundation|nave|hall|house|hut|shop|office|room|station|store|club/i;
const TREE = /crown|boughs|treetop|fronds|coconut|trunk/i;

/** Most ground pieces one stage holds when a big area is split into sections. */
const AREA_CHUNKS = 6;

/**
 * Join ground pieces of the same surface that touch into areas (a whole field,
 * a whole path), so each area is built in one go. Very big areas (long roads)
 * are split into touching sections of up to AREA_CHUNKS pieces.
 */
function groundAreas(chunks: { ch: string; tiles: [number, number][] }[]): number[] {
  const owner = new Map<string, number>();
  chunks.forEach((c, i) => c.tiles.forEach(([x, y]) => owner.set(`${x},${y}`, i)));
  const nbrs = chunks.map((c, i) => {
    const out = new Set<number>();
    for (const [x, y] of c.tiles)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = owner.get(`${x + dx},${y + dy}`);
        if (j !== undefined && j !== i && chunks[j].ch === c.ch) out.add(j);
      }
    return [...out];
  });
  const area = chunks.map(() => -1);
  let next = 0;
  for (let i = 0; i < chunks.length; i++) {
    if (area[i] >= 0) continue;
    // whole connected region in breadth-first order (neighbours stay together)
    const region: number[] = [i];
    const seen = new Set([i]);
    for (let k = 0; k < region.length; k++)
      for (const j of nbrs[region[k]])
        if (!seen.has(j)) {
          seen.add(j);
          region.push(j);
        }
    const sections = Math.ceil(region.length / AREA_CHUNKS);
    const size = Math.ceil(region.length / sections);
    region.forEach((j, k) => (area[j] = next + Math.floor(k / size)));
    next += sections;
  }
  return area;
}

/** One name for a whole object from the names of its parts. */
function objectName(names: string[]): string {
  if (names.some((n) => /boughs/i.test(n))) return 'Pine tree';
  if (names.some((n) => /fronds/i.test(n))) return 'Palm tree';
  if (names.some((n) => TREE.test(n))) return 'Tree';
  if (names.some((n) => /shirt/i.test(n))) return 'Person';
  if (names.some((n) => /statue/i.test(n))) return 'Statue';
  if (names.length === 1) return names[0];
  const first = names[0].replace(/\s*&.*$/, '');
  const short = first.replace(/\s+(base|deck|hull|frame|basin|mast|stilts|posts|walls|tower|nave|house|hall)$/i, '');
  return short || first;
}

/** Move a prim by (dx, dy, dz) tiles. */
function movePrim(p: Prim, dx: number, dy: number, dz: number): Prim {
  switch (p.t) {
    case 'box':
    case 'frus':
    case 'ell':
      return { ...p, x: p.x + dx, y: p.y + dy, z: p.z + dz };
    case 'quad':
      return { ...p, o: [p.o[0] + dx, p.o[1] + dy, p.o[2] + dz] };
  }
}

/** Fluent builder used by level scripts. */
export class LevelBuilder {
  pieces: PieceDef[] = [];
  private groupFoot = new Map<number, GroupDef>();
  private nextGroup = 0;
  private orderInGroup = new Map<number, number>();
  private ph = 0;
  readonly w: number;
  readonly h: number;
  private heights: number[][];
  readonly built: string;
  readonly base: string;
  /** Seeded random numbers for level scripts (deterministic per level). */
  readonly rand: () => number;

  constructor(
    readonly id: string,
    readonly name: string,
    readonly world: string,
    readonly terrain: string[],
    readonly heightRows?: string[],
    readonly opts: LevelOpts = {},
  ) {
    this.h = terrain.length;
    this.w = Math.max(...terrain.map((r) => r.length));
    // ground surfaces (fields, paths, roads…) come ready-made: only objects are built
    this.built = BUILD_GROUND ? (opts.built ?? DEFAULT_BUILT) : '';
    this.base = opts.base ?? 'g';
    let seed = 17;
    for (const c of id) seed = (seed * 131 + c.charCodeAt(0)) >>> 0;
    this.rand = rng(seed);
    this.heights = terrain.map((row, y) =>
      [...row.padEnd(this.w, ' ')].map((ch, x) => {
        const digit = heightRows?.[y]?.[x];
        const base = digit && digit >= '0' && digit <= '9' ? +digit * 0.25 : 0;
        return base + groundOffset(this.natural(ch));
      }),
    );
  }

  /** The natural ground a map character starts as. */
  natural(ch: string) {
    return ch !== ' ' && this.built.includes(ch) ? this.base : ch;
  }

  /** Random integer in [a, b]. */
  int(a: number, b: number) {
    return a + Math.floor(this.rand() * (b - a + 1));
  }

  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.rand() * arr.length)];
  }

  /** Terrain surface height at a tile (tiles). */
  height(x: number, y: number): number {
    const row = this.heights[Math.floor(y)];
    return row?.[Math.floor(x)] ?? 0;
  }

  tile(x: number, y: number): string {
    return this.terrain[Math.floor(y)]?.[Math.floor(x)] ?? ' ';
  }

  phase(n: number) {
    this.ph = n;
    return this;
  }

  group(): number {
    return this.nextGroup++;
  }

  add(o: AddOpts): string {
    const group = o.group ?? this.group();
    const order = this.orderInGroup.get(group) ?? 0;
    this.orderInGroup.set(group, order + 1);
    const id = `p${this.pieces.length}`;
    const z = o.z ?? this.height(o.x + 0.01, o.y + 0.01);
    const model: Model = { prims: o.prims, ...(o.model ?? {}) };
    if (o.ground) {
      model.world = true;
      model.outline = false;
      model.shadow = false;
    }
    const kind = o.kind ?? hashStr(o.name + '|' + JSON.stringify(o.prims));
    this.pieces.push({
      id,
      name: o.name,
      model,
      x: o.x,
      y: o.y,
      z,
      ground: !!o.ground,
      phase: o.phase ?? this.ph,
      deps: o.deps ?? [],
      group,
      order,
      kind,
      ...(o.walk ? { walk: o.walk } : {}),
    });
    if (!o.ground) {
      const f = primFootprint(o.prims);
      const g = this.groupFoot.get(group);
      const nf = { id: group, x0: o.x + f[0], y0: o.y + f[1], x1: o.x + f[2], y1: o.y + f[3] };
      if (!g) this.groupFoot.set(group, nf);
      else
        this.groupFoot.set(group, {
          id: group,
          x0: Math.min(g.x0, nf.x0),
          y0: Math.min(g.y0, nf.y0),
          x1: Math.max(g.x1, nf.x1),
          y1: Math.max(g.y1, nf.y1),
        });
    }
    return id;
  }

  /**
   * Add a piece drawn from Kenney models. Items are in absolute tiles; the
   * piece sits at the corner of their joint footprint.
   */
  addImg(o: { name: string; items: ImgItem[]; deps?: string[]; group?: number; phase?: number; walk?: PieceDef['walk']; roof?: boolean; ground?: boolean }): string {
    const group = o.group ?? this.group();
    const order = this.orderInGroup.get(group) ?? 0;
    this.orderInGroup.set(group, order + 1);
    const id = `p${this.pieces.length}`;
    const x0 = Math.min(...o.items.map((i) => i.f[0]));
    const y0 = Math.min(...o.items.map((i) => i.f[1]));
    const x1 = Math.max(...o.items.map((i) => i.f[2]));
    const y1 = Math.max(...o.items.map((i) => i.f[3]));
    const z = Math.min(...o.items.map((i) => i.z));
    const imgs = o.items.map((i) => ({ ...i, x: i.x - x0, y: i.y - y0, z: i.z - z, f: [i.f[0] - x0, i.f[1] - y0, i.f[2] - x0, i.f[3] - y0] as ImgItem['f'] }));
    this.pieces.push({
      id,
      name: o.name,
      model: { prims: [] },
      x: x0,
      y: y0,
      z,
      ground: !!o.ground,
      phase: o.phase ?? this.ph,
      deps: o.deps ?? [],
      group,
      order,
      kind: 'img' + hashStr(id + '|' + this.id + '|' + JSON.stringify(imgs)),
      imgs,
      ...(o.roof ? { layers: { of: [0, 1], names: ['Walls', 'Roof'] } } : {}),
      ...(o.walk ? { walk: o.walk } : {}),
    });
    if (!o.ground) {
      const g = this.groupFoot.get(group);
      const nf = { id: group, x0, y0, x1, y1 };
      this.groupFoot.set(group, g ? { id: group, x0: Math.min(g.x0, x0), y0: Math.min(g.y0, y0), x1: Math.max(g.x1, x1), y1: Math.max(g.y1, y1) } : nf);
    }
    return id;
  }

  /** Cut the built surfaces of the map into uniquely shaped ground pieces. */
  private addSurfacePieces() {
    const [mn, mx] = this.opts.chunk ?? [3, 7];
    const chunks = makeChunks(this.terrain, this.built, this.rand, mn, mx);
    const seen = new Map<string, number>();
    const ph = this.ph;
    this.ph = 0;
    const areaOf = groundAreas(chunks);
    for (const [ci, c] of chunks.entries()) {
      const x0 = Math.min(...c.tiles.map((t) => t[0]));
      const y0 = Math.min(...c.tiles.map((t) => t[1]));
      const z0 = Math.min(...c.tiles.map(([x, y]) => this.height(x, y)));
      const chars = new Set(c.tiles.map(([x, y]) => this.tile(x, y)));
      const prims: Prim[] = c.tiles.map(([x, y]) => {
        const dz = this.height(x, y) - z0;
        const { top, side } = tileMat(this.tile(x, y));
        return box(x - x0, y - y0, -0.06, 1, 1, 0.06 + dz + PX * 0.75, top, { top, fx: side, fy: side });
      });
      const shape = c.tiles.map(([x, y]) => `${x - x0},${y - y0},${this.tile(x, y)},${Math.round((this.height(x, y) - z0) * 8)}`).sort().join(';');
      let name = this.opts.names?.[c.ch] ?? surfaceName(c.ch, chars, c.tiles.length);
      let key = `surface|${c.ch}|${shape}`;
      // an isolated chunk can repeat another's exact shape: give the copy a small landmark so it is a different piece
      for (let n = seen.get(key) ?? 0; n > 0; n--) {
        const [tx, ty] = c.tiles[Math.floor(this.rand() * c.tiles.length)];
        const d = DECALS[c.ch] ?? DECALS.default;
        const sz = 0.2 + this.rand() * 0.14;
        const dz = this.height(tx, ty) - z0;
        prims.push(box(tx - x0 + 0.2 + this.rand() * (0.6 - sz), ty - y0 + 0.2 + this.rand() * (0.6 - sz), dz + PX * 0.75, sz, sz, PX * 0.5, M(d.mat, d.pat)));
        if (!name.endsWith(d.name)) name = `${name} ${d.name}`;
        key += `|${tx - x0},${ty - y0},${sz.toFixed(2)}`;
      }
      seen.set(`surface|${c.ch}|${shape}`, (seen.get(`surface|${c.ch}|${shape}`) ?? 0) + 1);
      this.add({ name, ground: true, x: x0, y: y0, z: z0, prims, kind: hashStr(key) });
      this.pieces[this.pieces.length - 1].area = areaOf[ci];
    }
    this.ph = ph;
  }

  /**
   * Repeated prefabs (two identical trees, three identical cars…) get their own
   * colour and, for small objects, size, so no two pieces are the same.
   */
  private varyRepeats() {
    const groups = new Map<number, PieceDef[]>();
    for (const p of this.pieces) {
      if (p.ground || p.imgs) continue;
      const arr = groups.get(p.group);
      if (arr) arr.push(p);
      else groups.set(p.group, [p]);
    }
    const seen = new Map<string, number>();
    for (const ps of groups.values()) {
      const sig = ps.map((p) => p.kind).join('|');
      const n = seen.get(sig) ?? 0;
      seen.set(sig, n + 1);
      if (n === 0) continue;
      const f = primFootprint(ps.flatMap((p) => p.model.prims));
      const small = f[2] - f[0] <= 1.3 && f[3] - f[1] <= 1.3;
      const k = small ? SCALES[n % SCALES.length] : 1;
      const cx = (f[0] + f[2]) / 2;
      const cy = (f[1] + f[3]) / 2;
      for (const p of ps) {
        let prims = p.model.prims.map((q) => recolor(q, n));
        if (k !== 1) prims = prims.map((q) => scalePrim(q, k, cx, cy));
        p.model = { ...p.model, prims };
        p.kind = hashStr(p.name + '|' + JSON.stringify(prims));
      }
    }
    // any part still identical to another (e.g. the same chimney on two
    // different houses) takes the next colour in its family
    const kinds = new Set<string>();
    for (const p of this.pieces) {
      if (p.ground || p.imgs) continue;
      for (let v = 1; kinds.has(p.kind) && v < 8; v++) {
        const prims = p.model.prims.map((q) => recolor(q, v));
        const k = hashStr(p.name + '|' + JSON.stringify(prims));
        if (!kinds.has(k)) {
          p.model = { ...p.model, prims };
          p.kind = k;
        }
      }
      kinds.add(p.kind);
    }
  }

  /**
   * Scatter people over open, walkable spots (paths and squares first), each
   * with a little stretch of free ground to stroll along once built.
   */
  private populate() {
    const WALK = 'pcakdhnfFgGsbx';
    const PAVED = 'pcakdhn';
    const foots = [...this.groupFoot.values()];
    const free = (x: number, y: number, z: number) =>
      x >= 0 && y >= 0 && x < this.w && y < this.h && WALK.includes(this.tile(x, y)) && Math.abs(this.height(x + 0.5, y + 0.5) - z) < 0.01 && !foots.some((g) => x + 1 > g.x0 - 0.1 && x < g.x1 + 0.1 && y + 1 > g.y0 - 0.1 && y < g.y1 + 0.1);
    const cands: { x: number; y: number; s: number }[] = [];
    for (let y = 1; y < this.h - 1; y++)
      for (let x = 1; x < this.w - 1; x++) if (free(x, y, this.height(x + 0.5, y + 0.5))) cands.push({ x, y, s: (PAVED.includes(this.tile(x, y)) ? 2 : 0) + this.rand() * 1.5 });
    cands.sort((a, b) => b.s - a.s);
    const want = Math.max(4, Math.min(12, Math.round((this.w * this.h) / 55)));
    const ph = this.ph;
    this.ph = Math.max(0, ...this.pieces.map((p) => p.phase));
    const spots: { x: number; y: number }[] = [];
    for (const c of cands) {
      if (spots.length >= want) break;
      if (spots.some((s) => Math.max(Math.abs(s.x - c.x), Math.abs(s.y - c.y)) < 3)) continue;
      spots.push(c);
      const z = this.height(c.x + 0.5, c.y + 0.5);
      const run = (dx: number, dy: number) => {
        let k = 0;
        while (k < 2 && free(c.x + dx * (k + 1), c.y + dy * (k + 1), z)) k++;
        return k;
      };
      const rx = [run(-1, 0), run(1, 0)];
      const ry = [run(0, -1), run(0, 1)];
      const axis = rx[0] + rx[1] >= ry[0] + ry[1] ? 'x' : 'y';
      const [a, b] = axis === 'x' ? rx : ry;
      const walk = a + b ? { axis, a: -a, b } as const : { axis, a: -0.25, b: 0.25 } as const;
      person(this, c.x, c.y, spots.length, walk);
      // people take up their spot so the next one keeps its distance from them
      foots.push({ id: -1, x0: c.x + 0.3, y0: c.y + 0.3, x1: c.x + 0.7, y1: c.y + 0.7 });
    }
    this.ph = ph;
  }

  /**
   * Every object becomes one flat picture: all its parts are merged into a single
   * piece definition, so nothing is built underneath anything else. Its prims are
   * tagged as roof or body (walls with their windows and doors) for cutting.
   */
  private mergeObjects() {
    const groups = new Map<number, PieceDef[]>();
    const images: PieceDef[] = [];
    for (const p of this.pieces) {
      if (p.ground) continue;
      if (p.imgs) {
        images.push(p);
        continue;
      }
      const arr = groups.get(p.group);
      if (arr) arr.push(p);
      else groups.set(p.group, [p]);
    }
    const remap = new Map<string, string>();
    const out: PieceDef[] = [];
    const merged = new Set<string>();
    for (const ps of groups.values()) {
      ps.sort((a, b) => a.order - b.order);
      const base = ps[0];
      for (const p of ps) remap.set(p.id, base.id);
      const prims: Prim[] = [];
      const of: number[] = [];
      const roofy = ps.map((p) => ROOF.test(p.name));
      const hasRoof = roofy.some(Boolean) && roofy.some((r) => !r);
      ps.forEach((p, k) => {
        const dx = p.x - base.x;
        const dy = p.y - base.y;
        const dz = p.z - base.z;
        for (const q of p.model.prims) {
          prims.push(dx || dy || dz ? movePrim(q, dx, dy, dz) : q);
          of.push(hasRoof && roofy[k] ? 1 : 0);
        }
      });
      const name = objectName(ps.map((p) => p.name));
      const body = hasRoof && (ps.some((p) => WALLY.test(p.name)) || ps.length >= 3) ? 'Walls' : name;
      const def: PieceDef = {
        ...base,
        name,
        model: { ...base.model, prims },
        phase: Math.min(...ps.map((p) => p.phase)),
        deps: [...new Set(ps.flatMap((p) => p.deps))],
        kind: hashStr(name + '|' + JSON.stringify(prims)),
        layers: { of, names: hasRoof ? [body, 'Roof'] : [name] },
      };
      out.push(def);
      merged.add(base.id);
    }
    const ground = this.pieces.filter((p) => p.ground);
    for (const d of out) d.deps = [...new Set(d.deps.map((x) => remap.get(x) ?? x))].filter((x) => x !== d.id);
    this.pieces = [...ground, ...out, ...images];
  }

  build(): LevelDef {
    this.populate();
    this.addSurfacePieces();
    this.varyRepeats();
    this.mergeObjects();
    const groups = [...this.groupFoot.values()];
    return {
      id: this.id,
      name: this.name,
      world: this.world,
      index: 0,
      w: this.w,
      h: this.h,
      terrain: this.terrain.map((row) => [...row].map((ch) => this.natural(ch)).join('')),
      heights: this.heightRows,
      pieces: this.pieces,
      groups,
      drawOrder: sortGroups(groups),
    };
  }
}

/**
 * Topological back-to-front sort of footprint rectangles: A is in front of B
 * when A lies entirely beyond B along +x or +y.
 */
export function sortGroups(groups: GroupDef[]): number[] {
  const n = groups.length;
  const eps = 0.02;
  const inFront = (a: GroupDef, b: GroupDef) =>
    (a.x0 >= b.x1 - eps && !(b.y0 >= a.y1 - eps)) || (a.y0 >= b.y1 - eps && !(b.x0 >= a.x1 - eps));
  const behindCount = new Array(n).fill(0);
  const fronts: number[][] = groups.map(() => []);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      // edge j -> i when i must be drawn after j
      if (inFront(groups[i], groups[j])) {
        fronts[j].push(i);
        behindCount[i]++;
      }
    }
  const key = (g: GroupDef) => g.x0 + g.x1 + g.y0 + g.y1;
  const ready = groups.map((_, i) => i).filter((i) => behindCount[i] === 0);
  const out: number[] = [];
  const done = new Array(n).fill(false);
  while (out.length < n) {
    if (!ready.length) {
      // cycle (overlapping footprints) – fall back to centre ordering
      const rest = groups.map((_, i) => i).filter((i) => !done[i]);
      rest.sort((a, b) => key(groups[a]) - key(groups[b]));
      ready.push(rest[0]);
      behindCount[rest[0]] = 0;
    }
    ready.sort((a, b) => key(groups[a]) - key(groups[b]));
    const i = ready.shift()!;
    if (done[i]) continue;
    done[i] = true;
    out.push(groups[i].id);
    for (const j of fronts[i]) {
      behindCount[j]--;
      if (behindCount[j] === 0 && !done[j]) ready.push(j);
    }
  }
  return out;
}
