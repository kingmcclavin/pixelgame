import { memo, useEffect, useRef } from 'react';
import type { GameController, InvItem } from '../game/controller';

const BOX = 60;

const PieceIcon = memo(function PieceIcon({ ctrl, item }: { ctrl: GameController; item: InvItem }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const s = ctrl.scene.sprite(item.sample);
    // crop to the object's opaque pixels (drop the cast shadow)
    let x0 = s.w;
    let y0 = s.h;
    let x1 = 0;
    let y1 = 0;
    for (let y = 0; y < s.h; y++)
      for (let x = 0; x < s.w; x++)
        if (s.mask[y * s.w + x]) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
    if (x1 < x0) {
      x0 = 0;
      y0 = 0;
      x1 = s.w - 1;
      y1 = s.h - 1;
    }
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    g.drawImage(s.canvas, x0, y0, w, h, 0, 0, w, h);
    // blank out shadow pixels inside the crop
    const img = g.getImageData(0, 0, w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) if (!s.mask[(y + y0) * s.w + x + x0]) img.data[(y * w + x) * 4 + 3] = 0;
    g.putImageData(img, 0, 0);
    let k = Math.min(BOX / w, BOX / h);
    if (k > 1) k = Math.min(Math.floor(k * 2) / 2, 4);
    c.style.width = w * k + 'px';
    c.style.height = h * k + 'px';
  }, [ctrl, item.sample]);
  return <canvas ref={ref} />;
});

export function Inventory({ ctrl, items, selected }: { ctrl: GameController; items: InvItem[]; selected: string | null }) {
  const scroller = useRef<HTMLDivElement>(null);
  // keep the selected piece in view
  useEffect(() => {
    if (!selected || !scroller.current) return;
    const el = scroller.current.querySelector<HTMLElement>(`[data-kind="${CSS.escape(selected)}"]`);
    el?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
  }, [selected]);
  if (!items.length) return <div className="tray-empty">✨ All pieces placed!</div>;
  return (
    <div className="tray-scroll" ref={scroller}>
      {items.map((it) => (
        <div
          key={it.kind}
          data-kind={it.kind}
          className={'piece' + (selected === it.kind ? ' selected' : '')}
          role="button"
          aria-label={`${it.name}, ${it.count} left`}
          onPointerDown={(e) => ctrl.trayDown(it.kind, e.nativeEvent, e.currentTarget)}
          onContextMenu={(e) => e.preventDefault()}
        >
          <PieceIcon ctrl={ctrl} item={it} />
          {it.count > 1 && <span className="count">{it.count}</span>}
        </div>
      ))}
    </div>
  );
}
