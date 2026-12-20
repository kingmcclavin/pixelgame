import { modelBounds, projX, projY, RES, type HiImage, type Sprite } from '../engine/raster';
import { getSprite } from '../engine/sprites';
import { splitLayers, splitSprite } from './split';
import { waterTiles } from './terrain';
import { drawGround, paintGround } from './kenney/ground';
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
  /** RES× picture of the part (made on first use) and, for a part's biggest bit, its contact shadow */
  hi?: HiImage;
  sh?: HiImage;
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
  /** draw the sharp RES× pictures (on screen) instead of the 1× ones (thumbnails) */
  hi?: boolean;
  /** world rectangle in view: anything outside is skipped */
  view?: Rect;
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

  private hiGround?: HiImage[];

  /** The ground at RES×, in chunks small enough for a phone's canvas limits. */
  private groundHi(): HiImage[] {
    if (this.hiGround) return this.hiGround;
    const t = this.terrain;
    const flat = this.level.pieces.filter((p) => p.ground).sort((a, b) => a.x + a.y - (b.x + b.y));
    const C = Math.floor(2040 / RES);
    const out: HiImage[] = [];
    for (let cy = 0; cy < t.h; cy += C)
      for (let cx = 0; cx < t.w; cx += C) {
        const w = Math.min(C, t.w - cx);
        const h = Math.min(C, t.h - cy);
        const canvas = document.createElement('canvas');
        canvas.width = w * RES;
        canvas.height = h * RES;
        const g = canvas.getContext('2d')!;
        g.imageSmoothingQuality = 'high';
        g.setTransform(RES, 0, 0, RES, -(t.ox + cx) * RES, -(t.oy + cy) * RES);
        drawGround(g, this.level);
        for (const p of flat) {
          const s = this.sprite(p);
          const x = Math.round(projX(p.x, p.y)) + s.ox;
          const y = Math.round(projY(p.x, p.y, p.z)) + s.oy;
          const hi = s.hi?.();
          if (!hi) {
            g.drawImage(s.canvas, x, y);
            continue;
          }
          if (hi.shadow) g.drawImage(hi.shadow.canvas, x + hi.shadow.x, y + hi.shadow.y, hi.shadow.w, hi.shadow.h);
          g.drawImage(hi.canvas, x, y, s.w, s.h);
        }
        out.push({ canvas, x: t.ox + cx, y: t.oy + cy, w, h });
      }
    this.hiGround = out;
    return out;
  }

  /** The sharp picture of a part (made, with its siblings, on first use). */
  hiOf(p: Part): HiImage {
    if (p.hi) return p.hi;
    const o = this.obj(p.obj);
    const sibs = o.parts.filter((q) => q.def === p.def);
    const s = this.sprite(p.def);
    const made = s.hi?.();
    if (!made) {
      for (const q of sibs) q.hi = { canvas: q.canvas, x: 0, y: 0, w: q.w, h: q.h };
      return p.hi!;
    }
    const W = s.w;
    const H = s.h;
    const N = W * H;
    // which bit owns each 1× pixel; the soft rim just outside the mask goes to its neighbour
    const owner = new Int16Array(N).fill(-1);
    sibs.forEach((q, k) => {
      for (let i = 0; i < N; i++) if (q.mask[i]) owner[i] = k;
    });
    for (let pass = 0; pass < 2; pass++) {
      const prev = owner.slice();
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const i = y * W + x;
          if (prev[i] >= 0) continue;
          for (let dy = -1; dy <= 1 && owner[i] < 0; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const nx = x + dx;
              const ny = y + dy;
              if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
              const n = prev[ny * W + nx];
              if (n >= 0) {
                owner[i] = n;
                break;
              }
            }
        }
    }
    const HW = made.canvas.width;
    const src = new Uint32Array(made.canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, HW, made.canvas.height).data.buffer);
    sibs.forEach((q, k) => {
      let x0 = W;
      let y0 = H;
      let x1 = -1;
      let y1 = -1;
      for (let i = 0; i < N; i++)
        if (owner[i] === k) {
          const x = i % W;
          const y = (i / W) | 0;
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      if (x1 < 0) {
        x0 = y0 = 0;
        x1 = y1 = 0;
      }
      // one 1× pixel of slack: bits overlap their neighbours a hair, so no seams show between them
      x0 = Math.max(0, x0 - 1);
      y0 = Math.max(0, y0 - 1);
      x1 = Math.min(W - 1, x1 + 1);
      y1 = Math.min(H - 1, y1 + 1);
      const bw = x1 - x0 + 1;
      const bh = y1 - y0 + 1;
      const canvas = document.createElement('canvas');
      canvas.width = bw * RES;
      canvas.height = bh * RES;
      const g = canvas.getContext('2d')!;
      const img = g.createImageData(canvas.width, canvas.height);
      const d = new Uint32Array(img.data.buffer);
      const HH = made.canvas.height;
      const own = (sx: number, sy: number) => (sx < 0 || sy < 0 || sx >= HW || sy >= HH ? -1 : owner[((sy / RES) | 0) * W + ((sx / RES) | 0)]);
      for (let Y = 0; Y < canvas.height; Y++) {
        const sy = y0 * RES + Y;
        for (let X = 0; X < canvas.width; X++) {
          const sx = x0 * RES + X;
          const o = own(sx, sy);
          if (o < 0) continue;
          // its own pixels, plus a one-pixel overlap onto a neighbouring bit
          if (o === k || own(sx - 1, sy) === k || own(sx + 1, sy) === k || own(sx, sy - 1) === k || own(sx, sy + 1) === k) d[Y * canvas.width + X] = src[sy * HW + sx];
        }
      }
      g.putImageData(img, 0, 0);
      q.hi = { canvas, x: x0, y: y0, w: bw, h: bh };
      // the contact shadow goes with the biggest bit, as in the 1× picture
      if (k === 0) q.sh = made.shadow;
    });
    return p.hi!;
  }

  /** Draw one part at its place (offset by dx, dy). */
  drawPart(g: CanvasRenderingContext2D, p: Part, hi: boolean, dx = 0, dy = 0) {
    if (!hi) {
      g.drawImage(p.canvas, p.x + dx, p.y + dy);
      return;
    }
    const h = this.hiOf(p);
    if (p.sh) g.drawImage(p.sh.canvas, p.x + p.sh.x + dx, p.y + p.sh.y + dy, p.sh.w, p.sh.h);
    g.drawImage(h.canvas, p.x + h.x + dx, p.y + h.y + dy, h.w, h.h);
  }

  private silHi = new Map<string, HTMLCanvasElement>();

  /** Draw a part's flat silhouette (black for the stage outlines, white for hints). */
  drawSilhouette(g: CanvasRenderingContext2D, p: Part, hi: boolean, color = 0xff1a141c) {
    if (!hi) {
      g.drawImage(this.silhouette(p, color), p.x, p.y);
      return;
    }
    const h = this.hiOf(p);
    const key = p.id + ':' + color;
    let c = this.silHi.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = h.canvas.width;
      c.height = h.canvas.height;
      const sg = c.getContext('2d')!;
      sg.drawImage(h.canvas, 0, 0);
      sg.globalCompositeOperation = 'source-in';
      sg.fillStyle = `rgb(${color & 255},${(color >> 8) & 255},${(color >> 16) & 255})`;
      sg.fillRect(0, 0, c.width, c.height);
      this.silHi.set(key, c);
    }
    g.drawImage(c, p.x + h.x, p.y + h.y, h.w, h.h);
  }

  private figHi = new Map<number, HTMLCanvasElement>();

  /** The whole finished object as one sharp image (people walking about), drawn at o.x, o.y. */
  drawFigure(g: CanvasRenderingContext2D, o: SceneObject, x: number, y: number) {
    let c = this.figHi.get(o.index);
    if (!c) {
      c = document.createElement('canvas');
      c.width = o.w * RES;
      c.height = o.h * RES;
      const fg = c.getContext('2d')!;
      fg.imageSmoothingQuality = 'high';
      fg.setTransform(RES, 0, 0, RES, -o.x * RES, -o.y * RES);
      for (const p of o.parts) this.drawPart(fg, p, true);
      this.figHi.set(o.index, c);
    }
    g.drawImage(c, x, y, o.w, o.h);
  }

  private flashHi = new Map<number, HTMLCanvasElement>();

  private flashOf(o: SceneObject, hi: boolean): [HTMLCanvasElement, number] {
    if (!hi) return [this.flash(o), 1];
    let c = this.flashHi.get(o.index);
    if (!c) {
      c = document.createElement('canvas');
      c.width = o.w * RES;
      c.height = o.h * RES;
      const fg = c.getContext('2d')!;
      fg.setTransform(RES, 0, 0, RES, -o.x * RES, -o.y * RES);
      for (const p of o.parts) {
        const h = this.hiOf(p);
        fg.drawImage(h.canvas, p.x + h.x, p.y + h.y, h.w, h.h);
      }
      fg.setTransform(1, 0, 0, 1, 0, 0);
      fg.globalCompositeOperation = 'source-in';
      fg.fillStyle = '#fff';
      fg.fillRect(0, 0, c.width, c.height);
      this.flashHi.set(o.index, c);
    }
    return [c, RES];
  }

  /** Draw the scene into a context whose origin is the world screen origin. */
  draw(g: CanvasRenderingContext2D, st: DrawState) {
    const hi = !!st.hi;
    const v = st.view;
    const seen = (x: number, y: number, w: number, h: number) => !v || (x < v.x + v.w && x + w > v.x && y < v.y + v.h && y + h > v.y);
    const t = this.terrain;
    if (hi) {
      for (const c of this.groundHi()) if (seen(c.x, c.y, c.w, c.h)) g.drawImage(c.canvas, c.x, c.y, c.w, c.h);
    } else g.drawImage(t.canvas, t.ox, t.oy);
    const all = st.placed === 'all';
    // black shapes go underneath the placed pieces of their layer (ground, then objects),
    // so a piece you have placed is never hidden by one
    const shapes = (ground: boolean) => {
      if (all || !st.shadows) return;
      for (let i = 0; i < this.specs.length; i++) {
        if (this.specs[i].ground !== ground) continue;
        const o = this.obj(i);
        if (!seen(o.x, o.y, o.w, o.h)) continue;
        for (const p of o.parts) if (st.shadows.has(p.id) && !(st.placed as Set<string>).has(p.id)) this.drawSilhouette(g, p, hi);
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
      if (!seen(o.x, o.y - 48, o.w, o.h + 64)) continue;
      for (const p of o.parts) {
        if (!all && !(st.placed as Set<string>).has(p.id)) continue;
        const start = st.anims.get(p.id);
        if (start !== undefined) {
          const k = Math.min(1, (st.now - start) / DROP_MS);
          const dy = (1 - easeOutBack(k)) * (o.ground ? -16 : -44);
          g.globalAlpha = Math.min(1, 0.35 + k * 1.5);
          this.drawPart(g, p, hi, 0, hi ? dy : Math.round(dy));
          g.globalAlpha = 1;
        } else this.drawPart(g, p, hi);
      }
      const pop = st.anims.get('o' + o.group);
      if (pop !== undefined && st.now >= pop) {
        const k = Math.min(1, (st.now - pop) / POP_MS);
        g.globalAlpha = Math.max(0, 0.7 * (1 - k) * (1 - k));
        g.drawImage(this.flashOf(o, hi)[0], o.x, o.y, o.w, o.h);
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
