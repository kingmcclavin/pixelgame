import { getLevel, LEVELS } from '../game/levels';
import { Scene } from '../game/scene';

const params = new URLSearchParams(location.search);
const id = params.get('level') ?? LEVELS[0].id;
const zoom = +(params.get('z') ?? 2);
const frac = +(params.get('f') ?? 1);
const t0 = performance.now();
const lv = getLevel(id);
const sc = new Scene(lv);
const c = document.getElementById('c') as HTMLCanvasElement;
c.width = sc.bounds.w; c.height = sc.bounds.h;
c.style.width = c.width * zoom + 'px';
c.style.imageRendering = 'pixelated';
const g = c.getContext('2d')!;
g.translate(-sc.bounds.x, -sc.bounds.y);
const n = Math.round(lv.pieces.length * frac);
// emulate gameplay order: phases then deps
const placed = new Set<string>();
const order: string[] = [];
while (order.length < lv.pieces.length) {
  const minPhase = Math.min(...lv.pieces.filter((p) => !placed.has(p.id)).map((p) => p.phase));
  const avail = lv.pieces.filter((p) => !placed.has(p.id) && p.phase === minPhase && p.deps.every((d) => placed.has(d)));
  if (!avail.length) { console.error('STUCK'); break; }
  for (const p of avail) { placed.add(p.id); order.push(p.id); }
}
const pl = new Set(order.slice(0, n));
const avail = new Set(lv.pieces.filter((p) => !pl.has(p.id) && p.deps.every((d) => pl.has(d))).map((p) => p.id));
sc.draw(g, { placed: pl, available: avail, ghosts: true, anims: new Map(), now: 0 });
const kinds = new Set(lv.pieces.map((p) => p.kind));
console.log(id, 'ms', Math.round(performance.now() - t0), 'pieces', lv.pieces.length, 'kinds', kinds.size, 'size', sc.bounds.w, sc.bounds.h);
