/** Dev-only: renders the app icon from the game's own sprite engine. */
import { LevelBuilder } from '../game/builder';
import { Scene } from '../game/scene';
import { house } from '../game/prefabs/buildings';
import { tree, pine } from '../game/prefabs/nature';

function makeIcon(size: number, maskable: boolean): string {
  const b = new LevelBuilder('icon', 'Icon', 'x', ['gggg', 'gggg', 'gggg', 'gggg']);
  house(b, 1, 1, { w: 2, d: 2, roof: 'roofRed', windows: 1 });
  tree(b, 3, 0, 'round', { s: 0.9 });
  pine(b, 0, 3, { s: 0.9 });
  const lv = b.build();
  const sc = new Scene(lv);
  const art = document.createElement('canvas');
  art.width = sc.bounds.w;
  art.height = sc.bounds.h;
  const ag = art.getContext('2d')!;
  ag.translate(-sc.bounds.x, -sc.bounds.y);
  sc.draw(ag, { placed: new Set(lv.pieces.map((p) => p.id)), available: new Set(), ghosts: false, anims: new Map(), now: 0 });
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#7fcdf5');
  grad.addColorStop(1, '#fff1cf');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  g.imageSmoothingEnabled = false;
  const area = maskable ? 0.62 : 0.84;
  const k = Math.floor(((size * area) / Math.max(art.width, art.height)) * 4) / 4;
  const w = art.width * k;
  const h = art.height * k;
  g.drawImage(art, Math.round((size - w) / 2), Math.round((size - h) / 2 + size * 0.02), w, h);
  return c.toDataURL('image/png');
}

(window as unknown as { icons: Record<string, string> }).icons = {
  'icon-192': makeIcon(192, false),
  'icon-512': makeIcon(512, false),
  'maskable-512': makeIcon(512, true),
  'apple-touch-icon': makeIcon(180, false),
  favicon: makeIcon(64, false),
};
