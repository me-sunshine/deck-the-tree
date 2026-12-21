# Game Design: Deck the Tree, Holiday Orders

This document explains *why* the game works the way it does: the core loop, the scoring model, the difficulty curve, and how orders are generated. For playing instructions, see the [README](../README.md).

---

## 1. Concept

You run a Christmas-tree decorating shop. Customers arrive one at a time, each with an **order**: a short list of requests for their tree. You decorate the tree to match the order and serve it before the timer runs out.

The goals of the design:

| Goal | How the game delivers it |
| --- | --- |
| Clear objectives | Every order is a concrete checklist, and the ticket updates live with ✓ and ✗ |
| Creative freedom | Only the requested items are scored. Everything else on the tree is up to you (unless it's forbidden). |
| Rising challenge | More requests, "NO" rules, "exactly" counts and shorter timers as the days go on |
| Reward mastery | A speed bonus and a streak multiplier reward perfect, fast trees |
| Never unfair | A solver guarantees every order can be completed |

---

## 2. Core loop

```
 ┌──────────────┐   ┌──────────────┐   ┌──────────────┐   ┌──────────────┐
 │ Customer     │ → │ Decorate     │ → │ Serve        │ → │ Rating &     │
 │ arrives with │   │ (drag / tap, │   │ (button or   │   │ points       │
 │ an order     │   │ live ticks)  │   │ time runs out)│  │              │
 └──────────────┘   └──────────────┘   └──────────────┘   └──────┬───────┘
        ↑                                                         │
        └────────── next customer (5 per day, then day summary) ──┘
```

- **A day** = 5 orders, followed by a day summary.
- **Lives** = 3. An *unhappy* customer (fewer than half the requests met) costs one life. At 0 lives the game is over.
- There is no last day: the game continues until you run out of lives or choose "End game here" on a day summary.
- Each customer gets a **fresh, empty tree**.

---

## 3. Requests

Every request is one of three types (see `js/orders.js`):

| Type | Example | Met when |
| --- | --- | --- |
| `count` (at least) | "At least 3 red baubles" | matching decorations ≥ N |
| `count` (exactly) | "Exactly 2 bells" | matching decorations = N |
| `variety` | "At least 4 different kinds of decoration on the tree" | distinct categories on the branches ≥ N (all baubles count as one kind) |
| `forbid` | "NO blue decorations anywhere" / "NO snowflakes" | there are zero matching decorations |

A `count` request matches decorations by a **filter** on their properties:

| Filter | Reads as |
| --- | --- |
| `{ category: 'bauble', color: 'red' }` | "red baubles" |
| `{ category: 'bell' }` | "bells" |
| `{ id: 'star' }` | "a gold star on top of the tree" |
| `{ category: 'present', color: 'blue' }` | "blue presents under the tree" |
| `{ color: 'gold', zone: 'tree' }` | "gold decorations on the tree" (baubles, bells…) |
| `{ zone: 'tree' }` | "decorations on the tree" (total) |

`forbid` filters apply **everywhere**: on the branches, the top and under the tree. So "NO gold" also rules out the gold star and gold presents.

---

## 4. Scoring model

Constants live in `POINTS` at the top of `js/orders.js`.

```
requirementPoints = 100 × (requests met)
penalty           = 50 × (forbidden decorations used)
perfectBonus      = 150                 if every request is met, else 0
speedBonus        = 3 × whole seconds left  if perfect, else 0
multiplier        = min(2, 1 + 0.25 × (streak − 1))  if perfect, else 1
order points      = max(0, round((requirementPoints − penalty + perfectBonus + speedBonus) × multiplier))
```

`streak` counts consecutive perfect orders, *including* the current one. The first perfect order is ×1, the second in a row ×1.25, and so on, up to ×2 for the fifth.

### Why these numbers?

- **+100 per request** is the backbone. Partial effort is always rewarded.
- The **+150 perfect bonus** is worth more than one request, so finishing the ticket matters more than adding one more extra.
- The **speed bonus applies only to perfect trees.** Otherwise the best strategy would be to serve an empty tree instantly. A 90 s order served at 60 s left earns +180, which is significant but doesn't overshadow the requests themselves. (An earlier tuning at 5 points/second let speed outscore the whole ticket.)
- **−50 per forbidden item** (rather than a flat penalty) makes "I'll just use one blue bauble" a real trade-off, and dumping lots of forbidden decorations is clearly punished.
- The **streak multiplier** rewards consistency over long runs and makes the late game exciting. Capping it at ×2 keeps scores readable.
- **Scores can't go negative**, so a bad order never feels like it undid earlier work. The lost life is punishment enough.

### Stars and happiness

| Condition | Stars | Happy? |
| --- | --- | --- |
| all met | 3 | ✅ |
| ≥ 50% met | 2 | ✅ |
| > 0% met | 1 | ❌ (lose a life) |
| nothing met | 0 | ❌ (lose a life) |

On Day 1 (2 requests), meeting just one request keeps the customer happy. That makes the game forgiving while you learn.

---

## 5. Difficulty curve

From `difficulty(day)` in `js/orders.js`:

| Day | Requests | Time | Unlocks |
| --- | --- | --- | --- |
| 1 | 2 | 90 s | bauble colours, ornaments, toppers, presents |
| 2 | 3 | 83 s | `forbid` by colour (60% of orders), coloured presents, "N {colour} decorations on the tree", "N decorations on the tree" |
| 3 | 3 | 76 s | "exactly" counts (35% of counts), `variety`, `forbid` by category |
| 4 | 4 | 69 s | |
| 5 | 4 | 62 s | |
| 6 | 4 | 55 s | |
| 7+ | 5 | 48 s, then 41 s, then 40 s (the minimum) | |

The numbers inside requests also grow with the day. For example, bauble counts go up to `min(5, 2 + day)` and totals up to `min(20, 8 + 2 × day)`.

---

## 6. Order generation and the solver

`generateOrder(day, rng)`:

1. Decide whether this order gets a `forbid` rule (60% from Day 2).
2. Pick positive requests from weighted **builders** (bauble colour ×4, ornament ×4, topper ×2, presents ×2, colour total ×2, tree total ×1, variety ×1), skipping any builder already used, so you never get "at least 2 bells" *and* "exactly 3 bells".
3. Add the `forbid` rule.
4. **Run the solver.** If it can't build a tree that meets everything, throw the order away and try again (up to 100 attempts, with a safe fallback order).
5. Pick a customer (never the same one twice in a row) and one of their quotes.

`solve(requirements)` is a greedy constructive search:

- Remove every forbidden decoration from the options.
- Repeatedly find the first request that isn't met, and add a decoration that helps it *without* breaking an "exactly" rule. It prefers decorations that touch the fewest "exactly" rules.
- Respect physical capacity (34 on the branches, 1 topper, 5 presents).
- If it gets stuck, the order is rejected.

Because the solver *builds an actual tree*, an accepted order is **guaranteed** to be possible. Being greedy, it may occasionally reject an order that was technically possible, which only costs a re-roll. The unit tests generate 2,100 orders and confirm that the solver's tree scores as perfect every time.

### Conflicts this prevents

- "A gold star on top" + "NO gold decorations"
- "Exactly 2 blue baubles" + "At least 4 blue decorations on the tree" (only baubles are blue)
- "At least 5 different kinds" + "NO bells" + "Exactly 0…" style dead ends

---

## 7. Placement rules

The tree is three overlapping triangles in a 400 × 520 SVG coordinate space:

| Zone | Rule |
| --- | --- |
| Branches | point inside one of the triangles, between y = 72 and y = 414, at least 23 units from other branch decorations |
| Top | within 44 units of (200, 46); snaps to the exact spot and replaces any existing topper |
| Under | x between 62 and 338 and below y = 422; snaps to the snow line, at least 40 units from other presents |

Tap-to-place picks random points until it finds a valid one (500 tries for branches). In testing, around 60 baubles fit on the tree, comfortably above the solver's capacity of 34.

---

## 8. Feedback and feel

- **Live checklist:** ○ not yet, ✓ met, ✗ a "NO" rule broken. Progress counts like `2/3` and `4/3 too many` (for "exactly" requests).
- **Palette hints:** decorations forbidden by the current order show 🚫.
- **Drag guides:** dashed outlines show the valid zone, and the dragged decoration glows when it's over a valid spot.
- **Timer bar** turns green → yellow (50%) → red (20%). The customer's avatar shakes, and there's a tick sound for the last 10 seconds.
- **Result card:** reaction emoji, animated stars, and a line-by-line points breakdown.
- **Sound** is made entirely with Web Audio oscillators, with no audio files.

### Background music

- There are three public-domain carols (Jingle Bells, Deck the Halls, We Wish You a Merry Christmas) or silence, chosen on the main menu before play or from the pause menu.
- Each has its own timbre (sleigh bells, music box, warm lead), so the three choices feel distinct, plus a bass line and soft chords.
- Music and sound effects have **separate volume sliders**, so a player can keep the music quiet but the feedback sounds clear, or the other way round. The sliders use a squared curve, so the low end isn't too loud.
- Music is quieter than the effects by default (40% vs 70%), because the effects carry gameplay information.
- The songs loop with a one-bar rest, and the music suspends while the tab is hidden, matching the auto-pause.

---

## 9. Possible future scoring extensions

These were brainstormed alongside the order system and would fit on top of it:

- **Colour combos:** a bonus for patterns (three of the same colour in a row, alternating colours).
- **Harmony score:** a style bonus for balanced left/right weight and even spacing.
- **Budget mode:** each decoration has a cost and a style value, and you score the most style within a budget.
- **Daily theme:** e.g. "Frozen Winter", where on-theme decorations earn extra.
