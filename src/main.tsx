import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import { loadKenney } from './game/kenney/atlas';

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
// the Kenney models are needed before any level can be laid out
const start = () =>
  loadKenney().then(
    () =>
      root.render(
        <StrictMode>
          <App />
        </StrictMode>,
      ),
    () => {
      root.render(<div className="loading">Could not load the game. Tap to try again.</div>);
      window.addEventListener('pointerdown', start, { once: true });
    },
  );
start();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
