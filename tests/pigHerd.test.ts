import assert from 'node:assert/strict';
import test from 'node:test';
import {
  adult,
  deliver,
  freeSlots,
  initialHerd,
  makePig,
  pair,
  pairingError,
  type Herd,
  type Pig,
} from '../src/herd.js';

const now = Date.UTC(2026, 0, 1);
const hour = 3_600_000;
const due = now + hour / 2;
const reload = (herd: Herd): Herd => JSON.parse(JSON.stringify(herd));

test('four adult pigs start with two free slots and viable pairs', () => {
  const herd = initialHerd(now);
  const [bong, chop, mit, dao] = herd.pigs;
  assert.equal(freeSlots(herd), 2);
  assert.ok(herd.pigs.every((pig) => adult(pig, now)));
  assert.equal(new Set(herd.pigs.map((p) => p.id)).size, 4);
  assert.equal(pairingError(herd, bong, chop, now), '');
  assert.equal(pairingError(herd, mit, dao, now), '');
  assert.equal(mit.water, 44);
});

test('pairing requires two present adults of opposite sexes with enough food and water', () => {
  const herd = initialHerd(now);
  const [bong, chop, , dao] = herd.pigs;
  const stranger = makePig('pink', 'm', 'Bắp', now);
  for (const invalid of [bong, dao, stranger]) {
    assert.throws(() => pair(herd, bong, invalid, now));
  }
  for (const key of ['water', 'food'] as const) {
    chop[key] = 39;
    assert.throws(() => pair(herd, bong, chop, now));
    chop[key] = 40;
  }
  assert.equal(herd.litters.length, 0);
  assert.equal(pairingError(herd, bong, chop, now), '');
  pair(herd, bong, chop, now);
  assert.match(pairingError(herd, chop, dao, now), /chờ/);
  assert.equal(freeSlots(herd), 1);
});

test('a reserved sixth slot survives a gathering and reloads without duplicate births', () => {
  const herd = initialHerd(now);
  const [bong, chop, mit, dao] = herd.pigs;
  herd.pigs.push(makePig('tet', 'm', 'Gạo', now));
  const litter = pair(herd, chop, bong, now, () => 0.49);
  assert.equal(litter.due, due);
  assert.equal(freeSlots(herd), 0);
  assert.throws(() => pair(herd, mit, dao, now), /đầy/);
  assert.deepEqual(deliver(herd, due - 1, false), []);
  assert.deepEqual(deliver(herd, due + 4_999, true), []);
  assert.equal(herd.pigs.length, 5);
  const restored = reload(herd);
  const babies = deliver(restored, due + 5_000, false);
  assert.deepEqual(babies, [litter.child]);
  assert.equal(babies[0].born, due);
  assert.equal(babies[0].kind, bong.kind);
  assert.deepEqual(babies[0].parents, [bong.id, chop.id]);
  assert.equal(restored.pigs.length, 6);
  assert.equal(freeSlots(restored), 0);
  assert.deepEqual(deliver(reload(restored), due + hour, false), []);
});

test('late delivery counts offline time from the birth deadline for maturity and parental recovery', () => {
  const herd = initialHerd(now);
  pair(herd, herd.pigs[0], herd.pigs[1], now, () => 0.5);
  const restored = reload(herd);
  const [mother, father, , dao] = restored.pigs;
  const [baby] = deliver(restored, due + hour, false);
  assert.equal(baby.kind, father.kind);
  assert.equal(baby.sex, 'm');
  assert.ok(pairingError(restored, baby, dao, due + 6 * hour - 1));
  assert.equal(pairingError(restored, baby, dao, due + 6 * hour), '');
  assert.equal(mother.restUntil, due + 2 * hour);
  assert.equal(father.restUntil, due + 2 * hour);
  assert.ok(pairingError(restored, mother, father, due + 2 * hour - 1));
  assert.equal(pairingError(restored, mother, father, due + 2 * hour), '');
});

test('two separate litters keep separate deadlines and same-kind parents always pass on that kind', () => {
  const herd = initialHerd(now);
  const [bong, chop, mit, dao] = herd.pigs;
  mit.kind = dao.kind;
  pair(herd, mit, dao, now, () => 0.99);
  pair(herd, bong, chop, now + 1_000, () => 0);
  assert.equal(freeSlots(herd), 0);
  const [first] = deliver(herd, due, false);
  assert.equal(first.kind, 'tet');
  assert.equal(herd.litters.length, 1);
  assert.equal(freeSlots(herd), 0);
  const [second] = deliver(herd, due + 1_000, false);
  assert.equal(second.kind, 'pink');
  assert.notEqual(second.id, first.id);
  assert.equal(herd.litters.length, 0);
});

test('a pig cannot be paired with a parent, grandparent, sibling or half sibling', () => {
  const herd = initialHerd(now);
  herd.capacity = 9;
  const [grandmother, grandfather, otherMale, otherFemale] = herd.pigs;
  const add = (sex: Pig['sex'], mother: Pig, father: Pig) => {
    const pig = makePig('bat', sex, 'Mây', now);
    pig.parents = [mother.id, father.id];
    herd.pigs.push(pig);
    return pig;
  };
  const daughter = add('f', grandmother, grandfather);
  const son = add('m', grandmother, grandfather);
  const halfBrother = add('m', otherFemale, grandfather);
  const grandson = add('m', daughter, otherMale);
  for (const [a, b] of [
    [son, grandmother],
    [daughter, son],
    [daughter, halfBrother],
    [grandson, grandmother],
  ]) {
    assert.match(pairingError(herd, a, b, now), /huyết thống/);
    assert.match(pairingError(herd, b, a, now), /huyết thống/);
  }
});
