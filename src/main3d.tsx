import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App3D } from './ui3d/App3D';
import './styles.css';
import { useManifest } from './game/kenney/atlas';
import type { Manifest } from './game/kenney/catalog';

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
