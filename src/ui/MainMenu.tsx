import { useEffect, useRef } from 'react';
import { LEVELS, getLevel } from '../game/levels';
import { renderThumbAsync } from '../game/thumbnails';
import { go, nextLevelToPlay, setState, useStore } from '../state/store';
import { sfx } from '../audio/audio';
import { IconGear } from './icons';

export function MainMenu() {
  const save = useStore((s) => s.save);
  const bg = useRef<HTMLDivElement>(null);
  const next = nextLevelToPlay(save);
  const nextName = getLevel(next).name;
  const done = Object.keys(save.completed).length;
  const inProgress = !!save.progress[next]?.length;
  const showcase = [...LEVELS].reverse().find((l) => save.completed[l.id])?.id ?? 'c5';

  useEffect(() => {
    let alive = true;
    void renderThumbAsync(showcase, 'all', () => alive).then((src) => {
      if (!alive || !bg.current || !src) return;
      const c = document.createElement('canvas');
      c.width = src.width;
      c.height = src.height;
      c.getContext('2d')!.drawImage(src, 0, 0);
      const r = bg.current.getBoundingClientRect();
      const k = Math.min((r.width * 1.05) / src.width, (r.height * 0.5) / src.height);
      c.style.width = src.width * k + 'px';
      c.style.height = src.height * k + 'px';
      bg.current.replaceChildren(c);
    });
    return () => {
      alive = false;
    };
  }, [showcase]);

  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone || matchMedia('(display-mode: standalone)').matches;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);

  return (
    <div className="screen menu">
      <div className="menu-bg" ref={bg} />
      <div className="logo">
        <h1>
          Tiny<span>Dioramas</span>
        </h1>
        <p>Build the world, piece by piece</p>
      </div>
      <div className="menu-bottom">
        <div className="stats">
          <span className="chip">🧱 {save.bricks.toLocaleString()}</span>
          <span className="chip">
            🖼️ {done}/{LEVELS.length}
          </span>
        </div>
        <button
          className="btn green wide"
          onClick={() => {
            sfx.tap();
            go({ name: 'game', level: next });
          }}
        >
          ▶ {done === 0 && !inProgress ? 'Start building' : inProgress ? `Continue · ${nextName}` : `Play · ${nextName}`}
        </button>
        <a className="btn light wide" href="./3d.html" onClick={() => sfx.tap()}>
          🧊 Try the 3D version (test)
        </a>
        <div className="menu-row">
          <button
            className="btn light"
            onClick={() => {
              sfx.tap();
              go({ name: 'worlds' });
            }}
          >
            🗺️ Worlds
          </button>
          <button
            className="btn light"
            aria-label="Settings"
            onClick={() => {
              sfx.tap();
              setState({ settingsOpen: true });
            }}
            style={{ flex: '0 0 64px', padding: 0 }}
          >
            <IconGear />
          </button>
        </div>
        {ios && !standalone ? (
          <div className="install-tip">Install: tap the Share button, then “Add to Home Screen”</div>
        ) : (
          <div className="tagline">No energy · No waiting · Unlimited play</div>
        )}
      </div>
    </div>
  );
}
