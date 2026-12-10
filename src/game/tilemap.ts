/**
 * Small drawing helper for authoring large level maps in code rather than
 * as hand-typed ASCII. Characters are the terrain codes of terrain.ts.
 */
export class TileMap {
  readonly cells: string[][];

  constructor(
    readonly w: number,
    readonly h: number,
    fill = 'g',
  ) {
    this.cells = Array.from({ length: h }, () => Array.from({ length: w }, () => fill));
  }

  get(x: number, y: number) {
    return this.cells[y]?.[x] ?? ' ';
  }

  set(x: number, y: number, ch: string) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.cells[y][x] = ch;
    return this;
  }

  rect(x: number, y: number, w: number, h: number, ch: string) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, ch);
    return this;
  }

  /** Road along x (row y, from x0 to x1 inclusive); crossings become junctions. */
  roadX(y: number, x0: number, x1: number) {
    for (let x = x0; x <= x1; x++) this.set(x, y, '|+'.includes(this.get(x, y)) ? '+' : '=');
    return this;
  }

  /** Road along y (column x, from y0 to y1 inclusive); crossings become junctions. */
  roadY(x: number, y0: number, y1: number) {
    for (let y = y0; y <= y1; y++) this.set(x, y, '=+'.includes(this.get(x, y)) ? '+' : '|');
    return this;
  }

  /** Filled ellipse, with an optional ragged edge for natural shapes. */
  blob(cx: number, cy: number, rx: number, ry: number, ch: string, rand?: () => number) {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++)
      for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
        const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
        const edge = rand ? 0.75 + rand() * 0.5 : 1;
        if (d <= edge) this.set(x, y, ch);
      }
    return this;
  }

  /** Replace one character with another inside a rectangle. */
  swap(from: string, to: string, x = 0, y = 0, w = this.w, h = this.h) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (this.get(i, j) === from) this.set(i, j, to);
    return this;
  }

  rows(): string[] {
    return this.cells.map((r) => r.join(''));
  }
}
