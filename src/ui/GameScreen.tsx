import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GameController } from '../game/controller';
import { LEVELS, getLevel, levelIndex, worldOf } from '../game/levels';
import { getState, go, setState, updateSave, useStore } from '../state/store';
import { playMusic, sfx } from '../audio/audio';
import { haptic } from '../haptics';
import { Inventory } from './Inventory';
import { clearThumbQueue } from '../game/thumbnails';
import { IconBack, IconBulb, IconFit, IconGear, IconUndo } from './icons';

interface Props {
  levelId: string;
  view?: boolean;
  fresh?: boolean;
}

export function GameScreen({ levelId, view = false, fresh = false }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const trayRef = useRef<HTMLDivElement>(null);
  const ctrlRef = useRef<GameController | null>(null);
  const [, setVer] = useState(0);
  const [toast, setToast] = useState<{ msg: string; id: number } | null>(null);
  const [complete, setComplete] = useState<null | { bricks: number; first: boolean }>(null);
  const [hideOverlay, setHideOverlay] = useState(false);
  const guides = useStore((s) => s.save.settings.guides);
  const level = getLevel(levelId);
  const world = worldOf(levelId);
  const idx = levelIndex(levelId);
  const next = LEVELS[idx + 1];

  const showToast = useCallback((msg: string) => setToast({ msg, id: Date.now() }), []);

  useEffect(() => {
    clearThumbQueue();
    playMusic(world.music);
    if (fresh) {
      updateSave((s) => {
        delete s.progress[levelId];
      });
    }
    if (!view) {
      updateSave((s) => {
        s.current = levelId;
      });
    }
    const initial = fresh ? [] : (getState().save.progress[levelId] ?? []);
    const ctrl = new GameController(
      level,
      stage.current!,
      {
        onChange: () => setVer((v) => v + 1),
        onPlace: (history) =>
          updateSave((s) => {
            s.progress[levelId] = history;
          }),
        onComplete: () => {
          const firstTime = !getState().save.completed[levelId];
          const bricks = level.pieces.length * (firstTime ? 10 : 4) + (firstTime ? 100 : 25);
          updateSave((s) => {
            const prev = s.completed[levelId];
            s.completed[levelId] = { completedAt: Date.now(), plays: (prev?.plays ?? 0) + 1, bricks: (prev?.bricks ?? 0) + bricks };
            delete s.progress[levelId];
            s.bricks += bricks;
            const nxt = LEVELS[idx + 1];
            s.current = nxt ? nxt.id : null;
          }, true);
          setTimeout(() => setComplete({ bricks, first: firstTime }), 700);
        },
        onToast: showToast,
        sound: (n) => sfx[n](),
        haptic,
        guides: () => getState().save.settings.guides,
      },
      initial,
      view,
    );
    ctrlRef.current = ctrl;
    if (import.meta.env.DEV) (window as unknown as { __ctrl: GameController }).__ctrl = ctrl;
    setVer((v) => v + 1);
    if (!view && initial.length === 0) showToast(level.pieces.length > 25 ? 'Drag pieces onto the matching outlines' : 'Drag a piece onto its outline to begin');
    return () => {
      ctrl.destroy();
      ctrlRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelId, view, fresh]);

  // keep camera insets in sync with the HUD size
  const sheetRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const update = () => {
      const c = ctrlRef.current;
      if (!c) return;
      const top = topRef.current?.getBoundingClientRect().bottom ?? 70;
      const lowest = sheetRef.current ?? trayRef.current;
      const trayTop = lowest?.getBoundingClientRect().top ?? window.innerHeight - 40;
      c.setInsets(top, window.innerHeight - trayTop, complete ? 'animate' : 'instant');
    };
    update();
    const ro = new ResizeObserver(update);
    if (topRef.current) ro.observe(topRef.current);
    if (trayRef.current) ro.observe(trayRef.current);
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
    };
  });

  useEffect(() => {
    ctrlRef.current?.refresh();
  }, [guides]);

  const ctrl = ctrlRef.current;
  const pct = ctrl ? Math.round(ctrl.progress() * 100) : 0;
  const selItem = ctrl?.inventory.find((i) => i.kind === ctrl.selected);

  return (
    <div className="screen game" style={{ background: `linear-gradient(${world.sky[0]}, ${world.sky[1]})` }}>
      <Clouds />
      <div className="game-stage" ref={stage} />
      <div className="topbar" ref={topRef}>
        <button
          className="icon-btn"
          aria-label="Back"
          onClick={() => {
            sfx.tap();
            go({ name: 'levels', world: world.id });
          }}
        >
          <IconBack />
        </button>
        <div className="title-pill">
          <div className="t">
            <span>{level.name}</span>
            <small>{view ? 'Finished' : `${ctrl?.placed.size ?? 0}/${level.pieces.length}`}</small>
          </div>
          <div className="bar">
            <div style={{ width: `${view ? 100 : pct}%` }} />
          </div>
        </div>
        <button
          className="icon-btn"
          aria-label="Settings"
          onClick={() => {
            sfx.tap();
            setState({ settingsOpen: true });
          }}
        >
          <IconGear />
        </button>
      </div>

      {!view && !complete && (
        <div className="tray-wrap" ref={trayRef}>
          <div className="tray-tools">
            <button
              className="icon-btn"
              aria-label="Undo"
              disabled={!ctrl?.history.length || ctrl?.complete}
              onClick={() => ctrlRef.current?.undo()}
            >
              <IconUndo />
            </button>
            <div className="sel-label">{selItem && <span key={selItem.kind}>{`${selItem.name}${selItem.count > 1 ? ` ×${selItem.count}` : ''}`}</span>}</div>
            <button className="icon-btn" aria-label="Fit view" onClick={() => ctrlRef.current?.fit(true)}>
              <IconFit />
            </button>
            <button className="icon-btn" aria-label="Hint" onClick={() => ctrlRef.current?.showHint()}>
              <IconBulb />
            </button>
          </div>
          <div className="tray">{ctrl && <Inventory ctrl={ctrl} items={ctrl.inventory} selected={ctrl.selected} />}</div>
        </div>
      )}
      {(view || (complete && hideOverlay)) && (
        <div className="tray-wrap" ref={trayRef}>
          <div className="tray-tools" style={{ justifyContent: 'center' }}>
            {complete ? (
              <button className="btn green" onClick={() => setHideOverlay(false)}>
                Continue
              </button>
            ) : (
              <button className="btn light small" onClick={() => ctrlRef.current?.fit(true)}>
                <IconFit /> Fit view
              </button>
            )}
          </div>
        </div>
      )}

      {toast && (
        <div className="toast" key={toast.id}>
          {toast.msg}
        </div>
      )}

      {complete && !hideOverlay && (
        <div className="overlay" style={{ background: 'rgba(40,25,15,0.12)' }}>
          <div className="sheet" ref={sheetRef}>
            <div className="ribbon">🏆</div>
            <h2>{level.name} complete!</h2>
            <p className="lead">The diorama is finished. It has been added to your collection.</p>
            <div className="reward">
              <span className="chip">🧱 +{complete.bricks} bricks</span>
              {complete.first && <span className="chip">🖼️ New postcard</span>}
              {complete.first && next && next.world !== level.world && <span className="chip">🗺️ New world unlocked!</span>}
            </div>
            <div className="actions">
              <button
                className="btn light"
                onClick={() => {
                  sfx.tap();
                  setHideOverlay(true);
                }}
              >
                👀 Admire
              </button>
              {next ? (
                <button
                  className="btn green"
                  onClick={() => {
                    sfx.tap();
                    go({ name: 'game', level: next.id });
                  }}
                >
                  Next ▶
                </button>
              ) : (
                <button
                  className="btn green"
                  onClick={() => {
                    sfx.tap();
                    go({ name: 'worlds' });
                  }}
                >
                  🗺️ Worlds
                </button>
              )}
            </div>
            <button
              className="btn light wide small"
              style={{ marginTop: 12 }}
              onClick={() => {
                sfx.tap();
                go({ name: 'levels', world: world.id });
              }}
            >
              Back to {world.name}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Soft drifting pixel clouds behind the diorama. */
function Clouds() {
  return (
    <div className="clouds" aria-hidden>
      <div className="cloud c1" />
      <div className="cloud c2" />
      <div className="cloud c3" />
    </div>
  );
}
