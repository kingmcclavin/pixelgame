import type { Sprite } from '../engine/raster';

/** One component piece cut out of a part's sprite (same size and origin as the sprite). */
export interface Region {
  canvas: HTMLCanvasElement;
  mask: Uint8Array;
  cx: number;
  cy: number;
  area: number;
  label: string;
}

/** face class of a pixel: 0 top, 1 right side (+x), 2 left side (+y), 3 curved, 4 panel */
function faceClass(f: number) {
  return f < 3 ? f : f === 10 ? 3 : 4;
}

/**
 * Cut a sprite into its visible components: each face of each primitive is a
 * candidate piece; slivers merge into the neighbour they share most edge with,
 * until every piece is comfortably sized.
 */
export function splitSprite(s: Sprite, maxPieces: number, minArea: number): Region[] {
  const { w: W, h: H, mask } = s;
  const N = W * H;
  let total = 0;
  for (let i = 0; i < N; i++) total += mask[i];
  if (!s.pid || !s.fid || maxPieces < 2 || total < minArea * 2) return [whole(s, total)];
  // 1. key per pixel: primitive × face; outline pixels inherit a neighbour's key
  const key = new Int32Array(N).fill(-1);
  for (let i = 0; i < N; i++) if (mask[i] && s.pid[i] >= 0) key[i] = s.pid[i] * 8 + faceClass(s.fid[i]);
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (let i = 0; i < N; i++) {
      if (!mask[i] || key[i] >= 0) continue;
      const x = i % W;
      const n = x > 0 && key[i - 1] >= 0 ? i - 1 : x < W - 1 && key[i + 1] >= 0 ? i + 1 : i >= W && key[i - W] >= 0 ? i - W : i + W < N && key[i + W] >= 0 ? i + W : -1;
      if (n >= 0) {
        key[i] = key[n];
        changed = true;
      }
    }
    if (!changed) break;
  }
  for (let i = 0; i < N; i++) if (mask[i] && key[i] < 0) key[i] = 0;
  // 2. connected components of equal key
  const comp = new Int32Array(N).fill(-1);
  const area: number[] = [];
  const faceOf: number[] = [];
  const stack: number[] = [];
  for (let i = 0; i < N; i++) {
    if (!mask[i] || comp[i] >= 0) continue;
    const c = area.length;
    area.push(0);
    faceOf.push(key[i] & 7);
    comp[i] = c;
    stack.push(i);
    while (stack.length) {
      const j = stack.pop()!;
      area[c]++;
      const x = j % W;
      for (const n of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W]) {
        if (n < 0 || n >= N || !mask[n] || comp[n] >= 0 || key[n] !== key[j]) continue;
        comp[n] = c;
        stack.push(n);
      }
    }
  }
  // 3. merge the weakest component into its best neighbour until sizes are fine
  const alive = new Set(area.map((_, i) => i));
  const pix: number[][] = area.map(() => []);
  for (let i = 0; i < N; i++) if (comp[i] >= 0) pix[comp[i]].push(i);
  // only a piece's solid interior counts, so slivers and rims merge away
  const score = (c: number) => {
    let inner = 0;
    for (const i of pix[c]) {
      const x = i % W;
      if (x > 0 && x < W - 1 && i >= W && i + W < N && comp[i - 1] === c && comp[i + 1] === c && comp[i - W] === c && comp[i + W] === c) inner++;
    }
    return inner * 2;
  };
  const sc = new Map<number, number>();
  for (const c of alive) sc.set(c, score(c));
  for (let guard = 0; guard < 400; guard++) {
    let small = -1;
    let sm = Infinity;
    for (const c of alive) {
      const v = sc.get(c)!;
      if (v < sm || (v === sm && area[c] < area[small])) {
        sm = v;
        small = c;
      }
    }
    if (alive.size <= 1 || (sm >= minArea && alive.size <= maxPieces)) break;
    const px = pix[small];
    const border = new Map<number, number>();
    for (const j of px) {
      const x = j % W;
      for (const n of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W]) {
        if (n < 0 || n >= N || !mask[n]) continue;
        const c = comp[n];
        if (c !== small) border.set(c, (border.get(c) ?? 0) + 1);
      }
    }
    let to = -1;
    for (const [c, n] of border) if (to < 0 || n > border.get(to)!) to = c;
    if (to < 0) for (const c of alive) if (c !== small && (to < 0 || area[c] > area[to])) to = c;
    for (const j of px) comp[j] = to;
    for (const j of px) pix[to].push(j);
    pix[small] = [];
    area[to] += area[small];
    if (area[small] > area[to] - area[small]) faceOf[to] = faceOf[small];
    alive.delete(small);
    sc.delete(small);
    sc.set(to, score(to));
  }
  if (alive.size <= 1) return [whole(s, total)];
  // 4. build region sprites; cast shadow goes with the largest piece
  const ids = [...alive].sort((a, b) => area[b] - area[a]);
  const src = s.canvas.getContext('2d')!.getImageData(0, 0, W, H);
  const sd = new Uint32Array(src.data.buffer);
  const out: Region[] = [];
  let ocx = 0;
  let ocy = 0;
  for (let i = 0; i < N; i++)
    if (mask[i]) {
      ocx += i % W;
      ocy += (i / W) | 0;
    }
  ocx /= total;
  ocy /= total;
  const used = new Map<string, number>();
  ids.forEach((c, k) => {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const g = canvas.getContext('2d')!;
    const img = g.createImageData(W, H);
    const d = new Uint32Array(img.data.buffer);
    const m = new Uint8Array(N);
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (let i = 0; i < N; i++) {
      if (comp[i] === c) {
        d[i] = sd[i];
        m[i] = 1;
        sx += i % W;
        sy += (i / W) | 0;
        n++;
      } else if (k === 0 && !mask[i] && sd[i] >>> 24) d[i] = sd[i];
    }
    g.putImageData(img, 0, 0);
    const cx = sx / n;
    const cy = sy / n;
    const f = faceOf[c];
    let label = f === 0 ? 'top' : f === 1 ? 'right side' : f === 2 ? 'left side' : Math.abs(cx - ocx) > Math.abs(cy - ocy) ? (cx < ocx ? 'left' : 'right') : cy < ocy ? 'upper' : 'lower';
    const u = (used.get(label) ?? 0) + 1;
    used.set(label, u);
    if (u > 1) label += ` ${u}`;
    out.push({ canvas, mask: m, cx, cy, area: n, label });
  });
  return out;
}

function whole(s: Sprite, area: number): Region {
  return { canvas: s.canvas, mask: s.mask, cx: s.cx, cy: s.cy, area, label: '' };
}
