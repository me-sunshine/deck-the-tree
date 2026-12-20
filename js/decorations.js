/*
 * decorations.js
 * ----------------------------------------------------------------------------
 * The catalogue of every decoration in the game, plus the SVG artwork used to
 * draw each one. This file has no dependencies and works both in the browser
 * (exposed as `window.DeckDecorations`) and in Node.js (via `require`) so the
 * game rules can be unit-tested.
 *
 * Every decoration has:
 *   id        unique key, e.g. "bauble-red"
 *   name      label shown in the palette
 *   category  what kind of thing it is (bauble, bell, present, ...)
 *   color     its main colour (used by "NO blue!" style rules)
 *   zone      where it may be placed: "tree", "top" (topper) or "under" (presents)
 *   group     palette section heading
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DeckDecorations = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** Hex values for every colour name used in the game. */
  const COLORS = {
    red: '#d62828',
    gold: '#f2b705',
    blue: '#2b6cd8',
    silver: '#c3cbd6',
    green: '#2a9d55',
    purple: '#8e44ad',
    brown: '#a0632f',
    white: '#f5f7fa',
  };

  /** Singular / plural names used when writing customer orders. */
  const CATEGORIES = {
    bauble: { singular: 'bauble', plural: 'baubles' },
    candycane: { singular: 'candy cane', plural: 'candy canes' },
    bell: { singular: 'bell', plural: 'bells' },
    gingerbread: { singular: 'gingerbread person', plural: 'gingerbread people' },
    snowflake: { singular: 'snowflake', plural: 'snowflakes' },
    bow: { singular: 'bow', plural: 'bows' },
    pinecone: { singular: 'pinecone', plural: 'pinecones' },
    topper: { singular: 'tree topper', plural: 'tree toppers' },
    present: { singular: 'present', plural: 'presents' },
  };

  const DECORATIONS = [
    // --- Baubles ------------------------------------------------------------
    { id: 'bauble-red', name: 'Red bauble', category: 'bauble', color: 'red', zone: 'tree', group: 'Baubles' },
    { id: 'bauble-gold', name: 'Gold bauble', category: 'bauble', color: 'gold', zone: 'tree', group: 'Baubles' },
    { id: 'bauble-blue', name: 'Blue bauble', category: 'bauble', color: 'blue', zone: 'tree', group: 'Baubles' },
    { id: 'bauble-silver', name: 'Silver bauble', category: 'bauble', color: 'silver', zone: 'tree', group: 'Baubles' },
    { id: 'bauble-green', name: 'Green bauble', category: 'bauble', color: 'green', zone: 'tree', group: 'Baubles' },
    { id: 'bauble-purple', name: 'Purple bauble', category: 'bauble', color: 'purple', zone: 'tree', group: 'Baubles' },
    // --- Ornaments ----------------------------------------------------------
    { id: 'candycane', name: 'Candy cane', category: 'candycane', color: 'red', zone: 'tree', group: 'Ornaments' },
    { id: 'bell', name: 'Bell', category: 'bell', color: 'gold', zone: 'tree', group: 'Ornaments' },
    { id: 'gingerbread', name: 'Gingerbread', category: 'gingerbread', color: 'brown', zone: 'tree', group: 'Ornaments' },
    { id: 'snowflake', name: 'Snowflake', category: 'snowflake', color: 'white', zone: 'tree', group: 'Ornaments' },
    { id: 'bow', name: 'Bow', category: 'bow', color: 'red', zone: 'tree', group: 'Ornaments' },
    { id: 'pinecone', name: 'Pinecone', category: 'pinecone', color: 'brown', zone: 'tree', group: 'Ornaments' },
    // --- Toppers (only one fits on top) --------------------------------------
    { id: 'star', name: 'Gold star', category: 'topper', color: 'gold', zone: 'top', group: 'Tree toppers' },
    { id: 'angel', name: 'Angel', category: 'topper', color: 'white', zone: 'top', group: 'Tree toppers' },
    // --- Presents (go under the tree) ---------------------------------------
    { id: 'present-red', name: 'Red present', category: 'present', color: 'red', zone: 'under', group: 'Presents' },
    { id: 'present-blue', name: 'Blue present', category: 'present', color: 'blue', zone: 'under', group: 'Presents' },
    { id: 'present-green', name: 'Green present', category: 'present', color: 'green', zone: 'under', group: 'Presents' },
    { id: 'present-gold', name: 'Gold present', category: 'present', color: 'gold', zone: 'under', group: 'Presents' },
  ];

  const BY_ID = Object.fromEntries(DECORATIONS.map((d) => [d.id, d]));

  /** Look up a decoration by id (throws on unknown ids to catch typos early). */
  function get(id) {
    const d = BY_ID[id];
    if (!d) throw new Error('Unknown decoration: ' + id);
    return d;
  }

  /** Darken a hex colour by `amount` (0..1) for outlines and shading. */
  function shade(hex, amount) {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.round(v * (1 - amount)));
    const r = f((n >> 16) & 255), g = f((n >> 8) & 255), b = f(n & 255);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }

  // ---------------------------------------------------------------------------
  // Artwork. Each function returns SVG markup centred on (0, 0).
  // ---------------------------------------------------------------------------
  function bauble(color) {
    const c = COLORS[color], dark = shade(c, 0.35);
    return (
      `<line x1="0" y1="-24" x2="0" y2="-15" stroke="#e9e2c9" stroke-width="1"/>` +
      `<rect x="-4" y="-17" width="8" height="5" rx="1" fill="#d4af37" stroke="#8a6d1d" stroke-width="0.8"/>` +
      `<circle r="12.5" fill="${c}" stroke="${dark}" stroke-width="1.2"/>` +
      `<path d="M-12,2 Q0,8 12,2" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="1.5"/>` +
      `<ellipse cx="-4.5" cy="-4.5" rx="3.8" ry="2.3" fill="#fff" fill-opacity="0.6" transform="rotate(-35 -4.5 -4.5)"/>`
    );
  }

  function candycane() {
    const d = 'M4,16 L4,-5 A6.5,6.5 0 0 0 -9,-5';
    return (
      `<path d="${d}" fill="none" stroke="#9e1b1b" stroke-width="7" stroke-linecap="round"/>` +
      `<path d="${d}" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>` +
      `<path d="${d}" fill="none" stroke="${COLORS.red}" stroke-width="5" stroke-dasharray="3 3.2"/>`
    );
  }

  function bell() {
    const c = COLORS.gold, dark = shade(c, 0.4);
    return (
      `<circle cy="-15" r="2.6" fill="none" stroke="${dark}" stroke-width="1.5"/>` +
      `<circle cy="11" r="3.2" fill="${dark}"/>` +
      `<path d="M-11,8 Q-11,-13 0,-13 Q11,-13 11,8 Z" fill="${c}" stroke="${dark}" stroke-width="1.2"/>` +
      `<rect x="-13.5" y="6.5" width="27" height="3.5" rx="1.7" fill="${shade(c, 0.15)}" stroke="${dark}" stroke-width="1"/>` +
      `<path d="M-6,-7 Q-7.5,0 -7.5,4" fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="1.8" stroke-linecap="round"/>` +
      `<path d="M-3,-14 L-6,-19 M3,-14 L6,-19" stroke="${COLORS.red}" stroke-width="2.5" stroke-linecap="round"/>`
    );
  }

  function gingerbread() {
    return (
      `<g fill="#b5743a" stroke="#6e4019" stroke-width="1">` +
      `<circle cy="-9" r="6.2"/>` +
      `<path d="M-5,-4 L-13.5,-0.5 L-12.5,4 L-5,2 L-7.5,13.5 L-3,14.5 L0,6.5 L3,14.5 L7.5,13.5 L5,2 L12.5,4 L13.5,-0.5 L5,-4 Z"/>` +
      `</g>` +
      `<g fill="#fff"><circle cx="-2.2" cy="-10" r="1.1"/><circle cx="2.2" cy="-10" r="1.1"/>` +
      `<circle cy="0" r="1.2"/><circle cy="4" r="1.2"/></g>` +
      `<path d="M-2.5,-6.8 Q0,-4.8 2.5,-6.8" fill="none" stroke="#fff" stroke-width="0.9" stroke-linecap="round"/>` +
      `<path d="M-12,0.5 L-9.5,2.5 M12,0.5 L9.5,2.5" stroke="#fff" stroke-width="0.9"/>` +
      `<rect x="-2" y="-4.5" width="4" height="2" rx="0.8" fill="${COLORS.red}"/>`
    );
  }

  function snowflake() {
    const arm = (stroke, width) =>
      [0, 60, 120]
        .map(
          (a) =>
            `<g transform="rotate(${a})"><line x1="0" y1="-14" x2="0" y2="14"/>` +
            `<path d="M-4.5,-10 L0,-5.5 L4.5,-10 M-4.5,10 L0,5.5 L4.5,10" fill="none"/></g>`
        )
        .join('')
        .replace(/^/, `<g stroke="${stroke}" stroke-width="${width}" stroke-linecap="round">`) + '</g>';
    return arm('#6b9ccf', 4) + arm('#f2f9ff', 2.2) + `<circle r="2.4" fill="#f2f9ff" stroke="#6b9ccf" stroke-width="0.8"/>`;
  }

  function bow() {
    const c = COLORS.red, dark = shade(c, 0.35);
    return (
      `<g fill="${c}" stroke="${dark}" stroke-width="1.1" stroke-linejoin="round">` +
      `<path d="M-2,3 L-8,16 L-4,14 L1,4 Z"/><path d="M2,3 L8,16 L4,14 L-1,4 Z"/>` +
      `<path d="M0,0 Q-8,-12 -14,-7 Q-16,0 -14,6 Q-8,9 0,0 Z"/>` +
      `<path d="M0,0 Q8,-12 14,-7 Q16,0 14,6 Q8,9 0,0 Z"/>` +
      `<circle r="3.8"/></g>` +
      `<path d="M-10,-4 Q-7,-6 -4,-2" fill="none" stroke="#fff" stroke-opacity="0.45" stroke-width="1.3"/>`
    );
  }

  function pinecone() {
    const lines = [-7, -3, 1, 5, 9]
      .map((y) => `<path d="M-7,${y} Q0,${y + 4} 7,${y}" fill="none" stroke="#5e3b18" stroke-width="1"/>`)
      .join('');
    return (
      `<ellipse cy="3" rx="8.5" ry="12" fill="#8b5a2b" stroke="#5e3b18" stroke-width="1.2"/>` +
      lines +
      `<path d="M0,-9 Q-9,-16 -14,-10 Q-8,-8 0,-9 Z" fill="#2a8a4a" stroke="#175c30" stroke-width="0.8"/>` +
      `<path d="M0,-9 Q9,-16 14,-10 Q8,-8 0,-9 Z" fill="#2a8a4a" stroke="#175c30" stroke-width="0.8"/>` +
      `<circle cx="-2" cy="-11" r="2.4" fill="${COLORS.red}"/><circle cx="2.2" cy="-11.5" r="2.4" fill="${COLORS.red}"/>`
    );
  }

  function starPoints(outer, inner) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (Math.PI / 5) * i - Math.PI / 2;
      pts.push((r * Math.cos(a)).toFixed(2) + ',' + (r * Math.sin(a)).toFixed(2));
    }
    return pts.join(' ');
  }

  function star() {
    return (
      `<polygon points="${starPoints(27, 11.5)}" fill="${COLORS.gold}" stroke="#a87700" stroke-width="1.6" stroke-linejoin="round"/>` +
      `<polygon points="${starPoints(15, 6.5)}" fill="#ffe27a"/>` +
      `<circle cx="-4" cy="-5" r="2.2" fill="#fff" fill-opacity="0.8"/>`
    );
  }

  function angel() {
    return (
      `<g fill="#eaf2ff" stroke="#9fb4d8" stroke-width="1">` +
      `<path d="M-3,-2 Q-26,-18 -22,8 Q-13,3 -3,6 Z"/><path d="M3,-2 Q26,-18 22,8 Q13,3 3,6 Z"/></g>` +
      `<path d="M0,-6 L-13,22 L13,22 Z" fill="#ffffff" stroke="#9fb4d8" stroke-width="1.2" stroke-linejoin="round"/>` +
      `<path d="M-9,14 L9,14" stroke="${COLORS.gold}" stroke-width="2"/>` +
      `<circle cy="-11" r="6.3" fill="#f6d2b0" stroke="#c99a74" stroke-width="0.9"/>` +
      `<path d="M-6.3,-12 Q0,-20 6.3,-12" fill="#f2c14e" stroke="#c99a2e" stroke-width="0.8"/>` +
      `<ellipse cy="-21" rx="7.5" ry="2.6" fill="none" stroke="${COLORS.gold}" stroke-width="2.2"/>`
    );
  }

  function present(color) {
    const c = COLORS[color], dark = shade(c, 0.35);
    const ribbon = color === 'gold' ? COLORS.red : COLORS.gold;
    return (
      `<rect x="-17" y="-12" width="34" height="28" rx="2" fill="${c}" stroke="${dark}" stroke-width="1.2"/>` +
      `<rect x="-19" y="-17" width="38" height="7.5" rx="1.5" fill="${shade(c, 0.08)}" stroke="${dark}" stroke-width="1.2"/>` +
      `<rect x="-3" y="-17" width="6" height="33" fill="${ribbon}"/>` +
      `<ellipse cx="-6.5" cy="-21" rx="6.5" ry="4" fill="none" stroke="${ribbon}" stroke-width="2.6"/>` +
      `<ellipse cx="6.5" cy="-21" rx="6.5" ry="4" fill="none" stroke="${ribbon}" stroke-width="2.6"/>` +
      `<circle cy="-18" r="2.6" fill="${ribbon}"/>`
    );
  }

  /** Return the SVG markup (centred on 0,0) for a decoration id. */
  function render(id) {
    const d = get(id);
    switch (d.category) {
      case 'bauble': return bauble(d.color);
      case 'candycane': return candycane();
      case 'bell': return bell();
      case 'gingerbread': return gingerbread();
      case 'snowflake': return snowflake();
      case 'bow': return bow();
      case 'pinecone': return pinecone();
      case 'topper': return d.id === 'star' ? star() : angel();
      case 'present': return present(d.color);
      default: throw new Error('No artwork for ' + id);
    }
  }

  return { COLORS, CATEGORIES, DECORATIONS, get, render, shade };
});
