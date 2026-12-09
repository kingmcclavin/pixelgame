import type { Mat, Model, Prim } from '../engine/model';
import { box, M } from '../engine/shapes';
import { groundOffset } from './builder';
import type { LevelDef } from './types';

export const BASE_Z = -0.6;

const SIDE = M('grass', 'soilside');

export function tileMat(ch: string): { top: Mat; side: Mat } {
  switch (ch) {
    case 'g':
      return { top: M('grass', 'grass', { a: 0.004 }), side: SIDE };
    case 'G':
      return { top: M('meadow', 'grass', { a: 0.03 }), side: M('meadow', 'soilside') };
    case 'd':
      return { top: M('dirt', 'pebbles'), side: M('dirt', 'soilside') };
    case 'x':
      return { top: M('plot', 'pebbles'), side: M('plot', 'soilside') };
    case 's':
      return { top: M('sand', 'speckle', { a: 0.08, b: 1 }), side: M('sand', 'soilside') };
    case 'w':
      return { top: M('water', 'water'), side: M('water', 'waterside') };
    case 'W':
      return { top: M('deep', 'water'), side: M('deep', 'waterside') };
    case 'p':
      return { top: M('pavers', 'pavers'), side: M('pavers', 'soilside') };
    case 'c':
      return { top: M('concrete', 'pavers'), side: M('concrete', 'soilside') };
    case 'a':
      return { top: M('asphalt', 'speckle', { a: 0.06 }), side: M('asphalt', 'soilside') };
    case 't':
      return { top: M('tilled', 'furrows'), side: M('tilled', 'soilside') };
    case 'f':
      return { top: M('lawn', 'bands', { a: 16 }), side: M('lawn', 'soilside') };
    case 'F':
      return { top: M('lawn', 'bands', { a: 16, b: 1 }), side: M('lawn', 'soilside') };
    case 'k':
      return { top: M('cobble', 'cobble'), side: M('cobble', 'soilside') };
    case 'r':
      return { top: M('rock', 'speckle', { a: 0.12, b: 1 }), side: M('rock', 'stoneblocks') };
    case 'b':
      return { top: M('sandDark', 'speckle', { a: 0.1 }), side: M('sandDark', 'soilside') };
    default:
      return { top: M('grass', 'grass'), side: SIDE };
  }
}

/** One model for the whole base terrain (rendered once, z-buffered). */
export function terrainModel(level: LevelDef): Model {
  const prims: Prim[] = [];
  for (let y = 0; y < level.h; y++) {
    const row = level.terrain[y];
    for (let x = 0; x < level.w; x++) {
      const ch = row[x] ?? ' ';
      if (ch === ' ') continue;
      const digit = level.heights?.[y]?.[x];
      const hz = (digit && digit >= '0' && digit <= '9' ? +digit * 0.25 : 0) + groundOffset(ch);
      const { top, side } = tileMat(ch);
      prims.push(box(x, y, BASE_Z, 1, 1, hz - BASE_Z, top, { top, fx: side, fy: side }));
    }
  }
  return { prims, world: true, outline: false, shadow: false };
}

export function waterTiles(level: LevelDef): [number, number][] {
  const out: [number, number][] = [];
  level.terrain.forEach((row, y) => [...row].forEach((ch, x) => (ch === 'w' || ch === 'W') && out.push([x, y])));
  return out;
}
