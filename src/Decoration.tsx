import { useRef, useState, type PointerEvent } from 'react';
import { Check, LockKeyhole, Plus, X } from 'lucide-react';
import { Landscape, Prop } from './Art.js';
import { deco, sites, themes } from './farm.js';
import type { Game, UI } from './game.js';

export function DesignPanel({ game, edit }: UI) {
  const f = game.farm;
  const layout = f.layouts[f.layout];
  return (
    <>
      <div className="pf-tabs">
        {f.layouts.map((_, i) => (
          <button
            key={i}
            aria-pressed={i === f.layout}
            onClick={() => {
              f.layout = i;
              game.changed();
            }}
          >
            Sân {i + 1}
          </button>
        ))}
      </div>
      <section className="pf-themes">
        {themes.map((name, i) => (
          <button
            key={i}
            aria-pressed={i === layout.theme}
            onClick={() => {
              layout.theme = i;
              game.changed();
            }}
          >
            <Landscape theme={i} />
            <span>{name}</span>
          </button>
        ))}
      </section>
      <p>Mỗi sân lưu riêng giao diện và đồ trang trí. Hai máng luôn ở nguyên vị trí.</p>
      <button className="pf-btn pf-green" onClick={edit}>
        Sắp xếp sân
      </button>
    </>
  );
}

export function Decorations({ game, editing, onDone }: { game: Game; editing: boolean; onDone: () => void }) {
  const layout = game.farm.layouts[game.farm.layout];
  const root = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<number[] | null>(null);
  const [item, select] = useState(0);
  const [drag, setDrag] = useState<{ index: number; x: number; y: number; slot: number } | null>(null);
  const [bad, invalid] = useState(false);
  const spots = draft || layout.spots;
  function put(index: number, slot: number) {
    const next = spots.slice();
    const other = next.indexOf(slot);
    if (slot !== -1 && other !== -1) next[other] = next[index];
    next[index] = slot;
    setDraft(next);
    invalid(false);
  }
  function finish(save: boolean) {
    if (save) {
      layout.spots = spots;
      game.changed('Đã lưu bố cục sân');
    }
    setDraft(null);
    setDrag(null);
    invalid(false);
    onDone();
  }
  function cursor(evt: PointerEvent, index: number) {
    const r = root.current!.getBoundingClientRect();
    const x = ((evt.clientX - r.left) * 100) / r.width,
      y = ((evt.clientY - r.top) * 100) / r.height;
    const portrait = r.width / r.height <= 0.8;
    const offset = layout.theme === 0 ? 11 : 8;
    const slot = sites.findIndex(
      ([sx, sy]) => Math.abs(sx - x) < 7.5 && Math.abs(sy - (portrait && sy === 32 ? offset : 4) - y) < 10,
    );
    return { x, y: y + 4, slot, index };
  }
  return (
    <div className="pf-decor" ref={root}>
      {editing &&
        sites.map(([x, y], i) => (
          <button
            key={i}
            data-back={y === 32}
            aria-label={'Vị trí ' + (i + 1)}
            className={'pf-site' + (drag?.slot === i ? ' over' : '')}
            style={{ left: x + '%', top: y + '%' }}
            onClick={() => put(item, i)}
          >
            <Plus />
          </button>
        ))}
      {spots.map((slot, index) => {
        if (slot === -1) return null;
        const moving = drag?.index === index;
        const [x, y] = moving ? [drag.x, drag.y] : sites[slot];
        const art = <Prop index={index + 2} />;
        const style = { left: x + '%', top: y + '%' };
        if (!editing)
          return (
            <div className="pf-deco-piece" data-back={y === 32} key={index} style={style}>
              {art}
            </div>
          );
        return (
          <button
            key={index}
            aria-label={deco[index]}
            data-back={!moving && y === 32}
            style={style}
            className={
              'pf-deco-piece' +
              (item === index ? ' active' : '') +
              (moving ? ' dragging' : '') +
              (moving && drag.slot < 0 ? ' invalid' : '')
            }
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              select(index);
              invalid(false);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) setDrag(cursor(e, index));
            }}
            onPointerCancel={() => setDrag(null)}
            onPointerUp={(e) => {
              if (drag) {
                const { slot } = cursor(e, index);
                if (slot < 0) invalid(true);
                else put(index, slot);
              }
              setDrag(null);
            }}
          >
            {art}
          </button>
        );
      })}
      {editing && (
        <>
          <div className="pf-edit-title pf-raised">
            <button aria-label="Hủy" onClick={() => finish(false)}>
              <X />
            </button>
            <span>{bad ? 'Giữ lối đi trống. Hãy chọn dấu +' : 'Kéo đồ vật hoặc chạm vào dấu +'}</span>
            <button aria-label="Lưu bố cục" className="pf-btn pf-green" onClick={() => finish(true)}>
              <Check />
              Lưu
            </button>
          </div>
          {[47, 69].map((y) => (
            <span key={y} className="pf-padlock" style={{ top: y + '%' }}>
              <LockKeyhole />
            </span>
          ))}
          <div className="pf-palette pf-raised">
            {deco.map((label, i) => (
              <button
                key={i}
                aria-pressed={item === i}
                aria-label={'Chọn ' + label}
                onClick={() => select(i)}
              >
                <Prop index={i + 2} />
              </button>
            ))}
            <button className="pf-btn" disabled={spots[item] === -1} onClick={() => put(item, -1)}>
              Cất đi
            </button>
          </div>
        </>
      )}
    </div>
  );
}
