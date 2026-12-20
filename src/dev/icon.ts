/** Dev-only: renders the app icon from the game's own Kenney sprites. */
import { LevelBuilder } from '../game/builder';
import { Scene } from '../game/scene';
import { house, tree, pine, bush } from '../game/prefabs/kenney';
import { loadKenney } from '../game/kenney/atlas';
import { RES } from '../engine/raster';

/** A little diorama; the seed picks which house model it gets (only models the levels use are rendered). */
function diorama(seed: string) {
  const b = new LevelBuilder(seed, 'Icon', 'x', ['ggg', 'ggg', 'ggg']);
  house(b, 1, 1, { w: 2, d: 2, roof: 'roofRed' });
  tree(b, 2, 0, 'round', { s: 0.9 });
  pine(b, 0, 2, { s: 0.9 });
  bush(b, 0, 0);
  const sc = new Scene(b.build());
  sc.allParts();
  return sc;
}

const SEED = new URLSearchParams(location.search).get('seed') ?? 'icon6';

function makeIcon(sc: Scene, size: number, maskable: boolean): string {
  // drawn with the sharp pictures, at RES×
  const art = document.createElement('canvas');
  art.width = sc.bounds.w * RES;
  art.height = sc.bounds.h * RES;
  const ag = art.getContext('2d')!;
  ag.imageSmoothingQuality = 'high';
  ag.setTransform(RES, 0, 0, RES, -sc.bounds.x * RES, -sc.bounds.y * RES);
  sc.draw(ag, { placed: 'all', anims: new Map(), now: 0, hi: true });
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#7fcdf5');
  grad.addColorStop(1, '#fff1cf');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  const area = maskable ? 0.66 : 0.86;
  const k = (size * area) / Math.max(art.width, art.height);
  const w = art.width * k;
  const h = art.height * k;
  g.drawImage(art, (size - w) / 2, (size - h) / 2 + size * 0.02, w, h);
  return c.toDataURL('image/png');
}

loadKenney().then(() => {
  const sc = diorama(SEED);
  (window as unknown as { icons: Record<string, string> }).icons = {
    'icon-192': makeIcon(sc, 192, false),
    'icon-512': makeIcon(sc, 512, false),
    'maskable-512': makeIcon(sc, 512, true),
    'apple-touch-icon': makeIcon(sc, 180, false),
    favicon: makeIcon(sc, 64, false),
  };
  const im = new Image();
  im.src = window.icons['icon-512'];
  document.body.appendChild(im);
});

declare global {
  interface Window {
    icons: Record<string, string>;
  }
}
