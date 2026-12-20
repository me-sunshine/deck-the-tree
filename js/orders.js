/*
 * orders.js
 * ----------------------------------------------------------------------------
 * The rules of "Holiday Orders": how customer orders are generated, how a tree
 * is checked against an order, and how points are awarded.
 *
 * Everything here is pure logic (no DOM), so it runs in the browser as
 * `window.DeckOrders` and in Node.js for the unit tests in /tests.
 *
 * A requirement is one of:
 *   { type: 'count',   filter, n, exact }  e.g. "At least 3 red baubles"
 *   { type: 'variety', n }                 e.g. "At least 4 different kinds"
 *   { type: 'forbid',  filter }            e.g. "NO blue decorations"
 *
 * A filter matches decorations whose fields all equal the filter's fields,
 * e.g. { category: 'bauble', color: 'red' } or { zone: 'tree' }.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const D = isNode ? require('./decorations.js') : root.DeckDecorations;
  const api = factory(D);
  if (isNode) module.exports = api;
  else root.DeckOrders = api;
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';

  // ---------------------------------------------------------------------------
  // Tunable constants
  // ---------------------------------------------------------------------------
  const POINTS = {
    requirement: 100, // each requirement met
    forbidPenalty: 50, // per forbidden decoration used
    perfect: 150, // every requirement met
    speedPerSecond: 3, // per second left on the clock (perfect orders only)
    streakStep: 0.25, // extra multiplier per consecutive perfect order
    maxMultiplier: 2, // multiplier cap
  };
  const ORDERS_PER_DAY = 5;
  const MAX_STRIKES = 3;
  /** Physical limits of the play area (kept in sync with game.js geometry). */
  const CAPACITY = { tree: 34, top: 1, under: 5 };

  const CUSTOMERS = [
    { name: 'Grandma Holly', avatar: '👵', quotes: ['Make it just like the ones I had as a girl, dear.', 'Nothing too flashy, sweetheart.'] },
    { name: 'Little Ollie', avatar: '🧒', quotes: ['I want it to be the BEST tree EVER!', 'Can it be super sparkly? Please?'] },
    { name: 'Chef Pierre', avatar: '👨‍🍳', quotes: ['Ze presentation, it must be magnifique!', 'A tree is like a cake: balance is everything.'] },
    { name: 'Grandpa Joe', avatar: '👴', quotes: ["Back in my day we decorated with string and hope.", 'Keep it classy, kiddo.'] },
    { name: 'Luna', avatar: '👧', quotes: ["It's for my cat's first Christmas!", 'Make it cosy, please!'] },
    { name: 'Mayor Frost', avatar: '🎩', quotes: ['This tree goes in the town square. No pressure.', 'The whole town will see this!'] },
    { name: 'Coach Brooks', avatar: '🧢', quotes: ["Let's go, let's go! Hustle on that tree!", 'Teamwork makes the tree work.'] },
    { name: 'Dr. Ivy', avatar: '👩‍⚕️', quotes: ['A festive tree for the hospital lobby, please.', 'Something to cheer up my patients.'] },
    { name: 'Rocco the Builder', avatar: '👷', quotes: ['Build me a tree that holds up to inspection.', "Measure twice, decorate once."] },
    { name: 'Professor Pine', avatar: '🧑‍🏫', quotes: ['I shall grade this tree very carefully.', 'Precision, please. I count everything.'] },
    { name: 'Aunt Noelle', avatar: '👩‍🦰', quotes: ['The whole family is coming. Impress them!', 'I want photos of this tree on every wall.'] },
    { name: 'DJ Jingle', avatar: '🎧', quotes: ['Make it pop! Make it bop!', 'This tree needs some serious vibes.'] },
  ];

  // ---------------------------------------------------------------------------
  // Random numbers (seedable so tests are repeatable)
  // ---------------------------------------------------------------------------
  /** Mulberry32: tiny, fast, seedable PRNG returning floats in [0, 1). */
  function createRng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const randInt = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));
  const pick = (rng, list) => list[Math.floor(rng() * list.length)];

  // ---------------------------------------------------------------------------
  // Checking a tree against requirements
  // ---------------------------------------------------------------------------
  function matches(deco, filter) {
    return Object.keys(filter).every((k) => deco[k] === filter[k]);
  }

  /** Count items (array of { decoId }) whose decoration matches a filter. */
  function countMatching(items, filter) {
    let n = 0;
    for (const it of items) if (matches(D.get(it.decoId), filter)) n++;
    return n;
  }

  /** Number of distinct decoration categories hanging on the tree itself. */
  function countKinds(items) {
    const kinds = new Set();
    for (const it of items) {
      const d = D.get(it.decoId);
      if (d.zone === 'tree') kinds.add(d.category);
    }
    return kinds.size;
  }

  /**
   * Evaluate one requirement against the current tree.
   * Returns { met, have, need, violations }.
   */
  function evaluate(req, items) {
    if (req.type === 'count') {
      const have = countMatching(items, req.filter);
      return { met: req.exact ? have === req.n : have >= req.n, have, need: req.n, violations: 0 };
    }
    if (req.type === 'variety') {
      const have = countKinds(items);
      return { met: have >= req.n, have, need: req.n, violations: 0 };
    }
    if (req.type === 'forbid') {
      const have = countMatching(items, req.filter);
      return { met: have === 0, have, need: 0, violations: have };
    }
    throw new Error('Unknown requirement type: ' + req.type);
  }

  // ---------------------------------------------------------------------------
  // Describing requirements in plain English
  // ---------------------------------------------------------------------------
  function noun(category, n) {
    const c = D.CATEGORIES[category];
    return n === 1 ? c.singular : c.plural;
  }

  function describe(req) {
    if (req.type === 'variety') {
      return `At least ${req.n} different kinds of decoration on the tree`;
    }
    if (req.type === 'forbid') {
      if (req.filter.color) return `NO ${req.filter.color} decorations anywhere`;
      return `NO ${noun(req.filter.category, 2)}`;
    }
    // count
    const f = req.filter;
    if (f.id) return f.id === 'star' ? 'A gold star on top of the tree' : 'An angel on top of the tree';
    const q = req.exact ? 'Exactly' : 'At least';
    if (f.category === 'present') {
      const color = f.color ? f.color + ' ' : '';
      return `${q} ${req.n} ${color}${noun('present', req.n)} under the tree`;
    }
    if (f.category && f.color) return `${q} ${req.n} ${f.color} ${noun(f.category, req.n)}`;
    if (f.category) return `${q} ${req.n} ${noun(f.category, req.n)}`;
    if (f.color) return `${q} ${req.n} ${f.color} decorations on the tree`;
    return `${q} ${req.n} decorations on the tree`;
  }

  // ---------------------------------------------------------------------------
  // Solver: proves an order can actually be completed
  // ---------------------------------------------------------------------------
  /**
   * Try to build a tree that satisfies every requirement. Returns the list of
   * items if it finds one, or null. Greedy, so it may occasionally reject an
   * order that is technically possible, but anything it accepts is guaranteed
   * solvable (the generator simply re-rolls rejected orders).
   */
  function solve(requirements) {
    const forbids = requirements.filter((r) => r.type === 'forbid');
    const allowed = D.DECORATIONS.filter((d) => !forbids.some((r) => matches(d, r.filter)));
    const exacts = requirements.filter((r) => r.type === 'count' && r.exact);
    const items = [];

    const zoneCount = (zone) => items.filter((it) => D.get(it.decoId).zone === zone).length;
    const canAdd = (d) =>
      zoneCount(d.zone) < CAPACITY[d.zone] &&
      exacts.every((r) => !matches(d, r.filter) || countMatching(items, r.filter) < r.n);
    // Prefer decorations that touch the fewest "exactly" rules.
    const cost = (d) => exacts.filter((r) => matches(d, r.filter)).length;

    for (let guard = 0; guard < 200; guard++) {
      const unmet = requirements.find((r) => !evaluate(r, items).met);
      if (!unmet) return items;
      let candidates;
      if (unmet.type === 'count') {
        if (unmet.exact && countMatching(items, unmet.filter) > unmet.n) return null;
        candidates = allowed.filter((d) => matches(d, unmet.filter) && canAdd(d));
      } else if (unmet.type === 'variety') {
        const kinds = new Set(items.map((it) => D.get(it.decoId)).filter((d) => d.zone === 'tree').map((d) => d.category));
        candidates = allowed.filter((d) => d.zone === 'tree' && !kinds.has(d.category) && canAdd(d));
      } else {
        return null; // a forbid rule can only fail if we added a forbidden item, which we never do
      }
      if (!candidates.length) return null;
      candidates.sort((a, b) => cost(a) - cost(b));
      items.push({ decoId: candidates[0].id });
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // Generating orders
  // ---------------------------------------------------------------------------
  /** How hard each day is. */
  function difficulty(day) {
    return {
      requirements: day <= 1 ? 2 : day <= 3 ? 3 : day <= 6 ? 4 : 5,
      allowForbid: day >= 2,
      allowExact: day >= 3,
      allowVariety: day >= 3,
      allowTotals: day >= 2,
      timeLimit: Math.max(40, 90 - (day - 1) * 7),
    };
  }

  const ORNAMENT_CATEGORIES = ['candycane', 'bell', 'gingerbread', 'snowflake', 'bow', 'pinecone'];
  const BAUBLE_COLORS = ['red', 'gold', 'blue', 'silver', 'green', 'purple'];
  const PRESENT_COLORS = ['red', 'blue', 'green', 'gold'];

  /** Builders for "positive" requirements. Each returns { key, req } or null. */
  function positiveBuilders(day, cfg) {
    const exact = (rng) => cfg.allowExact && rng() < 0.35;
    return [
      {
        weight: 4,
        make: (rng) => {
          const color = pick(rng, BAUBLE_COLORS);
          return { key: 'bauble:' + color, req: { type: 'count', filter: { category: 'bauble', color }, n: randInt(rng, 1, Math.min(5, 2 + day)), exact: exact(rng) } };
        },
      },
      {
        weight: 4,
        make: (rng) => {
          const category = pick(rng, ORNAMENT_CATEGORIES);
          return { key: 'cat:' + category, req: { type: 'count', filter: { category }, n: randInt(rng, 1, Math.min(4, 1 + Math.ceil(day / 2))), exact: exact(rng) } };
        },
      },
      {
        weight: 2,
        make: (rng) => ({ key: 'topper', req: { type: 'count', filter: { id: rng() < 0.5 ? 'star' : 'angel' }, n: 1, exact: false } }),
      },
      {
        weight: 2,
        make: (rng) => {
          if (day >= 2 && rng() < 0.4) {
            const color = pick(rng, PRESENT_COLORS);
            return { key: 'present', req: { type: 'count', filter: { category: 'present', color }, n: randInt(rng, 1, 2), exact: false } };
          }
          return { key: 'present', req: { type: 'count', filter: { category: 'present' }, n: randInt(rng, 1, Math.min(4, 1 + day)), exact: exact(rng) } };
        },
      },
      {
        weight: cfg.allowTotals ? 2 : 0,
        make: (rng) => {
          const color = pick(rng, ['red', 'gold', 'brown']); // colours with 2+ tree decorations
          return { key: 'color:' + color, req: { type: 'count', filter: { color, zone: 'tree' }, n: randInt(rng, 3, Math.min(7, 3 + day)), exact: false } };
        },
      },
      {
        weight: cfg.allowTotals ? 1 : 0,
        make: (rng) => ({ key: 'total', req: { type: 'count', filter: { zone: 'tree' }, n: randInt(rng, 8, Math.min(20, 8 + day * 2)), exact: false } }),
      },
      {
        weight: cfg.allowVariety ? 1 : 0,
        make: (rng) => ({ key: 'variety', req: { type: 'variety', n: randInt(rng, 4, 5) } }),
      },
    ];
  }

  function weightedPick(rng, builders) {
    const total = builders.reduce((s, b) => s + b.weight, 0);
    let r = rng() * total;
    for (const b of builders) {
      if ((r -= b.weight) < 0) return b;
    }
    return builders[builders.length - 1];
  }

  /**
   * Create a new customer order for the given day.
   * `previousCustomer` (a name) avoids the same customer twice in a row.
   */
  function generateOrder(day, rng, previousCustomer) {
    const cfg = difficulty(day);
    const builders = positiveBuilders(day, cfg).filter((b) => b.weight > 0);

    let requirements = null;
    for (let attempt = 0; attempt < 100 && !requirements; attempt++) {
      const wantForbid = cfg.allowForbid && rng() < 0.6;
      const positives = cfg.requirements - (wantForbid ? 1 : 0);
      const keys = new Set();
      const reqs = [];
      for (let i = 0; i < 50 && reqs.length < positives; i++) {
        const made = weightedPick(rng, builders).make(rng);
        if (made && !keys.has(made.key)) {
          keys.add(made.key);
          reqs.push(made.req);
        }
      }
      if (wantForbid) {
        const filter = day >= 3 && rng() < 0.4
          ? { category: pick(rng, ORNAMENT_CATEGORIES) }
          : { color: pick(rng, ['blue', 'silver', 'purple', 'green', 'red', 'gold', 'white', 'brown']) };
        reqs.push({ type: 'forbid', filter });
      }
      if (solve(reqs)) requirements = reqs;
    }
    if (!requirements) {
      // Should never happen, but always hand the player something playable.
      requirements = [
        { type: 'count', filter: { category: 'bauble', color: 'red' }, n: 3, exact: false },
        { type: 'count', filter: { id: 'star' }, n: 1, exact: false },
      ];
    }
    requirements.forEach((r) => (r.text = describe(r)));

    const choices = CUSTOMERS.filter((c) => c.name !== previousCustomer);
    const customer = pick(rng, choices);
    return {
      customer: { name: customer.name, avatar: customer.avatar, quote: pick(rng, customer.quotes) },
      requirements,
      timeLimit: cfg.timeLimit,
      day,
    };
  }

  // ---------------------------------------------------------------------------
  // Scoring
  // ---------------------------------------------------------------------------
  /**
   * Score a served order.
   * @param order        the order object from generateOrder
   * @param items        the decorations on the tree ([{ decoId }])
   * @param secondsLeft  time remaining when served
   * @param streak       perfect orders in a row BEFORE this one
   */
  function scoreOrder(order, items, secondsLeft, streak) {
    const results = order.requirements.map((req) => ({ req, ...evaluate(req, items) }));
    const metCount = results.filter((r) => r.met).length;
    const total = results.length;
    const perfect = metCount === total;

    const requirementPoints = metCount * POINTS.requirement;
    const violations = results.reduce((s, r) => s + r.violations, 0);
    const penalty = violations * POINTS.forbidPenalty;
    const perfectBonus = perfect ? POINTS.perfect : 0;
    const speedBonus = perfect ? Math.max(0, Math.floor(secondsLeft)) * POINTS.speedPerSecond : 0;
    const newStreak = perfect ? streak + 1 : 0;
    const multiplier = perfect ? Math.min(POINTS.maxMultiplier, 1 + POINTS.streakStep * (newStreak - 1)) : 1;
    const subtotal = requirementPoints - penalty + perfectBonus + speedBonus;
    const points = Math.max(0, Math.round(subtotal * multiplier));

    const ratio = metCount / total;
    const stars = perfect ? 3 : ratio >= 0.5 ? 2 : ratio > 0 ? 1 : 0;
    const happy = ratio >= 0.5;

    return { results, metCount, total, perfect, requirementPoints, violations, penalty, perfectBonus, speedBonus, multiplier, subtotal, points, stars, happy, newStreak };
  }

  return {
    POINTS, ORDERS_PER_DAY, MAX_STRIKES, CAPACITY, CUSTOMERS,
    createRng, matches, evaluate, describe, solve, difficulty, generateOrder, scoreOrder, countKinds,
  };
});
