# Tiny Dioramas

An isometric pixel-art building puzzle for iPhone Safari, also playable on any modern browser. Each of the 20 worlds starts as untouched land: grass, meadows, a pond or a beach. The tray holds the real parts of the scene, such as a tree's trunk, crown and treetop, a house's walls, roof and front, sections of road and race track, grandstands, boats and market stalls. Every piece is different. Each level is played in **stages**, like small levels inside the level. A stage hands you about three things to build (more when they are tiny), picked from anywhere on the map. Each thing is always complete: a whole field, a whole path or a whole house shows up at once (very long roads come in sections). Each one appears as a solid black shape, and the tray mixes all their pieces together, so you look around the map to find where each piece belongs. Every object is **one flat picture**: there is nothing to build underneath anything else. A house is just walls (with their windows and door already on them) and a roof, a tree is just a tree. Each of those is cut into ragged, jigsaw-like bits that never overlap, about eight per wall, roof or tree (small things fewer), so each object is a small puzzle of its own.

Every level also has **people**: 4 to 12 little figures, each built from three pieces (legs, shirt, head). Once a person is finished, they stroll up and down their bit of path.

There are **no energy meters, lives, timers, cooldowns, ads or paywalls.** You can play, replay and undo as much as you like.

- **4 worlds × 5 levels:** Countryside, City, Recreation and Coastal. Maps grow from 18×18 to 30×26 tiles, with about 330 to 1,070 pieces each.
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

- Drag a piece up from the tray and drop it where it belongs. A dragged piece is shown at the scene's own scale, so you can match it to the black shape, and it snaps in when you let go. The tray shows five pieces across. A wrong drop is forgiven: the piece flies back to the tray.
- You can also tap a piece in the tray, then tap the spot where it belongs.
- Roads, paths, fields, lawns and paving are already laid when a level starts: you only build the objects. Stages follow a natural order: buildings and trees first, then the finishing touches. When a stage is done, the camera glides to the next one. You can pinch out at any time to see the whole map.
- When every piece of an object is in place, it pops into place with a little flash.
- **Camera:** pinch to zoom, drag with one finger to pan (with a gentle fling), and use the frame button to switch between the whole map and a close-up. The page itself never scrolls.
- Use **Undo** to remove the last piece and **Hint** (unlimited) to make the selected piece's outline pulse, with an arrow above it.
- Settings cover music and sound-effect volume, mute, haptics and a "free play" option that unlocks every level.

## Project layout

```
src/
  engine/        procedural pixel-art renderer
    raster.ts      ray-cast isometric rasterizer (z-buffer, lighting, outlines, shadows)
    materials.ts   colour ramps + surface patterns (brick, shingles, leaves, water…)
    shapes.ts      primitive helpers: box, cyl, cone, sphere, gable, hip…
    sprites.ts     sprite / ghost / glow caches
  game/
    builder.ts     LevelBuilder DSL: phases, deps, ground pieces, automatic variety
    tilemap.ts     helpers for drawing maps (roads, blobs, rectangles)
    chunks.ts      cuts built surfaces (roads, paths, fields…) into uniquely shaped pieces
    variety.ts     recolour / resize rules that keep repeated objects distinct
    terrain.ts     map characters → ground tiles
    prefabs/       reusable multi-piece objects (house, tree, boat, car, people…)
    levels/        world1..world4 level definitions + world metadata
    scene.ts       objects, parts and drawing (only placed parts are drawn)
    controller.ts  camera, input, placement rules, undo, hints, effects
    thumbnails.ts  time-sliced preview rendering
  state/         save data (IndexedDB) + app store
  audio/         Web Audio music and SFX
  ui/            React screens (menu, worlds, levels, game, settings)
  sw-template.js service worker (precache list injected at build time)
```

## Adding a level

Levels are plain data built with `LevelBuilder`. The map is a grid of characters, usually drawn with `TileMap`. Natural ground (grass `g`, meadow `G`, sand `s`, water `w`/`W`, rock `r`) is there from the start. Surfaces (roads `= | +`, crossings `: ;`, race track `T I o`, rails `R L`, paving `p c a k n`, boardwalk `h`, fields `t`, lawns `f F`, plots `x`, dirt paths `d`) are drawn ready-made. Setting `BUILD_GROUND = true` in `builder.ts` turns them back into ground pieces the player lays (cut into 3–7-tile shapes, then jigsaw bits).

Each prefab (`house`, `tree`, `boat`, `grandstand`…) adds one object made of real parts. At build time the parts of each object are merged into a single picture (`mergeObjects()` in `builder.ts`), with each primitive tagged as roof (roofs, chimneys, awnings, canopies…) or body; `splitLayers()` in `split.ts` cuts that picture by layer and then into jigsaw bits. Ground pieces are cut the same way. Bits are never smaller than 55 pixels and the cut is seeded by the piece id, so every load gives the same cut. `deps` between objects order them (a statue after its plinth's square), and `b.phase()` groups them into groundwork (0), structures (1) and details (2), which unlock in turn. Repeated objects are varied automatically, by colour and, for small objects, size, so the tray never holds two identical pieces. `test.html?audit` checks every level for duplicates and look-alikes. People are added to every level automatically (`populate()` in `builder.ts`): they go on free, walkable tiles, paths and squares first, at least three tiles apart, in the last phase.

```ts
// src/game/levels/world1.ts
function myCottage() {
  const m = new TileMap(12, 10);               // grass everywhere
  m.rect(5, 6, 1, 4, 'd');                     // a dirt path (ready-made)
  m.blob(9, 7, 1.6, 1.2, 'w');                 // a natural pond
  const b = new LevelBuilder('c6', 'My Cottage', 'countryside', m.rows());
  b.phase(1);                                  // structures
  house(b, 4, 3, { w: 2, d: 2, roof: 'roofRed' });
  tree(b, 1, 1, 'apple');
  b.phase(2);                                  // details
  bush(b, 7, 4);
  fence(b, 1, 6, 'x', { len: 3 });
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

Terrain characters are listed in `tileMat` in `src/game/terrain.ts`. Open `test.html?audit=c6` to list any duplicate or look-alike pieces.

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
