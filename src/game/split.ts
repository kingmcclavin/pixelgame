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
export function splitSprite(s: Sprite, maxPieces: number, minArea: number, target = Infinity, seed = 1): Region[] {
  const { w: W, h: H, mask } = s;
  const N = W * H;
  let total = 0;
  for (let i = 0; i < N; i++) total += mask[i];
  if (!s.pid || !s.fid || total < Math.min(minArea * 2, target * 1.6)) return [whole(s, total)];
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
  // a single-piece part (ground) is one component whatever its markings
  if (maxPieces <= 1) for (let i = 0; i < N; i++) if (mask[i]) key[i] = 0;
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
  // 4. big components are cut again into irregular bits, each still inside one real component
  let rs = seed >>> 0 || 1;
  const rnd = () => ((rs = Math.imul(rs ^ (rs >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0) / 4294967296;
  for (const c of [...alive]) {
    const n = Math.min(8, Math.round(area[c] / target));
    if (n < 2) continue;
    const px = pix[c];
    // spread seeds: farthest-point sampling from a random start
    const seeds: number[] = [px[Math.floor(rnd() * px.length)]];
    const dist = new Float64Array(px.length).fill(Infinity);
    while (seeds.length < n) {
      const last = seeds[seeds.length - 1];
      const lx = last % W;
      const ly = (last / W) | 0;
      let bi = 0;
      for (let k = 0; k < px.length; k++) {
        const d = Math.hypot((px[k] % W) - lx, ((px[k] / W) | 0) - ly);
        if (d < dist[k]) dist[k] = d;
        if (dist[k] > dist[bi]) bi = k;
      }
      seeds.push(px[bi]);
    }
    // grow the bits from their seeds through the component, with a ragged front
    const owner = new Map<number, number>();
    const ids = seeds.map((_, k) => (k === 0 ? c : area.push(0) - 1));
    for (const id of ids) if (id !== c) {
      pix[id] = [];
      faceOf[id] = faceOf[c];
    }
    let front = seeds.map((p, k) => [p, k] as [number, number]);
    seeds.forEach((p, k) => owner.set(p, k));
    while (front.length) {
      const next: [number, number][] = [];
      for (const [j, k] of front) {
        if (rnd() < 0.45) {
          next.push([j, k]); // hold back sometimes: jagged, jigsaw-like edges
          continue;
        }
        const x = j % W;
        for (const nb of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W]) {
          if (nb < 0 || nb >= N || comp[nb] !== c || owner.has(nb)) continue;
          owner.set(nb, k);
          next.push([nb, k]);
        }
      }
      front = next;
    }
    for (const j of px) if (!owner.has(j)) owner.set(j, 0); // disconnected leftovers stay with the first bit
    pix[c] = [];
    for (const id of ids) area[id] = 0;
    for (const [j, k] of owner) {
      const id = ids[k];
      comp[j] = id;
      pix[id].push(j);
      area[id]++;
    }
    for (const id of ids) if (id !== c && area[id]) alive.add(id);
  }

  if (alive.size <= 1) return [whole(s, total)];
  // 5. build region sprites; cast shadow goes with the largest piece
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

/**
 * Cut a whole object (drawn as one picture) into flat jigsaw bits: first by
 * layer (walls, roof…), then each layer into up to `per` ragged bits of at
 * least `minBit` pixels. Bits never overlap, so nothing sits under anything.
 */
export function splitLayers(s: Sprite, layerOf: number[], names: string[], per: number, minBit: number, seed = 1): Region[] {
  const { w: W, h: H, mask } = s;
  const N = W * H;
  let total = 0;
  for (let i = 0; i < N; i++) total += mask[i];
  if (!s.pid) return [{ ...whole(s, total), label: names[0] }];
  // layer per pixel; outline pixels take a neighbour's
  const lay = new Int8Array(N).fill(-1);
  for (let i = 0; i < N; i++) if (mask[i] && s.pid[i] >= 0) lay[i] = layerOf[s.pid[i]] ?? 0;
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (let i = 0; i < N; i++) {
      if (!mask[i] || lay[i] >= 0) continue;
      const x = i % W;
      const n = x > 0 && lay[i - 1] >= 0 ? i - 1 : x < W - 1 && lay[i + 1] >= 0 ? i + 1 : i >= W && lay[i - W] >= 0 ? i - W : i + W < N && lay[i + W] >= 0 ? i + W : -1;
      if (n >= 0) {
        lay[i] = lay[n];
        changed = true;
      }
    }
    if (!changed) break;
  }
  for (let i = 0; i < N; i++) if (mask[i] && lay[i] < 0) lay[i] = 0;
  // a layer too small to be a piece joins the biggest one
  const larea = names.map(() => 0);
  for (let i = 0; i < N; i++) if (mask[i]) larea[lay[i]]++;
  const big = larea.indexOf(Math.max(...larea));
  for (let i = 0; i < N; i++) if (mask[i] && larea[lay[i]] < minBit) lay[i] = big;

  let rs = seed >>> 0 || 1;
  const rnd = () => ((rs = Math.imul(rs ^ (rs >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0) / 4294967296;
  const bit = new Int32Array(N).fill(-1);
  const labels: string[] = [];
  const bitLayer: number[] = [];
  for (let L = 0; L < names.length; L++) {
    const px: number[] = [];
    for (let i = 0; i < N; i++) if (mask[i] && lay[i] === L) px.push(i);
    if (!px.length) continue;
    const n = Math.max(1, Math.min(per, Math.floor(px.length / minBit)));
    const first = labels.length;
    for (let k = 0; k < n; k++) {
      labels.push(n > 1 ? `${names[L]} ${k + 1}` : names[L]);
      bitLayer.push(L);
    }
    // seeds spread out by farthest-point sampling
    const seeds: number[] = [px[Math.floor(rnd() * px.length)]];
    const dist = new Float64Array(px.length).fill(Infinity);
    while (seeds.length < n) {
      const last = seeds[seeds.length - 1];
      const lx = last % W;
      const ly = (last / W) | 0;
      let bi = 0;
      for (let k = 0; k < px.length; k++) {
        const d = Math.hypot((px[k] % W) - lx, ((px[k] / W) | 0) - ly);
        if (d < dist[k]) dist[k] = d;
        if (dist[k] > dist[bi]) bi = k;
      }
      seeds.push(px[bi]);
    }
    // grow with a ragged front, staying inside the layer
    let front: [number, number][] = seeds.map((p, k) => [p, first + k]);
    for (const [p, b] of front) bit[p] = b;
    while (front.length) {
      const next: [number, number][] = [];
      for (const [j, b] of front) {
        if (rnd() < 0.45) {
          next.push([j, b]);
          continue;
        }
        const x = j % W;
        for (const nb of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W]) {
          if (nb < 0 || nb >= N || !mask[nb] || lay[nb] !== L || bit[nb] >= 0) continue;
          bit[nb] = b;
          next.push([nb, b]);
        }
      }
      front = next;
    }
    // islands the growth could not reach go to the nearest seed
    for (const p of px) {
      if (bit[p] >= 0) continue;
      let bk = 0;
      let bd = Infinity;
      seeds.forEach((q, k) => {
        const d = Math.hypot((q % W) - (p % W), ((q / W) | 0) - ((p / W) | 0));
        if (d < bd) {
          bd = d;
          bk = k;
        }
      });
      bit[p] = first + bk;
    }
  }
  tidyBits(bit, mask, W, H, labels.length, minBit);
  // number the surviving bits of each layer 1, 2, 3…
  {
    const alive = labels.map(() => false);
    for (let i = 0; i < N; i++) if (bit[i] >= 0) alive[bit[i]] = true;
    const per = names.map((_, L) => labels.filter((_, k) => alive[k] && bitLayer[k] === L).length);
    const seen = names.map(() => 0);
    labels.forEach((_, k) => {
      if (!alive[k]) return;
      const L = bitLayer[k];
      labels[k] = per[L] > 1 ? `${names[L]} ${++seen[L]}` : names[L];
    });
    if (alive.filter(Boolean).length <= 1) return [{ ...whole(s, total), label: labels[alive.indexOf(true)] ?? names[0] }];
  }
  // build region sprites; the cast shadow goes with the biggest bit
  const src = s.canvas.getContext('2d')!.getImageData(0, 0, W, H);
  const sd = new Uint32Array(src.data.buffer);
  const cnt = labels.map(() => 0);
  for (let i = 0; i < N; i++) if (bit[i] >= 0) cnt[bit[i]]++;
  const biggest = cnt.indexOf(Math.max(...cnt));
  const out: Region[] = [];
  labels.forEach((label, b) => {
    if (!cnt[b]) return;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const g = canvas.getContext('2d')!;
    const img = g.createImageData(W, H);
    const d = new Uint32Array(img.data.buffer);
    const m = new Uint8Array(N);
    let sx = 0;
    let sy = 0;
    for (let i = 0; i < N; i++) {
      if (bit[i] === b) {
        d[i] = sd[i];
        m[i] = 1;
        sx += i % W;
        sy += (i / W) | 0;
      } else if (b === biggest && !mask[i] && sd[i] >>> 24) d[i] = sd[i];
    }
    g.putImageData(img, 0, 0);
    out.push({ canvas, mask: m, cx: sx / cnt[b], cy: sy / cnt[b], area: cnt[b], label });
  });
  // biggest first, like splitSprite (its id is the object's own id)
  out.sort((a, b) => b.area - a.area);
  return out;
}

/**
 * No crumbs or slivers: a bit's stray fragments join the neighbouring bit they
 * touch most, and a bit with hardly any solid interior (a thin strip, a dashed
 * line of specks) is merged whole into its best neighbour.
 */
function tidyBits(bit: Int32Array, mask: Uint8Array, W: number, H: number, nBits: number, minBit: number) {
  const N = W * H;
  for (let round = 0; round < 400; round++) {
    // connected components of equal bit
    const comp = new Int32Array(N).fill(-1);
    const area: number[] = [];
    const owner: number[] = [];
    const stack: number[] = [];
    for (let i = 0; i < N; i++) {
      if (bit[i] < 0 || comp[i] >= 0) continue;
      const c = area.length;
      area.push(0);
      owner.push(bit[i]);
      comp[i] = c;
      stack.push(i);
      while (stack.length) {
        const j = stack.pop()!;
        area[c]++;
        const x = j % W;
        for (const n of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W]) {
          if (n < 0 || n >= N || comp[n] >= 0 || bit[n] !== bit[j]) continue;
          comp[n] = c;
          stack.push(n);
        }
      }
    }
    // the main (largest) component of each bit; interior and borders per bit
    const main = new Array(nBits).fill(-1);
    area.forEach((a, c) => {
      const b = owner[c];
      if (main[b] < 0 || a > area[main[b]]) main[b] = c;
    });
    const inner = new Array(nBits).fill(0);
    const barea = new Array(nBits).fill(0);
    const edge = new Map<number, Map<number, number>>(); // component → neighbour component → shared edge
    for (let i = 0; i < N; i++) {
      const b = bit[i];
      if (b < 0) continue;
      barea[b]++;
      const x = i % W;
      let solid = true;
      for (const n of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i >= W ? i - W : -1, i + W < N ? i + W : -1]) {
        if (n < 0 || bit[n] !== b) solid = false;
        if (n >= 0 && bit[n] >= 0 && bit[n] !== b) {
          let m = edge.get(comp[i]);
          if (!m) edge.set(comp[i], (m = new Map()));
          m.set(comp[n], (m.get(comp[n]) ?? 0) + 1);
        }
      }
      if (solid) inner[b]++;
    }
    // the bit these components share most edge with (only through its main body, if asked)
    const best = (comps: number[], mainOnly = false) => {
      const tally = new Map<number, number>();
      for (const c of comps)
        for (const [nc, k] of edge.get(c) ?? []) {
          if (mainOnly && main[owner[nc]] !== nc) continue;
          tally.set(owner[nc], (tally.get(owner[nc]) ?? 0) + k);
        }
      let to = -1;
      let most = 0;
      for (const [nb, k] of tally) if (k > most) [to, most] = [nb, k];
      return to;
    };
    // the bit nearest to bit b (through empty pixels), for a speck that touches nothing
    const nearest = (b: number) => {
      const dist = new Int32Array(N).fill(-1);
      let q: number[] = [];
      for (let i = 0; i < N; i++) if (bit[i] === b) {
        dist[i] = 0;
        q.push(i);
      }
      while (q.length) {
        const next: number[] = [];
        for (const j of q) {
          const x = j % W;
          for (const n of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W]) {
            if (n < 0 || n >= N || dist[n] >= 0) continue;
            if (bit[n] >= 0 && bit[n] !== b) return bit[n];
            dist[n] = 0;
            next.push(n);
          }
        }
        q = next;
      }
      return -1;
    };
    const remap = new Map<number, number>(); // component → new bit
    // 1. stray fragments
    area.forEach((_, c) => {
      if (main[owner[c]] === c) return;
      const to = best([c], true);
      if (to >= 0) remap.set(c, to);
    });
    // 2. the thinnest bit, if it is a sliver (or a speck), into the bit it touches most or, alone, the nearest
    if (!remap.size) {
      const cands: [number, number][] = [];
      for (let b = 0; b < nBits; b++) {
        if (!barea[b]) continue;
        const r = inner[b] / barea[b];
        if (r < 0.35 || inner[b] < minBit * 0.3) cands.push([r, b]);
      }
      cands.sort((x, y) => x[0] - y[0]);
      const others = barea.filter((a) => a > 0).length;
      for (const [, b] of cands) {
        if (others <= 1) break;
        const comps = area.map((_, c) => c).filter((c) => owner[c] === b);
        let to = best(comps);
        if (to < 0) to = nearest(b);
        if (to < 0) continue;
        for (const c of comps) remap.set(c, to);
        break;
      }
    }
    if (!remap.size) return;
    for (let i = 0; i < N; i++) if (bit[i] >= 0 && remap.has(comp[i])) bit[i] = remap.get(comp[i])!;
  }
}
