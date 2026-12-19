import {
  adult,
  freeSlots,
  initialHerd,
  makePig,
  type Herd,
  type Kind,
  type Litter,
  type Pig,
} from './herd.js';
import type { Formation } from './motion.js';

export const storageKey = 'san-heo-nho.v1';
export const needs = ['food', 'water'] as const;
export type Need = (typeof needs)[number];
export type Stock = Record<Need, number>;
export const kinds = ['pink', 'hero', 'bat', 'tet'] as const;
export const breeds: Record<Kind, { label: string; skill: string; cost: number }> = {
  pink: { label: 'Heo thường', skill: 'Ăn uống điều độ, lâu đói hơn.', cost: 1200 },
  hero: { label: 'Heo Siêu Nhân', skill: 'Chạy nhanh hơn 35%.', cost: 2400 },
  bat: { label: 'Heo Dơi', skill: 'Chạy nhanh hơn 35% vào ban đêm.', cost: 2400 },
  tet: { label: 'Heo Năm Mới', skill: 'Có thể nhận lì xì sau khi ăn.', cost: 3000 },
};
export const themes = ['Đồng cỏ', 'Rừng thu', 'Tuyết trắng', 'Bãi biển', 'Đồng hoa', 'Halloween', 'Tết'];
export const deco = ['Nhà heo', 'Hàng rào hoa', 'Cây táo', 'Rơm vàng'];
// The center and both routes to the troughs must always stay walkable.
export const sites = [
  [9, 32],
  [25, 32],
  [39, 32],
  [53, 32],
  [67, 32],
  [81, 32],
  [10, 83],
  [81, 84],
];
export const formations: Record<Formation, string> = {
  square: 'Hình vuông',
  row: 'Hàng ngang',
  column: 'Hàng dọc',
  diamond: 'Hình thoi',
};
export type Layout = { theme: number; spots: number[] };
export type Farm = Herd & {
  name: string;
  coins: number;
  gems: number;
  xp: number;
  claimed: string;
  supply: Stock;
  bag: Stock;
  layouts: Layout[];
  layout: number;
  formation: Formation;
  sound: boolean;
  labels: boolean;
};

export function newFarm(now: number): Farm {
  return {
    ...initialHerd(now),
    name: 'Mây Nhỏ',
    coins: 12500,
    gems: 120,
    xp: 620,
    claimed: '',
    supply: { food: 6, water: 8 },
    bag: { food: 12, water: 12 },
    layouts: [
      { theme: 0, spots: [-1, 2, -1, 5] },
      { theme: 1, spots: [5, 1, 0, 6] },
      { theme: 3, spots: [1, -1, -1, 5] },
    ],
    layout: 0,
    formation: 'square',
    sound: true,
    labels: true,
  };
}

export function loadFarm(): Farm {
  try {
    const f = JSON.parse(localStorage.getItem(storageKey) || 'null') as Farm | null;
    if (
      f?.pigs?.length &&
      f.layouts?.[f.layout] &&
      Array.isArray(f.litters) &&
      f.pigs.every((p) => kinds.includes(p.kind))
    )
      return f;
  } catch {
    /* Local storage can be disabled. In that case the farm lives for this session. */
  }
  return newFarm(Date.now());
}

export function saveFarm(f: Farm) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(f));
    return true;
  } catch {
    return false;
  }
}

export function refill(f: Farm, need: Need) {
  const count = Math.min(10 - f.supply[need], f.bag[need]);
  f.bag[need] -= count;
  f.supply[need] += count;
  return count;
}

export function buyPig(f: Farm, kind: Kind, sex: Pig['sex'], now: number) {
  if (!freeSlots(f) || f.coins < breeds[kind].cost) return;
  f.coins -= breeds[kind].cost;
  const name = ['Gạo', 'Sữa', 'Mơ', 'Khoai', 'Kẹo', 'Bí', 'Mây', 'Mầm'].find(
    (n) => !f.pigs.some((p) => p.name === n),
  );
  const pig = makePig(kind, sex, name ?? 'Bắp', now);
  f.pigs.push(pig);
  return pig;
}

export function dailyGift(f: Farm, now: number) {
  const date = new Date(now).toDateString();
  if (date === f.claimed) return false;
  f.claimed = date;
  f.coins += 300;
  f.gems += 10;
  f.bag.food += 5;
  f.bag.water += 5;
  return true;
}

export function speedUp(f: Farm, litter: Litter, now: number) {
  if (!f.litters.includes(litter) || f.gems < 10 || now >= litter.due) return false;
  f.gems -= 10;
  litter.child.born = litter.due = now;
  return true;
}

export function updateNeeds(f: Farm, dt: number, now: number) {
  for (const pig of f.pigs) {
    const slow = pig.kind === 'pink' && adult(pig, now);
    pig.food = Math.max(0, pig.food - dt * (slow ? 0.19 : 0.28));
    pig.water = Math.max(0, pig.water - dt * 0.34);
  }
}

export function reward(f: Farm, xp: number, coins: number) {
  const previous = Math.floor(f.xp / 250);
  f.xp += xp;
  f.coins += coins;
  if (Math.floor(f.xp / 250) > previous) {
    f.gems += 10;
    return true;
  }
  return false;
}

export function duration(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .slice(seconds < 3600 ? 1 : 0)
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}
export const count = (n: number) => n.toLocaleString('vi-VN');

// Only adults with no dependent family records can leave. Keep the four founding pigs.
export function canRehome(f: Farm, p: Pig, now: number) {
  return (
    f.pigs.indexOf(p) >= 4 &&
    adult(p, now) &&
    !f.litters.some((l) => l.mother === p.id || l.father === p.id) &&
    !f.pigs.some((other) => other.parents?.includes(p.id))
  );
}

export function rehome(f: Farm, p: Pig, now: number) {
  if (!canRehome(f, p, now)) return false;
  f.pigs.splice(f.pigs.indexOf(p), 1);
  f.coins += Math.floor(breeds[p.kind].cost / 2);
  return true;
}

// Claim once per piglet, including those that reached maturity while the game was closed.
export function claimGrowth(f: Farm, now: number) {
  let grown = 0;
  for (const pig of f.pigs) {
    if (pig.parents && !pig.growthRewarded && adult(pig, now)) {
      pig.growthRewarded = true;
      reward(f, 80, 400);
      grown++;
    }
  }
  return grown;
}
