import { rng, vnoise } from './noise';

/**
 * Cut an object mask into `k` irregular, connected shards.
 * Returns a label per pixel (-1 outside the mask) and the shard count.
 * Deterministic for a given mask + seed, so identical objects shatter identically.
 */
export function shatter(mask: Uint8Array, w: number, h: number, k: number, seed: number): { labels: Int16Array; count: number } {
  const N = w * h;
  const labels = new Int16Array(N).fill(-1);
  const px: number[] = [];
  for (let i = 0; i < N; i++) if (mask[i]) px.push(i);
  if (!px.length) return { labels, count: 0 };
  k = Math.max(1, Math.min(k, Math.floor(px.length / 24) || 1));
  if (k === 1) {
    for (const i of px) labels[i] = 0;
    return { labels, count: 1 };
  }
  const rand = rng(seed);
  // sample of pixels for seeding / Lloyd iterations
  const stride = Math.max(1, Math.floor(px.length / 1500));
  const sample: number[] = [];
  for (let j = 0; j < px.length; j += stride) sample.push(px[j]);
  const sx = sample.map((i) => i % w);
  const sy = sample.map((i) => (i / w) | 0);
  // farthest-point seeding
  const cx: number[] = [];
  const cy: number[] = [];
  const first = Math.floor(rand() * sample.length);
  cx.push(sx[first]);
  cy.push(sy[first]);
  const best = new Float64Array(sample.length).fill(Infinity);
  while (cx.length < k) {
    const c = cx.length - 1;
    let far = 0;
    let fd = -1;
    for (let j = 0; j < sample.length; j++) {
      const d = (sx[j] - cx[c]) ** 2 + (sy[j] - cy[c]) ** 2;
      if (d < best[j]) best[j] = d;
      if (best[j] > fd) {
        fd = best[j];
        far = j;
      }
    }
    cx.push(sx[far]);
    cy.push(sy[far]);
  }
  // a few Lloyd iterations for evenly sized pieces
  for (let it = 0; it < 4; it++) {
    const ax = new Float64Array(k);
    const ay = new Float64Array(k);
    const an = new Float64Array(k);
    for (let j = 0; j < sample.length; j++) {
      let bi = 0;
      let bd = Infinity;
      for (let c = 0; c < k; c++) {
        const d = (sx[j] - cx[c]) ** 2 + (sy[j] - cy[c]) ** 2;
        if (d < bd) {
          bd = d;
          bi = c;
        }
      }
      ax[bi] += sx[j];
      ay[bi] += sy[j];
      an[bi]++;
    }
    for (let c = 0; c < k; c++)
      if (an[c]) {
        cx[c] = ax[c] / an[c];
        cy[c] = ay[c] / an[c];
      }
  }
  // assign with jagged, noisy borders
  const amp = 3.2;
  for (const i of px) {
    const x = i % w;
    const y = (i / w) | 0;
    let bi = 0;
    let bd = Infinity;
    for (let c = 0; c < k; c++) {
      const d = Math.hypot(x - cx[c], y - cy[c]) + (vnoise(x / 4.5, y / 4.5, seed + c * 101) - 0.5) * 2 * amp + (vnoise(x / 1.6, y / 1.6, seed + c * 7) - 0.5) * 1.6;
      if (d < bd) {
        bd = d;
        bi = c;
      }
    }
    labels[i] = bi;
  }
  // make each shard a single connected piece; stray islands join a neighbour
  const minSize = Math.max(18, Math.floor((px.length / k) * 0.22));
  for (let pass = 0; pass < 4; pass++) {
    if (!cleanup(labels, w, h, k, minSize)) break;
  }
  // compact label ids
  const remap = new Map<number, number>();
  const order: [number, number, number][] = [];
  const sumX = new Float64Array(k);
  const sumY = new Float64Array(k);
  const cnt = new Float64Array(k);
  for (const i of px) {
    const l = labels[i];
    sumX[l] += i % w;
    sumY[l] += (i / w) | 0;
    cnt[l]++;
  }
  for (let c = 0; c < k; c++) if (cnt[c]) order.push([c, sumY[c] / cnt[c], sumX[c] / cnt[c]]);
  order.sort((a, b) => a[1] - b[1] || a[2] - b[2]);
  order.forEach(([c], n) => remap.set(c, n));
  for (const i of px) labels[i] = remap.get(labels[i])!;
  return { labels, count: order.length };
}

/** One cleanup pass. Returns true if anything changed. */
function cleanup(labels: Int16Array, w: number, h: number, k: number, minSize: number): boolean {
  const N = w * h;
  const comp = new Int32Array(N).fill(-1);
  const comps: { label: number; pixels: number[] }[] = [];
  const stack: number[] = [];
  for (let i = 0; i < N; i++) {
    if (labels[i] < 0 || comp[i] >= 0) continue;
    const l = labels[i];
    const id = comps.length;
    const pixels: number[] = [];
    comp[i] = id;
    stack.push(i);
    while (stack.length) {
      const p = stack.pop()!;
      pixels.push(p);
      const x = p % w;
      const nb = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w];
      for (const q of nb) {
        if (q < 0 || q >= N || comp[q] >= 0 || labels[q] !== l) continue;
        comp[q] = id;
        stack.push(q);
      }
    }
    comps.push({ label: l, pixels });
  }
  // largest component per label
  const biggest = new Array(k).fill(-1);
  comps.forEach((c, id) => {
    const b = biggest[c.label];
    if (b < 0 || comps[b].pixels.length < c.pixels.length) biggest[c.label] = id;
  });
  let changed = false;
  const sizeOf = new Array(k).fill(0);
  for (const c of comps) sizeOf[c.label] += c.pixels.length;
  // sort smallest first so slivers are absorbed before larger decisions
  const ids = comps.map((_, i) => i).sort((a, b) => comps[a].pixels.length - comps[b].pixels.length);
  for (const id of ids) {
    const c = comps[id];
    const isMain = biggest[c.label] === id;
    if (isMain && sizeOf[c.label] >= minSize) continue;
    // count borders with other labels
    const border = new Map<number, number>();
    for (const p of c.pixels) {
      const x = p % w;
      const nb = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w];
      for (const q of nb) {
        if (q < 0 || q >= N) continue;
        const l = labels[q];
        if (l >= 0 && l !== c.label) border.set(l, (border.get(l) ?? 0) + 1);
      }
    }
    let target = -1;
    let tb = 0;
    for (const [l, n] of border)
      if (n > tb) {
        tb = n;
        target = l;
      }
    if (target < 0) continue; // a detached part of the object itself: keep it
    for (const p of c.pixels) labels[p] = target;
    sizeOf[c.label] -= c.pixels.length;
    sizeOf[target] += c.pixels.length;
    changed = true;
  }
  return changed;
}

/** FNV-1a hash over 32-bit words. */
export function hashWords(data: Uint32Array, w: number, h: number): string {
  let a = 0x811c9dc5 ^ w;
  let b = 0x01000193 ^ (h * 2654435761);
  for (let i = 0; i < data.length; i++) {
    a = Math.imul(a ^ data[i], 0x01000193);
    b = Math.imul(b ^ (data[i] >>> 7) ^ i, 0x85ebca6b);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
