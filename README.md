# Tiny Dioramas

An isometric building puzzle for iPhone Safari, also playable on any modern browser. Each of the 20 worlds starts as untouched land: grass, meadows, a pond or a beach. The tray holds the pieces of the scene's objects: houses, trees, cars, boats, grandstands, market stalls and more. Every piece is different. Each level is played in **stages**, like small levels inside the level. A stage hands you about three things to build (more when they are tiny), picked from anywhere on the map. Each thing is always complete: a whole field, a whole path or a whole house shows up at once (very long roads come in sections). Each one appears as a solid black shape, and the tray mixes all their pieces together, so you look around the map to find where each piece belongs. Every object is **one flat picture**: there is nothing to build underneath anything else. A house is just walls (with their windows and door already on them) and a roof, a tree is just a tree. Each of those is cut into ragged, jigsaw-like bits that never overlap, about eight per wall, roof or tree (small things fewer), so each object is a small puzzle of its own.

Every level also has **people**: 4 to 12 little figures, each a small puzzle of its own. Once a person is finished, they stroll up and down their bit of path.

There are **no energy meters, lives, timers, cooldowns, ads or paywalls.** You can play, replay and undo as much as you like.

- **4 worlds × 5 levels:** Countryside, City, Recreation and Coastal. Maps grow from 18×18 to 30×26 tiles, with about 220 to 340 pieces each.
- All objects, vehicles, animals and people are **3D models by [Kenney](https://kenney.nl)** (CC0, public domain), made by a human artist. They are pre-rendered at 3× (192 px per tile) into WebP sprite sheets in `public/assets/kenney/` (about 3 MB), so they stay sharp on phone screens and when zoomed in. The ground is painted in matching flat colours at runtime. See [Art credits](#art-credits).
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
  engine/        projection (64 px tiles) and the old ray-cast renderer, still used for flat race-track bends
  game/
    kenney/        Kenney models: catalog (kit scales, sprite keys), atlas loader + sprite composer, ground painter
    prefabs/kenney.ts  every object type (house, tree, boat, car, people…) as Kenney models
    builder.ts     LevelBuilder DSL: phases, deps, ground pieces, automatic variety
    tilemap.ts     helpers for drawing maps (roads, blobs, rectangles)
    chunks.ts      cuts built surfaces (roads, paths, fields…) into uniquely shaped pieces
    variety.ts     recolour / resize rules that keep repeated objects distinct
    terrain.ts     map characters → ground heights
    levels/        world1..world4 level definitions + world metadata
    scene.ts       objects, parts and drawing (only placed parts are drawn)
    controller.ts  camera, input, placement rules, undo, hints, effects
    thumbnails.ts  time-sliced preview rendering
  state/         save data (IndexedDB) + app store
  audio/         Web Audio music and SFX
  ui/            React screens (menu, worlds, levels, game, settings)
  sw-template.js service worker (precache list injected at build time)
tools/assets/    renders Kenney's 3D kits into the sprite sheets (three.js in headless Chromium)
```

## Adding a level

Levels are plain data built with `LevelBuilder`. The map is a grid of characters, usually drawn with `TileMap`. Natural ground (grass `g`, meadow `G`, sand `s`, water `w`/`W`, rock `r`) is there from the start. Surfaces (roads `= | +`, crossings `: ;`, race track `T I o`, rails `R L`, paving `p c a k n`, boardwalk `h`, fields `t`, lawns `f F`, plots `x`, dirt paths `d`) are drawn ready-made. Setting `BUILD_GROUND = true` in `builder.ts` turns them back into ground pieces the player lays (cut into 3–7-tile shapes, then jigsaw bits).

Each prefab (`house`, `tree`, `boat`, `grandstand`…) in `src/game/prefabs/kenney.ts` places one object made of one or more Kenney models (a fence or a crop row is several), scaled to fit the tiles it is given. Repeats pick the next model, turn or colour variant from Kenney's own variations, so the same thing rarely looks the same twice. In the game each object's models are drawn into one flat picture; houses keep a walls / roof mask (rendered with the sprites) so `splitLayers()` in `split.ts` cuts them into wall bits and roof bits, and everything else is cut into about eight ragged jigsaw bits. Cuts, masks and hit tests work on 1× pictures; what you see on screen is the matching sharp picture (2× or 3×, by screen), with the ground painted sharp in chunks. Bits are never smaller than 220 pixels and the cut is seeded by the piece id, so every load gives the same cut. `deps` between objects order them, and `b.phase()` groups them into structures (1) and details (2), which unlock in turn. `test.html?audit` checks every level for duplicates and look-alikes. People are added to every level automatically (`populate()` in `builder.ts`): they go on free, walkable tiles, paths and squares first, at least three tiles apart, in the last phase.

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

Terrain characters and their colours are listed in `LOOK` in `src/game/kenney/ground.ts`. Open `test.html?audit=c6` to list any duplicate or look-alike pieces.

## Art credits

All 3D models are by **Kenney** ([kenney.nl](https://kenney.nl)), released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/): Nature Kit, City Kit (Suburban, Commercial, Roads), Fantasy Town Kit, Car Kit, Train Kit, Watercraft Kit, Pirate Kit, Racing Kit, Coaster Kit, Holiday Kit, Mini Characters and Cube Pets. CC0 needs no credit, but they deserve it.

### Rebuilding the sprite sheets

The sheets are committed, so this is only needed to add or change models. Download and unzip the kits above into one folder (one sub-folder per kit, named as in `KIT_SCALE` in `src/game/kenney/catalog.ts`), then run:

```bash
tools/assets/build.sh <kits folder> <work folder>
```

The first run renders every model once to measure it. It then builds every level to find the models they use, renders those with three.js in headless Chromium (2:1 isometric, one fixed light), and packs them into `public/assets/kenney/`. It needs Playwright's Chromium and Python with Pillow.

## 3D version (test)

`3d.html` plays the same levels as a real 3D diorama (three.js): spin it with one finger, pinch to zoom, two fingers to pan. Each object is built from Kenney's actual 3D models, cut into chunks (`src/game3d/split3d.ts`: the surface is divided into the regions nearest a few centres spread over it, roofs apart from walls), and the chunks are dragged from the tray onto the object's dark shape. Finished people walk about with Kenney's own walk animation. The models are packed one compressed GLB per model in `public/assets/kenney3d/<kit>/`, with each kit's texture stored once beside them, so a level downloads only the models it shows (well under 1 MB per level). The page shows how much has loaded, and once a level is up it registers the service worker, which keeps the game and every model it has fetched for quick, offline reloads:

```bash
node tools/assets/pack3d.mjs <dir with unzipped Kenney kits> <work>/jobs.json public/assets/kenney3d
```

(`jobs.json` comes from the sprite build above.) Progress in the 3D version is saved separately, in localStorage.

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
