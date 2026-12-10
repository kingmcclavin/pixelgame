# Tiny Dioramas

An isometric pixel-art jigsaw puzzle for iPhone Safari, also playable on any modern browser. Each of the 20 small worlds starts as solid black silhouettes. Every house, tree, car and road is broken into irregular shards that sit mixed together in the tray. Work out where each shard belongs from its shape, then drag it into place until the whole scene is rebuilt in colour.

There are **no energy meters, lives, timers, cooldowns, ads or paywalls.** You can play, replay and undo as much as you like.

- **4 worlds × 5 levels:** Countryside, City, Recreation and Coastal.
- All pixel art is generated procedurally at runtime from small 3D primitive models. There are no image assets apart from the app icons.
- Progress is saved automatically in IndexedDB, with a localStorage fallback, and resumes mid-level.
- It works fully offline once loaded, through a service worker, and can be installed to the Home Screen as a PWA.
- Music and sound effects are synthesized with Web Audio. Haptics are supported where the device allows.

## Run locally

Requires Node 18+.

```bash
npm install
npm run dev        # http://localhost:5173 (also exposed on your LAN)
```

To try it on your iPhone during development, make sure the phone and computer are on the same Wi-Fi network. Then open the `Network:` URL that Vite prints (for example `http://192.168.1.20:5173`) in Safari.

> The service worker is only registered in production builds. To test offline or install behaviour, use the preview build below.

```bash
npm run build      # type-checks and outputs static files to dist/
npm run preview    # serves dist/ at http://localhost:4173
```

## Deploy

`dist/` is a static site. It uses relative paths (`base: './'`), so it works at a domain root or in a sub-folder. Any static host will do. It must be served over **HTTPS** for the service worker and Home Screen install to work.

### GitHub Pages (included workflow)

1. Merge to `main` (the workflow is in `.github/workflows/pages.yml`).
2. In the repository, go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Each push to `main` builds and publishes to `https://<user>.github.io/<repo>/`. You can also run the workflow manually from the Actions tab.

### Netlify

Build command `npm run build`, publish directory `dist`. You can also drag the `dist` folder onto app.netlify.com/drop.

### Vercel

Import the repository. The framework preset is Vite, the build command is `npm run build` and the output directory is `dist`. Or deploy from the command line:

```bash
npx vercel --prod
```

### Cloudflare Pages

Build command `npm run build`, output directory `dist`.

## Install on iPhone

1. Open the deployed URL in **Safari**.
2. Tap the **Share** button, then **Add to Home Screen**.
3. Launch it from the Home Screen icon. It runs full-screen, works offline, and keeps your progress.

New versions are picked up automatically: the app shell updates in the background and is used on the next launch.

## How to play

- Drag a shard up from the tray and drop it where it fits inside a dark silhouette. It snaps in when it's in the right spot. The dragged shard is shown at the scene's own scale, so you can compare its shape with the silhouette.
- You can also tap a shard in the tray, then tap the exact spot where it belongs.
- When every shard of an object is in place, the object flashes and comes to life.
- Wrong placements are forgiven: the shard flies back to the tray.
- Use **Undo** to remove the last shard, **Hint** to see where the selected shard goes (unlimited), and the **zoom** button to switch between the close-up and the whole diorama.
- Pinch or scroll to zoom, and drag to pan.
- Settings cover music and sound effect volume, mute, haptics, **piece outlines** (shows the cuts inside the silhouettes for an easier game), and a "free play" option that unlocks every level.

## Project layout

```
src/
  engine/        procedural pixel-art renderer
    raster.ts      ray-cast isometric rasterizer (z-buffer, lighting, outlines, shadows)
    shatter.ts     cuts an object's sprite into irregular jigsaw shards
    materials.ts   colour ramps + surface patterns (brick, shingles, leaves, water…)
    shapes.ts      primitive helpers: box, cyl, cone, sphere, gable, hip…
    sprites.ts     sprite / ghost / glow caches
  game/
    builder.ts     LevelBuilder DSL
    terrain.ts     ASCII terrain → ground tiles
    prefabs/       reusable multi-piece objects (house, tree, boat, car…)
    levels/        world1..world4 level definitions + world metadata
    scene.ts       objects, silhouettes, shards and drawing
    controller.ts  camera, input, placement rules, undo, hints, effects
    thumbnails.ts  time-sliced preview rendering
  state/         save data (IndexedDB) + app store
  audio/         Web Audio music and SFX
  ui/            React screens (menu, worlds, levels, game, settings)
  sw-template.js service worker (precache list injected at build time)
```

## Adding a level

Levels are plain data built with `LevelBuilder`. Each prefab (`house`, `tree`, `boat`…) adds one object to the scene, built from a few 3D parts: a house has a foundation, walls, a roof, a door and windows. At load time each object's finished sprite is cut into jigsaw shards automatically. Larger objects get more shards, and identical objects produce identical shards, which stack in the tray and fit either spot.

`b.phase()` calls are kept in the level files for organisation (groundwork, structures, details). In play, every shard is available from the start.

```ts
// src/game/levels/world1.ts
function myCottage() {
  const b = new LevelBuilder('c6', 'My Cottage', 'countryside', [
    'gggggg',
    'ggxxgg', // x = building plot, g = grass, w = water … (see terrain.ts)
    'ggxxgg',
    'ggxggg',
  ]);
  b.phase(0);                                   // groundwork (organisation only)
  groundPatch(b, 2, 3, 1, 1, 'Garden path', M('cobble', 'cobble'));
  b.phase(1);                                   // structures
  house(b, 2, 1, { w: 2, d: 2, roof: 'roofRed' });
  tree(b, 5, 0, 'apple');
  b.phase(2);                                   // details
  bush(b, 1, 3);
  fence(b, 4, 3, 'x', { len: 2 });
  return b.build();
}

export const WORLD1: LevelEntry[] = [
  // …
  { id: 'c6', name: 'My Cottage', world: W, build: myCottage },
];
```

Once the level is in the world's exported array, it shows up in level select automatically, with its preview, lock state and completion tracking.

To inspect a level while authoring, run `npm run dev` and open `http://localhost:5173/test.html?level=c6&z=2&f=1`:

| Parameter | Meaning |
| --- | --- |
| `z` | Zoom |
| `f` | Fraction of pieces placed |

Terrain characters are listed at the top of `src/game/terrain.ts`.

## Icons

The app icons in `public/icons/` are rendered from an in-game diorama. To regenerate them:

```bash
npm run icons
```

This needs Playwright and Chromium.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Type-check and production build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm run typecheck` | Type-check only |
| `npm run icons` | Regenerate PWA icons |
