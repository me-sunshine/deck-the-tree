/*
 * audio.js
 * ----------------------------------------------------------------------------
 * Tiny sound-effects engine built on the Web Audio API. All sounds are
 * synthesised on the fly, so the game needs no audio files.
 * Exposed as `window.DeckAudio`.
 */
(function (root) {
  'use strict';
  const STORAGE_KEY = 'deckTheTree.sound';
  let ctx = null;
  let enabled = true;
  try {
    enabled = localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch (e) { /* storage unavailable (private mode): keep default */ }

  function context() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  /** Play one note. */
  function tone(freq, duration, opts) {
    const o = Object.assign({ type: 'sine', volume: 0.12, delay: 0, slideTo: null }, opts);
    const ac = context();
    if (!ac) return;
    const start = ac.currentTime + o.delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = o.type;
    osc.frequency.setValueAtTime(freq, start);
    if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(o.volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(ac.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  const notes = (list, step, opts) => list.forEach((f, i) => tone(f, step * 1.6, Object.assign({ delay: i * step }, opts)));

  root.DeckAudio = {
    place: () => { tone(880, 0.07, { type: 'triangle' }); tone(1320, 0.09, { type: 'triangle', delay: 0.04, volume: 0.08 }); },
    remove: () => tone(420, 0.14, { type: 'sine', slideTo: 160 }),
    error: () => tone(170, 0.16, { type: 'square', volume: 0.05 }),
    tick: () => tone(1500, 0.035, { type: 'square', volume: 0.03 }),
    success: () => notes([523, 659, 784, 1047], 0.09, { type: 'triangle' }),
    okay: () => notes([523, 659], 0.12, { type: 'triangle' }),
    fail: () => notes([392, 330, 262], 0.15, { type: 'sawtooth', volume: 0.05 }),
    // "Jingle"-style fanfare for finishing a day (original melody).
    fanfare: () => notes([659, 659, 784, 659, 523, 587, 659, 880], 0.12, { type: 'triangle', volume: 0.1 }),
    isEnabled: () => enabled,
    setEnabled(on) {
      enabled = !!on;
      try { localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off'); } catch (e) { /* ignore */ }
    },
  };
})(window);
