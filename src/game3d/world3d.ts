/**
 * The 3D level: ground built from the tile map (painted tops, earth sides) and
 * every object made from its Kenney models, cut into placeable chunks.
 */
import * as THREE from 'three';
import type { LevelDef, PieceDef } from '../game/types';
import { BASE_Z } from '../game/terrain';
import { drawGround, groundLook, heightOf } from '../game/kenney/ground';
import { instance, ZK } from './models';
import { splitObject } from './split3d';

/** One placeable chunk of an object. */
export interface Piece3D {
  id: string;
  obj: number;
  name: string;
  /** the chunk as it looks built, and its dark outline (shown while it is to be found) */
  mesh: THREE.Group;
  ghost: THREE.Group;
  center: THREE.Vector3;
  box: THREE.Box3;
  phase: number;
}

/** One thing to build (a house, a tree, a person…). */
export interface Object3D {
  index: number;
  group: number;
  name: string;
  pieces: Piece3D[];
  phase: number;
  /** ids of the piece definitions this object waits for */
  deps: string[];
  defIds: string[];
  center: THREE.Vector3;
  box: THREE.Box3;
  walk?: PieceDef['walk'];
  /** people and pets: the whole model, animated once built */
  live?: { key: string; x: number; y: number; z: number; k: number };
}

export const GHOST = new THREE.MeshLambertMaterial({ color: 0x2b2431 });

function seedOf(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Ground: tile tops at their heights with a painted texture, and sides down to the base. */
export function buildGround(level: LevelDef): THREE.Group {
  const { w, h } = level;
  const ch = (x: number, y: number) => level.terrain[y]?.[x] ?? ' ';
  const hz = heightOf(level);
  const group = new THREE.Group();
  // top texture, painted from straight above
  const S = Math.min(64, Math.floor(4096 / Math.max(w, h)));
  const canvas = document.createElement('canvas');
  canvas.width = w * S;
  canvas.height = h * S;
  drawGround(canvas.getContext('2d')!, level, S);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const top: number[] = [];
  const tuv: number[] = [];
  const side: number[] = [];
  const scol: number[] = [];
  const col = new THREE.Color();
  const quad = (arr: number[], a: number[], b: number[], c: number[], d: number[]) => arr.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = ch(x, y);
      if (c === ' ') continue;
      const z = hz(x, y) * ZK;
      quad(top, [x, z, y], [x, z, y + 1], [x + 1, z, y + 1], [x + 1, z, y]);
      tuv.push(x / w, 1 - y / h, x / w, 1 - (y + 1) / h, (x + 1) / w, 1 - (y + 1) / h, x / w, 1 - y / h, (x + 1) / w, 1 - (y + 1) / h, (x + 1) / w, 1 - y / h);
      // sides where the neighbour is lower (or missing)
      const look = groundLook(c);
      const sideAt = (nx: number, ny: number) => (ch(nx, ny) === ' ' ? BASE_Z * ZK : Math.max(BASE_Z * ZK, hz(nx, ny) * ZK));
      const walls: [number[], number[], number, number][] = [
        [[x + 1, y], [x + 1, y + 1], x + 1, y],
        [[x + 1, y + 1], [x, y + 1], x, y + 1],
        [[x, y + 1], [x, y], x - 1, y],
        [[x, y], [x + 1, y], x, y - 1],
      ];
      for (const [[ax, ay], [bx, by], nx, ny] of walls) {
        const zb = sideAt(nx, ny);
        if (zb >= z - 1e-6) continue;
        quad(side, [ax, z, ay], [ax, zb, ay], [bx, zb, by], [bx, z, by]);
        col.set(look.side);
        for (let i = 0; i < 6; i++) scol.push(col.r, col.g, col.b);
      }
    }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.Float32BufferAttribute(top, 3));
  tg.setAttribute('uv', new THREE.Float32BufferAttribute(tuv, 2));
  tg.computeVertexNormals();
  const tm = new THREE.Mesh(tg, new THREE.MeshLambertMaterial({ map: tex }));
  tm.receiveShadow = true;
  group.add(tm);
  if (side.length) {
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(side, 3));
    sg.setAttribute('color', new THREE.Float32BufferAttribute(scol, 3));
    sg.computeVertexNormals();
    const sm = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    sm.receiveShadow = true;
    group.add(sm);
  }
  return group;
}

const isLive = (key: string) => key.startsWith('mini-characters/') || key.startsWith('cube-pets/');

/** Every object of the level, cut into chunks (ground work comes ready-made, in `fixed`). */
export function buildObjects(level: LevelDef): { objects: Object3D[]; fixed: THREE.Group } {
  const fixed = new THREE.Group();
  const byGroup = new Map<number, PieceDef[]>();
  for (const p of level.pieces) {
    if (!p.imgs) continue;
    if (p.ground) {
      for (const it of p.imgs) {
        const o = instance(it.key, p.x + it.x, p.y + it.y, p.z + it.z, it.k);
        o.traverse((m) => ((m as THREE.Mesh).isMesh ? ((m.receiveShadow = true), (m.castShadow = true)) : 0));
        fixed.add(o);
      }
      continue;
    }
    const arr = byGroup.get(p.group) ?? [];
    arr.push(p);
    byGroup.set(p.group, arr);
  }
  const order = [...level.drawOrder.filter((g) => byGroup.has(g)), ...[...byGroup.keys()].filter((g) => !level.drawOrder.includes(g))];
  const objects: Object3D[] = [];
  for (const g of order) {
    const defs = byGroup.get(g)!.sort((a, b) => a.order - b.order);
    const items = defs.flatMap((d) => d.imgs!.map((it) => ({ it, d })));
    const models = items.map(({ it, d }) => instance(it.key, d.x + it.x, d.y + it.y, d.z + it.z, it.k));
    const index = objects.length;
    const chunks = splitObject(models, { roofs: defs.some((d) => d.layers), seed: seedOf(`${level.id}|${g}`) });
    const name = defs[0].name.replace(/ \d+$/, '');
    const box = new THREE.Box3();
    const pieces: Piece3D[] = chunks.map((c, k) => {
      box.union(c.box);
      const mesh = new THREE.Group();
      const ghost = new THREE.Group();
      for (const part of c.parts) {
        const m = new THREE.Mesh(part.geometry, part.material);
        m.castShadow = true;
        m.receiveShadow = true;
        mesh.add(m);
        ghost.add(new THREE.Mesh(part.geometry, GHOST));
      }
      mesh.position.copy(c.center);
      ghost.position.copy(c.center);
      return { id: `${g}:${k}`, obj: index, name, mesh, ghost, center: c.center, box: c.box, phase: Math.min(...defs.map((d) => d.phase)) };
    });
    if (!pieces.length) continue;
    const live = items.length === 1 && isLive(items[0].it.key) ? { key: items[0].it.key, x: items[0].d.x + items[0].it.x, y: items[0].d.y + items[0].it.y, z: items[0].d.z + items[0].it.z, k: items[0].it.k } : undefined;
    objects.push({
      index,
      group: g,
      name,
      pieces,
      phase: Math.min(...defs.map((d) => d.phase)),
      deps: [...new Set(defs.flatMap((d) => d.deps))],
      defIds: defs.map((d) => d.id),
      center: box.getCenter(new THREE.Vector3()),
      box,
      walk: defs[0].walk,
      live,
    });
  }
  return { objects, fixed };
}
