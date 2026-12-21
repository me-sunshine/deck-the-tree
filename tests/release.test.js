// Checks that keep releases safe. Run with:  npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

test('every local script and stylesheet has a ?v= tag matching package.json', () => {
  // Browsers (and GitHub Pages) cache files for a while. A version tag that
  // changes with each release makes them fetch fresh copies together, so an
  // old cached file can never be mixed with new ones.
  const refs = [...html.matchAll(/(?:src|href)="((?:js|css)\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 6, 'found the game files');
  for (const ref of refs) {
    const m = /\?v=([^"&]+)$/.exec(ref);
    assert.ok(m, `${ref} has a ?v= tag`);
    assert.equal(m[1], pkg.version, `${ref} version matches package.json (${pkg.version})`);
    assert.ok(fs.existsSync(path.join(root, ref.split('?')[0])), `${ref} exists`);
  }
});

test('scripts load in dependency order', () => {
  const order = [...html.matchAll(/<script src="js\/(\w+)\.js/g)].map((m) => m[1]);
  assert.deepEqual(order, ['decorations', 'orders', 'music', 'audio', 'game']);
});
