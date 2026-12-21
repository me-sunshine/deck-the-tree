# 🎄 Deck the Tree: Holiday Orders

A festive browser game where you run a Christmas-tree decorating shop. Customers come in with **very particular wishes** ("at least 3 red baubles, an angel on top, and NO blue!"), and you race the clock to decorate each tree just the way they asked.

It runs in any modern web browser with **no install, no plugins and no sign-up**. Open the page and play, on a computer, tablet or phone.

**▶️ Play now: [me-sunshine.github.io/deck-the-tree](https://me-sunshine.github.io/deck-the-tree/)**

[![Tests](https://github.com/me-sunshine/deck-the-tree/actions/workflows/tests.yml/badge.svg)](https://github.com/me-sunshine/deck-the-tree/actions/workflows/tests.yml)
![No dependencies](https://img.shields.io/badge/dependencies-none-brightgreen)
![Plain HTML, CSS and JavaScript](https://img.shields.io/badge/built%20with-HTML%20%7C%20CSS%20%7C%20JavaScript-orange)
[![MIT License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

![Gameplay: a customer order next to a decorated tree](docs/screenshots/gameplay.png)

---

## Table of contents

- [Play it](#-play-it)
- [How to play](#-how-to-play)
- [Scoring](#-scoring)
- [Days and difficulty](#-days-and-difficulty)
- [Decorations](#-decorations)
- [Music and sound](#-music-and-sound)
- [Controls](#-controls)
- [Features](#-features)
- [Screenshots](#-screenshots)
- [Run it on your computer](#-run-it-on-your-computer)
- [Put it online with GitHub Pages](#-put-it-online-with-github-pages)
- [Project structure](#-project-structure)
- [How the code works](#-how-the-code-works)
- [Running the tests](#-running-the-tests)
- [Customising the game](#-customising-the-game)
- [Browser support](#-browser-support)
- [Roadmap and ideas](#-roadmap-and-ideas)
- [Credits and licence](#-credits-and-licence)

---

## 🎮 Play it

| Option | How |
| --- | --- |
| **Online** | **https://me-sunshine.github.io/deck-the-tree/** (works once GitHub Pages is switched on; see [below](#-put-it-online-with-github-pages)) |
| **On your computer** | Download this repository and double-click `index.html`. That's it. |

---

## 📖 How to play

1. Press **🎅 Play Holiday Orders** on the main menu.
2. A **customer** arrives with an **order ticket**: a list of things they want on their tree.
3. **Drag** decorations from the panel on the left onto the tree, or **tap** a decoration to drop it in a free spot automatically.
   - ⭐ **Tree toppers** (gold star, angel) go on the **very top**. Only one fits, so a new one replaces the old one.
   - 🎁 **Presents** go **under** the tree.
   - Everything else hangs on the **branches**.
4. While you drag, dashed outlines show where the decoration is allowed to go.
5. The order ticket updates **live**: ✓ means a request is met, ✗ means you broke a **"NO …"** rule.
6. Press **🎁 Serve order** before the timer runs out. If time runs out, the customer takes the tree exactly as it is!
7. The customer rates your tree from 0 to 3 ★ and you collect your points.
8. Serve **5 customers** to finish the day. Each new day is harder.
9. If a customer gets **less than half** of what they asked for, they leave unhappy and you lose a ❤️. Lose all **3 lives** and the shop closes (game over).

> 💡 **Tips**
> - Read the **"NO …"** rules first. Forbidden decorations are also marked 🚫 in the palette.
> - **"Exactly"** means exactly: one too many and that request fails.
> - Serving quickly only pays off if the tree is **perfect**, so don't rush a tree that isn't finished.
> - Perfect trees in a row build a 🔥 **streak multiplier**.

There's also **🎨 Free Play**: no customers, no clock, no score. Decorate as you like and save a picture.

---

## 🏆 Scoring

| What | Points |
| --- | --- |
| Each request on the ticket that you meet | **+100** |
| Perfect tree (every request met) | **+150** bonus |
| Speed bonus (perfect trees only) | **+3 per second** left on the clock |
| Each forbidden decoration you used | **−50** |
| Perfect-order streak | ×1.25 for the 2nd perfect in a row, ×1.5 for the 3rd, ×1.75, then up to **×2** |

- The streak multiplier applies to the whole order total, and it resets to zero after any tree that isn't perfect.
- An order can never score below 0.

**Star rating**

| Stars | Meaning |
| --- | --- |
| ★★★ | Everything on the ticket was met |
| ★★☆ | At least half was met |
| ★☆☆ | Something was met, but less than half |
| ☆☆☆ | Nothing was met |

Fewer than half the requests met (0 or 1 star) = **unhappy customer** = **−1 life**.

**Worked example:** the ticket says *"At least 2 red baubles"* and *"A gold star on top"*. You do both with 20 seconds left, and it's your 3rd perfect tree in a row:
`(100 + 100 + 150 perfect + 20 × 3 speed) × 1.5 streak = 615 points`

Your best score is saved in the browser and shown on the main menu.

The full scoring and difficulty design is in [`docs/GAME_DESIGN.md`](docs/GAME_DESIGN.md).

---

## 📅 Days and difficulty

Every day has 5 customers. As the days go on:

| Day | Requests per order | Time per tree | New twists |
| --- | --- | --- | --- |
| 1 | 2 | 90 s | Gentle start: counts, toppers and presents |
| 2 | 3 | 83 s | **"NO …"** rules (forbidden colours) and "X gold decorations on the tree" |
| 3 | 3 | 76 s | **"Exactly N"** requests, "N different kinds", forbidden decoration types |
| 4–6 | 4 | 69 → 55 s | Bigger numbers |
| 7+ | 5 | down to a minimum of 40 s | Everything at once |

Every order the game creates is **checked by a built-in solver** before you see it, so it is always possible to complete. You'll never get "a gold star on top" together with "NO gold decorations".

---

## 🎀 Decorations

| Group | Decorations | Where they go |
| --- | --- | --- |
| Baubles | Red, gold, blue, silver, green, purple | Branches |
| Ornaments | Candy cane (red), bell (gold), gingerbread person (brown), snowflake (white), bow (red), pinecone (brown) | Branches |
| Tree toppers | Gold star, angel (white) | Top (one only) |
| Presents | Red, blue, green, gold | Under the tree |

Each decoration has a **colour**, which matters for requests like *"At least 4 red decorations on the tree"* (red baubles, candy canes and bows all count) and *"NO gold decorations anywhere"*.

All artwork is drawn in code as SVG, so there are no image files to load and everything stays sharp at any size.

---

## 🎵 Music and sound

Before you start, the **main menu** lets you set up the sound:

| Setting | Options |
| --- | --- |
| **Background music** | 🔇 No music · 🎶 **Jingle Bells** · 🎶 **Deck the Halls** · 🎶 **We Wish You a Merry Christmas** |
| **Music volume** | 0–100% slider (default 40%) |
| **Sound effects volume** | 0–100% slider (default 70%) for the place, remove, success and timer sounds |

- Picking a song plays it straight away, so you can hear it before you start. It then loops through the whole game.
- You can change any of these mid-game: press the **🎵** button in the top bar (they're also on the **☰** pause menu). The clock stays stopped while you choose.
- The **🔊** button in the top bar mutes or unmutes everything at once.
- Your choices are remembered by the browser for next time.
- Music stops while the browser tab is hidden and carries on when you come back.

> **Don't see the music settings?** Your browser may still have an older copy of the game saved. Refresh the page (on a computer, `Ctrl + Shift + R`, or `⌘ + Shift + R` on a Mac). From version 1.1.0, updates load fresh automatically.

### Where the music comes from (licence)

All three songs are **traditional carols whose melodies are in the public domain**, so anyone may use them freely:

| Song | Composer / origin | Status |
| --- | --- | --- |
| Jingle Bells | James Lord Pierpont, 1857 | Public domain |
| Deck the Halls | Traditional Welsh melody | Public domain |
| We Wish You a Merry Christmas | Traditional English carol | Public domain |

The game **doesn't use any recordings**. The melodies are written out note by note in [`js/music.js`](js/music.js) and played live by the browser's Web Audio API, with a different instrument for each: bright lead and sleigh bells for Jingle Bells, a music box for Deck the Halls, and a warm, gently wavering lead for We Wish You a Merry Christmas. Each also has a bass line and soft chords. These arrangements are part of this project and covered by its MIT licence. Because there are no audio files, the music adds almost nothing to the download and works offline.

---

## ⌨️ Controls

| Action | Mouse / keyboard | Touch |
| --- | --- | --- |
| Add a decoration | Drag it from the palette onto the tree, or click it (auto-place) | Tap it (auto-place) or drag it |
| Move a decoration | Drag it somewhere else on the tree | Drag |
| Remove a decoration | Drag it off the tree, double-click it, or right-click it | Drag it off the tree |
| Undo | `Ctrl + Z` / `⌘ + Z`, or the **↶ Undo** button | **↶ Undo** button |
| Serve the order | **🎁 Serve order** button, or `Shift + Enter` | Button |
| Pause / menu | `Esc` or **☰** | **☰** |
| Lights on/off | **💡** | **💡** |
| Mute / unmute all sound and music | **🔊** | **🔊** |
| Choose music, set volumes | Main menu, or the **🎵** button at any time | Main menu, or **🎵** |
| Save a picture of your tree | **📸 Save picture** | Same |

The clock pauses automatically if you switch to another browser tab.

---

## ✨ Features

- 🧾 Randomly generated customer orders, with 12 customers and their own personalities
- ✅ A live checklist that ticks requests off as you decorate
- ⏱️ A timer bar that turns yellow, then red, with a worried customer as time runs low
- 🔥 Streak multipliers, star ratings, lives and a saved high score
- 📅 An endless series of days that get steadily harder
- 🎨 Free Play mode with no score
- 📸 Save your tree as a PNG picture
- ❄️ Falling snow, twinkling lights and gently swaying ornaments
- 🎵 A choice of 3 Christmas carols as background music (public domain) or no music, with separate volume sliders for music and sound effects
- 🔊 All music and sound effects made in code with the Web Audio API (no audio files), with a mute button
- 📱 Works with mouse, touch and pen, and adapts to phones, tablets and desktops
- ♿ Keyboard-accessible buttons, screen-reader labels, and support for the "reduce motion" setting
- 📦 **No dependencies and no build step**: plain HTML, CSS and JavaScript

---

## 🖼️ Screenshots

| Main menu | Order result |
| --- | --- |
| ![Main menu](docs/screenshots/menu.png) | ![Result screen with star rating and points breakdown](docs/screenshots/result.png) |

| Free Play | On a phone |
| --- | --- |
| ![Free play with a fully decorated tree](docs/screenshots/free-play.png) | ![Mobile layout](docs/screenshots/mobile.png) |

---

## 💻 Run it on your computer

**Option 1: just open it**

1. Click the green **Code** button on GitHub, then **Download ZIP**, and unzip it.
2. Double-click `index.html`.

**Option 2: with Git and a local web server** (only needed if you want to change the code)

```bash
git clone https://github.com/me-sunshine/deck-the-tree.git
```

```bash
cd deck-the-tree
```

```bash
npx serve .
```

Then open the address it prints (usually http://localhost:3000). Any static web server works, for example `python3 -m http.server 8000`.

---

## 🌍 Put it online with GitHub Pages

Free hosting, so anyone can play from a link:

1. On GitHub, open the repository and go to **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Pick the **`main`** branch and the **`/ (root)`** folder, then press **Save**.
4. After a minute or two, the game is live at `https://me-sunshine.github.io/deck-the-tree/`.

---

## 🗂️ Project structure

```
deck-the-tree/
├── index.html              # The page: header, palette, tree (SVG), order panel
├── css/
│   └── style.css           # All styling, animations and the responsive layout
├── js/
│   ├── decorations.js      # Decoration catalogue and SVG artwork
│   ├── orders.js           # Game rules: order generator, solver, scoring (no DOM)
│   ├── music.js            # The 3 carols written out as notes and chords
│   ├── audio.js            # Music player and sound effects (Web Audio API)
│   └── game.js             # UI: drag & drop, timer, menus, game flow
├── tests/
│   ├── orders.test.js      # Unit tests for the rules (Node's built-in test runner)
│   └── music.test.js       # Unit tests for the song data
├── docs/
│   ├── GAME_DESIGN.md      # Design document: scoring, difficulty, generator
│   ├── CUSTOMIZING.md      # How to add decorations, customers and rules
│   └── screenshots/        # Images used in this README
├── .github/workflows/
│   └── tests.yml           # Runs the tests automatically on every push
├── package.json            # Only used for `npm test` / `npm start`; no dependencies
├── LICENSE
└── README.md
```

---

## 🧠 How the code works

The scripts are loaded in order by `index.html`. Each one adds a single global object:

| File | Global | Job |
| --- | --- | --- |
| `decorations.js` | `DeckDecorations` | The list of decorations (id, name, category, colour, zone) and a `render(id)` function that returns its SVG drawing. |
| `orders.js` | `DeckOrders` | **Pure game rules.** `generateOrder(day, rng)` builds a customer order, `evaluate(req, items)` checks one request, `solve(reqs)` proves an order can be completed, and `scoreOrder(...)` works out the points. It never touches the page, so it can be unit-tested in Node. |
| `music.js` | `DeckMusic` | The three carols as note lists (`"E4:1 G4:1 …"`) and chord lists, plus `compile(song)`, which turns a song into timed melody, bass, chord and sleigh-bell events. |
| `audio.js` | `DeckAudio` | Plays the sound effects, and runs the music player: a scheduler that queues notes a fraction of a second ahead so the music stays in time. It also handles the volume settings and the mute button. |
| `game.js` | `DeckGame` | Draws the palette and tree, handles pointer drag & drop, keeps the list of placed decorations, runs the timer, and shows the menus and result screens. |

**Placement:** the tree is three triangles in a 400 × 520 SVG coordinate space. A drop counts if the point is inside a triangle and at least 23 units from the nearest decoration. Toppers snap to the top, and presents snap to the snow line under the tree.

**Order generation:** the generator picks random requests suited to the day (for example "at least N red baubles", an angel on top, or "NO silver"). It then runs a small greedy **solver** that tries to build a tree meeting every request. If the solver can't, the order is thrown away and a new one is made. This guarantees every order you see can be completed.

More detail is in [`docs/GAME_DESIGN.md`](docs/GAME_DESIGN.md).

---

## 🧪 Running the tests

The game rules have unit tests that use Node.js's built-in test runner, so there's nothing to install. You need [Node.js](https://nodejs.org/) 18 or newer:

```bash
npm test
```

The tests check, among other things, that:

- every decoration has artwork, a colour and a valid zone
- "at least", "exactly", colour, variety and "NO …" requests are evaluated correctly
- **2,100 randomly generated orders** (300 seeds × 7 difficulty levels) can all be completed
- scoring, speed bonus, streak multiplier, penalties and star ratings add up correctly
- every song's notes are valid, each bar adds up to the time signature, and the melody and chords stay in step

The tests also run automatically on GitHub (via **Actions**) every time code is pushed.

---

## 🛠️ Customising the game

You can change a lot by editing a few lines. For example:

- **Point values, orders per day, lives:** the `POINTS`, `ORDERS_PER_DAY` and `MAX_STRIKES` constants at the top of `js/orders.js`
- **Difficulty curve:** `difficulty(day)` in `js/orders.js`
- **New customers:** add to the `CUSTOMERS` list in `js/orders.js`
- **New decorations:** add an entry to `DECORATIONS` and an artwork function in `js/decorations.js`
- **New music:** add a song to `SONGS` in `js/music.js` (notes, chords and tempo)

There are step-by-step instructions in [`docs/CUSTOMIZING.md`](docs/CUSTOMIZING.md).

---

## 🌐 Browser support

It works in current versions of Chrome, Edge, Firefox and Safari, on desktop and on mobile (iOS and Android). It needs no plugins, extensions, Flash or downloads. Music and sound start after your first click or tap, as browsers require.

---

## 🗺️ Roadmap and ideas

- [ ] More decorations (string lights you can place, tinsel, ornaments with patterns)
- [ ] "Combo" bonuses for colour patterns, such as three of the same colour in a row
- [ ] A "harmony" style score for balanced, evenly spread trees
- [ ] Special VIP customers with big rewards
- [ ] Unlockable decorations as your score grows
- [ ] An online leaderboard

---

## 📜 Credits and licence

Made with plain HTML, CSS and JavaScript. All artwork is drawn in code and all music and sounds are made in code, with no third-party assets.

The background music uses three public-domain melodies: *Jingle Bells* (James Lord Pierpont, 1857), *Deck the Halls* (traditional Welsh) and *We Wish You a Merry Christmas* (traditional English). The arrangements are original to this project.

Released under the [MIT License](LICENSE): you're free to play, share, change and build on it.

Merry Christmas and happy decorating! 🎅🎄🎁
