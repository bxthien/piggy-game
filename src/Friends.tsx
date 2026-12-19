import { useEffect, useRef, useState } from 'react';
import { Copy, Download, Trash2 } from 'lucide-react';
import type { Pig } from './herd.js';
import { kinds } from './farm.js';
import yardUrl from './assets/yard.webp';
import themeUrl from './assets/themes.webp';
import pigsUrl from './assets/pigs.webp';
import './friends.css';

const storageKey = 'san-heo-nho.postcards.v1';
type Props = { name: string; theme: number; pigs: Pig[] };

// A postcard is a snapshot. No player IDs, save data, or outside URLs enter the code.
function encode({ name, theme, pigs }: Props) {
  const bytes = new TextEncoder().encode(name.trim().slice(0, 32) || 'Bạn Heo');
  const label = btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
  return `HEO1-${theme}${pigs.map((p) => kinds.indexOf(p.kind)).join('')}-${label}`;
}

function decode(code: string) {
  const match = /^HEO1-([0-6])([0-3]{1,8})-([\w-]{1,172})$/.exec(code);
  if (!match) return null;
  try {
    const data = atob(match[3].replaceAll('-', '+').replaceAll('_', '/'));
    const name = new TextDecoder('utf-8', { fatal: true }).decode(
      Uint8Array.from(data, (c) => c.charCodeAt(0)),
    );
    if (!name.trim() || name.length > 32 || /[\p{Cc}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069]/u.test(name))
      return null;
    return { name, theme: Number(match[1]), herd: Array.from(match[2], Number) };
  } catch {
    return null;
  }
}

function readAlbum(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (Array.isArray(saved))
      return saved.slice(0, 24).filter((code) => typeof code === 'string' && decode(code));
  } catch {
    /* Storage can be disabled in a private window. */
  }
  return [];
}

async function load(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

async function postcard(code: string) {
  const { name, theme, herd } = decode(code)!;
  const [yard, pigs] = await Promise.all([
    load(theme ? themeUrl : yardUrl),
    load(pigsUrl),
    document.fonts.ready,
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 608;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  const w = yard.width / (theme ? 2 : 1),
    h = yard.height / (theme ? 3 : 1);
  const index = Math.max(0, theme - 1);
  ctx.drawImage(yard, (index % 2) * w + 1, Math.floor(index / 2) * h + 1, w - 2, h - 2, 0, 0, 1080, 608);
  const cols = herd.length > 4 ? Math.ceil(herd.length / 2) : herd.length;
  herd.forEach((pig, i) => {
    const back = herd.length > 4 && i < cols;
    const count = i >= cols ? herd.length - cols : cols;
    const size = herd.length <= 4 ? 236 : back ? 160 : 186;
    const x = 540 + ((i % cols) - (count - 1) / 2) * size;
    const y = (back ? 312 : 458) - Math.abs(x - 540) / 10;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#77330947';
    ctx.beginPath();
    ctx.ellipse(0, -8, size * 0.39, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    if (x < 540) ctx.scale(-1, 1);
    ctx.drawImage(
      pigs,
      ((pig % 2) * pigs.width) / 2,
      (Math.floor(pig / 2) * pigs.height) / 2,
      pigs.width / 2,
      pigs.height / 2,
      -size / 2,
      -size,
      size,
      size,
    );
    ctx.restore();
  });
  ctx.font = '900 47px "Nunito", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 13;
  ctx.strokeStyle = '#723913';
  ctx.fillStyle = '#fff9da';
  const title = `Sân heo của ${name}`;
  ctx.strokeText(title, 540, 548, 870);
  ctx.fillText(title, 540, 548, 870);
  return canvas.toDataURL('image/png');
}

export default function Friends(props: Props) {
  const own = encode(props);
  const [album, setAlbum] = useState(readAlbum);
  const [selected, select] = useState('');
  const [message, report] = useState('');
  const [code, setCode] = useState('');
  const [image, setImage] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const current = selected || own;

  useEffect(() => {
    let active = true;
    setImage('');
    postcard(current)
      .then((src) => {
        if (active) setImage(src);
      })
      .catch(() => {
        if (active) report('Chưa tải được ảnh thiệp.');
      });
    return () => {
      active = false;
    };
  }, [current]);

  function save(next: string[], msg: string) {
    setAlbum(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      report(msg);
    } catch {
      report('Thay đổi chỉ có hiệu lực khi bảng này đang mở.');
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(own);
      report('Đã sao chép mã thiệp để gửi cho bạn bè.');
    } catch {
      input.current?.select();
      report('Chọn “Sao chép” để lấy mã thiệp.');
    }
  }

  return (
    <div className="pf-friends">
      <select
        aria-label="Chọn thiệp để xem"
        value={selected}
        onChange={(e) => {
          select(e.target.value);
          report('');
        }}
      >
        <option value="">Thiệp của tôi</option>
        {album.map((item, i) => (
          <option key={item} value={item}>
            {i + 1}. {decode(item)!.name}
          </option>
        ))}
      </select>
      <div className="pf-postcard">
        {image && <img src={image} alt={`Sân heo của ${decode(current)?.name}`} />}
      </div>
      <div className="pf-postcard-actions">
        <button
          className="pf-btn pf-gold"
          type="button"
          disabled={!image}
          onClick={() => {
            const link = document.createElement('a');
            link.download = 'san-heo-nho.png';
            link.href = image;
            link.click();
          }}
        >
          <Download size={17} /> Tải ảnh
        </button>
        {selected ? (
          <button
            className="pf-btn"
            type="button"
            onClick={() => {
              save(
                album.filter((id) => id !== selected),
                'Đã xóa thiệp khỏi bộ sưu tập.',
              );
              select('');
            }}
          >
            <Trash2 size={17} /> Xóa thiệp
          </button>
        ) : (
          <button className="pf-btn pf-green" type="button" onClick={copy}>
            <Copy size={17} /> Sao chép mã
          </button>
        )}
      </div>
      {!selected && (
        <input
          ref={input}
          readOnly
          value={own}
          aria-label="Mã thiệp của tôi"
          onClick={(e) => e.currentTarget.select()}
        />
      )}
      <p>Gửi mã thiệp để bạn bè xem tên, cảnh sân và đàn heo của bạn. Thiệp đã nhận được lưu trên máy này.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const id = code.trim();
          if (!decode(id)) return report('Mã thiệp chưa đúng. Hãy dán lại toàn bộ mã.');
          if (album.includes(id)) report('Thiệp đã có trong bộ sưu tập.');
          else if (album.length >= 24) return report('Đã đủ 24 thiệp. Hãy xóa một thiệp trước.');
          else save([id, ...album], 'Đã thêm thiệp của bạn bè.');
          setCode('');
          select(id);
        }}
      >
        <input
          value={code}
          aria-label="Mã thiệp của bạn bè"
          placeholder="Dán mã thiệp của bạn bè"
          maxLength={200}
          onChange={(e) => setCode(e.target.value)}
        />
        <button className="pf-btn pf-green" disabled={!code.trim()} type="submit">
          Thêm
        </button>
      </form>
      <p role="status">{message}</p>
    </div>
  );
}
