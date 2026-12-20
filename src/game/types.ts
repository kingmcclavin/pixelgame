import type { Model } from '../engine/model';

export interface PieceDef {
  id: string;
  name: string;
  model: Model;
  /** World position of the model origin (tiles). */
  x: number;
  y: number;
  z: number;
  /** Flat ground work (roads, tracks, paths) drawn beneath objects. */
  ground: boolean;
  /** Construction phase: a phase opens once all earlier phases are complete. */
  phase: number;
  /** Pieces that must be placed before this one becomes available. */
  deps: string[];
  group: number;
  order: number;
  /** Visual equivalence key: identical-looking pieces stack and are interchangeable. */
  kind: string;
  /** People: once the whole figure is built it strolls along this range (tiles). */
  walk?: { axis: 'x' | 'y'; a: number; b: number };
  /** A whole object drawn as one flat picture: which layer (walls / roof…) each prim belongs to. */
  layers?: { of: number[]; names: string[] };
  /** Ground: pieces with the same area (a whole field, a path…) are built in one stage. */
  area?: number;
  /** Kenney models drawn for this piece (positions in tiles, relative to x, y, z). */
  imgs?: ImgItem[];
}

/** One Kenney model in a piece: model origin at (x, y, z) tiles, drawn at k × its rendered size. */
export interface ImgItem {
  key: string;
  x: number;
  y: number;
  z: number;
  k: number;
  /** footprint (tiles, relative) for draw order inside the piece */
  f: [number, number, number, number];
}

export interface GroupDef {
  id: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface WorldDef {
  id: string;
  name: string;
  tagline: string;
  color: string; // accent color
  sky: [string, string];
  music: number; // music mood index
  icon: string;
}

export interface LevelDef {
  id: string;
  name: string;
  world: string;
  index: number; // global index (0-based)
  w: number;
  h: number;
  terrain: string[];
  heights?: string[];
  pieces: PieceDef[];
  groups: GroupDef[];
  /** Order in which groups are drawn (back to front). */
  drawOrder: number[];
}

export interface LevelEntry {
  id: string;
  name: string;
  world: string;
  build: () => LevelDef;
}
