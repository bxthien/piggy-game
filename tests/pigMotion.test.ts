import assert from 'node:assert/strict';
import test from 'node:test';
import { Motion, type Formation } from '../src/motion.js';
import type { Pig } from '../src/herd.js';

function farm(count = 4) {
  const kinds = ['pink', 'hero', 'bat', 'tet'] as const;
  const pigs = Array.from(
    { length: count },
    (_, i): Pig => ({
      kind: kinds[i % 4],
      id: String(i),
      sex: i % 2 ? 'f' : 'm',
      name: 'Pig ' + i,
      born: 0,
      food: 90,
      water: 90,
    }),
  );
  const supply = { food: 4, water: 4 };
  const motion = new Motion(pigs);
  const actors = Object.values(motion.actors);
  function step(ticks = 1, night = false) {
    for (let i = 0; i < ticks; i++) motion.step(1 / 60, pigs, supply, night);
  }
  function until(condition: () => boolean) {
    for (let i = 0; i < 1200 && !condition(); i++) step();
    assert.ok(condition(), 'expected the next activity within 20 seconds');
  }
  return { pigs, supply, motion, actors, step, until };
}

test('four pigs hold a square for five full seconds after the last arrival, then the thirsty pig resumes its trip', () => {
  const { pigs, actors, supply, motion, step, until } = farm();
  pigs[2].water = 25;
  step(30);
  assert.equal(actors[2].activity, 'water');
  assert.ok(actors[2].moving);
  motion.gather('square');
  until(() => actors.some((a) => !a.moving) && actors.some((a) => a.moving));
  assert.equal(motion.remaining, null);
  motion.gather('row'); // ignored while running
  until(() => motion.remaining !== null);
  const coordinates = () => actors.map((a) => [a.x, a.y]);
  const square = coordinates();
  assert.equal(new Set(square.map((v) => v[0])).size, 2);
  assert.equal(new Set(square.map((v) => v[1])).size, 2);
  assert.equal(motion.remaining, 5);
  step(299);
  motion.gather('column'); // ignored while holding
  assert.deepEqual(coordinates(), square);
  assert.ok(motion.gathering);
  assert.equal(pigs[2].water, 25);
  assert.equal(supply.water, 4);
  step();
  assert.equal(motion.remaining, null);
  assert.equal(motion.gathering, false);
  step();
  assert.equal(actors[2].activity, 'water');
  until(() => actors[2].activity === 'drinking');
  assert.equal(actors[2].x, 19);
  assert.equal(actors[2].y, 69);
  until(() => pigs[2].water === 100);
  assert.equal(supply.water, 3);
  assert.equal(actors[2].activity, 'idle');
  step();
  assert.ok(actors[2].moving);
});

test('all four formations provide unique in-bounds slots for one to eight pigs', () => {
  for (const shape of ['row', 'column', 'square', 'diamond'] as Formation[]) {
    for (let count = 1; count <= 8; count++) {
      const { motion, actors, until } = farm(count);
      motion.gather(shape);
      until(() => motion.remaining === 5);
      assert.equal(new Set(actors.map((a) => a.x + ',' + a.y)).size, count);
      for (const a of actors) {
        assert.ok(a.x >= 17 && a.x <= 82 && a.y >= 41 && a.y <= 81);
        assert.ok(!a.moving);
        if (shape === 'row') assert.equal(a.y, 61);
        if (shape === 'column') assert.equal(a.x, 49);
      }
    }
  }
});

test('feeding and drinking proceed independently, with one serving per finished meal and no overdraft', () => {
  const { pigs, supply, actors, step, until } = farm(3);
  supply.food = 1;
  pigs[0].food = pigs[1].food = 40;
  pigs[2].water = 1;
  step();
  assert.deepEqual(
    actors.map((a) => a.target),
    [
      { x: 19, y: 47 },
      { x: 28, y: 47 },
      { x: 19, y: 69 },
    ],
  );
  until(() => actors[0].activity === 'eating');
  assert.equal(supply.food, 1);
  step(600);
  assert.deepEqual(supply, { food: 0, water: 3 });
  assert.equal(pigs[0].food, 100);
  assert.equal(pigs[2].water, 100);
  assert.equal(pigs[1].food, 40);
  assert.equal(actors[1].x, 19);
  assert.equal(actors[1].activity, 'food');
  supply.food = 1;
  until(() => pigs[1].food === 100);
  assert.equal(supply.food, 0);
});

test('more urgent needs take priority, and a gathering cannot consume an unfinished serving', () => {
  const { pigs, actors, motion, supply, step, until } = farm(1);
  pigs[0].food = 30;
  pigs[0].water = 20;
  step();
  assert.equal(actors[0].activity, 'water');
  until(() => actors[0].activity === 'drinking');
  step(50);
  motion.gather('diamond');
  until(() => !motion.gathering);
  assert.deepEqual(supply, { food: 4, water: 4 });
  until(() => actors[0].activity === 'food');
  assert.equal(pigs[0].water, 100);
  until(() => pigs[0].food === 100);
  assert.deepEqual(supply, { food: 3, water: 3 });
});

test('pair approaches nose to nose, resumes normal activity and welcomes its piglet next to mom', () => {
  const { pigs, actors, motion, step, until } = farm(2);
  motion.match(pigs[1].id, pigs[0].id);
  step();
  assert.ok(actors.every((a) => a.activity === 'pair' && a.moving));
  until(() => actors.every((a) => !a.moving));
  assert.equal(actors[0].face, 1);
  assert.equal(actors[1].face, -1);
  assert.equal(actors[1].x - actors[0].x, 9);
  assert.equal(actors[1].y, actors[0].y);
  step(60);
  assert.ok(actors.every((a) => a.activity === 'pair'));
  until(() => actors.every((a) => a.activity === 'idle'));
  pigs.push({ ...pigs[1], id: 'baby', parents: [pigs[1].id, pigs[0].id] });
  step();
  assert.ok(Math.abs(motion.actors.baby.x - actors[1].x) < 9);
});

test('the hero walks faster and the bat speeds up only at night', () => {
  function travel(kind: Pig['kind'], night: boolean, now = 86_400_000) {
    const { actors, pigs, motion, supply } = farm(1);
    pigs[0].food = 30;
    pigs[0].kind = kind;
    const start = actors[0].x;
    motion.step(0.5, pigs, supply, night, now);
    return start - actors[0].x;
  }
  const regular = travel('pink', false);
  assert.equal(travel('hero', false, 0), regular);
  assert.ok(travel('hero', false) > regular);
  assert.equal(travel('bat', false), regular);
  assert.ok(travel('bat', true) > regular);
});

test('idle movement is repeatable and stays inside the yard', () => {
  const a = farm(8),
    b = farm(8);
  for (let second = 0; second < 60; second++) {
    a.step(60);
    b.step(60);
    assert.deepEqual(a.actors, b.actors);
    for (const actor of a.actors) assert.ok(actor.x >= 17 && actor.x <= 82 && actor.y >= 41 && actor.y <= 81);
  }
});

test('a player-requested drink resumes after disbanding even above the automatic threshold', () => {
  const { pigs, actors, supply, motion, step, until } = farm();
  motion.visitNow(pigs[2], 'water');
  step(20);
  assert.equal(actors[2].activity, 'water');
  motion.gather('square');
  until(() => !motion.gathering);
  assert.equal(pigs[2].water, 90);
  step();
  assert.equal(actors[2].activity, 'water');
  until(() => pigs[2].water === 100);
  motion.visitNow(pigs[2], 'water');
  step(180);
  assert.equal(supply.water, 3);
});
