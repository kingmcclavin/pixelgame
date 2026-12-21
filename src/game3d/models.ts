/**
 * Loads Kenney's 3D models (one compressed GLB per kit, one glTF scene per
 * model) and places copies of them in the world, the same way the sprite
 * renderer did: kit scale, quarter turns about the vertical, colour variants.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { KIT_SCALE, parseKey } from '../game/kenney/catalog';

/** Height of one game z unit in 3D units (tiles are 1 × 1; the 2:1 sprites drew z at 32 px against 39.2 px per unit). */
export const ZK = Math.sqrt(2 / 3);

interface Manifest3D {
  kits: Record<string, { file: string; models: string[]; variations: string[] }>;
}
interface Kit {
  scenes: Map<string, THREE.Object3D>;
  clips: Map<string, THREE.AnimationClip[]>;
}

const BASE = `${import.meta.env.BASE_URL}assets/kenney3d/`;
let manifest: Promise<Manifest3D> | undefined;
const kits = new Map<string, Promise<Kit>>();
const loaded = new Map<string, Kit>();
const variations = new Map<string, Promise<THREE.Texture>>();
const variationTex = new Map<string, THREE.Texture>();
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

function getManifest() {
  manifest ??= fetch(BASE + 'manifest.json').then((r) => {
    if (!r.ok) throw new Error('Could not load the 3D models');
    return r.json() as Promise<Manifest3D>;
  });
  return manifest;
}

/** Kenney's untextured kits store their colours as sRGB values; everything is matte. */
function fixMaterials(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const m of [mesh.material].flat() as THREE.MeshStandardMaterial[]) {
      if (m.userData.fixed) continue;
      m.userData.fixed = true;
      m.metalness = 0;
      m.roughness = 1;
      if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
      else m.color.convertSRGBToLinear();
    }
  });
}

function loadKit(kit: string): Promise<Kit> {
  let p = kits.get(kit);
  if (!p) {
    p = (async () => {
      const m = await getManifest();
      const info = m.kits[kit];
      if (!info) throw new Error('No 3D kit ' + kit);
      const gltf = await loader.loadAsync(BASE + info.file);
      const scenes = new Map<string, THREE.Object3D>();
      for (const s of gltf.scenes) {
        fixMaterials(s);
        scenes.set(s.name, s);
      }
      const clips = new Map<string, THREE.AnimationClip[]>();
      for (const a of gltf.animations) {
        const [model, name] = a.name.split('|');
        a.name = name ?? a.name;
        const list = clips.get(model) ?? [];
        list.push(a);
        clips.set(model, list);
      }
      await Promise.all(
        info.variations.map(async (v) => {
          const key = `${kit}~${v}`;
          if (!variations.has(key)) {
            const tp = new THREE.TextureLoader().loadAsync(`${BASE}${kit}~${v}.png`).then((t) => {
              t.colorSpace = THREE.SRGBColorSpace;
              t.flipY = false;
              variationTex.set(key, t);
              return t;
            });
            variations.set(key, tp);
          }
          await variations.get(key);
        }),
      );
      const k = { scenes, clips };
      loaded.set(kit, k);
      return k;
    })();
    p.catch(() => kits.delete(kit));
    kits.set(kit, p);
  }
  return p;
}

/** Load every kit these sprite keys need. */
export async function loadModels(keys: Iterable<string>) {
  const need = new Set<string>();
  for (const k of keys) need.add(parseKey(k).kit);
  await Promise.all([...need].map(loadKit));
}

/** Can the model of this key be placed (its kit loaded)? */
export function hasModel(key: string) {
  const p = parseKey(key);
  return !!loaded.get(p.kit)?.scenes.has(p.model);
}

/** Animation clips of a model (people and pets: idle, walk). */
export function clipsOf(key: string): THREE.AnimationClip[] {
  const p = parseKey(key);
  return loaded.get(p.kit)?.clips.get(p.model) ?? [];
}

/**
 * A copy of the model for `key`, scaled by `k` (on top of its kit's scale),
 * turned, recoloured, with its origin at game position (x, y, z).
 */
export function instance(key: string, x: number, y: number, z: number, k = 1): THREE.Object3D {
  const p = parseKey(key);
  const src = loaded.get(p.kit)?.scenes.get(p.model);
  if (!src) throw new Error('3D model not loaded: ' + key);
  const obj = cloneSkinned(src);
  if (p.tex) {
    const t = variationTex.get(`${p.kit}~${p.tex}`);
    if (t)
      obj.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const swap = (m: THREE.MeshStandardMaterial) => {
          if (!m.map) return m;
          const c = m.clone();
          t.wrapS = m.map.wrapS;
          t.wrapT = m.map.wrapT;
          t.magFilter = m.map.magFilter;
          t.minFilter = m.map.minFilter;
          c.map = t;
          return c;
        };
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m) => swap(m as THREE.MeshStandardMaterial)) : swap(mesh.material as THREE.MeshStandardMaterial);
      });
  }
  const root = new THREE.Group();
  obj.scale.setScalar((KIT_SCALE[p.kit] ?? 1) * k);
  obj.rotation.y = (p.rot * Math.PI) / 2;
  root.add(obj);
  root.position.set(x, z * ZK, y);
  root.updateMatrixWorld(true);
  return root;
}
