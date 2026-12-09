/** Color utilities and hue-shifted shading ramps for pixel art. */

export type RGB = [number, number, number];

export function hexToRgb(hex: string): RGB {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}

export function hslToRgb(h: number, s: number, l: number): RGB {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(1, s));
  l = Math.max(0, Math.min(1, l));
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

function shiftHue(h: number, target: number, amount: number): number {
  let d = target - h;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  const step = Math.sign(d) * Math.min(Math.abs(d), amount);
  return h + step;
}

/**
 * Build a 6-step ramp (dark → light). Index 3 is the base color.
 * Shadows shift toward cool blue-violet, highlights toward warm yellow.
 */
export function makeRamp(hex: string, contrast = 1): RGB[] {
  const [h, s, l] = rgbToHsl(hexToRgb(hex));
  const dl = [-0.3, -0.2, -0.1, 0, 0.085, 0.165].map((v) => v * contrast);
  const hs = [16, 11, 5, 0, 5, 10];
  const ds = [0.08, 0.06, 0.03, 0, -0.04, -0.08];
  const grey = s < 0.08;
  return dl.map((d, i) => {
    let hh = h;
    if (!grey) hh = i < 3 ? shiftHue(h, 245, hs[i]) : shiftHue(h, 55, hs[i]);
    const ss = grey ? s + (i < 3 ? 0.06 * (3 - i) : 0) : s + ds[i];
    const hue = grey ? (i < 3 ? 235 : 45) : hh;
    let ll = l + d;
    if (l + d > 0.97) ll = 0.97;
    return hslToRgb(hue, ss, ll);
  });
}

export function rgbToCss([r, g, b]: RGB, a = 1): string {
  return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
}

export function packRGBA(r: number, g: number, b: number, a = 255): number {
  // little-endian ImageData Uint32 layout: ABGR
  return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
}
