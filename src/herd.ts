export type Kind = 'pink' | 'hero' | 'bat' | 'tet';

export type Pig = {
  id: string;
  name: string;
  kind: Kind;
  sex: 'm' | 'f';
  born: number;
  food: number;
  water: number;
  parents?: [mother: string, father: string];
  restUntil?: number;
  growthRewarded?: boolean;
};

export type Litter = { mother: string; father: string; due: number; child: Pig };
export type Herd = { pigs: Pig[]; capacity: number; litters: Litter[] };

const HOUR = 3_600_000;
export const GESTATION_MS = HOUR / 2;
export const RECOVERY_MS = HOUR * 2;
export const MATURITY_MS = HOUR * 6;

export function makePig(kind: Kind, sex: Pig['sex'], name: string, now: number): Pig {
  const id = crypto.getRandomValues(new Uint32Array(3)).join('-');
  return { id, kind, sex, name, born: now - MATURITY_MS, food: 90, water: 90 };
}

export function initialHerd(now: number): Herd {
  return {
    capacity: 6,
    litters: [],
    pigs: [
      makePig('pink', 'f', 'Bông', now),
      { ...makePig('hero', 'm', 'Chớp', now), food: 82 },
      { ...makePig('bat', 'm', 'Mít', now), water: 44 },
      { ...makePig('tet', 'f', 'Đào', now), water: 85 },
    ],
  };
}

export function adult(pig: Pig, now: number): boolean {
  return now >= pig.born + MATURITY_MS;
}

export function freeSlots(herd: Herd): number {
  return Math.max(0, herd.capacity - herd.pigs.length - herd.litters.length);
}

function hasAncestor(herd: Herd, pig: Pig, ancestorId: string): boolean {
  const ancestors = new Set(pig.parents);
  for (const id of ancestors) {
    if (id === ancestorId) return true;
    const parent = herd.pigs.find((p) => p.id === id);
    parent?.parents?.forEach((parentId) => ancestors.add(parentId));
  }
  return false;
}

export function pairingError(herd: Herd, first: Pig, second: Pig, now: number): string {
  if (!freeSlots(herd)) return 'Sân đã đầy. Cần thêm một chỗ cho heo con.';
  const a = herd.pigs.find((p) => p.id === first.id);
  const b = herd.pigs.find((p) => p.id === second.id);
  if (!a || !b) return 'Hãy chọn hai chú heo trong sân.';
  if (a.id === b.id || a.sex === b.sex) return 'Hãy chọn một heo đực và một heo cái.';
  for (const pig of [a, b]) {
    if (!adult(pig, now)) return `${pig.name} chưa trưởng thành.`;
    if (herd.litters.some((l) => l.mother === pig.id || l.father === pig.id)) {
      return `${pig.name} đang chờ đón heo con.`;
    }
    if (pig.restUntil && pig.restUntil > now) return `${pig.name} đang nghỉ sau khi có con.`;
    if (pig.food < 40) return `Hãy cho ${pig.name} ăn trước.`;
    if (pig.water < 40) return `Hãy cho ${pig.name} uống nước trước.`;
  }
  if (
    a.parents?.some((id) => b.parents?.includes(id)) ||
    hasAncestor(herd, a, b.id) ||
    hasAncestor(herd, b, a.id)
  ) {
    return 'Hai chú heo có quan hệ huyết thống gần. Hãy chọn cặp khác.';
  }
  return '';
}

export function pair(herd: Herd, a: Pig, b: Pig, now: number, rng = Math.random): Litter {
  const error = pairingError(herd, a, b, now);
  if (error) throw new Error(error);

  const [mother, father] = a.sex === 'f' ? [a, b] : [b, a];
  const due = now + GESTATION_MS;
  // Draw once at confirmation, so reopening the game cannot reroll the piglet.
  const kind = rng() < 0.5 ? mother.kind : father.kind;
  const name = `Bé ${herd.pigs.length + herd.litters.length + 1}`;
  const child = makePig(kind, rng() < 0.5 ? 'f' : 'm', name, now);
  child.born = due;
  child.parents = [mother.id, father.id];
  const litter = { mother: mother.id, father: father.id, due, child };
  herd.litters.push(litter);
  return litter;
}

export function deliver(herd: Herd, now: number, gathering: boolean): Pig[] {
  if (gathering || !herd.litters.some((litter) => litter.due <= now)) return [];
  const babies: Pig[] = [];
  herd.litters = herd.litters.filter(({ mother, father, due, child }) => {
    if (due > now) return true;
    // Offline time and gathering delay count toward growth and parental recovery.
    for (const pig of herd.pigs) {
      if (pig.id === mother || pig.id === father) pig.restUntil = due + RECOVERY_MS;
    }
    babies.push(child);
    return false;
  });
  herd.pigs.push(...babies);
  return babies;
}
