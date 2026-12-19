import type { CSSProperties } from 'react';
import { kinds } from './farm.js';
import type { Kind } from './herd.js';
import type { Formation } from './motion.js';

const icons = ['bag', 'shop', 'friends', 'farmer', 'coin', 'gem', 'paint', 'whistle', 'pig'] as const;
type IconName = (typeof icons)[number];

export function Icon({ name }: { name: IconName }) {
  const i = icons.indexOf(name);
  return (
    <i
      className="pf-icon"
      aria-hidden
      style={{ backgroundPosition: `${[0, 49.3, 100][i % 3]}% ${[0, 50, 100][Math.floor(i / 3)]}%` }}
    />
  );
}

export function PigArt({ kind }: { kind: Kind }) {
  const i = kinds.indexOf(kind);
  return (
    <i
      className="pf-art"
      aria-hidden
      style={{ backgroundPosition: `${(i % 2) * 100}% ${i > 1 ? 100 : 0}%` }}
    />
  );
}

// Each prop occupies its own rectangle in the hand-painted 1254px atlas.
const props = [
  [0, 0, 622, 340],
  [630, 0, 624, 340],
  [0, 340, 610, 420],
  [610, 340, 644, 420],
  [0, 761, 596, 493],
  [598, 768, 656, 486],
];
export function Prop({ index }: { index: number }) {
  const [x, y, w, h] = props[index];
  return (
    <i
      aria-hidden
      className="pf-prop"
      style={{
        aspectRatio: `${w}/${h}`,
        backgroundSize: `${125400 / w}% ${125400 / h}%`,
        backgroundPosition: `${(x / (1254 - w)) * 100}% ${(y / (1254 - h)) * 100}%`,
      }}
    />
  );
}

export function Landscape({ theme }: { theme: number }) {
  const style: CSSProperties = theme
    ? ({
        '--portrait': `${[0.17, 50, 99.83][(theme - 1) % 3]}% ${theme > 3 ? 99.65 : 0.35}%`,
        backgroundPosition: `${theme % 2 ? 0.3 : 99.7}% ${[0.15, 50, 99.85][Math.floor((theme - 1) / 2)]}%`,
      } as CSSProperties)
    : {};
  return <i aria-hidden className={'pf-scene' + (theme ? ' alt' : '')} style={style} />;
}

export function Shape({ type }: { type: Formation }) {
  const positions = {
    square: [
      [6, 6],
      [18, 6],
      [6, 18],
      [18, 18],
    ],
    diamond: [
      [12, 4],
      [4, 12],
      [20, 12],
      [12, 20],
    ],
    row: [
      [3, 12],
      [9, 12],
      [15, 12],
      [21, 12],
    ],
    column: [
      [12, 3],
      [12, 9],
      [12, 15],
      [12, 21],
    ],
  };
  return (
    <svg aria-hidden viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
      {positions[type].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={type === 'column' || type === 'row' ? 2.5 : 4} />
      ))}
    </svg>
  );
}
