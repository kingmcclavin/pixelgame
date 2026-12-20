import { memo, useEffect, useRef } from 'react';
import type { GameController, InvItem } from '../game/controller';

const BOX = 48;

const PieceIcon = memo(function PieceIcon({ ctrl, item }: { ctrl: GameController; item: InvItem }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const s = item.sample;
    const hi = ctrl.pieceImage(s);
    // crop to the piece's opaque pixels (1× box), drawn from the sharp picture
    const bx = s.box;
    let k = Math.min(BOX / bx.w, BOX / bx.h);
    if (k > 1) k = Math.min(Math.floor(k * 2) / 2, 4);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const cw = Math.max(1, Math.round(bx.w * k * dpr));
    const chh = Math.max(1, Math.round(bx.h * k * dpr));
    c.width = cw;
    c.height = chh;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    const r = hi.canvas.width / hi.w; // picture px per 1× px
    g.drawImage(hi.canvas, (bx.x - hi.x) * r, (bx.y - hi.y) * r, bx.w * r, bx.h * r, 0, 0, cw, chh);
    c.style.width = bx.w * k + 'px';
    c.style.height = bx.h * k + 'px';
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
          aria-label={`Piece${it.count > 1 ? `, ${it.count} alike` : ''}`}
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
