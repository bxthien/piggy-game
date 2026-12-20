import { useState } from 'react';
import { ChevronRight, Droplet, Heart, Pencil, Wheat } from 'lucide-react';
import { Icon, PigArt } from './Art.js';
import { PigName } from './Yard.js';
import { breeds, canRehome, count, duration, needs, rehome, speedUp, type Farm } from './farm.js';
import { adult, freeSlots, MATURITY_MS, pair, pairingError, type Pig } from './herd.js';
import type { UI } from './game.js';

const parentName = (f: Farm, id: string) => f.pigs.find((p) => p.id === id)?.name;
function family(f: Farm, pig: Pig) {
  if (!pig.parents) return null;
  return (
    <p>
      Mẹ {parentName(f, pig.parents[0])} · Bố {parentName(f, pig.parents[1])}
    </p>
  );
}

export function Rename({ name, apply }: { name: string; apply: (name: string) => void }) {
  const [draft, edit] = useState<string | null>(null);
  return draft === null ? (
    <button className="pf-rename" onClick={() => edit(name)}>
      {name} <Pencil size={16} />
    </button>
  ) : (
    <form
      className="pf-line"
      onSubmit={(e) => {
        e.preventDefault();
        if (draft.trim()) {
          apply(draft.trim());
          edit(null);
        }
      }}
    >
      <input
        autoFocus
        aria-label="Tên mới"
        value={draft}
        onChange={(e) => edit(e.target.value)}
        maxLength={14}
      />
      <button className="pf-btn pf-green" disabled={!draft.trim()}>
        Lưu
      </button>
    </form>
  );
}

export function HerdPanel({ game, open }: UI) {
  const { farm: f, now } = game;
  return (
    <>
      <div className="pf-line">
        <strong>
          {f.pigs.length}/{f.capacity} heo · {freeSlots(f)} chỗ trống
        </strong>
        {f.capacity < 8 && (
          <button className="pf-btn" onClick={() => open('expand')}>
            Mở rộng
          </button>
        )}
      </div>
      {f.litters.map((l) => (
        <div className="pf-box" key={l.child.id}>
          <b>
            {parentName(f, l.mother)} và {parentName(f, l.father)} · {duration(l.due - now)}
          </b>
          <p>Đã giữ 1 chỗ cho heo con.</p>
          <button
            className="pf-btn pf-gold"
            disabled={f.gems < 10 || l.due <= now}
            onClick={() => {
              if (speedUp(f, l, Date.now())) {
                game.changed();
                open(null);
              }
            }}
          >
            Đón con ngay · 10 <Icon name="gem" />
          </button>
        </div>
      ))}
      <div className="pf-grid">
        {f.pigs.map((p) => (
          <button className="pf-tile" key={p.id} onClick={() => open('profile', p)}>
            <PigArt kind={p.kind} />
            <div>
              <PigName pig={p} />
              <p>{adult(p, now) ? breeds[p.kind].label : 'Heo con'}</p>
            </div>
          </button>
        ))}
      </div>
      <p>Chọn một chú heo để chăm sóc, đổi tên hoặc phối giống.</p>
    </>
  );
}

export function Newborn({ game, open }: UI) {
  const p = game.newborn;
  return (
    <>
      <div className="pf-portrait">
        <PigArt kind={p.kind} />
      </div>
      <h3>Chào mừng {p.name} về sân!</h3>
      <p>
        {breeds[p.kind].label} · {p.sex === 'f' ? 'Heo cái' : 'Heo đực'}
      </p>
      {family(game.farm, p)}
      <p>+200 vàng · +50 kinh nghiệm</p>
      <button
        className="pf-btn pf-green"
        onClick={() => {
          game.dismissBirth();
          open('profile', p);
        }}
      >
        Xem hồ sơ
      </button>
    </>
  );
}

export function Profile({ game, pig: p, open }: UI) {
  const { farm: f, now } = game;
  const grown = adult(p, now);
  const [confirm, setConfirm] = useState(false);
  const litter = f.litters.find((l) => l.mother === p.id || l.father === p.id);
  const resting = (p.restUntil || 0) > now;
  if (confirm)
    return (
      <>
        <div className="pf-portrait">
          <PigArt kind={p.kind} />
        </div>
        <h3>Chuyển {p.name} sang trại mới?</h3>
        <p>
          Bạn nhận {count(Math.floor(breeds[p.kind].cost / 2))} vàng và có thêm một chỗ trống. Bạn sẽ không
          thể đón lại {p.name}.
        </p>
        <div className="pf-line">
          <button className="pf-btn" onClick={() => setConfirm(false)}>
            Giữ lại
          </button>
          <button
            className="pf-btn pf-gold"
            onClick={() => {
              if (rehome(f, p, now)) {
                game.changed(p.name + ' đã chuyển sang trại mới.');
                open('herd', f.pigs[0]);
              }
            }}
          >
            Xác nhận chuyển
          </button>
        </div>
      </>
    );
  return (
    <>
      <div className="pf-summary">
        <div className="pf-portrait">
          <PigArt kind={p.kind} />
        </div>
        <div>
          <Rename
            name={p.name}
            apply={(name) => {
              p.name = name;
              game.changed();
            }}
          />
          <p>
            {breeds[p.kind].label} · {p.sex === 'f' ? 'Cái' : 'Đực'}
          </p>
          <p>{grown ? 'Đã trưởng thành' : `Còn ${duration(p.born + MATURITY_MS - now)} để lớn`}</p>
          {family(f, p)}
        </div>
      </div>
      <p>
        {grown ? 'Kỹ năng' : 'Khi lớn'} · {breeds[p.kind].skill}
      </p>
      {needs.map((need) => (
        <div key={need} className={'pf-line pf-need ' + need}>
          {need === 'food' ? <Wheat /> : <Droplet />}
          <span className="pf-meter">
            <i style={{ width: p[need] + '%' }} />
            <strong>{Math.ceil(p[need])}%</strong>
          </span>
          <button
            className="pf-btn"
            disabled={p[need] >= 100}
            onClick={() => {
              game.motion.visitNow(p, need);
              if (!f.supply[need] && f.bag[need]) game.fill(need);
              open(f.supply[need] ? null : 'shop');
            }}
          >
            {need === 'food' ? 'Cho ăn' : 'Cho uống'}
          </button>
        </div>
      ))}
      {litter ? (
        <button className="pf-btn pf-gold" onClick={() => open('herd')}>
          Chờ đón heo con · {duration(litter.due - now)} <ChevronRight />
        </button>
      ) : resting ? (
        <p>Đang nghỉ · {duration(p.restUntil! - now)}</p>
      ) : (
        <button className="pf-btn pf-pink" disabled={!grown} onClick={() => open('breed')}>
          <Heart fill="currentColor" /> Phối giống
        </button>
      )}
      {canRehome(f, p, now) && !game.motion.gathering && (
        <button className="pf-btn" onClick={() => setConfirm(true)}>
          Chuyển sang trại mới
        </button>
      )}
    </>
  );
}

export function Breed({ game, pig: p, open }: UI) {
  const { farm: f, now } = game;
  const options = f.pigs.filter((x) => x.sex !== p.sex);
  const [mate, setMate] = useState(() => options.find((x) => !pairingError(f, p, x, now)) || options[0]);
  const error =
    pairingError(f, p, mate, now) || (game.matching || game.motion.gathering ? 'Chờ đàn heo tản ra.' : '');
  const same = p.kind === mate.kind;
  return (
    <>
      <div className="pf-couple">
        {[p, mate].map((x, i) => (
          <div key={x.id}>
            {i === 1 && <Heart fill="#ff6783" />}
            <PigArt kind={x.kind} />
            <PigName pig={x} />
          </div>
        ))}
      </div>
      <div className="pf-tabs">
        {options.map((x) => (
          <button key={x.id} aria-pressed={mate === x} onClick={() => setMate(x)}>
            {x.name}
          </button>
        ))}
      </div>
      <div className="pf-box">
        <b>Heo con có thể nhận</b>
        <p>
          {breeds[p.kind].label} {same ? '100%' : `50% · ${breeds[mate.kind].label} 50%`}
        </p>
        <p>
          1 heo con sau 30 phút, kể cả khi đóng game. Bố mẹ nghỉ 2 giờ sau khi sinh. Heo con lớn sau 6 giờ.
        </p>
      </div>
      {error && <p className="pf-error">{error}</p>}
      <div className="pf-line">
        <button className="pf-btn" onClick={() => open('profile')}>
          Quay lại
        </button>
        <button
          className="pf-btn pf-pink"
          disabled={!!error}
          onClick={() => {
            if (pairingError(f, p, mate, Date.now())) return;
            pair(f, p, mate, Date.now());
            game.motion.match(p.id, mate.id);
            game.audio([523, 659, 784], 0.14);
            game.changed('Đã giữ 1 chỗ cho heo con!');
            open(null);
          }}
        >
          Ghép cặp <Heart fill="currentColor" />
        </button>
      </div>
    </>
  );
}
