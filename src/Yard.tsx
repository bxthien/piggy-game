import { useEffect, useReducer } from 'react';
import { Droplet, Heart, Plus, Wheat } from 'lucide-react';
import { Icon, PigArt, Prop } from './Art.js';
import { adult, type Pig } from './herd.js';
import { needs } from './farm.js';
import type { Game, UI } from './game.js';

export function Troughs({ game, open, locked }: { game: Game; open: UI['open']; locked: boolean }) {
  const f = game.farm;
  return (
    <>
      {needs.map((need) => {
        const food = need === 'food';
        const amount = f.supply[need];
        return (
          <button
            type="button"
            key={need}
            disabled={locked}
            className={'pf-trough ' + need}
            aria-label={`${food ? 'Máng ăn' : 'Máng nước'} · ${amount}/10 · Châm đầy`}
            onClick={() => (!f.bag[need] && amount < 10 ? open('shop') : game.fill(need))}
          >
            <Prop index={food ? 0 : 1} />
            <span className="pf-trough-stat">
              {food ? <Wheat /> : <Droplet />}
              <span className="pf-meter">
                <i style={{ width: amount * 10 + '%' }} />
                <strong>{amount}/10</strong>
              </span>
              {!locked && (
                <b>
                  <Plus />
                </b>
              )}
            </span>
          </button>
        );
      })}
    </>
  );
}

export function PigName({ pig }: { pig: Pig }) {
  return (
    <span className="pf-name">
      <span>{pig.name}</span> <b className={'pf-' + pig.sex}>{pig.sex === 'm' ? '♂' : '♀'}</b>
    </span>
  );
}

export function Animals({ game, open, locked }: { game: Game; open: UI['open']; locked: boolean }) {
  const [, frame] = useReducer((i) => i + 1, 0);
  useEffect(() => {
    let last = performance.now(),
      id: number;
    function animate(time: number) {
      const ms = time - last;
      if (ms >= 1000 / 45) {
        game.advance(Math.min(0.1, ms / 1000), Date.now());
        frame();
        last = time;
      }
      id = requestAnimationFrame(animate);
    }
    id = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(id);
  }, [game]);
  const { farm: f, motion, now } = game;
  const pair = Object.values(motion.actors).filter((a) => a.activity === 'pair');
  const together = pair.length === 2 && pair.every((a) => !a.moving && a.x === a.target?.x);
  const n = f.pigs.length;
  const portrait = motion.aspect < 0.8;
  const formationScale =
    f.formation === 'column'
      ? Math.min(1, (portrait ? 4.7 : 3.1) / n)
      : f.formation === 'row'
        ? Math.min(1, (portrait ? 3.9 : 5.6) / n)
        : f.formation === 'diamond'
          ? n > 5
            ? 0.65
            : 1
          : n > 6
            ? 0.8
            : 1;
  return (
    <>
      {f.pigs.map((p, i) => {
        const a = motion.actors[p.id];
        if (!a) return null;
        const isBaby = !adult(p, now);
        const eating = a.activity === 'eating' || a.activity === 'drinking';
        const scale = (isBaby ? 0.68 : 1) * (motion.gathering ? formationScale : 1);
        const hungry = a.activity === 'food' || a.activity === 'water';
        const liked = i === 0 && !a.moving && a.activity === 'idle';
        const waiting = f.litters.some((l) => l.mother === p.id);
        return (
          <button
            type="button"
            key={p.id}
            disabled={locked || motion.gathering}
            className={'pf-pig ' + (a.moving ? 'walking ' : eating ? 'eating ' : '') + a.activity}
            style={{
              left: a.x + '%',
              top: a.y + '%',
              zIndex: Math.round(a.y),
              transform: `translate(-50%,-100%) scale(${scale})`,
            }}
            data-activity={a.activity}
            aria-label={`Xem ${p.name}`}
            onClick={() => {
              game.audio([480, 620], 0.065);
              open('profile', p);
            }}
          >
            <span className="pf-shadow" />
            <span className="pf-facing" style={{ transform: `scaleX(${-a.face})` }}>
              <PigArt kind={p.kind} />
            </span>
            {!motion.gathering && a.activity !== 'pair' && (
              <>
                {f.labels && <PigName pig={p} />}
                {(hungry || waiting || liked) && (
                  <span className="pf-bubble">
                    {hungry ? (
                      a.activity === 'water' ? (
                        <Droplet fill="#54c7ff" stroke="#2583c5" />
                      ) : (
                        <Wheat color="#cb7117" />
                      )
                    ) : waiting ? (
                      <Icon name="pig" />
                    ) : (
                      <Heart color="#ee4067" fill="#ff5373" />
                    )}
                  </span>
                )}
              </>
            )}
          </button>
        );
      })}
      {together && (
        <div className="pf-hearts" aria-label="Đã ghép cặp">
          {[1, 2, 3].map((x) => (
            <Heart key={x} fill="currentColor" />
          ))}
        </div>
      )}
    </>
  );
}
