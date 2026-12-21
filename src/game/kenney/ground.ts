/**
 * Paints the level's ground as flat, smooth tiles in the colours of Kenney's
 * kits: a top face per tile, earth sides where the land steps down, and a few
 * simple markings (road lines, crossings, furrows, planks, rails).
 */
import { projX, projY, type Sprite } from '../../engine/raster';
import { BASE_Z, groundOffset } from '../terrain';
import type { LevelDef } from '../types';

interface Look {
  top: string;
  side?: string;
}

const LOOK: Record<string, Look> = {
  g: { top: '#6cc967' },
  G: { top: '#7fd06a' },
  f: { top: '#62c460' },
  F: { top: '#72cf6c' },
  d: { top: '#e0b07e', side: '#b5835a' },
  x: { top: '#d49e72', side: '#a9774f' },
  t: { top: '#b98159', side: '#8f5e3c' },
  s: { top: '#f3dfb0', side: '#cdb07a' },
  b: { top: '#dfc48f', side: '#b89a63' },
  w: { top: '#5fc9e6', side: '#3f9fc4' },
  W: { top: '#3fa9dd', side: '#2c84b5' },
  p: { top: '#d6cfc3', side: '#a9a194' },
  c: { top: '#c3c9d4', side: '#959cab' },
  n: { top: '#cdd2da', side: '#9ca2ae' },
  a: { top: '#6e7488', side: '#545a6c' },
  '=': { top: '#6e7488', side: '#545a6c' },
  '|': { top: '#6e7488', side: '#545a6c' },
  '+': { top: '#6e7488', side: '#545a6c' },
  ':': { top: '#6e7488', side: '#545a6c' },
  ';': { top: '#6e7488', side: '#545a6c' },
  T: { top: '#626879', side: '#4c5163' },
  I: { top: '#626879', side: '#4c5163' },
  o: { top: '#626879', side: '#4c5163' },
  k: { top: '#c4b5a2', side: '#988a78' },
  r: { top: '#a7b0b6', side: '#7f888e' },
  R: { top: '#a99d8f', side: '#857a6d' },
  L: { top: '#a99d8f', side: '#857a6d' },
  h: { top: '#d0a06a', side: '#a5764a' },
};
const SOIL_L = '#b4875f';
const SOIL_R = '#987049';

function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * k))));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/** The 1× frame of the level's ground: top-left and size in world pixels. */
export function groundFrame(level: LevelDef) {
  const { w, h } = level;
  const hz = heightOf(level);
  let top = Infinity;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) top = Math.min(top, projY(x, y, Math.max(0, hz(x, y))));
  const ox = Math.floor(projX(0, h)) - 2;
  const oy = Math.floor(top) - 2;
  const W = Math.ceil(projX(w, 0)) - ox + 2;
  const H = Math.ceil(projY(w, h, BASE_Z)) - oy + 2;
  return { ox, oy, w: W, h: H };
}

export function heightOf(level: LevelDef) {
  return (x: number, y: number) => {
    const c = level.terrain[y]?.[x] ?? ' ';
    if (c === ' ') return -Infinity;
    const d = level.heights?.[y]?.[x];
    return (d && d >= '0' && d <= '9' ? +d * 0.25 : 0) + groundOffset(c);
  };
}

/** The ground at 1×, as one picture. */
export function paintGround(level: LevelDef): Sprite {
  const f = groundFrame(level);
  const canvas = document.createElement('canvas');
  canvas.width = f.w;
  canvas.height = f.h;
  const g = canvas.getContext('2d')!;
  g.translate(-f.ox, -f.oy);
  drawGround(g, level);
  return { canvas, ox: f.ox, oy: f.oy, w: f.w, h: f.h, mask: new Uint8Array(0), cx: f.w / 2, cy: f.h / 2 };
}

/**
 * Paint the ground into a context whose origin is the world origin (any scale).
 * With `top`, it is painted seen from straight above (`top` px per tile, no
 * sides): the texture of the 3D ground.
 */
export function drawGround(g: CanvasRenderingContext2D, level: LevelDef, top?: number) {
  const { w, h } = level;
  const ch = (x: number, y: number) => level.terrain[y]?.[x] ?? ' ';
  const hz = heightOf(level);
  const P = top ? (x: number, y: number): [number, number] => [x * top, y * top] : (x: number, y: number, z: number): [number, number] => [projX(x, y), projY(x, y, z)];
  const poly = (pts: [number, number][], fill: string) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = fill;
    g.lineWidth = 1;
    g.stroke();
  };
  const tiles: [number, number][] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ch(x, y) !== ' ') tiles.push([x, y]);
  tiles.sort((a, b) => a[0] + a[1] - (b[0] + b[1]) || a[0] - b[0]);
  for (const [x, y] of tiles) {
    const c = ch(x, y);
    const look = LOOK[c] ?? LOOK.g;
    const z = hz(x, y);
    // sides facing the viewer, down to the lower neighbour (or the base at the edge)
    const zr = Math.max(BASE_Z, x + 1 < w ? hz(x + 1, y) : BASE_Z);
    const zl = Math.max(BASE_Z, y + 1 < h ? hz(x, y + 1) : BASE_Z);
    if (top) {
      poly([P(x, y, z), P(x + 1, y, z), P(x + 1, y + 1, z), P(x, y + 1, z)], look.top);
      marks(g, c, x, y, z, P, ch);
      continue;
    }
    if (zr < z) {
      poly([P(x + 1, y, z), P(x + 1, y + 1, z), P(x + 1, y + 1, zr), P(x + 1, y, zr)], look.side ? shade(look.side, 0.85) : SOIL_R);
      if (!look.side) poly([P(x + 1, y, z), P(x + 1, y + 1, z), P(x + 1, y + 1, z - 0.08), P(x + 1, y, z - 0.08)], shade(look.top, 0.8));
    }
    if (zl < z) {
      poly([P(x, y + 1, z), P(x + 1, y + 1, z), P(x + 1, y + 1, zl), P(x, y + 1, zl)], look.side ?? SOIL_L);
      if (!look.side) poly([P(x, y + 1, z), P(x + 1, y + 1, z), P(x + 1, y + 1, z - 0.08), P(x, y + 1, z - 0.08)], shade(look.top, 0.92));
    }
    poly([P(x, y, z), P(x + 1, y, z), P(x + 1, y + 1, z), P(x, y + 1, z)], look.top);
    marks(g, c, x, y, z, P, ch);
  }
}

type Proj = (x: number, y: number, z: number) => [number, number];

function line(g: CanvasRenderingContext2D, P: Proj, z: number, pts: [number, number][], color: string, width: number) {
  g.beginPath();
  pts.forEach(([x, y], i) => {
    const [X, Y] = P(x, y, z);
    if (i) g.lineTo(X, Y);
    else g.moveTo(X, Y);
  });
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.stroke();
}

function quadF(g: CanvasRenderingContext2D, P: Proj, z: number, x0: number, y0: number, x1: number, y1: number, color: string) {
  g.beginPath();
  const pts: [number, number][] = [P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)];
  pts.forEach(([X, Y], i) => (i ? g.lineTo(X, Y) : g.moveTo(X, Y)));
  g.closePath();
  g.fillStyle = color;
  g.fill();
}

function marks(g: CanvasRenderingContext2D, c: string, x: number, y: number, z: number, P: Proj, ch: (x: number, y: number) => string) {
  const white = 'rgba(255,255,255,0.85)';
  switch (c) {
    case '=':
    case '|': {
      // centre line between two lanes: dashes on the edge shared with the other lane
      if (c === '=') {
        if (ch(x, y + 1) === '=' || ch(x, y + 1) === ':') line(g, P, z, [[x + 0.2, y + 1], [x + 0.7, y + 1]], white, 2);
      } else if (ch(x + 1, y) === '|' || ch(x + 1, y) === ';') line(g, P, z, [[x + 1, y + 0.2], [x + 1, y + 0.7]], white, 2);
      break;
    }
    case ':':
      for (let i = 0; i < 3; i++) quadF(g, P, z, x + 0.12 + i * 0.3, y + 0.08, x + 0.27 + i * 0.3, y + 0.92, white);
      break;
    case ';':
      for (let i = 0; i < 3; i++) quadF(g, P, z, x + 0.08, y + 0.12 + i * 0.3, x + 0.92, y + 0.27 + i * 0.3, white);
      break;
    case 'T':
    case 'I': {
      // kerbs where the track meets something else
      const kerb = (nx: number, ny: number) => !'TIo'.includes(ch(nx, ny));
      const red = '#e8564b';
      if (kerb(x, y - 1)) quadF(g, P, z, x, y, x + 1, y + 0.1, red);
      if (kerb(x, y + 1)) quadF(g, P, z, x, y + 0.9, x + 1, y + 1, red);
      if (kerb(x - 1, y)) quadF(g, P, z, x, y, x + 0.1, y + 1, red);
      if (kerb(x + 1, y)) quadF(g, P, z, x + 0.9, y, x + 1, y + 1, red);
      break;
    }
    case 'o':
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2 === 0) quadF(g, P, z, x + i / 4, y + j / 4, x + (i + 1) / 4, y + (j + 1) / 4, '#f4f4f4');
      break;
    case 't':
      for (let i = 0; i < 4; i++) quadF(g, P, z, x + 0.04, y + 0.08 + i * 0.25, x + 0.96, y + 0.17 + i * 0.25, '#9c6744');
      break;
    case 'h':
      for (let i = 1; i < 5; i++) line(g, P, z, [[x + i / 5, y], [x + i / 5, y + 1]], 'rgba(120,80,45,0.55)', 1);
      break;
    case 'R':
    case 'L': {
      const alongX = c === 'R';
      for (let i = 0; i < 4; i++) {
        const t = 0.06 + i * 0.25;
        if (alongX) quadF(g, P, z, x + t, y + 0.18, x + t + 0.12, y + 0.82, '#8a6247');
        else quadF(g, P, z, x + 0.18, y + t, x + 0.82, y + t + 0.12, '#8a6247');
      }
      for (const r of [0.3, 0.7]) line(g, P, z + 0.03, alongX ? [[x, y + r], [x + 1, y + r]] : [[x + r, y], [x + r, y + 1]], '#7c8594', 2);
      break;
    }
    case 'k':
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if ((i + j + x + y) % 2) quadF(g, P, z, x + i / 3 + 0.03, y + j / 3 + 0.03, x + (i + 1) / 3 - 0.03, y + (j + 1) / 3 - 0.03, 'rgba(255,255,255,0.13)');
      break;
    case 'p':
      for (let i = 1; i < 3; i++) {
        line(g, P, z, [[x + i / 3, y], [x + i / 3, y + 1]], 'rgba(120,110,95,0.25)', 1);
        line(g, P, z, [[x, y + i / 3], [x + 1, y + i / 3]], 'rgba(120,110,95,0.25)', 1);
      }
      break;
    case 'w':
    case 'W':
      if ((x * 7 + y * 3) % 5 === 0) line(g, P, z, [[x + 0.3, y + 0.45], [x + 0.62, y + 0.45]], 'rgba(255,255,255,0.45)', 2);
      break;
    default:
      if ((c === 'g' || c === 'G') && (x * 13 + y * 7) % 9 === 0) {
        line(g, P, z, [[x + 0.35, y + 0.4], [x + 0.42, y + 0.33]], 'rgba(40,120,60,0.45)', 2);
        line(g, P, z, [[x + 0.55, y + 0.62], [x + 0.6, y + 0.55]], 'rgba(40,120,60,0.45)', 2);
      }
  }
}

/** Colours of a ground tile: its top, and the earth (or kerb) on its sides. */
export function groundLook(c: string): { top: string; side: string } {
  const look = LOOK[c] ?? LOOK.g;
  return { top: look.top, side: look.side ?? SOIL_L };
}
