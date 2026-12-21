import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Game3D } from '../game3d/game3d';
import { LEVELS, WORLDS, getLevel, worldOf } from '../game/levels';
import { playMusic, setAudioSettings, sfx, unlockAudio } from '../audio/audio';
import { DEFAULT_SETTINGS } from '../state/save';
import { haptic } from '../haptics';
import { IconBack, IconBulb, IconFit, IconUndo } from '../ui/icons';

/** Progress of the 3D version (kept apart from the 2D game's save). */
const KEY = 'tiny-dioramas-3d';
interface Save3D {
  progress: Record<string, string[]>;
  done: Record<string, boolean>;
}
function load(): Save3D {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '') as Save3D;
    return { progress: s.progress ?? {}, done: s.done ?? {} };
  } catch {
    return { progress: {}, done: {} };
  }
}
function store(f: (s: Save3D) => void) {
  const s = load();
  f(s);
  localStorage.setItem(KEY, JSON.stringify(s));
}

export function App3D() {
  const [level, setLevel] = useState<string | null>(() => new URLSearchParams(location.search).get('level') ?? 'c1');
  useEffect(() => {
    setAudioSettings(DEFAULT_SETTINGS);
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock);
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);
  return level ? <Play3D key={level} levelId={level} onBack={() => setLevel(null)} /> : <Levels3D onPick={setLevel} />;
}

function Levels3D({ onPick }: { onPick: (id: string) => void }) {
  const save = load();
  return (
    <div className="screen" style={{ background: 'linear-gradient(#8fd3f7, #fff1cf)' }}>
      <div className="scroll" style={{ overflowY: 'auto', padding: '64px 18px 40px' }}>
        <h1 style={{ margin: '0 0 4px', color: '#3a2a20' }}>Tiny Dioramas 3D</h1>
        <p style={{ margin: '0 0 18px', color: '#6b5444', fontWeight: 700 }}>
          Test version · <a href="./">back to the 2D game</a>
        </p>
        {WORLDS.map((w) => (
          <div key={w.id} style={{ marginBottom: 18 }}>
            <h3 style={{ margin: '0 0 8px', color: '#3a2a20' }}>
              {w.icon} {w.name}
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {LEVELS.filter((l) => l.world === w.id).map((l) => (
                <button
                  key={l.id}
                  className="btn light"
                  style={{ justifyContent: 'flex-start' }}
                  onClick={() => {
                    sfx.tap();
                    onPick(l.id);
                  }}
                >
                  {save.done[l.id] ? '✅ ' : save.progress[l.id]?.length ? '🔨 ' : ''}
                  {l.name}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Play3D({ levelId, onBack }: { levelId: string; onBack: () => void }) {
  const stage = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const trayRef = useRef<HTMLDivElement>(null);
  const ctrlRef = useRef<Game3D | null>(null);
  const [, setVer] = useState(0);
  const [toast, setToast] = useState<{ msg: string; id: number } | null>(null);
  const [done, setDone] = useState(false);
  const level = getLevel(levelId);
  const world = worldOf(levelId);
  const showToast = useCallback((msg: string) => setToast({ msg, id: Date.now() }), []);

  useEffect(() => {
    playMusic(world.music);
    const initial = load().progress[levelId] ?? [];
    const ctrl = new Game3D(
      level,
      stage.current!,
      {
        onChange: () => setVer((v) => v + 1),
        onPlace: (history) => store((s) => void (s.progress[levelId] = [...history])),
        onComplete: () => {
          store((s) => {
            s.done[levelId] = true;
            delete s.progress[levelId];
          });
          setTimeout(() => setDone(true), 600);
        },
        onToast: showToast,
        sound: (n) => sfx[n](),
        haptic,
      },
      initial,
    );
    ctrlRef.current = ctrl;
    (window as unknown as { __g3d: Game3D }).__g3d = ctrl;
    setVer((v) => v + 1);
    if (!initial.length) showToast('Spin the scene with one finger · find the dark shapes');
    return () => {
      ctrl.destroy();
      ctrlRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelId]);

  useLayoutEffect(() => {
    const update = () => {
      const c = ctrlRef.current;
      if (!c) return;
      const top = topRef.current?.getBoundingClientRect().bottom ?? 70;
      const trayTop = trayRef.current?.getBoundingClientRect().top ?? window.innerHeight - 40;
      c.setInsets(top, window.innerHeight - trayTop);
    };
    update();
    const ro = new ResizeObserver(update);
    if (topRef.current) ro.observe(topRef.current);
    if (trayRef.current) ro.observe(trayRef.current);
    return () => ro.disconnect();
  });

  // keep the hinted piece in view in the tray
  const hint = ctrlRef.current?.hintId();
  useEffect(() => {
    if (!hint) return;
    document.querySelector(`[data-kind="${CSS.escape(hint)}"]`)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [hint]);

  const c = ctrlRef.current;
  const pct = c ? Math.round((c.ready ? c.progress() : c.loaded) * 100) : 0;
  return (
    <div className="screen game" style={{ background: `linear-gradient(${world.sky[0]}, ${world.sky[1]})` }}>
      <div className="game-stage" ref={stage} />
      <div className="topbar" ref={topRef}>
        <button
          className="icon-btn"
          aria-label="Back"
          onClick={() => {
            sfx.tap();
            onBack();
          }}
        >
          <IconBack />
        </button>
        <div className="title-pill">
          <div className="t">
            <span>{level.name}</span>
            <small>{c?.ready ? `${c.objectsDone}/${c.objects.length} built` : `Loading… ${pct}%`}</small>
          </div>
          <div className="bar">
            <div style={{ width: `${pct}%` }} />
          </div>
        </div>
        <span style={{ width: 48 }} />
      </div>
      {c?.error && <div className="toast">Could not load: {c.error}</div>}
      {!done && (
        <div className="tray-wrap" ref={trayRef}>
          <div className="tray-tools">
            <button className="icon-btn" aria-label="Undo" disabled={!c?.history.length || c?.complete} onClick={() => ctrlRef.current?.undo()}>
              <IconUndo />
            </button>
            <div className="sel-label">{c?.ready && !c.complete && <span>{`${c.stageThings()} to build · ${c.stage.size} piece${c.stage.size === 1 ? '' : 's'}`}</span>}</div>
            <button
              className="icon-btn"
              aria-label="Whole view"
              onClick={() => {
                sfx.tap();
                ctrlRef.current?.home(true);
              }}
            >
              <IconFit />
            </button>
            <button className="icon-btn" aria-label="Hint" onClick={() => ctrlRef.current?.showHint()}>
              <IconBulb />
            </button>
          </div>
          <div className="tray">
            {c?.ready &&
              (c.inventory.length ? (
                <div className="tray-scroll">
                  {c.inventory.map((id) => (
                    <div
                      key={id}
                      data-kind={id}
                      className={'piece' + (hint === id ? ' selected' : '')}
                      role="button"
                      aria-label="Piece"
                      onPointerDown={(e) => ctrlRef.current?.trayDown(id, e.nativeEvent, e.currentTarget)}
                      onContextMenu={(e) => e.preventDefault()}
                    >
                      <img src={c.icon(id)} alt="" draggable={false} style={{ width: 56, height: 56, pointerEvents: 'none' }} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="tray-empty">✨ All pieces placed!</div>
              ))}
          </div>
        </div>
      )}
      {toast && (
        <div className="toast" key={toast.id}>
          {toast.msg}
        </div>
      )}
      {done && (
        <div className="tray-wrap" ref={trayRef}>
          <div className="tray-tools" style={{ justifyContent: 'center', gap: 10 }}>
            <span className="sel-label">
              <span>{level.name} complete! Spin it around 🎉</span>
            </span>
          </div>
          <div className="tray-tools" style={{ justifyContent: 'center', gap: 10 }}>
            <button className="btn light" onClick={onBack}>
              Levels
            </button>
            {LEVELS[LEVELS.findIndex((l) => l.id === levelId) + 1] && (
              <button
                className="btn green"
                onClick={() => {
                  const nx = LEVELS[LEVELS.findIndex((l) => l.id === levelId) + 1];
                  location.search = '?level=' + nx.id;
                }}
              >
                Next level
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
