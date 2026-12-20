/**
 * Loads the Kenney sprite atlases and turns a piece's models into one sprite
 * (with a mask, and for houses a walls / roof label per pixel).
 */
import { projX, projY, RES, TW, type Sprite } from '../../engine/raster';
import type { ImgItem, PieceDef } from '../types';
import { parseKey, setFootSource, turnFoot, type Manifest, type SpriteMeta } from './catalog';

let manifest: Manifest | undefined;
let atlases: HTMLImageElement[] = [];
let labels: HTMLImageElement[] = [];
let loading: Promise<void> | undefined;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('Could not load ' + url));
    im.src = url;
  });
}

/** Load the manifest and atlases once (resolves immediately afterwards). */
export function loadKenney(): Promise<void> {
  if (!loading) {
    const base = `${import.meta.env.BASE_URL}assets/kenney/`;
    loading = (async () => {
      const m = (await (await fetch(base + 'manifest.json')).json()) as Manifest;
      [atlases, labels] = await Promise.all([Promise.all(m.atlases.map((f) => loadImage(base + f))), Promise.all(m.labels.map((f) => loadImage(base + f)))]);
      manifest = m;
      useManifest(m);
    })();
    loading.catch(() => (loading = undefined));
  }
  return loading;
}

export function kenneyReady() {
  return !!manifest;
}

/** Footprints come from the manifest (also used by tests that load it themselves). */
export function useManifest(m: Manifest) {
  manifest = m;
  setFootSource((key) => {
    const s = m.sprites[key];
    if (s) return s;
    // a turn or colour variant that was not rendered: use the plain model's footprint
    const p = parseKey(key);
    const base = m.sprites[`${p.kit}/${p.model}`];
    if (base) return turnFoot(base, p.rot);
    const any = anyVariant(m, p.kit, p.model, p.rot);
    return any ? (any.rot === p.rot ? any.s : turnFoot(any.s, (p.rot - any.rot + 4) % 4)) : undefined;
  });
}

/** Some rendered colour variant of a model, preferably in the same turn. */
function anyVariant(m: Manifest, kit: string, model: string, rot: number) {
  let found: { s: SpriteMeta; rot: number } | undefined;
  for (const k in m.sprites) {
    const q = parseKey(k);
    if (q.kit !== kit || q.model !== model) continue;
    if (q.rot === rot) return { s: m.sprites[k], rot };
    found ??= { s: m.sprites[k], rot: q.rot };
  }
  return found;
}

function meta(key: string): SpriteMeta {
  const sp = manifest?.sprites;
  // a variant that was not rendered falls back to the plain colours, then to the plain model
  const p = parseKey(key);
  const s = sp?.[key] ?? sp?.[`${p.kit}/${p.model}${p.rot ? '@' + p.rot : ''}`] ?? sp?.[`${p.kit}/${p.model}`] ?? (manifest && anyVariant(manifest, p.kit, p.model, p.rot)?.s);
  if (!s) throw new Error('Sprite not in atlas: ' + key);
  return s;
}

interface Placed {
  it: ImgItem;
  m: SpriteMeta;
  sx: number;
  sy: number;
  w: number;
  h: number;
}

function place(items: ImgItem[]): { list: Placed[]; x0: number; y0: number; x1: number; y1: number } {
  // back to front: by footprint centre depth, then height
  const order = [...items].sort((a, b) => a.f[0] + a.f[2] + a.f[1] + a.f[3] - (b.f[0] + b.f[2] + b.f[1] + b.f[3]) || a.z - b.z);
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  // the sheets are drawn larger than the game's 1× pixels (manifest.tile px per tile)
  const q = TW / (manifest?.tile ?? TW);
  const list = order.map((it) => {
    const m = meta(it.key);
    const k = it.k * q;
    const sx = projX(it.x, it.y) - m.ax * k;
    const sy = projY(it.x, it.y, it.z) - m.ay * k;
    const w = m.w * k;
    const h = m.h * k;
    x0 = Math.min(x0, sx);
    y0 = Math.min(y0, sy);
    x1 = Math.max(x1, sx + w);
    y1 = Math.max(y1, sy + h);
    return { it, m, sx, sy, w, h };
  });
  return { list, x0, y0, x1, y1 };
}

/** Screen bounds of a piece's models relative to its origin (for layout). */
export function imgBounds(def: PieceDef) {
  const p = place(def.imgs!);
  return { x0: p.x0 - 4, y0: p.y0 - 4, x1: p.x1 + 4, y1: p.y1 + 4 };
}

const cache = new Map<string, Sprite>();

export function clearImgCache() {
  cache.clear();
}

/** The piece's models drawn into one sprite, with a soft contact shadow under each. */
export function imgSprite(def: PieceDef): Sprite {
  const hit = cache.get(def.kind);
  if (hit) return hit;
  const { list, x0, y0, x1, y1 } = place(def.imgs!);
  const ox = Math.floor(x0) - 6;
  const oy = Math.floor(y0) - 4;
  const W = Math.ceil(x1) - ox + 6;
  const H = Math.ceil(y1) - oy + 4;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  for (const p of list) g.drawImage(atlases[p.m.a], p.m.x, p.m.y, p.m.w, p.m.h, p.sx - ox, p.sy - oy, p.w, p.h);
  const img = g.getImageData(0, 0, W, H);
  const N = W * H;
  const mask = new Uint8Array(N);
  let mx = 0;
  let my = 0;
  let mc = 0;
  for (let i = 0; i < N; i++)
    if (img.data[i * 4 + 3] >= 28) {
      mask[i] = 1;
      mx += i % W;
      my += (i / W) | 0;
      mc++;
    }
  // walls / roof label
  // one layer, or walls / roof
  const pid = new Int16Array(N).fill(-1);
  for (let i = 0; i < N; i++) if (mask[i]) pid[i] = 0;
  if (def.layers && list.some((p) => p.m.l)) {
    const lc = document.createElement('canvas');
    lc.width = W;
    lc.height = H;
    const lg = lc.getContext('2d', { willReadFrequently: true })!;
    for (const p of list) if (p.m.l) lg.drawImage(labels[p.m.a], p.m.x, p.m.y, p.m.w, p.m.h, p.sx - ox, p.sy - oy, p.w, p.h);
    const ld = lg.getImageData(0, 0, W, H).data;
    for (let i = 0; i < N; i++) if (mask[i]) pid[i] = ld[i * 4] >= 128 && ld[i * 4 + 3] >= 128 ? 1 : 0;
  }
  // contact shadows go underneath, outside the mask
  g.globalCompositeOperation = 'destination-over';
  shadows(g, list, ox, oy);
  g.globalCompositeOperation = 'source-over';
  const s: Sprite = { canvas, ox, oy, w: W, h: H, mask, cx: mc ? mx / mc : W / 2, cy: mc ? my / mc : H / 2, pid, hi: () => imgHi(list, ox, oy, W, H) };
  cache.set(def.kind, s);
  return s;
}

/**
 * The same picture at RES× for drawing on screen: the models alone, and their
 * contact shadows on a separate canvas (cropped; position in 1× pixels).
 */
function imgHi(list: Placed[], ox: number, oy: number, W: number, H: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(W * RES);
  canvas.height = Math.ceil(H * RES);
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.scale(RES, RES);
  for (const p of list) g.drawImage(atlases[p.m.a], p.m.x, p.m.y, p.m.w, p.m.h, p.sx - ox, p.sy - oy, p.w, p.h);
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [X, Y] of shadowPts(list, ox, oy).flat()) {
    x0 = Math.min(x0, X);
    y0 = Math.min(y0, Y);
    x1 = Math.max(x1, X);
    y1 = Math.max(y1, Y);
  }
  let shadow: { canvas: HTMLCanvasElement; x: number; y: number; w: number; h: number } | undefined;
  if (x1 > x0) {
    const sx = Math.floor(x0) - 1;
    const sy = Math.floor(y0) - 1;
    const sw = Math.ceil(x1) + 1 - sx;
    const sh = Math.ceil(y1) + 1 - sy;
    const sc = document.createElement('canvas');
    sc.width = sw * RES;
    sc.height = sh * RES;
    const sg = sc.getContext('2d')!;
    sg.scale(RES, RES);
    shadows(sg, list, ox + sx, oy + sy);
    shadow = { canvas: sc, x: sx, y: sy, w: sw, h: sh };
  }
  return { canvas, shadow };
}

function shadowPts(list: Placed[], ox: number, oy: number): [number, number][][] {
  return list.map((p) => {
    const [fx0, fy0, fx1, fy1] = p.it.f;
    const zb = p.it.z + p.m.z0 * p.it.k; // ground under the item
    const pad = 0.06;
    const pts: [number, number][] = [
      [fx0 - pad, fy0 - pad],
      [fx1 + pad, fy0 - pad],
      [fx1 + pad, fy1 + pad],
      [fx0 - pad, fy1 + pad],
    ];
    return pts.map(([x, y]) => [projX(x, y) - ox, projY(x, y, zb) - oy] as [number, number]);
  });
}

function shadows(g: CanvasRenderingContext2D, list: Placed[], ox: number, oy: number) {
  g.fillStyle = 'rgba(30, 50, 40, 0.2)';
  for (const pts of shadowPts(list, ox, oy)) {
    g.beginPath();
    pts.forEach(([X, Y], k) => (k ? g.lineTo(X, Y) : g.moveTo(X, Y)));
    g.closePath();
    g.fill();
  }
}
