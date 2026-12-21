/**
 * Loads Kenney's 3D models (one small compressed GLB per model, textures
 * shared per kit) and places copies of them in the world, the same way the sprite
 * renderer did: kit scale, quarter turns about the vertical, colour variants.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { KIT_SCALE, parseKey } from '../game/kenney/catalog';

/** Height of one game z unit in 3D units (tiles are 1 × 1; the 2:1 sprites drew z at 32 px against 39.2 px per unit). */
export const ZK = Math.sqrt(2 / 3);

interface Sampler {
  mag: number | null;
  min: number | null;
  wrapS: number;
  wrapT: number;
}
interface Manifest3D {
  kits: Record<string, { models: string[]; variations: string[]; textures: Record<string, Sampler> }>;
}
interface Model {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
}

const BASE = `${import.meta.env.BASE_URL}assets/kenney3d/`;
let manifest: Promise<Manifest3D> | undefined;
const models = new Map<string, Promise<Model>>(); // 'kit/model' →
const loaded = new Map<string, Model>();
const textures = new Map<string, Promise<THREE.Texture>>(); // file name →
const textureOf = new Map<string, THREE.Texture>();
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

/** Start fetching the model list (call as early as possible). */
export function getManifest() {
  manifest ??= fetch(BASE + 'manifest.json').then((r) => {
    if (!r.ok) throw new Error('Could not load the 3D models');
    return r.json() as Promise<Manifest3D>;
  });
  manifest.catch(() => (manifest = undefined));
  return manifest;
}

// glTF samplers use WebGL's numbers
const GL: Record<number, number> = {
  9728: THREE.NearestFilter,
  9729: THREE.LinearFilter,
  9984: THREE.NearestMipmapNearestFilter,
  9985: THREE.LinearMipmapNearestFilter,
  9986: THREE.NearestMipmapLinearFilter,
  9987: THREE.LinearMipmapLinearFilter,
  33071: THREE.ClampToEdgeWrapping,
  33648: THREE.MirroredRepeatWrapping,
  10497: THREE.RepeatWrapping,
};

function loadTexture(file: string, s?: Sampler) {
  let p = textures.get(file);
  if (!p) {
    p = new THREE.TextureLoader().loadAsync(BASE + file).then((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.flipY = false;
      if (s) {
        if (s.mag && GL[s.mag]) t.magFilter = GL[s.mag] as THREE.MagnificationTextureFilter;
        if (s.min && GL[s.min]) t.minFilter = GL[s.min] as THREE.MinificationTextureFilter;
        if (GL[s.wrapS]) t.wrapS = GL[s.wrapS] as THREE.Wrapping;
        if (GL[s.wrapT]) t.wrapT = GL[s.wrapT] as THREE.Wrapping;
      }
      textureOf.set(file, t);
      return t;
    });
    p.catch(() => textures.delete(file));
    textures.set(file, p);
  }
  return p;
}

/** Kenney's untextured kits store their colours as sRGB values; everything is matte. Textures are shared per kit. */
function fixMaterials(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const m of [mesh.material].flat() as THREE.MeshStandardMaterial[]) {
      if (m.userData.fixed) continue;
      m.userData.fixed = true;
      m.metalness = 0;
      m.roughness = 1;
      const tex = m.userData.tex as string | undefined;
      if (tex) {
        m.map = textureOf.get(tex) ?? null;
        m.needsUpdate = true;
      } else m.color.convertSRGBToLinear();
    }
  });
}

function loadModel(kit: string, model: string): Promise<Model> {
  const id = `${kit}/${model}`;
  let p = models.get(id);
  if (!p) {
    p = (async () => {
      const m = await getManifest();
      const info = m.kits[kit];
      if (!info || !info.models.includes(model)) throw new Error('No 3D model ' + id);
      const [gltf] = await Promise.all([
        loader.loadAsync(`${BASE}${kit}/${model}.glb`),
        ...Object.entries(info.textures).map(([f, s]) => loadTexture(f, s)),
        ...info.variations.map((v) => loadTexture(`${kit}~${v}.png`)),
      ]);
      fixMaterials(gltf.scene);
      const res = { scene: gltf.scene, clips: gltf.animations };
      loaded.set(id, res);
      return res;
    })();
    p.catch(() => models.delete(id));
    models.set(id, p);
  }
  return p;
}

/** Load every model these sprite keys need; `progress(done, total)` is called as they arrive. */
export async function loadModels(keys: Iterable<string>, progress?: (done: number, total: number) => void) {
  const need = new Map<string, [string, string]>();
  for (const k of keys) {
    const p = parseKey(k);
    need.set(`${p.kit}/${p.model}`, [p.kit, p.model]);
  }
  let done = 0;
  progress?.(0, need.size);
  await Promise.all(
    [...need.values()].map(([kit, model]) =>
      loadModel(kit, model).then(() => progress?.(++done, need.size)),
    ),
  );
}

/** Can the model of this key be placed (its kit loaded)? */
export function hasModel(key: string) {
  const p = parseKey(key);
  return loaded.has(`${p.kit}/${p.model}`);
}

/** Animation clips of a model (people and pets: idle, walk). */
export function clipsOf(key: string): THREE.AnimationClip[] {
  const p = parseKey(key);
  return loaded.get(`${p.kit}/${p.model}`)?.clips ?? [];
}

/**
 * A copy of the model for `key`, scaled by `k` (on top of its kit's scale),
 * turned, recoloured, with its origin at game position (x, y, z).
 */
export function instance(key: string, x: number, y: number, z: number, k = 1): THREE.Object3D {
  const p = parseKey(key);
  const src = loaded.get(`${p.kit}/${p.model}`)?.scene;
  if (!src) throw new Error('3D model not loaded: ' + key);
  const obj = cloneSkinned(src);
  if (p.tex) {
    const t = textureOf.get(`${p.kit}~${p.tex}.png`);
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
