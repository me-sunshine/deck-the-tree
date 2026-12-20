// Unit tests for the background-music data. Run with:  npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../js/music.js');

test('there are exactly three songs with unique ids, titles and credits', () => {
  assert.equal(M.SONGS.length, 3);
  assert.equal(new Set(M.SONGS.map((s) => s.id)).size, 3);
  for (const s of M.SONGS) {
    assert.ok(s.title && s.credit.includes('public domain'), `${s.id} has a title and public-domain credit`);
    assert.ok(s.bpm >= 60 && s.bpm <= 200, `${s.id} tempo`);
    assert.ok(['sleigh', 'musicbox', 'warm'].includes(s.instrument), `${s.id} instrument`);
  }
});

test('note names convert to the right pitches', () => {
  assert.equal(M.midi('A4'), 69);
  assert.equal(M.midi('C4'), 60);
  assert.equal(M.midi('F#4'), 66);
  assert.equal(M.midi('Bb3'), 58);
  assert.ok(Math.abs(M.freq(69) - 440) < 1e-9);
  assert.ok(Math.abs(M.freq(60) - 261.63) < 0.01);
  assert.throws(() => M.midi('H2'));
});

test('every song compiles: melody and chords have the same length', () => {
  for (const s of M.SONGS) {
    const c = M.compile(s);
    assert.ok(c.events.length > 50, `${s.id} has events`);
    assert.equal(c.lengthBeats % s.beatsPerBar, 0, `${s.id} is a whole number of bars`);
    for (let i = 1; i < c.events.length; i++) assert.ok(c.events[i].time >= c.events[i - 1].time, 'events are sorted');
  }
});

test('every bar of every melody adds up to the time signature', () => {
  for (const s of M.SONGS) {
    const bars = s.melody.split('|').map((bar) => M.parse(bar).reduce((sum, n) => sum + n.beats, 0));
    // Allow a pickup (anacrusis) at the start and a matching short last bar.
    const inner = bars.slice(1, -1);
    for (const [i, b] of inner.entries()) assert.equal(b, s.beatsPerBar, `${s.title} bar ${i + 2}`);
    assert.equal((bars[0] + bars[bars.length - 1]) % s.beatsPerBar, 0, `${s.title} pickup + last bar`);
  }
});

test('melodies stay in a pleasant range and only use known chords', () => {
  for (const s of M.SONGS) {
    for (const n of M.parse(s.melody)) {
      if (n.value === 'R') continue;
      const m = M.midi(n.value);
      assert.ok(m >= M.midi('A3') && m <= M.midi('E5'), `${s.title}: ${n.value} in range`);
    }
    for (const c of M.parse(s.chords)) assert.ok(M.CHORDS[c.value], `${s.title}: chord ${c.value}`);
  }
});

test('a mismatched song is rejected', () => {
  assert.throws(() => M.compile({ title: 'Broken', bpm: 100, beatsPerBar: 4, instrument: 'warm', melody: 'C4:4', chords: 'C:8' }), /beats/);
});
