import type { Model } from './model';
import { renderModel, type Sprite } from './raster';

const cache = new Map<string, Sprite>();

export function getSprite(key: string, model: Model, offX = 0, offY = 0, offZ = 0): Sprite {
  let s = cache.get(key);
  if (!s) {
    s = renderModel(model, { offX, offY, offZ });
    cache.set(key, s);
  }
  return s;
}

/** Translucent "blueprint" silhouette of a sprite (object pixels only). */
export function makeGhost(s: Sprite): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = s.w;
  c.height = s.h;
  const g = c.getContext('2d')!;
  const img = g.createImageData(s.w, s.h);
  const d = new Uint32Array(img.data.buffer);
  const { mask, w, h } = s;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!mask[i]) continue;
      const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1 || !mask[i - 1] || !mask[i + 1] || !mask[i - w] || !mask[i + w];
      if (edge) d[i] = ((x + y) & 1) === 0 ? (235 << 24) | (255 << 16) | (255 << 8) | 255 : (150 << 24) | (255 << 16) | (240 << 8) | 225;
      else d[i] = (95 << 24) | (70 << 16) | (40 << 8) | 30;
    }
  g.putImageData(img, 0, 0);
  return c;
}

/** Glowing outline ring (2px) around a sprite, used to highlight targets. */
export function makeGlow(s: { w: number; h: number; mask: Uint8Array }, rgb: [number, number, number] = [255, 236, 120]): { canvas: HTMLCanvasElement; pad: number } {
  const pad = 3;
  const W = s.w + pad * 2;
  const H = s.h + pad * 2;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const img = g.createImageData(W, H);
  const d = new Uint32Array(img.data.buffer);
  const m = (x: number, y: number) => {
    const sx = x - pad;
    const sy = y - pad;
    return sx >= 0 && sy >= 0 && sx < s.w && sy < s.h && s.mask[sy * s.w + sx] === 1;
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (m(x, y)) {
        continue;
      }
      let best = 9;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) <= 2 && m(x + dx, y + dy)) best = Math.min(best, Math.abs(dx) + Math.abs(dy));
      if (best === 1) d[y * W + x] = (255 << 24) | (rgb[2] << 16) | (rgb[1] << 8) | rgb[0];
      else if (best === 2) d[y * W + x] = (120 << 24) | (rgb[2] << 16) | (rgb[1] << 8) | rgb[0];
    }
  g.putImageData(img, 0, 0);
  return { canvas: c, pad };
}

export function clearSpriteCache() {
  cache.clear();
}
