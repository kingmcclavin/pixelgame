/**
 * Splits the built surfaces of a level map (paving, fields, plots…) into
 * irregular "chunks" of a few tiles. Every chunk of a surface gets a different
 * shape, so each one is a recognisably different piece in the tray.
 */
export interface Chunk {
  ch: string; // surface family
  tiles: [number, number][]; // absolute tile coordinates
}

/** Surfaces that join into one piece (e.g. straight road + junction + crossing). */
export function familyOf(ch: string): string {
  if ('=|+:;'.includes(ch)) return 'road';
  if ('TIo'.includes(ch)) return 'track';
  if ('fF'.includes(ch)) return 'lawn';
  if ('RL'.includes(ch)) return 'rail';
  return ch;
}

export function makeChunks(map: string[], built: string, rand: () => number, minSize = 3, maxSize = 7): Chunk[] {
  const h = map.length;
  const w = Math.max(...map.map((r) => r.length));
  const id = new Int32Array(w * h).fill(-1);
  const chunks: Chunk[] = [];
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < w && y < h ? (map[y][x] ?? ' ') : ' ');
  const N4 = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  // grow chunks from tiles in a shuffled order
  const cells: [number, number][] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (built.includes(at(x, y))) cells.push([x, y]);
  cells.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  for (const [sx, sy] of cells) {
    if (id[sy * w + sx] >= 0) continue;
    const ch = familyOf(at(sx, sy));
    const target = minSize + Math.floor(rand() * (maxSize - minSize + 1));
    const idx = chunks.length;
    const tiles: [number, number][] = [[sx, sy]];
    id[sy * w + sx] = idx;
    let frontier: [number, number][] = [];
    const pushN = (x: number, y: number) => {
      for (const [dx, dy] of N4) {
        const nx = x + dx;
        const ny = y + dy;
        if (built.includes(at(nx, ny)) && familyOf(at(nx, ny)) === ch && id[ny * w + nx] < 0) frontier.push([nx, ny]);
      }
    };
    pushN(sx, sy);
    while (tiles.length < target && frontier.length) {
      frontier = frontier.filter(([x, y]) => id[y * w + x] < 0);
      if (!frontier.length) break;
      // bias towards compact-but-irregular shapes
      const j = Math.floor(rand() * frontier.length);
      const [x, y] = frontier[j];
      id[y * w + x] = idx;
      tiles.push([x, y]);
      pushN(x, y);
    }
    chunks.push({ ch, tiles });
  }
  const alive = chunks.map(() => true);
  const neighbours = (i: number) => {
    const out = new Map<number, number>();
    for (const [x, y] of chunks[i].tiles)
      for (const [dx, dy] of N4) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = id[ny * w + nx];
        if (j >= 0 && j !== i && alive[j] && chunks[j].ch === chunks[i].ch) out.set(j, (out.get(j) ?? 0) + 1);
      }
    return out;
  };
  const merge = (keep: number, gone: number) => {
    for (const [x, y] of chunks[gone].tiles) {
      id[y * w + x] = keep;
      chunks[keep].tiles.push([x, y]);
    }
    alive[gone] = false;
  };
  // tiny leftovers join a neighbour
  for (let i = 0; i < chunks.length; i++) {
    if (!alive[i] || chunks[i].tiles.length >= 2) continue;
    const nb = [...neighbours(i).entries()].sort((a, b) => chunks[a[0]].tiles.length - chunks[b[0]].tiles.length);
    if (nb.length) merge(nb[0][0], i);
  }
  // every chunk of a surface must have a different shape
  const shapeKey = (c: Chunk) => {
    const x0 = Math.min(...c.tiles.map((t) => t[0]));
    const y0 = Math.min(...c.tiles.map((t) => t[1]));
    return c.ch + ':' + c.tiles.map(([x, y]) => `${x - x0},${y - y0},${at(x, y)}`).sort().join(';');
  };
  for (let pass = 0; pass < 12; pass++) {
    const seen = new Map<string, number>();
    let changed = false;
    for (let i = 0; i < chunks.length; i++) {
      if (!alive[i]) continue;
      const k = shapeKey(chunks[i]);
      if (!seen.has(k)) {
        seen.set(k, i);
        continue;
      }
      const nb = [...neighbours(i).entries()].sort((a, b) => chunks[a[0]].tiles.length - chunks[b[0]].tiles.length);
      if (!nb.length) continue;
      merge(nb[0][0], i);
      changed = true;
    }
    if (!changed) break;
  }
  return chunks.filter((_, i) => alive[i]);
}
