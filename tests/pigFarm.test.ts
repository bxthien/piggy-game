import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buyPig,
  canRehome,
  claimGrowth,
  dailyGift,
  newFarm,
  refill,
  rehome,
  speedUp,
} from '../src/farm.js';
import { deliver, freeSlots, MATURITY_MS, pair } from '../src/herd.js';
import { Motion } from '../src/motion.js';

const now = Date.UTC(2026, 1, 1, 12);

test('refill uses bag portions up to the fixed trough limit and daily gift can be claimed only once', () => {
  const farm = newFarm(now);
  assert.equal(refill(farm, 'food'), 4);
  assert.equal(farm.bag.food, 8);
  assert.equal(refill(farm, 'food'), 0);
  farm.bag.water = 1;
  assert.equal(refill(farm, 'water'), 1);
  assert.equal(farm.supply.water, 9);
  assert.equal(dailyGift(farm, now), true);
  assert.equal(dailyGift(farm, now + 1), false);
  assert.equal(dailyGift(farm, now + 86400000), true);
});

test('shop respects the reservation, and express delivery spends gems only once', () => {
  const f = newFarm(now);
  const [mother, father] = f.pigs;
  const litter = pair(f, mother, father, now);
  assert.ok(buyPig(f, 'hero', 'm', now));
  const coins = f.coins;
  assert.equal(buyPig(f, 'pink', 'f', now), undefined);
  assert.equal(f.coins, coins);
  const gems = f.gems;
  assert.equal(speedUp(f, litter, now + 20), true);
  assert.equal(speedUp(f, litter, now + 21), false);
  assert.equal(f.gems, gems - 10);
  assert.deepEqual(deliver(f, now + 30, true), []);
  const [piglet] = deliver(f, now + 40, false);
  assert.equal(piglet.born, now + 20);
  assert.equal(freeSlots(f), 0);
  assert.equal(canRehome(f, piglet, now + 40), false);
  assert.equal(rehome(f, piglet, now + MATURITY_MS + 20), true);
  assert.equal(rehome(f, piglet, now + MATURITY_MS + 20), false);
  assert.equal(freeSlots(f), 1);
});

test('protect the founders, expecting parents and parent records in the herd', () => {
  const f = newFarm(now);
  assert.equal(rehome(f, f.pigs[1], now), false);
  const mother = buyPig(f, 'bat', 'f', now)!;
  assert.ok(canRehome(f, mother, now));
  const litter = pair(f, mother, f.pigs[1], now);
  assert.equal(rehome(f, mother, now), false);
  deliver(f, litter.due, false);
  assert.equal(rehome(f, mother, litter.due + MATURITY_MS), false);
});

test('square spacing stays square in both phone portrait and desktop pixels', () => {
  for (const [width, height] of [
    [390, 844],
    [1280, 800],
  ]) {
    const f = newFarm(now);
    const m = new Motion(f.pigs);
    m.gather('square', width / height);
    const targets = Object.values(m.actors).map((a) => a.target!);
    const xs = targets.map((p) => p.x),
      ys = targets.map((p) => p.y);
    const w = ((Math.max(...xs) - Math.min(...xs)) * width) / 100;
    const h = ((Math.max(...ys) - Math.min(...ys)) * height) / 100;
    assert.ok(Math.abs(w - h) < 1);
  }
});

test('an offline piglet that matured receives its growth bonus once across reloads', () => {
  const f = newFarm(now);
  const l = pair(f, f.pigs[0], f.pigs[1], now);
  const later = l.due + MATURITY_MS;
  deliver(f, later, false);
  const coins = f.coins;
  assert.equal(claimGrowth(f, later), 1);
  assert.equal(f.coins, coins + 400);
  const loaded = JSON.parse(JSON.stringify(f));
  assert.equal(claimGrowth(loaded, later), 0);
});
