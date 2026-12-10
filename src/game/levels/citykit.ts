import { TileMap } from '../tilemap';

/** Two-lane street grid: `xs` are the west lane of each north–south street, `ys` the north lane of each east–west street. */
export function streets(m: TileMap, xs: number[], ys: number[], o: { crossings?: boolean; walk?: string } = {}) {
  for (const y of ys) m.roadX(y, 0, m.w - 1).roadX(y + 1, 0, m.w - 1);
  for (const x of xs) m.roadY(x, 0, m.h - 1).roadY(x + 1, 0, m.h - 1);
  if (o.crossings !== false) {
    for (const x of xs)
      for (const y of ys) {
        for (const dy of [0, 1]) {
          if (m.get(x - 1, y + dy) === '=') m.set(x - 1, y + dy, ':');
          if (m.get(x + 2, y + dy) === '=') m.set(x + 2, y + dy, ':');
        }
        for (const dx of [0, 1]) {
          if (m.get(x + dx, y - 1) === '|') m.set(x + dx, y - 1, ';');
          if (m.get(x + dx, y + 2) === '|') m.set(x + dx, y + 2, ';');
        }
      }
  }
  sidewalks(m, o.walk ?? 'c');
  return m;
}

/** Pavement around every road tile. */
export function sidewalks(m: TileMap, ch = 'c', from = 'g') {
  const road = '=|+:;';
  const todo: [number, number][] = [];
  for (let y = 0; y < m.h; y++)
    for (let x = 0; x < m.w; x++) {
      if (m.get(x, y) !== from) continue;
      let near = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (road.includes(m.get(x + dx, y + dy))) near = true;
      if (near) todo.push([x, y]);
    }
  for (const [x, y] of todo) m.set(x, y, ch);
  return m;
}
