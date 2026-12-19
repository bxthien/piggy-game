import { useEffect, useRef, useState } from 'react';
import { BookOpen, Tags, Volume2, VolumeX, X } from 'lucide-react';
import { Icon, PigArt, Prop } from './Art.js';
import { breeds, buyPig, count, dailyGift, kinds, needs } from './farm.js';
import { freeSlots, type Pig } from './herd.js';
import type { Panel, UI } from './game.js';
import { DesignPanel } from './Decoration.js';
import { Breed, HerdPanel, Newborn, Profile, Rename } from './HerdPanel.js';
import Friends from './Friends.js';
import './dialogs.css';

const titles: Record<Panel, string> = {
  bag: 'Túi đồ',
  shop: 'Cửa hàng',
  player: 'Chủ trang trại',
  herd: 'Đàn heo',
  friends: 'Bạn bè',
  settings: 'Cài đặt',
  design: 'Trang trí sân',
  profile: 'Hồ sơ heo',
  breed: 'Phối giống',
  help: 'Cách chơi',
  baby: 'Heo con ra đời',
  expand: 'Mở rộng sân',
  currency: 'Vàng và ngọc',
};

function Store({ ui, shop }: { ui: UI; shop: boolean }) {
  const { game, open } = ui;
  const { farm: f, now } = game;
  const [sex, setSex] = useState<Pig['sex']>('f');
  const giftReady = f.claimed !== new Date(now).toDateString();
  return (
    <>
      {shop ? (
        <div className="pf-line pf-balance">
          <Icon name="coin" />
          {count(f.coins)} <Icon name="gem" />
          {f.gems}
        </div>
      ) : (
        <div className="pf-box">
          <h3>Quà mỗi ngày</h3>
          <p>300 vàng, 10 ngọc, 5 phần thức ăn và 5 phần nước.</p>
          <button
            className="pf-btn pf-gold"
            disabled={!giftReady}
            onClick={() => {
              if (dailyGift(f, now)) {
                game.audio([530, 670, 800]);
                game.changed('Đã nhận quà hôm nay!');
              }
            }}
          >
            {giftReady ? 'Nhận quà' : 'Đã nhận hôm nay'}
          </button>
        </div>
      )}
      <div className="pf-grid">
        {needs.map((need, i) => {
          const price = i ? 40 : 100;
          return (
            <div className="pf-box" key={need}>
              <Prop index={i} />
              <b>
                {i ? 'Nước' : 'Thức ăn'} · {f.bag[need]}
              </b>
              {shop ? (
                <button
                  className="pf-btn pf-gold"
                  disabled={f.coins < price}
                  onClick={() => {
                    f.bag[need] += 10;
                    f.coins -= price;
                    game.audio();
                    game.changed('Đã thêm 10 phần vào túi');
                  }}
                >
                  +10 · {price} <Icon name="coin" />
                </button>
              ) : (
                <button
                  className="pf-btn pf-green"
                  disabled={!f.bag[need] || f.supply[need] === 10}
                  onClick={() => game.fill(need)}
                >
                  {f.supply[need] === 10 ? 'Máng đầy' : 'Châm đầy'}
                </button>
              )}
            </div>
          );
        })}
      </div>
      {!shop ? (
        <button className="pf-btn pf-gold" onClick={() => open('shop')}>
          Mở cửa hàng
        </button>
      ) : (
        <>
          <div className="pf-line">
            <strong>Mua heo</strong>
            <div className="pf-tabs">
              {(['f', 'm'] as const).map((s) => (
                <button key={s} aria-pressed={s === sex} onClick={() => setSex(s)}>
                  {s === 'f' ? 'Cái ♀' : 'Đực ♂'}
                </button>
              ))}
            </div>
          </div>
          {!freeSlots(f) && (
            <p className="pf-error">Sân hết chỗ trống. Đã giữ {f.litters.length} chỗ cho heo con.</p>
          )}
          <div className="pf-grid">
            {kinds.map((kind) => (
              <button
                key={kind}
                className="pf-tile"
                disabled={!freeSlots(f) || f.coins < breeds[kind].cost || game.motion.gathering}
                onClick={() => {
                  const pig = buyPig(f, kind, sex, now);
                  if (pig) {
                    game.changed('Đã đón ' + pig.name + ' về sân!');
                    open('profile', pig);
                  }
                }}
              >
                <PigArt kind={kind} />
                <div>
                  {breeds[kind].label}
                  <p>{count(breeds[kind].cost)} vàng</p>
                </div>
              </button>
            ))}
          </div>
          {f.capacity < 8 && (
            <button className="pf-btn" onClick={() => open('expand')}>
              Mở rộng sân
            </button>
          )}
        </>
      )}
    </>
  );
}

function Content({ page, ui }: { page: Panel; ui: UI }) {
  const { game, open } = ui;
  const { farm: f } = game;
  switch (page) {
    case 'design':
      return <DesignPanel {...ui} />;
    case 'friends':
      return <Friends name={f.name} theme={f.layouts[f.layout].theme} pigs={f.pigs} />;
    case 'profile':
      return <Profile {...ui} />;
    case 'baby':
      return <Newborn {...ui} />;
    case 'breed':
      return <Breed {...ui} />;
    case 'herd':
      return <HerdPanel {...ui} />;
    case 'bag':
    case 'shop':
      return <Store ui={ui} shop={page === 'shop'} />;
    case 'expand':
      return (
        <>
          <div className="pf-portrait">
            <Prop index={2} />
          </div>
          <h3>Sức chứa từ {f.capacity} lên 8 heo</h3>
          <p>Bạn có {count(f.coins)} vàng.</p>
          <button
            className="pf-btn pf-green"
            disabled={f.coins < 4000 || f.capacity >= 8}
            onClick={() => {
              f.coins -= 4000;
              f.capacity = 8;
              game.changed('Sân đủ chỗ cho 8 heo!');
              open('herd');
            }}
          >
            Mở rộng · 4.000 <Icon name="coin" />
          </button>
        </>
      );
    case 'currency':
      return (
        <>
          <div className="pf-line pf-balance">
            <Icon name="coin" />
            {count(f.coins)} <Icon name="gem" />
            {f.gems}
          </div>
          <p>Mỗi lần heo ăn hoặc uống xong, bạn nhận 40 vàng và 10 kinh nghiệm. Lên cấp sẽ nhận 10 ngọc.</p>
          <p>Dùng 10 ngọc để đón heo con sớm hoặc đổi lấy vàng mua đồ.</p>
          <button
            className="pf-btn pf-gold"
            disabled={f.gems < 10}
            onClick={() => {
              f.gems -= 10;
              f.coins += 500;
              game.changed('Đã đổi 10 ngọc lấy 500 vàng');
            }}
          >
            Đổi 10 ngọc lấy 500 vàng
          </button>
          <button className="pf-btn" onClick={() => open('bag')}>
            Quà mỗi ngày
          </button>
        </>
      );
    case 'player':
      return (
        <>
          <div className="pf-avatar">
            <Icon name="farmer" />
          </div>
          <Rename
            name={f.name}
            apply={(name) => {
              f.name = name;
              game.changed();
            }}
          />
          <p>
            Cấp {1 + Math.floor(f.xp / 250)} · {f.xp % 250}/250 kinh nghiệm
          </p>
          <button className="pf-btn pf-green" onClick={() => open('herd')}>
            Xem đàn heo
          </button>
          <button className="pf-btn" onClick={() => open('friends')}>
            Thiệp trang trại
          </button>
        </>
      );
    case 'settings':
      return (
        <>
          <button
            className="pf-btn"
            onClick={() => {
              f.sound = !f.sound;
              game.audio();
              game.changed();
            }}
          >
            {f.sound ? <Volume2 /> : <VolumeX />} Âm thanh {f.sound ? 'bật' : 'tắt'}
          </button>
          <button
            className="pf-btn"
            onClick={() => {
              f.labels = !f.labels;
              game.changed();
            }}
          >
            <Tags /> {f.labels ? 'Ẩn' : 'Hiện'} tên heo
          </button>
          <button className="pf-btn" onClick={() => open('help')}>
            <BookOpen />
            Cách chơi
          </button>
          <p>
            {game.saved ? 'Tiến trình tự lưu trên trình duyệt này.' : 'Trình duyệt đang chặn lưu tiến trình.'}
          </p>
        </>
      );
    case 'help':
      return (
        <>
          <div className="pf-guide">
            <h3>Chăm sóc</h3>
            <p>
              Heo tự tìm đến máng khi đói, khát. Chạm vào máng để châm đầy từ Túi đồ. Bạn cũng có thể chọn heo
              để cho ăn hoặc uống.
            </p>
            <h3>Tập trung</h3>
            <p>
              Chọn Đội hình rồi nhấn Tập trung. Khi chú cuối cùng vào chỗ, cả đàn đứng yên 5 giây rồi tiếp tục
              sinh hoạt.
            </p>
            <h3>Đón heo con</h3>
            <p>
              Chạm vào heo trưởng thành, chọn Phối giống và ghép cặp. Chạm vào số heo ở đầu màn hình để xem
              thời gian còn lại.
            </p>
            <h3>Khi sân đầy</h3>
            <p>
              Bạn có thể mở rộng sân hoặc chuyển heo trưởng thành chưa có con sang trại mới. Bốn chú heo ban
              đầu luôn ở lại sân.
            </p>
            <h3>Trang trí</h3>
            <p>
              Đổi cảnh và sắp xếp đồ trang trí quanh sân. Phần giữa dành cho đàn heo. Mỗi sân tự lưu bố cục
              riêng.
            </p>
          </div>
        </>
      );
  }
}

export function Dialog({ page, ui }: { page: Panel; ui: UI }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  function close() {
    if (page === 'baby') ui.game.dismissBirth();
    ui.open(null);
  }
  return (
    <dialog
      className="pf-dialog"
      aria-labelledby="pf-title"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="pf-paper">
        <header>
          <h2 id="pf-title">{titles[page]}</h2>
          <button aria-label="Đóng" onClick={close}>
            <X strokeWidth={4} />
          </button>
        </header>
        <div className="pf-content">
          <Content page={page} ui={ui} />
        </div>
        {ui.game.toast && (
          <div className="pf-dialog-toast" role="status">
            {ui.game.toast}
          </div>
        )}
      </div>
    </dialog>
  );
}
