import type { Model, Prim } from '../engine/model';
import type { GroupDef, LevelDef, PieceDef } from './types';
import { primFootprint } from './footprint';

export interface AddOpts {
  name: string;
  prims: Prim[];
  x: number;
  y: number;
  z?: number;
  deps?: string[];
  group?: number;
  ground?: boolean;
  kind?: string;
  model?: Partial<Model>;
  phase?: number;
}

function hashStr(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/** Fluent builder used by level scripts. */
export class LevelBuilder {
  pieces: PieceDef[] = [];
  private groupFoot = new Map<number, GroupDef>();
  private nextGroup = 0;
  private orderInGroup = new Map<number, number>();
  private ph = 0;
  readonly w: number;
  readonly h: number;
  private heights: number[][];

  constructor(
    readonly id: string,
    readonly name: string,
    readonly world: string,
    readonly terrain: string[],
    readonly heightRows?: string[],
  ) {
    this.h = terrain.length;
    this.w = Math.max(...terrain.map((r) => r.length));
    this.heights = terrain.map((row, y) =>
      [...row.padEnd(this.w, ' ')].map((ch, x) => {
        const digit = heightRows?.[y]?.[x];
        const base = digit && digit >= '0' && digit <= '9' ? +digit * 0.25 : 0;
        return base + groundOffset(ch);
      }),
    );
  }

  /** Terrain surface height at a tile (tiles). */
  height(x: number, y: number): number {
    const row = this.heights[Math.floor(y)];
    return row?.[Math.floor(x)] ?? 0;
  }

  tile(x: number, y: number): string {
    return this.terrain[Math.floor(y)]?.[Math.floor(x)] ?? ' ';
  }

  phase(n: number) {
    this.ph = n;
    return this;
  }

  group(): number {
    return this.nextGroup++;
  }

  add(o: AddOpts): string {
    const group = o.group ?? this.group();
    const order = this.orderInGroup.get(group) ?? 0;
    this.orderInGroup.set(group, order + 1);
    const id = `p${this.pieces.length}`;
    const z = o.z ?? this.height(o.x + 0.01, o.y + 0.01);
    const model: Model = { prims: o.prims, ...(o.model ?? {}) };
    if (o.ground) {
      model.world = true;
      model.outline = false;
      model.shadow = false;
    }
    const kind = o.kind ?? hashStr(o.name + '|' + JSON.stringify(o.prims));
    this.pieces.push({
      id,
      name: o.name,
      model,
      x: o.x,
      y: o.y,
      z,
      ground: !!o.ground,
      phase: o.phase ?? this.ph,
      deps: o.deps ?? [],
      group,
      order,
      kind,
    });
    if (!o.ground) {
      const f = primFootprint(o.prims);
      const g = this.groupFoot.get(group);
      const nf = { id: group, x0: o.x + f[0], y0: o.y + f[1], x1: o.x + f[2], y1: o.y + f[3] };
      if (!g) this.groupFoot.set(group, nf);
      else
        this.groupFoot.set(group, {
          id: group,
          x0: Math.min(g.x0, nf.x0),
          y0: Math.min(g.y0, nf.y0),
          x1: Math.max(g.x1, nf.x1),
          y1: Math.max(g.y1, nf.y1),
        });
    }
    return id;
  }

  build(): LevelDef {
    const groups = [...this.groupFoot.values()];
    return {
      id: this.id,
      name: this.name,
      world: this.world,
      index: 0,
      w: this.w,
      h: this.h,
      terrain: this.terrain,
      heights: this.heightRows,
      pieces: this.pieces,
      groups,
      drawOrder: sortGroups(groups),
    };
  }
}

export function groundOffset(ch: string): number {
  switch (ch) {
    case 'w':
      return -0.125;
    case 'W':
      return -0.1875;
    default:
      return 0;
  }
}

/**
 * Topological back-to-front sort of footprint rectangles: A is in front of B
 * when A lies entirely beyond B along +x or +y.
 */
export function sortGroups(groups: GroupDef[]): number[] {
  const n = groups.length;
  const eps = 0.02;
  const inFront = (a: GroupDef, b: GroupDef) =>
    (a.x0 >= b.x1 - eps && !(b.y0 >= a.y1 - eps)) || (a.y0 >= b.y1 - eps && !(b.x0 >= a.x1 - eps));
  const behindCount = new Array(n).fill(0);
  const fronts: number[][] = groups.map(() => []);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      // edge j -> i when i must be drawn after j
      if (inFront(groups[i], groups[j])) {
        fronts[j].push(i);
        behindCount[i]++;
      }
    }
  const key = (g: GroupDef) => g.x0 + g.x1 + g.y0 + g.y1;
  const ready = groups.map((_, i) => i).filter((i) => behindCount[i] === 0);
  const out: number[] = [];
  const done = new Array(n).fill(false);
  while (out.length < n) {
    if (!ready.length) {
      // cycle (overlapping footprints) – fall back to centre ordering
      const rest = groups.map((_, i) => i).filter((i) => !done[i]);
      rest.sort((a, b) => key(groups[a]) - key(groups[b]));
      ready.push(rest[0]);
      behindCount[rest[0]] = 0;
    }
    ready.sort((a, b) => key(groups[a]) - key(groups[b]));
    const i = ready.shift()!;
    if (done[i]) continue;
    done[i] = true;
    out.push(groups[i].id);
    for (const j of fronts[i]) {
      behindCount[j]--;
      if (behindCount[j] === 0 && !done[j]) ready.push(j);
    }
  }
  return out;
}
