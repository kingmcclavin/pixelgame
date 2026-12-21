import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

/**
 * Generates a service worker that precaches every file of the build, so the
 * game works fully offline once it has been opened (or installed) once.
 */
function serviceWorker(): Plugin {
  return {
    name: 'tiny-dioramas-sw',
    apply: 'build',
    generateBundle(_opts, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map'));
      const publicFiles = [
        'manifest.webmanifest',
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/apple-touch-icon.png',
        'icons/maskable-512.png',
        'icons/favicon.png',
        // Kenney sprite atlases
        ...readdirSync('public/assets/kenney').map((f) => `assets/kenney/${f}`),
        // (the 3D version's models are cached as levels load them, not up front)
        'assets/kenney3d/manifest.json',
      ];
      // (the HTML pages are emitted after this hook runs, so they are named here)
      const all = ['./', '3d.html', ...files.filter((f) => !f.endsWith('.html')), ...publicFiles];
      const hash = createHash('sha1').update(all.join('|') + Date.now()).digest('hex').slice(0, 10);
      const template = readFileSync('src/sw-template.js', 'utf8');
      const source = template
        .replace('__CACHE_NAME__', `tiny-dioramas-${hash}`)
        .replace('__PRECACHE__', JSON.stringify(all));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), serviceWorker()],
  build: { target: 'es2020', assetsInlineLimit: 0, rollupOptions: { input: { main: 'index.html', game3d: '3d.html' } } },
});
