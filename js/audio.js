/*
 * audio.js
 * ----------------------------------------------------------------------------
 * Sound effects and background music, all synthesised with the Web Audio API,
 * so the game needs no audio files. Exposed as `window.DeckAudio`.
 *
 *   sound effects ─► sfxGain ───┐
 *                               ├─► masterGain (mute button) ─► speakers
 *   music (song) ─► songGain ─► musicGain ┘
 *
 * Settings (mute, music choice, both volumes) are remembered in localStorage.
 * Browsers only allow sound after the player clicks or taps something, so
 * the music starts on the first interaction.
 */
(function (root) {
  'use strict';
  const M = root.DeckMusic;
  const KEYS = {
    sound: 'deckTheTree.sound', // 'on' | 'off'  (the 🔊 mute button)
    music: 'deckTheTree.music', // song id or 'off'
    musicVolume: 'deckTheTree.musicVolume', // 0..100
    sfxVolume: 'deckTheTree.sfxVolume', // 0..100
  };
  const DEFAULTS = { music: 'jingle-bells', musicVolume: 40, sfxVolume: 70 };

  function load(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v === null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, String(value)); } catch (e) { /* storage unavailable */ }
  }
  const clampVolume = (v, d) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : d;
  };

  const settings = {
    enabled: load(KEYS.sound, 'on') !== 'off',
    music: load(KEYS.music, DEFAULTS.music),
    musicVolume: clampVolume(load(KEYS.musicVolume, DEFAULTS.musicVolume), DEFAULTS.musicVolume),
    sfxVolume: clampVolume(load(KEYS.sfxVolume, DEFAULTS.sfxVolume), DEFAULTS.sfxVolume),
  };
  if (settings.music !== 'off' && !(M && M.get(settings.music))) settings.music = DEFAULTS.music;

  let ctx = null, master = null, sfxGain = null, musicGain = null, noise = null;
  let unlocked = false;

  // Volume sliders feel more natural on a squared curve.
  const level = (percent) => (percent / 100) ** 2;

  function context() {
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      sfxGain = ctx.createGain();
      musicGain = ctx.createGain();
      sfxGain.connect(master);
      musicGain.connect(master);
      master.connect(ctx.destination);
      applyVolumes();
    }
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
    return ctx;
  }

  function applyVolumes() {
    if (!ctx) return;
    const now = ctx.currentTime;
    master.gain.setTargetAtTime(settings.enabled ? 1 : 0, now, 0.02);
    sfxGain.gain.setTargetAtTime(level(settings.sfxVolume), now, 0.02);
    musicGain.gain.setTargetAtTime(level(settings.musicVolume) * 0.9, now, 0.05);
  }

  // ---------------------------------------------------------------------------
  // Sound effects
  // ---------------------------------------------------------------------------
  /** Play one note through the effects channel. */
  function tone(freq, duration, opts) {
    const o = Object.assign({ type: 'sine', volume: 0.2, delay: 0, slideTo: null }, opts);
    if (!settings.enabled || settings.sfxVolume === 0) return;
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
    osc.connect(gain).connect(sfxGain);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  const notes = (list, step, opts) => list.forEach((f, i) => tone(f, step * 1.6, Object.assign({ delay: i * step }, opts)));

  // ---------------------------------------------------------------------------
  // Music
  // ---------------------------------------------------------------------------
  const player = { compiled: null, songGain: null, index: 0, loopStart: 0, timer: null };

  function noiseBuffer(ac) {
    if (!noise) {
      noise = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    return noise;
  }

  /** Schedule one music event at audio time `t`. */
  function playEvent(ev, t, out, compiled) {
    const ac = ctx;
    const spb = compiled.secondsPerBeat;
    const dur = ev.beats * spb;
    const instrument = compiled.song.instrument;

    if (ev.kind === 'bell') {
      // Sleigh bells: a short burst of high, filtered noise.
      const src = ac.createBufferSource();
      src.buffer = noiseBuffer(ac);
      const hp = ac.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 7000;
      const g = ac.createGain();
      const peak = ev.beats > 0.5 ? 0.05 : 0.025;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      src.connect(hp).connect(g).connect(out);
      src.start(t, Math.random() * 0.3, 0.15);
      return;
    }

    const f = M.freq(ev.midi);
    const voice = (type, freq, peak, attack, length, detune) => {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (detune) osc.detune.setValueAtTime(detune, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + length);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + length + 0.05);
      return osc;
    };

    if (ev.kind === 'bass') {
      voice('triangle', f, 0.16, 0.01, Math.min(dur, 0.9));
    } else if (ev.kind === 'pad') {
      voice('sine', f, 0.025, 0.08, dur * 0.95);
    } else if (instrument === 'musicbox') {
      voice('sine', f * 2, 0.16, 0.003, 1.4);
      voice('sine', f * 8, 0.03, 0.002, 0.25);
    } else if (instrument === 'sleigh') {
      voice('square', f * 2, 0.045, 0.01, Math.max(0.15, dur * 0.85));
      voice('triangle', f * 2, 0.09, 0.01, Math.max(0.15, dur * 0.9));
    } else {
      // warm: triangle with a gentle vibrato
      const osc = voice('triangle', f * 2, 0.13, 0.04, Math.max(0.2, dur * 0.95));
      const lfo = ac.createOscillator();
      const depth = ac.createGain();
      lfo.frequency.value = 5;
      depth.gain.value = 6;
      lfo.connect(depth).connect(osc.detune);
      lfo.start(t);
      lfo.stop(t + dur + 0.1);
    }
  }

  /** Look-ahead scheduler: queue notes that start within the next 0.25 s. */
  function schedule() {
    const p = player;
    if (!p.compiled || !ctx || ctx.state !== 'running') return;
    const ahead = ctx.currentTime + 0.25;
    const { events, lengthBeats, secondsPerBeat } = p.compiled;
    // If we fell far behind (e.g. a frozen tab), jump forward instead of bursting.
    if (p.loopStart + events[p.index].time * secondsPerBeat < ctx.currentTime - 0.5) {
      p.loopStart = ctx.currentTime + 0.05 - events[p.index].time * secondsPerBeat;
    }
    for (let guard = 0; guard < 500; guard++) {
      const ev = events[p.index];
      const t = p.loopStart + ev.time * secondsPerBeat;
      if (t > ahead) break;
      if (t >= ctx.currentTime - 0.02) playEvent(ev, Math.max(t, ctx.currentTime), p.songGain, p.compiled);
      p.index++;
      if (p.index >= events.length) {
        p.index = 0;
        p.loopStart += (lengthBeats + p.compiled.song.beatsPerBar) * secondsPerBeat; // one bar's rest between loops
      }
    }
  }

  function stopMusic() {
    const p = player;
    clearInterval(p.timer);
    p.timer = null;
    if (p.songGain && ctx) {
      const g = p.songGain;
      g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
      setTimeout(() => g.disconnect(), 600);
    }
    p.songGain = null;
    p.compiled = null;
  }

  /** Start the chosen song (if any). Only works after the first interaction. */
  function startMusic() {
    stopMusic();
    if (settings.music === 'off' || !M || !unlocked) return;
    const song = M.get(settings.music);
    const ac = context();
    if (!song || !ac) return;
    const p = player;
    p.compiled = M.compile(song);
    p.songGain = ac.createGain();
    p.songGain.connect(musicGain);
    p.index = 0;
    p.loopStart = ac.currentTime + 0.15;
    p.timer = setInterval(schedule, 40);
    schedule();
  }

  /** Call from any click/tap/keypress: unlocks audio and starts the music. */
  function unlock() {
    if (unlocked) return;
    unlocked = true;
    context();
    startMusic();
  }
  ['pointerdown', 'keydown'].forEach((type) => root.addEventListener(type, unlock, { capture: true }));

  // Silence everything while the tab is hidden, and pick up where it left off.
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else ctx.resume();
  });

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------
  root.DeckAudio = {
    place: () => { tone(880, 0.07, { type: 'triangle' }); tone(1320, 0.09, { type: 'triangle', delay: 0.04, volume: 0.13 }); },
    remove: () => tone(420, 0.14, { type: 'sine', slideTo: 160 }),
    error: () => tone(170, 0.16, { type: 'square', volume: 0.08 }),
    tick: () => tone(1500, 0.035, { type: 'square', volume: 0.05 }),
    success: () => notes([523, 659, 784, 1047], 0.09, { type: 'triangle' }),
    okay: () => notes([523, 659], 0.12, { type: 'triangle' }),
    fail: () => notes([392, 330, 262], 0.15, { type: 'sawtooth', volume: 0.08 }),
    // Fanfare for finishing a day (original melody).
    fanfare: () => notes([659, 659, 784, 659, 523, 587, 659, 880], 0.12, { type: 'triangle', volume: 0.16 }),

    /** The 🔊 button: mutes or unmutes everything. */
    isEnabled: () => settings.enabled,
    setEnabled(on) {
      settings.enabled = !!on;
      save(KEYS.sound, settings.enabled ? 'on' : 'off');
      context();
      applyVolumes();
    },

    songs: () => (M ? M.SONGS.map((s) => ({ id: s.id, title: s.title, credit: s.credit })) : []),
    getMusic: () => settings.music,
    /** Choose a song id, or 'off'. Plays it straight away. */
    setMusic(id) {
      settings.music = id === 'off' || !(M && M.get(id)) ? 'off' : id;
      save(KEYS.music, settings.music);
      unlock();
      startMusic();
    },
    isMusicPlaying: () => !!player.compiled,

    getMusicVolume: () => settings.musicVolume,
    setMusicVolume(v) {
      settings.musicVolume = clampVolume(v, settings.musicVolume);
      save(KEYS.musicVolume, settings.musicVolume);
      context();
      applyVolumes();
    },
    getSfxVolume: () => settings.sfxVolume,
    setSfxVolume(v) {
      settings.sfxVolume = clampVolume(v, settings.sfxVolume);
      save(KEYS.sfxVolume, settings.sfxVolume);
      context();
      applyVolumes();
    },
  };
})(window);
