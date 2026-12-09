import { getLevel } from './levels';
import { Scene } from './scene';

const cache = new Map<string, HTMLCanvasElement>();
const scenes = new Map<string, Scene>();

function sceneFor(id: string) {
  let s = scenes.get(id);
  if (!s) {
    s = new Scene(getLevel(id));
    scenes.set(id, s);
  }
  return s;
}

/**
 * Render a level at 1× into a canvas. `placed` = ids placed (all when complete).
 * Unplaced pieces are drawn as blueprint silhouettes.
 */
export function renderThumb(id: string, placedIds: string[] | 'all'): HTMLCanvasElement {
  const key = `${id}:${placedIds === 'all' ? 'all' : placedIds.length}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const sc = sceneFor(id);
  const lv = sc.level;
  const placed = new Set(placedIds === 'all' ? lv.pieces.map((p) => p.id) : placedIds);
  const c = document.createElement('canvas');
  c.width = sc.bounds.w;
  c.height = sc.bounds.h;
  const g = c.getContext('2d')!;
  g.translate(-sc.bounds.x, -sc.bounds.y);
  sc.draw(g, { placed, available: new Set(lv.pieces.filter((p) => !placed.has(p.id)).map((p) => p.id)), ghosts: true, anims: new Map(), now: 0 });
  cache.set(key, c);
  return c;
}

/** Work queue so thumbnails are produced without blocking touches. */
const queue: (() => void)[] = [];
let running = false;

export function queueThumb(job: () => void) {
  queue.push(job);
  if (!running) pump();
}

function pump() {
  running = true;
  const job = queue.shift();
  if (!job) {
    running = false;
    return;
  }
  setTimeout(() => {
    try {
      job();
    } finally {
      pump();
    }
  }, 16);
}

export function clearThumbQueue() {
  queue.length = 0;
}
