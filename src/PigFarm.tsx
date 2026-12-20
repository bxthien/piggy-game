import { useEffect, useReducer, useState } from 'react';
import { ChevronUp, Plus, Settings, Star } from 'lucide-react';
import { Icon, Landscape, Shape } from './Art.js';
import { count, duration, formations } from './farm.js';
import { Game, type Panel, type UI } from './game.js';
import { Animals, Troughs } from './Yard.js';
import type { Formation } from './motion.js';
import { Decorations } from './Decoration.js';
import { Dialog } from './Dialog.js';
import './farm.css';

function Hud({ game, open }: UI) {
  const { farm: f, now } = game;
  const xp = f.xp % 250;
  const daily = f.claimed !== new Date(now).toDateString();
  const due = f.litters[0];
  return (
    <>
      <header className="pf-hud">
        <button className="pf-player pf-raised" aria-label="Hồ sơ người chơi" onClick={() => open('player')}>
          <Icon name="farmer" />
          <span className="pf-level">
            <Star fill="#ffd83c" />
            <b>{1 + Math.floor(f.xp / 250)}</b>
          </span>
          <span className="pf-player-name">{f.name}</span>
          <span className="pf-meter">
            <i style={{ width: xp / 2.5 + '%' }} />
            <strong>{xp} / 250</strong>
          </span>
        </button>
        <div className="pf-funds">
          {(['coin', 'gem', 'pig'] as const).map((name, i) => (
            <button
              className={'pf-fund pf-raised ' + name}
              key={name}
              aria-label={['Vàng', 'Ngọc', 'Đàn heo'][i]}
              onClick={() => open(i === 2 ? 'herd' : 'currency')}
            >
              <Icon name={name} />
              {[count(f.coins), count(f.gems), `${f.pigs.length}/${f.capacity}`][i]}
              {i < 2 && (
                <b>
                  <Plus strokeWidth={4} />
                </b>
              )}
              {i === 2 && due && <span className="pf-reserved">+{f.litters.length}</span>}
            </button>
          ))}
        </div>
        <button className="pf-settings pf-raised" aria-label="Cài đặt" onClick={() => open('settings')}>
          <Settings />
        </button>
      </header>
      {due && (
        <button className="pf-arrival pf-raised" onClick={() => open('herd')}>
          <Icon name="pig" /> {duration(due.due - now)}
        </button>
      )}
      <nav className="pf-sidebar">
        {(['bag', 'shop', 'friends'] as const).map((name, i) => (
          <button key={name} onClick={() => open(name)}>
            <Icon name={name} />
            <span>{['Túi đồ', 'Cửa hàng', 'Bạn bè'][i]}</span>
            {i === 0 && daily && <i className="pf-dot" />}
          </button>
        ))}
      </nav>
    </>
  );
}

function Toolbar({ game, open }: UI) {
  const [show, setShow] = useState(false);
  const { farm: f, motion: m } = game;
  const busy = m.gathering;
  useEffect(() => {
    if (!show) return;
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShow(false);
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [show]);
  return (
    <>
      <button className="pf-design-btn pf-raised" onClick={() => open('design')} disabled={busy}>
        <Icon name="paint" />
        Trang trí
      </button>
      {show && <button aria-label="Đóng đội hình" className="pf-dismiss" onClick={() => setShow(false)} />}
      <div className="pf-actions">
        {show && (
          <div className="pf-choices pf-raised">
            {(Object.keys(formations) as Formation[]).map((type) => (
              <button
                key={type}
                aria-pressed={f.formation === type}
                onClick={() => {
                  f.formation = type;
                  game.changed();
                  setShow(false);
                }}
              >
                <Shape type={type} />
                {formations[type]}
              </button>
            ))}
          </div>
        )}
        <button
          className="pf-raised pf-shape"
          aria-expanded={show}
          aria-label={`Đội hình · ${formations[f.formation]}`}
          disabled={busy}
          onClick={() => setShow(!show)}
        >
          <Shape type={f.formation} />
          <span>Đội hình</span>
          <ChevronUp strokeWidth={3} />
        </button>
        <button
          className="pf-raised pf-call"
          disabled={busy}
          onClick={() => {
            setShow(false);
            game.gather();
          }}
        >
          <Icon name="whistle" />
          {!busy ? 'Tập trung' : m.remaining === null ? 'Đang gọi…' : `Còn ${Math.ceil(m.remaining)} giây`}
        </button>
      </div>
    </>
  );
}

export default function PigFarm() {
  const [game] = useState(() => new Game());
  const [panel, setPanel] = useState<Panel | null>(null);
  const [editing, setEditing] = useState(false);
  const [selected, select] = useState(game.farm.pigs[0]);
  const [, refresh] = useReducer((n) => n + 1, 0);
  const layout = game.farm.layouts[game.farm.layout];

  useEffect(() => {
    game.onChange = refresh;
    const save = () => game.save();
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', save);
    return () => {
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', save);
      game.onChange = () => {};
      game.save();
    };
  }, [game]);

  const ui: UI = {
    game,
    pig: selected,
    open(next, pig) {
      if (pig) select(pig);
      if (next) game.audio([590], 0.06);
      setPanel(next);
    },
    edit() {
      setPanel(null);
      setEditing(true);
    },
  };
  const page = panel ?? (!editing && game.newborn && !game.motion.gathering ? 'baby' : null);
  return (
    <main className={'pf-game' + (editing ? ' is-editing' : '')} lang="vi" aria-label="Sân Heo Nhỏ">
      <Landscape theme={layout.theme} />
      <div className="pf-yard">
        <Decorations game={game} editing={editing} onDone={() => setEditing(false)} />
        <Troughs game={game} open={ui.open} locked={editing} />
        <Animals game={game} open={ui.open} locked={editing} />
      </div>
      {!editing && (
        <>
          <Hud {...ui} />
          <Toolbar {...ui} />
        </>
      )}
      {page && <Dialog key={page} page={page} ui={ui} />}
      {game.toast && !page && (
        <div key={game.toast} role="status" className="pf-toast">
          {game.toast}
        </div>
      )}
    </main>
  );
}
