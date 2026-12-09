import { modelBounds, projX, projY, type Sprite } from '../engine/raster';
import { getSprite, makeGhost, makeGlow } from '../engine/sprites';
import { terrainModel, waterTiles } from './terrain';
import type { LevelDef, PieceDef } from './types';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DrawState {
  placed: Set<string>;
  available: Set<string>;
  ghosts: boolean;
  anims: Map<string, number>; // piece id → start time (ms)
  now: number;
  hidden?: Set<string>;
}

export const DROP_MS = 420;

function easeOutBack(t: number) {
  const c1 = 1.9;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/** Holds the sprites of one level and draws it back-to-front. */
export class Scene {
  readonly terrain: Sprite;
  readonly bounds: Rect;
  readonly ground: PieceDef[];
  readonly objects: PieceDef[];
  readonly byId = new Map<string, PieceDef>();
  readonly water: [number, number][];
  private ghosts = new Map<string, HTMLCanvasElement>();
  private glows = new Map<string, { canvas: HTMLCanvasElement; pad: number }>();

  constructor(readonly level: LevelDef) {
    this.terrain = getSprite('terrain:' + level.id, terrainModel(level));
    for (const p of level.pieces) this.byId.set(p.id, p);
    this.ground = level.pieces.filter((p) => p.ground).sort((a, b) => a.x + a.y - (b.x + b.y));
    const rank = new Map<number, number>();
    level.drawOrder.forEach((g, i) => rank.set(g, i));
    this.objects = level.pieces
      .filter((p) => !p.ground)
      .sort((a, b) => (rank.get(a.group)! - rank.get(b.group)!) || a.order - b.order);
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

  sprite(p: PieceDef): Sprite {
    const key = p.model.world ? `${p.kind}@${p.x},${p.y},${p.z}` : p.kind;
    return getSprite(key, p.model, p.x, p.y, p.z);
  }

  /** Top-left of a piece sprite in world screen coordinates. */
  origin(p: PieceDef): [number, number] {
    const s = this.sprite(p);
    return [Math.round(projX(p.x, p.y)) + s.ox, Math.round(projY(p.x, p.y, p.z)) + s.oy];
  }

  rect(p: PieceDef): Rect {
    const s = this.sprite(p);
    const [x, y] = this.origin(p);
    return { x, y, w: s.w, h: s.h };
  }

  /** Visual centre of the piece (centre of its opaque pixels). */
  center(p: PieceDef): [number, number] {
    const s = this.sprite(p);
    const [x, y] = this.origin(p);
    return [x + s.cx, y + s.cy];
  }

  ghost(p: PieceDef): HTMLCanvasElement {
    const key = p.model.world ? p.id : p.kind;
    let g = this.ghosts.get(key);
    if (!g) {
      g = makeGhost(this.sprite(p));
      this.ghosts.set(key, g);
    }
    return g;
  }

  glow(p: PieceDef) {
    const key = p.model.world ? p.id : p.kind;
    let g = this.glows.get(key);
    if (!g) {
      g = makeGlow(this.sprite(p));
      this.glows.set(key, g);
    }
    return g;
  }

  /** Distance (world px) from a point to the nearest opaque pixel of a piece. */
  distanceTo(p: PieceDef, wx: number, wy: number, maxR: number): number {
    const s = this.sprite(p);
    const [ox, oy] = this.origin(p);
    const lx = Math.round(wx - ox);
    const ly = Math.round(wy - oy);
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

  /** Draw the scene into a context whose origin is the world screen origin. */
  draw(g: CanvasRenderingContext2D, st: DrawState) {
    const t = this.terrain;
    g.drawImage(t.canvas, t.ox, t.oy);
    const drawPiece = (p: PieceDef) => {
      if (st.hidden?.has(p.id)) return;
      if (st.placed.has(p.id)) {
        const s = this.sprite(p);
        const [x, y] = this.origin(p);
        const start = st.anims.get(p.id);
        if (start !== undefined) {
          const k = Math.min(1, (st.now - start) / DROP_MS);
          const e = easeOutBack(k);
          const dy = Math.round((1 - e) * -26);
          g.globalAlpha = Math.min(1, 0.35 + k * 1.5);
          g.drawImage(s.canvas, x, y + dy);
          g.globalAlpha = 1;
        } else g.drawImage(s.canvas, x, y);
      } else if (st.ghosts && st.available.has(p.id)) {
        const [x, y] = this.origin(p);
        g.drawImage(this.ghost(p), x, y);
      }
    };
    for (const p of this.ground) drawPiece(p);
    for (const p of this.objects) drawPiece(p);
  }
}
