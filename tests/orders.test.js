// Unit tests for the game rules. Run with:  node --test tests/
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../js/decorations.js');
const O = require('../js/orders.js');

const items = (...ids) => ids.map((decoId) => ({ decoId }));

test('every decoration has artwork and a known category', () => {
  for (const d of D.DECORATIONS) {
    assert.ok(D.CATEGORIES[d.category], `category for ${d.id}`);
    assert.ok(D.COLORS[d.color], `colour for ${d.id}`);
    assert.ok(['tree', 'top', 'under'].includes(d.zone), `zone for ${d.id}`);
    assert.match(D.render(d.id), /</, `artwork for ${d.id}`);
  }
});

test('decoration ids are unique', () => {
  const ids = D.DECORATIONS.map((d) => d.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('count requirements: at least vs exactly', () => {
  const atLeast = { type: 'count', filter: { category: 'bauble', color: 'red' }, n: 2, exact: false };
  const exactly = { ...atLeast, exact: true };
  const tree = items('bauble-red', 'bauble-red', 'bauble-red', 'bauble-blue');
  assert.equal(O.evaluate(atLeast, tree).met, true);
  assert.equal(O.evaluate(exactly, tree).met, false);
  assert.equal(O.evaluate(exactly, items('bauble-red', 'bauble-red')).met, true);
});

test('colour requirements count every decoration of that colour on the tree', () => {
  const req = { type: 'count', filter: { color: 'red', zone: 'tree' }, n: 3, exact: false };
  assert.equal(O.evaluate(req, items('bauble-red', 'candycane', 'bow')).met, true);
  // A red present is under the tree, not on it.
  assert.equal(O.evaluate(req, items('bauble-red', 'candycane', 'present-red')).met, false);
});

test('forbid requirements report violations', () => {
  const req = { type: 'forbid', filter: { color: 'blue' } };
  const res = O.evaluate(req, items('bauble-blue', 'present-blue', 'bell'));
  assert.equal(res.met, false);
  assert.equal(res.violations, 2);
});

test('variety counts kinds on the tree only', () => {
  const req = { type: 'variety', n: 3 };
  assert.equal(O.evaluate(req, items('bauble-red', 'bauble-blue', 'bell', 'star', 'present-red')).have, 2);
  assert.equal(O.evaluate(req, items('bauble-red', 'bell', 'snowflake')).met, true);
});

test('descriptions read naturally', () => {
  assert.equal(O.describe({ type: 'count', filter: { category: 'bauble', color: 'gold' }, n: 1, exact: false }), 'At least 1 gold bauble');
  assert.equal(O.describe({ type: 'count', filter: { category: 'gingerbread' }, n: 3, exact: true }), 'Exactly 3 gingerbread people');
  assert.equal(O.describe({ type: 'count', filter: { id: 'star' }, n: 1, exact: false }), 'A gold star on top of the tree');
  assert.equal(O.describe({ type: 'forbid', filter: { color: 'blue' } }), 'NO blue decorations anywhere');
  assert.equal(O.describe({ type: 'forbid', filter: { category: 'bell' } }), 'NO bells');
});

test('solver rejects impossible combinations', () => {
  // A gold star is gold, so "NO gold" makes it impossible.
  assert.equal(O.solve([{ type: 'count', filter: { id: 'star' }, n: 1 }, { type: 'forbid', filter: { color: 'gold' } }]), null);
  // Only blue baubles are blue on the tree, so exactly 2 blue baubles can't make 4 blue things.
  assert.equal(
    O.solve([
      { type: 'count', filter: { category: 'bauble', color: 'blue' }, n: 2, exact: true },
      { type: 'count', filter: { color: 'blue', zone: 'tree' }, n: 4, exact: false },
    ]),
    null
  );
});

test('every generated order is solvable, across many days and seeds', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const rng = O.createRng(seed);
    for (const day of [1, 2, 3, 4, 6, 8, 12]) {
      const order = O.generateOrder(day, rng);
      const solution = O.solve(order.requirements);
      assert.ok(solution, `seed ${seed} day ${day} should be solvable`);
      const score = O.scoreOrder(order, solution, 10, 0);
      assert.equal(score.perfect, true, `solver output should be a perfect tree (seed ${seed}, day ${day})`);
      assert.equal(order.requirements.length, O.difficulty(day).requirements);
      for (const r of order.requirements) assert.ok(r.text && r.text.length > 5);
    }
  }
});

test('requirements in one order never repeat the same rule', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const order = O.generateOrder(5, O.createRng(seed));
    const texts = order.requirements.map((r) => JSON.stringify(r.filter || r.type));
    assert.equal(new Set(texts).size, texts.length);
  }
});

test('day 1 has no forbid rules; later days get shorter timers', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const order = O.generateOrder(1, O.createRng(seed));
    assert.ok(order.requirements.every((r) => r.type !== 'forbid'));
  }
  assert.ok(O.difficulty(1).timeLimit > O.difficulty(5).timeLimit);
  assert.ok(O.difficulty(50).timeLimit >= 40);
});

test('customers are not repeated back to back', () => {
  const rng = O.createRng(42);
  let prev = null;
  for (let i = 0; i < 100; i++) {
    const o = O.generateOrder(2, rng, prev);
    assert.notEqual(o.customer.name, prev);
    prev = o.customer.name;
  }
});

test('scoring: perfect order with speed bonus and streak multiplier', () => {
  const order = {
    requirements: [
      { type: 'count', filter: { category: 'bauble', color: 'red' }, n: 2, exact: false },
      { type: 'count', filter: { id: 'star' }, n: 1, exact: false },
    ],
  };
  const tree = items('bauble-red', 'bauble-red', 'star');
  const first = O.scoreOrder(order, tree, 20.7, 0);
  // 2 x 100 + 150 perfect + 20 s x 3 = 410, multiplier x1
  assert.equal(first.points, 410);
  assert.equal(first.stars, 3);
  assert.equal(first.newStreak, 1);
  const third = O.scoreOrder(order, tree, 20, 2);
  assert.equal(third.multiplier, 1.5);
  assert.equal(third.points, 615);
  const capped = O.scoreOrder(order, tree, 0, 20);
  assert.equal(capped.multiplier, 2);
});

test('scoring: partial order, penalties and unhappy customers', () => {
  const order = {
    requirements: [
      { type: 'count', filter: { category: 'bell' }, n: 2, exact: false },
      { type: 'count', filter: { id: 'angel' }, n: 1, exact: false },
      { type: 'forbid', filter: { color: 'blue' } },
    ],
  };
  // Bells met, no angel, two blue things: 1 of 3 met.
  const r = O.scoreOrder(order, items('bell', 'bell', 'bauble-blue', 'present-blue'), 30, 3);
  assert.equal(r.metCount, 1);
  assert.equal(r.perfect, false);
  assert.equal(r.speedBonus, 0);
  assert.equal(r.newStreak, 0);
  assert.equal(r.points, 0); // 100 - 2 x 50 = 0
  assert.equal(r.stars, 1);
  assert.equal(r.happy, false);
  // Score never goes negative.
  const worse = O.scoreOrder(order, items('bauble-blue', 'bauble-blue', 'bauble-blue'), 30, 0);
  assert.equal(worse.points, 0);
  assert.equal(worse.stars, 0);
});

test('seeded RNG is repeatable', () => {
  const a = O.createRng(7), b = O.createRng(7);
  for (let i = 0; i < 10; i++) assert.equal(a(), b());
});
