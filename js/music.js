/*
 * music.js
 * ----------------------------------------------------------------------------
 * Background-music data: three traditional Christmas carols whose melodies are
 * in the PUBLIC DOMAIN, written out note by note. audio.js plays them with the
 * Web Audio API, so the game ships no audio files and needs no music licence.
 * The arrangements (harmony, bass, instruments) are part of this project and
 * share its MIT licence.
 *
 *   Jingle Bells                 James Lord Pierpont, 1857 (public domain)
 *   Deck the Halls               traditional Welsh melody (public domain)
 *   We Wish You a Merry Christmas traditional English carol (public domain)
 *
 * Works in the browser (window.DeckMusic) and in Node.js (for the unit tests).
 *
 * Song format
 *   melody  "NOTE:BEATS ..." where NOTE is like C4, F#4, Bb3, or R for a rest
 *   chords  "CHORD:BEATS ..." using names from CHORDS below
 *   The melody and the chords must add up to the same number of beats.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DeckMusic = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SONGS = [
    {
      id: 'jingle-bells',
      title: 'Jingle Bells',
      credit: 'James Lord Pierpont, 1857 · public domain',
      bpm: 168,
      beatsPerBar: 4,
      instrument: 'sleigh', // bright lead + sleigh bells
      melody:
        'E4:1 E4:1 E4:2 | E4:1 E4:1 E4:2 | E4:1 G4:1 C4:1.5 D4:0.5 | E4:4 | ' +
        'F4:1 F4:1 F4:1.5 F4:0.5 | F4:1 E4:1 E4:1 E4:0.5 E4:0.5 | E4:1 D4:1 D4:1 E4:1 | D4:2 G4:2 | ' +
        'E4:1 E4:1 E4:2 | E4:1 E4:1 E4:2 | E4:1 G4:1 C4:1.5 D4:0.5 | E4:4 | ' +
        'F4:1 F4:1 F4:1.5 F4:0.5 | F4:1 E4:1 E4:1 E4:0.5 E4:0.5 | G4:1 G4:1 F4:1 D4:1 | C4:4',
      chords: 'C:4 C:4 C:4 C:4 F:4 C:4 D7:4 G7:4 C:4 C:4 C:4 C:4 F:4 C:4 G7:4 C:4',
    },
    {
      id: 'deck-the-halls',
      title: 'Deck the Halls',
      credit: 'Traditional Welsh melody · public domain',
      bpm: 116,
      beatsPerBar: 4,
      instrument: 'musicbox', // twinkly music box
      melody:
        'G4:1.5 F4:0.5 E4:1 D4:1 | C4:1 D4:1 E4:1 C4:1 | D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5 | C4:1 B3:1 C4:2 | ' +
        'G4:1.5 F4:0.5 E4:1 D4:1 | C4:1 D4:1 E4:1 C4:1 | D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5 | C4:1 B3:1 C4:2 | ' +
        'D4:1.5 E4:0.5 F4:1 D4:1 | E4:1.5 F4:0.5 G4:1 D4:1 | E4:0.5 F#4:0.5 G4:1 A4:0.5 B4:0.5 C5:1 | B4:1 A4:1 G4:2 | ' +
        'G4:1.5 F4:0.5 E4:1 D4:1 | C4:1 D4:1 E4:1 C4:1 | A4:0.5 A4:0.5 A4:0.5 A4:0.5 G4:1.5 F4:0.5 | E4:1 D4:1 C4:2',
      chords:
        'C:4 C:4 G7:2 C:2 G7:2 C:2 ' +
        'C:4 C:4 G7:2 C:2 G7:2 C:2 ' +
        'G7:4 C:2 G:2 D7:4 G:4 ' +
        'C:4 C:4 F:2 G7:2 G7:2 C:2',
    },
    {
      id: 'we-wish',
      title: 'We Wish You a Merry Christmas',
      credit: 'Traditional English carol · public domain',
      bpm: 152,
      beatsPerBar: 3,
      instrument: 'warm', // soft, warm lead with gentle vibrato
      melody:
        'D4:1 | G4:1 G4:0.5 A4:0.5 G4:0.5 F#4:0.5 | E4:1 E4:1 E4:1 | ' +
        'A4:1 A4:0.5 B4:0.5 A4:0.5 G4:0.5 | F#4:1 D4:1 D4:1 | ' +
        'B4:1 B4:0.5 C5:0.5 B4:0.5 A4:0.5 | G4:1 E4:1 D4:0.5 D4:0.5 | E4:1 A4:1 F#4:1 | G4:2',
      chords: 'D7:1 G:3 C:3 A7:3 D:3 B7:3 Em:3 C:1 D7:2 G:2',
    },
  ];

  /** Chord name → note names (played in octave 3 as a soft pad). */
  const CHORDS = {
    C: ['C', 'E', 'G'],
    D: ['D', 'F#', 'A'],
    D7: ['D', 'F#', 'A', 'C'],
    Em: ['E', 'G', 'B'],
    F: ['F', 'A', 'C'],
    G: ['G', 'B', 'D'],
    G7: ['G', 'B', 'D', 'F'],
    A7: ['A', 'C#', 'E', 'G'],
    Am: ['A', 'C', 'E'],
    B7: ['B', 'D#', 'F#', 'A'],
  };

  const SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  /** "F#4" → MIDI note number (A4 = 69). */
  function midi(note) {
    const m = /^([A-G])([#b]?)(-?\d)$/.exec(note);
    if (!m) throw new Error('Bad note: ' + note);
    const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
    return 12 * (Number(m[3]) + 1) + SEMITONES[m[1]] + acc;
  }

  /** MIDI note number → frequency in Hz. */
  const freq = (n) => 440 * 2 ** ((n - 69) / 12);

  /** Parse "A:1 B:2" (bar lines "|" are ignored) into [{ value, beats }]. */
  function parse(text) {
    return text
      .split(/\s+/)
      .filter((t) => t && t !== '|')
      .map((t) => {
        const [value, beats] = t.split(':');
        const b = Number(beats);
        if (!value || !(b > 0)) throw new Error('Bad token: ' + t);
        return { value, beats: b };
      });
  }

  /**
   * Turn a song into a flat, time-sorted list of events (times in beats):
   *   { time, kind: 'melody' | 'bass' | 'pad' | 'bell', midi, beats }
   */
  function compile(song) {
    const events = [];
    let t = 0;
    for (const n of parse(song.melody)) {
      if (n.value !== 'R') events.push({ time: t, kind: 'melody', midi: midi(n.value), beats: n.beats });
      t += n.beats;
    }
    const melodyBeats = t;

    t = 0;
    for (const c of parse(song.chords)) {
      const tones = CHORDS[c.value];
      if (!tones) throw new Error('Unknown chord: ' + c.value);
      const root = midi(tones[0] + '2');
      const fifth = root + 7;
      // Bass: root on the chord's first beat, fifth halfway through long chords.
      events.push({ time: t, kind: 'bass', midi: root, beats: Math.min(c.beats, 2) });
      if (c.beats >= 3) events.push({ time: t + (song.beatsPerBar === 3 ? 2 : c.beats / 2), kind: 'bass', midi: fifth, beats: 1 });
      // Pad: the whole chord, quietly, around middle C.
      tones.forEach((name) => {
        let n = midi(name + '3');
        if (n < midi('E3')) n += 12;
        events.push({ time: t, kind: 'pad', midi: n, beats: c.beats });
      });
      t += c.beats;
    }
    if (Math.abs(t - melodyBeats) > 1e-9) {
      throw new Error(`${song.title}: melody is ${melodyBeats} beats but chords are ${t}`);
    }

    // Sleigh bells on every beat (with a lighter off-beat) for Jingle Bells.
    if (song.instrument === 'sleigh') {
      for (let b = 0; b < melodyBeats; b += 0.5) events.push({ time: b, kind: 'bell', midi: 0, beats: b % 1 ? 0.3 : 0.6 });
    }

    events.sort((a, b) => a.time - b.time);
    return { song, events, lengthBeats: melodyBeats, secondsPerBeat: 60 / song.bpm };
  }

  const get = (id) => SONGS.find((s) => s.id === id) || null;

  return { SONGS, CHORDS, midi, freq, parse, compile, get };
});
