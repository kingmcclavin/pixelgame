import { modelBounds, projX, projY, type Sprite } from '../engine/raster';
import { getSprite, makeGlow } from '../engine/sprites';
import { hashWords, shatter } from '../engine/shatter';
import { terrainModel, waterTiles } from './terrain';
import type { LevelDef, PieceDef } from './types';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** One jigsaw shard of an object. Positions are world screen pixels. */
export interface Shard {
  id: string;
  obj: number; // index into Scene.specs
  idx: number;
  /** Equivalence key: identical shards (from identical objects) are interchangeable. */
  kind: string;
  canvas: HTMLCanvasElement;
  x: number;
  y: number;
  w: number;
  h: number;
  mask: Uint8Array;
  /** Centre of the shard's pixels, local to (x, y). */
  cx: number;
  cy: number;
}

/** A finished object (one prefab: a house, a tree, a stretch of road…) shattered into shards. */
export interface SceneObject {
  index: number;
  group: number;
  ground: boolean;
  pieces: PieceDef[];
  canvas: HTMLCanvasElement; // finished art incl. cast shadows
  x: number;
  y: number;
  w: number;
  h: number;
  mask: Uint8Array;
  labels: Int16Array;
  sil: HTMLCanvasElement; // solid black silhouette
  shards: Shard[];
  cx: number;
  cy: number;
  seams?: HTMLCanvasElement;
  flash?: HTMLCanvasElement;
}

export interface DrawState {
  placed: Set<string> | 'all';
  /** shard id or `o<group>` → animation start time (ms) */
  anims: Map<string, number>;
  now: number;
  seams?: boolean;
}

export const DROP_MS = 320;
export const POP_MS = 520;

function easeOutBack(t: number) {
  const c1 = 1.9;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/** Number of shards for an object of `area` opaque pixels. */
function shardCount(area: number, ground: boolean) {
  const k = Math.round(Math.sqrt(area) / (ground ? 13 : 10));
  return Math.max(1, Math.min(ground ? 9 : 12, k));
}

/** Holds the sprites of one level and draws it back-to-front. */
export class Scene {
  readonly terrain: Sprite;
  readonly bounds: Rect;
  readonly byId = new Map<string, PieceDef>();
  readonly water: [number, number][];
  /** Objects in draw order (ground work first). */
  readonly specs: { group: number; ground: boolean; pieces: PieceDef[] }[] = [];
  private built: (SceneObject | undefined)[] = [];
  private glows = new Map<string, { canvas: HTMLCanvasElement; pad: number }>();
  private shardIndex = new Map<string, Shard>();

  constructor(readonly level: LevelDef) {
    this.terrain = getSprite('terrain:' + level.id, terrainModel(level));
    const byGroup = new Map<number, PieceDef[]>();
    for (const p of level.pieces) {
      this.byId.set(p.id, p);
      const arr = byGroup.get(p.group);
      if (arr) arr.push(p);
      else byGroup.set(p.group, [p]);
    }
    for (const arr of byGroup.values()) arr.sort((a, b) => a.order - b.order);
    const ground = [...byGroup.entries()].filter(([, ps]) => ps.every((p) => p.ground));
    ground.sort((a, b) => Math.min(...a[1].map((p) => p.x + p.y)) - Math.min(...b[1].map((p) => p.x + p.y)));
    for (const [group, pieces] of ground) this.specs.push({ group, ground: true, pieces });
    const seen = new Set(ground.map(([g]) => g));
    for (const g of level.drawOrder) {
      const pieces = byGroup.get(g);
      if (!pieces || seen.has(g)) continue;
      seen.add(g);
      this.specs.push({ group: g, ground: false, pieces });
    }
    for (const [g, pieces] of byGroup) if (!seen.has(g)) this.specs.push({ group: g, ground: false, pieces });
    this.water = waterTiles(level);
    // Bounds: terrain plus generous headroom for tall objects.
    let x0 = this.terrain.ox;
    let y0 = this.terrain.oy;
    let x1 = this.terrain.ox + this.terrain.w;
    let y1 = this.terrain.oy + this.terrain.h;
    for (const p of level.pieces) {
      const mb = modelBounds(p.model);
      const px = Math.round(projX(p.x, p.y));
      const py = Math.round(projY(p.x, p.y, p.z));
      x0 = Math.min(x0, px + mb.x0);
      x1 = Math.max(x1, px + mb.x1);
      y0 = Math.min(y0, py + mb.y0);
      y1 = Math.max(y1, py + mb.y1);
    }
    y0 -= 8;
    x0 -= 8;
    x1 += 8;
    y1 += 8;
    this.bounds = { x: Math.floor(x0), y: Math.floor(y0), w: Math.ceil(x1 - x0), h: Math.ceil(y1 - y0) };
  }

  get count() {
    return this.specs.length;
  }

  sprite(p: PieceDef): Sprite {
    const key = p.model.world ? `${p.kind}@${p.x},${p.y},${p.z}` : p.kind;
    return getSprite(key, p.model, p.x, p.y, p.z);
  }

  /** Top-left of a piece sprite in world screen coordinates. */
  origin(p: PieceDef): [number, number] {
    const s = this.sprite(p);
    return [Math.round(projX(p.x, p.y)) + s.ox, Math.round(projY(p.x, p.y, p.z)) + s.oy];
  }

  /** Build (once) the object at draw index `i`: composite art, silhouette and shards. */
  obj(i: number): SceneObject {
    const hit = this.built[i];
    if (hit) return hit;
    const spec = this.specs[i];
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    const placed = spec.pieces.map((p) => {
      const s = this.sprite(p);
      const [x, y] = this.origin(p);
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x + s.w);
      y1 = Math.max(y1, y + s.h);
      return { s, x, y };
    });
    const w = Math.max(1, x1 - x0);
    const h = Math.max(1, y1 - y0);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext('2d', { willReadFrequently: true })!;
    const mask = new Uint8Array(w * h);
    for (const { s, x, y } of placed) {
      g.drawImage(s.canvas, x - x0, y - y0);
      const dx = x - x0;
      const dy = y - y0;
      for (let yy = 0; yy < s.h; yy++) {
        const row = (yy + dy) * w + dx;
        const srow = yy * s.w;
        for (let xx = 0; xx < s.w; xx++) if (s.mask[srow + xx]) mask[row + xx] = 1;
      }
    }
    const img = g.getImageData(0, 0, w, h);
    const px = new Uint32Array(img.data.buffer);
    let area = 0;
    let sx = 0;
    let sy = 0;
    const art = new Uint32Array(w * h);
    for (let i2 = 0; i2 < w * h; i2++)
      if (mask[i2]) {
        art[i2] = px[i2];
        area++;
        sx += i2 % w;
        sy += (i2 / w) | 0;
      }
    const hash = hashWords(art, w, h);
    // world-textured ground must stay unique per position
    const kindBase = spec.ground ? `${hash}@${x0},${y0}` : hash;
    const seed = parseInt(hash.slice(0, 6), 36) % 100000;
    const { labels, count } = shatter(mask, w, h, shardCount(area, spec.ground), seed);
    // silhouette
    const sil = document.createElement('canvas');
    sil.width = w;
    sil.height = h;
    const sg = sil.getContext('2d')!;
    const simg = sg.createImageData(w, h);
    const sd = new Uint32Array(simg.data.buffer);
    const BLACK = (255 << 24) | (0x12 << 16) | (0x0c << 8) | 0x0b;
    for (let i2 = 0; i2 < w * h; i2++) if (mask[i2]) sd[i2] = BLACK;
    sg.putImageData(simg, 0, 0);
    // shards
    const boxes = Array.from({ length: count }, () => ({ x0: Infinity, y0: Infinity, x1: -1, y1: -1, n: 0, sx: 0, sy: 0 }));
    for (let i2 = 0; i2 < w * h; i2++) {
      const l = labels[i2];
      if (l < 0) continue;
      const b = boxes[l];
      const x = i2 % w;
      const y = (i2 / w) | 0;
      if (x < b.x0) b.x0 = x;
      if (y < b.y0) b.y0 = y;
      if (x > b.x1) b.x1 = x;
      if (y > b.y1) b.y1 = y;
      b.n++;
      b.sx += x;
      b.sy += y;
    }
    const shards: Shard[] = boxes.map((b, l) => {
      const sw = b.x1 - b.x0 + 1;
      const sh = b.y1 - b.y0 + 1;
      const c = document.createElement('canvas');
      c.width = sw;
      c.height = sh;
      const cg = c.getContext('2d')!;
      const im = cg.createImageData(sw, sh);
      const d = new Uint32Array(im.data.buffer);
      const m = new Uint8Array(sw * sh);
      for (let y = 0; y < sh; y++)
        for (let x = 0; x < sw; x++) {
          const si = (y + b.y0) * w + x + b.x0;
          if (labels[si] !== l) continue;
          d[y * sw + x] = px[si];
          m[y * sw + x] = 1;
        }
      cg.putImageData(im, 0, 0);
      const shard: Shard = {
        id: `${spec.group}.${l}`,
        obj: i,
        idx: l,
        kind: `${kindBase}#${l}`,
        canvas: c,
        x: x0 + b.x0,
        y: y0 + b.y0,
        w: sw,
        h: sh,
        mask: m,
        cx: b.sx / b.n - b.x0 + 0.5,
        cy: b.sy / b.n - b.y0 + 0.5,
      };
      this.shardIndex.set(shard.id, shard);
      return shard;
    });
    const o: SceneObject = {
      index: i,
      group: spec.group,
      ground: spec.ground,
      pieces: spec.pieces,
      canvas,
      x: x0,
      y: y0,
      w,
      h,
      mask,
      labels,
      sil,
      shards,
      cx: area ? sx / area + 0.5 : w / 2,
      cy: area ? sy / area + 0.5 : h / 2,
    };
    this.built[i] = o;
    return o;
  }

  /** All shards of the level (builds every object). */
  allShards(): Shard[] {
    const out: Shard[] = [];
    for (let i = 0; i < this.specs.length; i++) out.push(...this.obj(i).shards);
    return out;
  }

  shard(id: string): Shard | undefined {
    return this.shardIndex.get(id);
  }

  /** Visual centre of a shard in world coordinates. */
  center(s: Shard): [number, number] {
    return [s.x + s.cx, s.y + s.cy];
  }

  glow(s: Shard) {
    let g = this.glows.get(s.id);
    if (!g) {
      g = makeGlow(s);
      this.glows.set(s.id, g);
    }
    return g;
  }

  private seams(o: SceneObject): HTMLCanvasElement {
    if (o.seams) return o.seams;
    const c = document.createElement('canvas');
    c.width = o.w;
    c.height = o.h;
    const g = c.getContext('2d')!;
    const img = g.createImageData(o.w, o.h);
    const d = new Uint32Array(img.data.buffer);
    const { labels, w, h } = o;
    const col = (150 << 24) | (0xd8 << 16) | (0xc8 << 8) | 0xc0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const l = labels[i];
        if (l < 0) continue;
        if ((x < w - 1 && labels[i + 1] >= 0 && labels[i + 1] !== l) || (y < h - 1 && labels[i + w] >= 0 && labels[i + w] !== l)) d[i] = col;
      }
    g.putImageData(img, 0, 0);
    o.seams = c;
    return c;
  }

  private flash(o: SceneObject): HTMLCanvasElement {
    if (o.flash) return o.flash;
    const c = document.createElement('canvas');
    c.width = o.w;
    c.height = o.h;
    const g = c.getContext('2d')!;
    const img = g.createImageData(o.w, o.h);
    const d = new Uint32Array(img.data.buffer);
    for (let i = 0; i < o.w * o.h; i++) if (o.mask[i]) d[i] = 0xffffffff;
    g.putImageData(img, 0, 0);
    o.flash = c;
    return c;
  }

  /** Distance (world px) from a point to the nearest opaque pixel of a shard. */
  distanceTo(s: Shard, wx: number, wy: number, maxR: number): number {
    const lx = Math.floor(wx - s.x);
    const ly = Math.floor(wy - s.y);
    if (lx < -maxR || ly < -maxR || lx > s.w + maxR || ly > s.h + maxR) return Infinity;
    let best = Infinity;
    const r = Math.ceil(maxR);
    for (let dy = -r; dy <= r; dy++) {
      const y = ly + dy;
      if (y < 0 || y >= s.h) continue;
      for (let dx = -r; dx <= r; dx++) {
        const x = lx + dx;
        if (x < 0 || x >= s.w) continue;
        if (s.mask[y * s.w + x]) {
          const d = dx * dx + dy * dy;
          if (d < best) best = d;
        }
      }
    }
    return Math.sqrt(best);
  }

  /** Is the object complete in this state? */
  isDone(o: SceneObject, placed: Set<string> | 'all') {
    return placed === 'all' || o.shards.every((s) => placed.has(s.id));
  }

  /** Draw the scene into a context whose origin is the world screen origin. */
  draw(g: CanvasRenderingContext2D, st: DrawState) {
    const t = this.terrain;
    g.drawImage(t.canvas, t.ox, t.oy);
    for (let i = 0; i < this.specs.length; i++) {
      const o = this.obj(i);
      if (this.isDone(o, st.placed)) {
        g.drawImage(o.canvas, o.x, o.y);
        const start = st.anims.get('o' + o.group);
        if (start !== undefined) {
          const k = Math.min(1, (st.now - start) / POP_MS);
          g.globalAlpha = Math.max(0, 0.85 * (1 - k) * (1 - k));
          g.drawImage(this.flash(o), o.x, o.y);
          g.globalAlpha = 1;
        }
        continue;
      }
      g.drawImage(o.sil, o.x, o.y);
      if (st.seams) g.drawImage(this.seams(o), o.x, o.y);
      const placed = st.placed as Set<string>;
      for (const s of o.shards) {
        if (!placed.has(s.id)) continue;
        const start = st.anims.get(s.id);
        if (start !== undefined) {
          const k = Math.min(1, (st.now - start) / DROP_MS);
          const dy = Math.round((1 - easeOutBack(k)) * -6);
          g.globalAlpha = Math.min(1, 0.4 + k * 1.6);
          g.drawImage(s.canvas, s.x, s.y + dy);
          g.globalAlpha = 1;
        } else g.drawImage(s.canvas, s.x, s.y);
      }
    }
  }
}
