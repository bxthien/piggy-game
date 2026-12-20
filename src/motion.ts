import { adult, type Pig } from './herd.js';

export type Point = { x: number; y: number };
export type Formation = 'row' | 'column' | 'square' | 'diamond';
type Need = 'food' | 'water';
type Supply = Record<Need, number>;
export type Actor = Point & {
  face: 1 | -1;
  moving: boolean;
  activity: 'idle' | Need | 'eating' | 'drinking' | 'pair' | 'formation';
  target: Point | null;
  wait: number;
  ticket: number;
  pending: Need | null;
};

const STARTS = [
  [33, 54],
  [57, 48],
  [45, 76],
  [69, 68],
  [76, 44],
  [25, 76],
  [46, 44],
  [58, 70],
];
const CENTER = { x: 49, y: 61 };
// Coordinates describe feet as percentages of the scene. The landscape yard is wider than it is tall.
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, (a.y - b.y) * 0.62);
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

// Keep rows and columns evenly spaced in screen pixels on tall phones as well as wide monitors.
function slots(shape: Formation, count: number, aspect: number): Point[] {
  if (count < 2) return [CENTER];
  if (shape === 'diamond' && count >= 4) {
    const rows = Math.floor(count / 2);
    const rx = Math.min(25, 25 / aspect);
    const ry = Math.min(19, rx * aspect);
    const points = [
      { x: 49, y: 61 - ry },
      { x: 49, y: 61 + ry },
    ];
    for (let i = 1; i < rows; i++) {
      const y = CENTER.y - ry + (2 * ry * i) / rows;
      const dx = rx * (1 - Math.abs((2 * i) / rows - 1));
      points.push({ x: 49 - dx, y }, { x: 49 + dx, y });
    }
    if (count % 2) points.push(CENTER);
    return points;
  }
  const columns = shape === 'row' ? count : shape === 'column' ? 1 : Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / columns);
  const dx = Math.min(aspect < 0.8 ? 21 : 13, 60 / Math.max(1, columns - 1));
  const dy = Math.min(dx * aspect, 40 / Math.max(1, rows - 1));
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / columns);
    const width = Math.min(columns, count - row * columns);
    return {
      x: CENTER.x + ((i % columns) - (width - 1) / 2) * dx,
      y: CENTER.y + (row - (rows - 1) / 2) * dy,
    };
  });
}

function walk(actor: Actor, target: Point, speed: number, dt: number): boolean {
  actor.target = target;
  const d = distance(actor, target);
  if (Math.abs(target.x - actor.x) > 0.01) actor.face = target.x > actor.x ? 1 : -1;
  actor.moving = d > speed * dt;
  if (actor.moving) {
    actor.x += ((target.x - actor.x) * speed * dt) / d;
    actor.y += ((target.y - actor.y) * speed * dt) / d;
  } else {
    actor.x = target.x;
    actor.y = target.y;
  }
  return !actor.moving;
}

function rest(actor: Actor, wait: number) {
  actor.activity = 'idle';
  actor.target = null;
  actor.moving = false;
  actor.wait = wait;
}

function station(actor: Actor): Need | null {
  if (actor.activity === 'eating' || actor.activity === 'food') return 'food';
  if (actor.activity === 'drinking' || actor.activity === 'water') return 'water';
  return null;
}

/** Transient animation state. Only a completed meal changes persistent pig and trough data. */
export class Motion {
  actors: Record<string, Actor> = {};
  remaining: number | null = null;
  aspect = 1.6;
  private shape: Formation | null = null;
  private pairTime = 0;
  private ticket = 0;
  private seed = 37;

  constructor(pigs: Pig[]) {
    this.sync(pigs, true);
  }

  get gathering() {
    return this.shape !== null;
  }

  private random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 2 ** 32;
  }

  private sync(pigs: Pig[], initial = false) {
    let changed = false;
    for (const id in this.actors) {
      if (!pigs.some((pig) => pig.id === id)) {
        delete this.actors[id];
        changed = true;
      }
    }
    pigs.forEach((pig, index) => {
      if (this.actors[pig.id]) return;
      const mother = !initial && pig.parents && this.actors[pig.parents[0]];
      const [x, y] = mother
        ? [mother.x + (mother.x < CENTER.x ? 8 : -8), mother.y]
        : STARTS[index % STARTS.length];
      this.actors[pig.id] = {
        x,
        y,
        face: x < CENTER.x ? 1 : -1,
        moving: false,
        activity: 'idle',
        target: null,
        wait: 1 + this.random() * 4,
        ticket: 0,
        pending: null,
      };
      changed = true;
    });
    if (changed && this.shape) this.arrange(this.shape);
  }

  gather(formation: Formation, aspect = 1.6) {
    if (this.gathering || !Object.keys(this.actors).length) return;
    this.aspect = aspect;
    this.arrange(formation);
  }

  visitNow(pig: Pig, need: Need) {
    const actor = this.actors[pig.id];
    if (!actor || pig[need] >= 100 || actor.pending === need) return;
    actor.pending = need;
    if (station(actor)) rest(actor, 0);
  }

  private arrange(shape: Formation) {
    this.remaining = null;
    this.shape = shape;
    const actors = Object.values(this.actors);
    const free = slots(shape, actors.length, this.aspect);
    for (const actor of actors) {
      const closest = free.reduce((a, b) => (distance(actor, a) <= distance(actor, b) ? a : b));
      free.splice(free.indexOf(closest), 1);
      actor.target = closest;
      actor.activity = 'formation';
    }
  }

  match(a: string, b: string) {
    const left = this.actors[a],
      right = this.actors[b];
    if (this.gathering || !left || !right || left === right) return;
    if (Object.values(this.actors).some((actor) => actor.activity === 'pair')) return;
    left.activity = right.activity = 'pair';
    const offset = left.x <= right.x ? 4.5 : -4.5;
    left.target = { x: CENTER.x - offset, y: CENTER.y };
    right.target = { x: CENTER.x + offset, y: CENTER.y };
    this.pairTime = 2;
  }

  // Prefer destinations with a clear midpoint and space away from other pigs' destinations.
  private wander(actor: Actor, actors: Actor[]): Point {
    let best = CENTER,
      bestScore = -Infinity;
    for (let i = 0; i < 8; i++) {
      const angle = this.random() * Math.PI * 2,
        step = 9 + this.random() * 10;
      const next = {
        x: clamp(actor.x + Math.cos(angle) * step, 25, 80),
        y: clamp(actor.y + Math.sin(angle) * step * 1.45, 42, 80),
      };
      const mid = { x: (actor.x + next.x) / 2, y: (actor.y + next.y) / 2 };
      let score = distance(actor, next);
      for (const other of actors) {
        if (actor !== other)
          score = Math.min(score, distance(next, other.target ?? other), distance(mid, other) + 2);
      }
      if (score > bestScore) {
        best = next;
        bestScore = score;
      }
    }
    return best;
  }

  private visit(
    pig: Pig,
    actor: Actor,
    actors: Actor[],
    need: Need,
    supply: Supply,
    speed: number,
    dt: number,
  ) {
    // Each trough has its own FIFO line. Keep the first pig waiting there if supplies run out.
    const ahead = actors.filter((other) => station(other) === need && other.ticket < actor.ticket).length;
    const point = { x: 19 + ahead * 9, y: need === 'food' ? 47 : 69 };
    if (!walk(actor, point, speed, dt)) return;
    actor.face = -1;
    if (ahead || supply[need] < 1) return;
    if (actor.activity === need) {
      actor.activity = need === 'food' ? 'eating' : 'drinking';
      actor.wait = 1.8;
    } else if ((actor.wait -= dt) <= 0) {
      supply[need]--;
      pig[need] = 100;
      actor.pending = null;
      rest(actor, 0);
    }
  }

  step(dt: number, pigs: Pig[], supply: Supply, night: boolean, now = Infinity) {
    this.sync(pigs);
    if (dt <= 0) return;
    const actors = Object.values(this.actors);
    for (const pig of pigs) {
      const actor = this.actors[pig.id];
      const boost = adult(pig, now) && (pig.kind === 'hero' || (night && pig.kind === 'bat')) ? 1.35 : 1;
      if (actor.activity === 'formation' || actor.activity === 'pair') {
        if (walk(actor, actor.target!, boost * 19, dt)) actor.face = actor.x < CENTER.x ? 1 : -1;
        continue;
      }
      if (actor.pending && pig[actor.pending] >= 100) {
        actor.pending = null;
        rest(actor, 0);
      }
      if (actor.activity === 'idle' && (actor.pending || Math.min(pig.food, pig.water) <= 40)) {
        // The request survives a formation, including a player-sent visit above the automatic threshold.
        actor.pending ??= pig.food <= pig.water ? 'food' : 'water';
        actor.activity = actor.pending;
        actor.ticket = ++this.ticket;
      }
      const need = station(actor);
      if (need) {
        this.visit(pig, actor, actors, need, supply, boost * 8, dt);
      } else if ((actor.wait -= dt) <= 0) {
        const target = actor.target ?? this.wander(actor, actors);
        if (walk(actor, target, boost * 4, dt)) rest(actor, 2 + this.random() * 4);
      }
    }

    if (this.gathering) {
      if (actors.some((actor) => actor.moving)) return;
      // Start the complete five seconds on the frame the last pig reaches its slot.
      this.remaining = this.remaining === null ? 5 : this.remaining - dt;
      if (this.remaining <= 1e-8) {
        this.remaining = this.shape = null;
        for (const actor of actors) rest(actor, 0);
      }
    } else {
      const pair = actors.filter((actor) => actor.activity === 'pair');
      if (pair.length && pair.every((actor) => !actor.moving) && (this.pairTime -= dt) <= 0) {
        for (const actor of pair) rest(actor, 0);
      }
    }
  }
}
