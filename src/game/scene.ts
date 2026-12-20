import { modelBounds, projX, projY, type Sprite } from '../engine/raster';
import { getSprite } from '../engine/sprites';
import { splitLayers, splitSprite } from './split';
import { waterTiles } from './terrain';
import { paintGround } from './kenney/ground';
import { imgBounds, imgSprite } from './kenney/atlas';
import type { LevelDef, PieceDef } from './types';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * One placeable part of the world (a roof, a trunk, a stretch of road…),
 * with its sprite positioned in world screen pixels.
 */
export interface Part {
  id: string;
  obj: number; // index into Scene.specs
  def: PieceDef;
  kind: string;
  /** display name (the part's name, plus which side of it this piece is) */
  name: string;
  canvas: HTMLCanvasElement;
  x: number;
  y: number;
  w: number;
  h: number;
  mask: Uint8Array;
  /** Centre of the part's opaque pixels, local to (x, y). */
  cx: number;
  cy: number;
  /** Bounds of the opaque pixels, local to (x, y). */
  box: Rect;
}

/** One object of the level (a house, a tree, a car…) made of several parts. */
export interface SceneObject {
  index: number;
  group: number;
  ground: boolean;
  parts: Part[];
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  flash?: HTMLCanvasElement;
  /** people: strolling range once built */
  walk?: PieceDef['walk'];
  figure?: HTMLCanvasElement;
}

export interface DrawState {
  placed: Set<string> | 'all';
  /** unplaced parts drawn as black silhouettes (the current stage) */
  shadows?: Set<string>;
  /** part id or `o<group>` → animation start time (ms) */
  anims: Map<string, number>;
  now: number;
  /** objects drawn live on top (people walking about), skipped here */
  live?: Set<number>;
}

/** Typical piece size in pixels (at 1×): big faces are cut into bits about this big. */
const MIN_BIT = 220;

function hashSeed(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export const DROP_MS = 380;
export const POP_MS = 560;

function easeOutBack(t: number) {
  const c1 = 1.9;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Holds the sprites of one level and draws it back-to-front. Nothing is drawn
 * for parts that have not been placed: the natural terrain shows through.
 */
export class Scene {
  readonly terrain: Sprite;
  readonly bounds: Rect;
  readonly water: [number, number][];
  /** Objects in draw order (ground work first). */
  readonly specs: { group: number; ground: boolean; pieces: PieceDef[] }[] = [];
  private built: (SceneObject | undefined)[] = [];
  private partIndex = new Map<string, Part>();

  constructor(readonly level: LevelDef) {
    // the ground and everything flat on it (tracks, rails, jetties) comes ready-made
    this.terrain = paintGround(level);
    const tg = this.terrain.canvas.getContext('2d')!;
    const flat = level.pieces.filter((p) => p.ground).sort((a, b) => a.x + a.y - (b.x + b.y));
    for (const p of flat) {
      const s = this.sprite(p);
      tg.drawImage(s.canvas, Math.round(projX(p.x, p.y)) + s.ox - this.terrain.ox, Math.round(projY(p.x, p.y, p.z)) + s.oy - this.terrain.oy);
    }
    const byGroup = new Map<number, PieceDef[]>();
    for (const p of level.pieces) {
      const arr = byGroup.get(p.group);
      if (arr) arr.push(p);
      else byGroup.set(p.group, [p]);
    }
    for (const arr of byGroup.values()) arr.sort((a, b) => a.order - b.order);
    const seen = new Set([...byGroup.entries()].filter(([, ps]) => ps.every((p) => p.ground)).map(([g]) => g));
    for (const g of level.drawOrder) {
      const pieces = byGroup.get(g);
      if (!pieces || seen.has(g)) continue;
      seen.add(g);
      this.specs.push({ group: g, ground: false, pieces });
    }
    for (const [g, pieces] of byGroup) if (!seen.has(g)) this.specs.push({ group: g, ground: false, pieces });
    this.water = waterTiles(level);
    // Bounds: terrain plus headroom for tall objects.
    let x0 = this.terrain.ox;
    let y0 = this.terrain.oy;
    let x1 = this.terrain.ox + this.terrain.w;
    let y1 = this.terrain.oy + this.terrain.h;
    for (const p of level.pieces) {
      if (p.ground) continue;
      const mb = p.imgs ? imgBounds(p) : modelBounds(p.model);
      const px = Math.round(projX(p.x, p.y));
      const py = Math.round(projY(p.x, p.y, p.z));
      x0 = Math.min(x0, px + mb.x0);
      x1 = Math.max(x1, px + mb.x1);
      y0 = Math.min(y0, py + mb.y0);
      y1 = Math.max(y1, py + mb.y1);
    }
    y0 -= 16;
    x0 -= 16;
    x1 += 16;
    y1 += 16;
    this.bounds = { x: Math.floor(x0), y: Math.floor(y0), w: Math.ceil(x1 - x0), h: Math.ceil(y1 - y0) };
  }

  get count() {
    return this.specs.length;
  }

  sprite(p: PieceDef): Sprite {
    if (p.imgs) return imgSprite(p);
    const key = p.model.world ? `${p.kind}@${p.x},${p.y},${p.z}` : p.kind;
    return getSprite(key, p.model, p.x, p.y, p.z);
  }

  /** Build (once) the object at draw index `i`. */
  obj(i: number): SceneObject {
    const hit = this.built[i];
    if (hit) return hit;
    const spec = this.specs[i];
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    let sx = 0;
    let sy = 0;
    let n = 0;
    const parts: Part[] = spec.pieces.flatMap((def) => {
      const s = this.sprite(def);
      const x = Math.round(projX(def.x, def.y)) + s.ox;
      const y = Math.round(projY(def.x, def.y, def.z)) + s.oy;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x + s.w);
      y1 = Math.max(y1, y + s.h);
      // big parts are cut into their visible components (faces of walls, roof slopes, panels…)
      let total = 0;
      for (let i = 0; i < s.mask.length; i++) total += s.mask[i];
      const maxN = def.ground ? 1 : Math.max(1, Math.min(6, Math.round(total / 240)));
      // every part, ground included, becomes a little jigsaw of about eight ragged bits
      // (small parts get fewer, so no bit is a crumb)
      const partTarget = Math.max(MIN_BIT, total / 8);
      const regions = def.layers || def.imgs
        ? splitLayers(s, def.layers?.of ?? [0], def.layers?.names ?? [def.name], 8, MIN_BIT, hashSeed(def.id))
        : def.ground
          ? splitSprite(s, 1, Infinity, partTarget, hashSeed(def.id))
          : splitSprite(s, maxN, Math.max(60, total / (maxN * 2.6)), partTarget, hashSeed(def.id));
      return regions.map((r, k) => {
        sx += x + r.cx;
        sy += y + r.cy;
        n++;
        const id = k === 0 ? def.id : `${def.id}#${k}`;
        const name = def.layers || def.imgs ? r.label : regions.length > 1 ? `${def.name} (${r.label})` : def.name;
        const part: Part = { id, obj: i, def, kind: k === 0 ? def.kind : `${def.kind}#${k}`, name, canvas: r.canvas, x, y, w: s.w, h: s.h, mask: r.mask, cx: r.cx, cy: r.cy, box: maskBox(r.mask, s.w, s.h) };
        this.partIndex.set(part.id, part);
        return part;
      });
    });
    const o: SceneObject = {
      index: i,
      group: spec.group,
      ground: spec.ground,
      parts,
      x: x0,
      y: y0,
      w: Math.max(1, x1 - x0),
      h: Math.max(1, y1 - y0),
      cx: sx / n - x0,
      cy: sy / n - y0,
      walk: spec.pieces[0].walk,
    };
    this.built[i] = o;
    return o;
  }

  /** All parts of the level (renders every sprite). */
  allParts(): Part[] {
    const out: Part[] = [];
    for (let i = 0; i < this.specs.length; i++) out.push(...this.obj(i).parts);
    return out;
  }

  part(id: string): Part | undefined {
    return this.partIndex.get(id);
  }

  /** Visual centre of a part in world coordinates. */
  center(p: Part): [number, number] {
    return [p.x + p.cx, p.y + p.cy];
  }

  /** The whole finished object as one image (people walking about). */
  figure(o: SceneObject): HTMLCanvasElement {
    if (o.figure) return o.figure;
    const c = document.createElement('canvas');
    c.width = o.w;
    c.height = o.h;
    const g = c.getContext('2d')!;
    for (const p of o.parts) g.drawImage(p.canvas, p.x - o.x, p.y - o.y);
    o.figure = c;
    return c;
  }

  /** White silhouette of a finished object, used for the "comes to life" flash. */
  private flash(o: SceneObject): HTMLCanvasElement {
    if (o.flash) return o.flash;
    const c = document.createElement('canvas');
    c.width = o.w;
    c.height = o.h;
    const g = c.getContext('2d')!;
    const img = g.createImageData(o.w, o.h);
    const d = new Uint32Array(img.data.buffer);
    for (const p of o.parts) {
      const dx = p.x - o.x;
      const dy = p.y - o.y;
      for (let y = 0; y < p.h; y++)
        for (let x = 0; x < p.w; x++) if (p.mask[y * p.w + x]) d[(y + dy) * o.w + x + dx] = 0xffffffff;
    }
    g.putImageData(img, 0, 0);
    o.flash = c;
    return c;
  }

  private sil = new Map<string, HTMLCanvasElement>();

  /** Flat silhouette of one part (black for the stage outlines, white for hints). */
  silhouette(p: Part, color = 0xff1a141c): HTMLCanvasElement {
    const key = p.id + ':' + color;
    const hit = this.sil.get(key);
    if (hit) return hit;
    const c = document.createElement('canvas');
    c.width = p.w;
    c.height = p.h;
    const g = c.getContext('2d')!;
    const img = g.createImageData(p.w, p.h);
    const d = new Uint32Array(img.data.buffer);
    for (let i = 0; i < p.w * p.h; i++) if (p.mask[i]) d[i] = color;
    g.putImageData(img, 0, 0);
    this.sil.set(key, c);
    return c;
  }

  /** Is every part of the object placed? */
  isDone(o: SceneObject, placed: Set<string> | 'all') {
    return placed === 'all' || o.parts.every((s) => placed.has(s.id));
  }

  /** Draw the scene into a context whose origin is the world screen origin. */
  draw(g: CanvasRenderingContext2D, st: DrawState) {
    const t = this.terrain;
    g.drawImage(t.canvas, t.ox, t.oy);
    const all = st.placed === 'all';
    // black shapes go underneath the placed pieces of their layer (ground, then objects),
    // so a piece you have placed is never hidden by one
    const shapes = (ground: boolean) => {
      if (all || !st.shadows) return;
      for (let i = 0; i < this.specs.length; i++) {
        if (this.specs[i].ground !== ground) continue;
        for (const p of this.obj(i).parts) if (st.shadows.has(p.id) && !(st.placed as Set<string>).has(p.id)) g.drawImage(this.silhouette(p), p.x, p.y);
      }
    };
    shapes(true);
    let objectsStarted = false;
    for (let i = 0; i < this.specs.length; i++) {
      if (!objectsStarted && !this.specs[i].ground) {
        objectsStarted = true;
        shapes(false);
      }
      const o = this.obj(i);
      if (st.live?.has(i)) continue;
      for (const p of o.parts) {
        if (!all && !(st.placed as Set<string>).has(p.id)) continue;
        const start = st.anims.get(p.id);
        if (start !== undefined) {
          const k = Math.min(1, (st.now - start) / DROP_MS);
          const dy = Math.round((1 - easeOutBack(k)) * (o.ground ? -16 : -44));
          g.globalAlpha = Math.min(1, 0.35 + k * 1.5);
          g.drawImage(p.canvas, p.x, p.y + dy);
          g.globalAlpha = 1;
        } else g.drawImage(p.canvas, p.x, p.y);
      }
      const pop = st.anims.get('o' + o.group);
      if (pop !== undefined && st.now >= pop) {
        const k = Math.min(1, (st.now - pop) / POP_MS);
        g.globalAlpha = Math.max(0, 0.7 * (1 - k) * (1 - k));
        g.drawImage(this.flash(o), o.x, o.y);
        g.globalAlpha = 1;
      }
    }
    if (!objectsStarted) shapes(false);
  }
}

function maskBox(m: Uint8Array, w: number, h: number): Rect {
  let x0 = w;
  let y0 = h;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (m[y * w + x]) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  return x1 < 0 ? { x: 0, y: 0, w, h } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
