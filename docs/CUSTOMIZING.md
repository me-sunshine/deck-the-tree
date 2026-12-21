# Customising Deck the Tree

Everything below is a small edit to a JavaScript file. After any change, refresh the page and run `npm test` to make sure the rules still work.

---

## Change point values, lives or orders per day

At the top of `js/orders.js`:

```js
const POINTS = {
  requirement: 100,   // each request met
  forbidPenalty: 50,  // per forbidden decoration used
  perfect: 150,       // every request met
  speedPerSecond: 3,  // per second left (perfect orders only)
  streakStep: 0.25,   // extra multiplier per perfect order in a row
  maxMultiplier: 2,   // multiplier cap
};
const ORDERS_PER_DAY = 5;
const MAX_STRIKES = 3;
```

The How-to-play screen and the order ticket read these values, so they always show the current numbers. (The scoring test in `tests/orders.test.js` has the expected totals written in, so update those if you change the points.)

## Make the game easier or harder

Edit `difficulty(day)` in `js/orders.js`:

```js
function difficulty(day) {
  return {
    requirements: day <= 1 ? 2 : day <= 3 ? 3 : day <= 6 ? 4 : 5, // requests per order
    allowForbid: day >= 2,   // "NO …" rules
    allowExact: day >= 3,    // "Exactly N …"
    allowVariety: day >= 3,  // "N different kinds"
    allowTotals: day >= 2,   // "N gold decorations on the tree", "N decorations on the tree"
    timeLimit: Math.max(40, 90 - (day - 1) * 7), // seconds per tree
  };
}
```

## Add a customer

Add an entry to `CUSTOMERS` in `js/orders.js`:

```js
{ name: 'Captain Cocoa', avatar: '🧑‍✈️', quotes: ['Marshmallows optional, sparkle mandatory!', 'Ready for take-off!'] },
```

The avatar is any emoji.

## Add a new decoration

You'll edit `js/decorations.js`. As an example, here's a **heart** ornament.

**1. Add a category** (if it's a new kind of thing) to `CATEGORIES`:

```js
heart: { singular: 'heart', plural: 'hearts' },
```

**2. Add the decoration** to `DECORATIONS`:

```js
{ id: 'heart', name: 'Heart', category: 'heart', color: 'red', zone: 'tree', group: 'Ornaments' },
```

- `zone` is `'tree'` (branches), `'top'` (topper) or `'under'` (presents).
- `color` must be a key of `COLORS`. Add a new colour there if you need one.
- `group` decides which palette section it appears in. A new group name creates a new section.

**3. Draw it.** Add an artwork function. The drawing is SVG centred on `(0, 0)`, about 28 units across (toppers and presents can be bigger):

```js
function heart() {
  return `<path d="M0,12 C-16,0 -12,-14 0,-6 C12,-14 16,0 0,12 Z" fill="${COLORS.red}" stroke="#7a0f0f" stroke-width="1.2"/>`;
}
```

**4. Hook it into `render()`:**

```js
case 'heart': return heart();
```

**5. (Optional) let customers ask for it.** In `js/orders.js`, add the category to `ORNAMENT_CATEGORIES`:

```js
const ORNAMENT_CATEGORIES = ['candycane', 'bell', 'gingerbread', 'snowflake', 'bow', 'pinecone', 'heart'];
```

Now orders can say "At least 2 hearts" or "NO hearts". The solver automatically makes sure those orders are possible.

**6. Run the tests.** `npm test` checks that the new decoration has artwork, a valid colour and zone, and that orders using it can be completed.

## Add a new kind of request

1. Pick a new `type` (e.g. `'pattern'`), or reuse `count` with a new filter.
2. Teach `evaluate()` how to check it, returning `{ met, have, need, violations }`.
3. Teach `describe()` how to write it in English.
4. Add a builder to `positiveBuilders()` with a `key` (used to avoid duplicates) and a `weight`.
5. Teach `solve()` how to satisfy it, or the solver will reject every order that contains it.
6. Add tests in `tests/orders.test.js`.

## Add or change background music

Songs live in `SONGS` in `js/music.js`. Only use melodies that are in the **public domain** or that you wrote yourself. Here's the shape of a song entry, with a short made-up tune:

```js
{
  id: 'my-carol',
  title: 'My Carol',
  credit: 'Written by me · MIT licence',
  bpm: 100,
  beatsPerBar: 3,
  instrument: 'musicbox', // 'sleigh', 'musicbox' or 'warm'
  melody: 'C4:1 E4:1 G4:1 | A4:2 G4:1 | F4:1 E4:1 D4:1 | C4:3',
  chords: 'C:3 F:3 G7:3 C:3',
},
```

- **melody:** `NOTE:BEATS` separated by spaces. Notes look like `C4`, `F#4` or `Bb3` (middle C is `C4`), and `R` is a rest. A beat is one count of the time signature, so `0.5` is an eighth note in 4/4. The `|` bar lines are optional but help you check your counting.
- **chords:** `CHORD:BEATS`, using names from `CHORDS` (add new ones there as lists of note names). They must add up to the same number of beats as the melody.
- The song appears in the menu automatically. Run `npm test`, which checks that every bar adds up and that melody and chords line up.

The menu offers whatever is in `SONGS`. (The tests expect exactly three songs, so update `tests/music.test.js` if you change how many there are.)

## Change the look

- Colours, fonts and layout are all in `css/style.css`. The main colours are CSS variables at the top (`--red`, `--green`, `--gold`, …).
- The tree shape is drawn in `index.html` (`#tree-art`). If you change the shape, also update the matching `GEO.tiers` triangles in `js/game.js` so drops still line up.
- The string lights are generated by `renderLights()` in `js/game.js`.

## Releasing an update

Browsers and GitHub Pages keep copies of the game's files for a while. So that players always get a matching set of new files after an update:

1. Bump `version` in `package.json` (for example `1.1.0` → `1.2.0`).
2. Change every `?v=` tag in `index.html` to the same number (e.g. `js/game.js?v=1.2.0`).
3. Run `npm test`. A test fails if any file is missing its tag or the tags don't match `package.json`.

