import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App3D } from './ui3d/App3D';
import './styles.css';
import { useManifest } from './game/kenney/atlas';
import type { Manifest } from './game/kenney/catalog';
import { getManifest } from './game3d/models';

// Block Safari's page-level pinch zoom and double-tap zoom; the game handles its own gestures.
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('gesturechange', (e) => e.preventDefault());
document.addEventListener(
  'touchmove',
  (e) => {
    const t = e.target as HTMLElement;
    if (!t.closest('.scroll, .tray-scroll')) e.preventDefault();
  },
  { passive: false },
);

// fetch the 3D model list alongside the sprite manifest
getManifest().catch(() => {});

const root = createRoot(document.getElementById('root')!);
root.render(<div className="loading">Loading…</div>);
// the levels are laid out with the models' footprints, listed in the sprite manifest
const start = () =>
  fetch(`${import.meta.env.BASE_URL}assets/kenney/manifest.json`)
    .then((r) => r.json() as Promise<Manifest>)
    .then(
      (m) => {
        useManifest(m);
        root.render(
          <StrictMode>
            <App3D />
          </StrictMode>,
        );
      },
      () => {
        root.render(<div className="loading">Could not load the game. Tap to try again.</div>);
        window.addEventListener('pointerdown', start, { once: true });
      },
    );
start();

// cache the game for offline play and quick reloads (models are cached as levels load them)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  // only once the level is up, so caching doesn't slow its download
  let done = false;
  const register = () => {
    if (done) return;
    done = true;
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  };
  // the models this page fetched before the worker took over: fetch them again
  // through it (from the browser cache) so it keeps them for offline play
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    for (const e of performance.getEntriesByType('resource'))
      if (e.name.includes('/assets/kenney3d/')) fetch(e.name).catch(() => {});
  });
  window.addEventListener('game3d-ready', () => setTimeout(register, 1500), { once: true });
  window.addEventListener('load', () => setTimeout(register, 20000), { once: true });
}
