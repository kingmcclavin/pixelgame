import { useEffect, useRef, useState } from 'react';
import { queueThumb, renderThumb } from '../game/thumbnails';

interface Props {
  level: string;
  placed: string[] | 'all';
  maxW: number;
  maxH: number;
}

/** Lazily rendered pixel-perfect preview of a level. */
export function Thumb({ level, placed, maxW, maxH }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const key = `${level}:${placed === 'all' ? 'all' : placed.length}`;
  useEffect(() => {
    let alive = true;
    setReady(false);
    queueThumb(() => {
      if (!alive || !host.current) return;
      const src = renderThumb(level, placed);
      const c = document.createElement('canvas');
      c.width = src.width;
      c.height = src.height;
      c.getContext('2d')!.drawImage(src, 0, 0);
      const k = Math.min(maxW / src.width, maxH / src.height);
      c.style.width = Math.floor(src.width * k) + 'px';
      c.style.height = Math.floor(src.height * k) + 'px';
      host.current.replaceChildren(c);
      setReady(true);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, maxW, maxH]);
  return (
    <div style={{ position: 'relative', display: 'grid', placeItems: 'center', width: '100%', height: '100%' }}>
      <div ref={host} style={{ display: 'grid', placeItems: 'center' }} />
      {!ready && <div className="spinner" style={{ position: 'absolute' }} />}
    </div>
  );
}
