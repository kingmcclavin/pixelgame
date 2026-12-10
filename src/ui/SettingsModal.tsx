import { useState } from 'react';
import { setSettings, setState, updateSave, useStore, go } from '../state/store';
import { freshSave } from '../state/save';
import { sfx } from '../audio/audio';

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      className={'toggle' + (on ? ' on' : '')}
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => {
        sfx.tap();
        onChange(!on);
      }}
    />
  );
}

export function SettingsModal() {
  const open = useStore((s) => s.settingsOpen);
  const st = useStore((s) => s.save.settings);
  const [confirm, setConfirm] = useState(false);
  if (!open) return null;
  const close = () => {
    setConfirm(false);
    setState({ settingsOpen: false });
  };
  return (
    <div className="overlay center" onClick={close} style={{ zIndex: 40 }}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h2>Settings</h2>
        <div style={{ marginTop: 10 }}>
          <div className="settings-row">
            <span>🎵 Music</span>
            <input type="range" min={0} max={1} step={0.05} value={st.music} aria-label="Music volume" onChange={(e) => setSettings({ music: +e.target.value })} />
          </div>
          <div className="settings-row">
            <span>🔔 Sound effects</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={st.sfx}
              aria-label="Sound effects volume"
              onChange={(e) => setSettings({ sfx: +e.target.value })}
              onPointerUp={() => sfx.place()}
            />
          </div>
          <div className="settings-row">
            <span>🔇 Mute all audio</span>
            <Toggle on={st.muted} label="Mute" onChange={(v) => setSettings({ muted: v })} />
          </div>
          <div className="settings-row">
            <span>📳 Haptics</span>
            <Toggle on={st.haptics} label="Haptics" onChange={(v) => setSettings({ haptics: v })} />
          </div>
          <div className="settings-row">
            <span>
              🧩 Piece outlines
              <small>Show the cuts inside dark shapes (easier)</small>
            </span>
            <Toggle on={st.seams} label="Piece outlines" onChange={(v) => setSettings({ seams: v })} />
          </div>
          <div className="settings-row">
            <span>
              🔓 Free play
              <small>Open every level right away</small>
            </span>
            <Toggle on={st.freePlay} label="Free play" onChange={(v) => setSettings({ freePlay: v })} />
          </div>
          <div className="settings-row">
            <span className="danger">
              Reset progress
              <small>Erase all completed dioramas</small>
            </span>
            {confirm ? (
              <button
                className="btn small"
                style={{ background: '#d9553d', boxShadow: '0 4px 0 #a83a26' }}
                onClick={() => {
                  updateSave(() => {
                    const f = freshSave();
                    f.settings = st;
                    f.seenIntro = true;
                    return f;
                  }, true);
                  close();
                  go({ name: 'menu' });
                }}
              >
                Erase
              </button>
            ) : (
              <button className="btn light small" onClick={() => setConfirm(true)}>
                Reset
              </button>
            )}
          </div>
        </div>
        <div className="actions">
          <button className="btn green" onClick={close}>
            Done
          </button>
        </div>
        <p className="tagline" style={{ marginTop: 12 }}>
          Tiny Dioramas · progress is saved on this device
        </p>
      </div>
    </div>
  );
}
