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
 * Unfinished objects are drawn as dark silhouettes.
 */
export function renderThumb(id: string, placedIds: string[] | 'all'): HTMLCanvasElement {
  const key = `${id}:${placedIds === 'all' ? 'all' : placedIds.length}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const sc = sceneFor(id);
  const placed = placedIds === 'all' ? 'all' : new Set(placedIds);
  const c = document.createElement('canvas');
  c.width = sc.bounds.w;
  c.height = sc.bounds.h;
  const g = c.getContext('2d')!;
  g.translate(-sc.bounds.x, -sc.bounds.y);
  sc.draw(g, { placed, anims: new Map(), now: 0 });
  cache.set(key, c);
  return c;
}

/**
 * Pre-generate a level's sprites in small time slices (so touches stay
 * responsive), then render the thumbnail.
 */
export async function renderThumbAsync(id: string, placedIds: string[] | 'all', alive: () => boolean): Promise<HTMLCanvasElement | null> {
  const key = `${id}:${placedIds === 'all' ? 'all' : placedIds.length}`;
  const hit = cache.get(key);
  if (hit) return hit;
  await idle();
  if (!alive()) return null;
  const sc = sceneFor(id);
  let t = performance.now();
  for (const p of sc.level.pieces) {
    sc.sprite(p);
    if (performance.now() - t > 8) {
      await idle();
      if (!alive()) return null;
      t = performance.now();
    }
  }
  for (let i = 0; i < sc.count; i++) {
    sc.obj(i);
    if (performance.now() - t > 8) {
      await idle();
      if (!alive()) return null;
      t = performance.now();
    }
  }
  return renderThumb(id, placedIds);
}

function idle(): Promise<void> {
  return new Promise((r) => setTimeout(r, 0));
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
