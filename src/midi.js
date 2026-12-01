// D1Y – MIDI + CV: message parsing, note maps, clock follower, settings.
// Pure logic, runs in Node (tests) and in the browser. The Web MIDI / Web Audio wiring lives in app.js.
(function (root) {
  'use strict';

  const VOICES = ['kick', 'snare', 'hats', 'fm'];
  const SOURCES = ['o1', 'o2', 'o3', 'o4', 'seq']; // STEP lanes 1–4 + your SEQ trigger
  const CV_SIGNALS = ['clk', 'o1', 'o2', 'o3', 'o4', 'seq'];

  function defaults() {
    return {
      inId: 'all', inCh: 0,                                     // 0 = omni, 1–16
      sync: 'int',                                              // 'int' | 'midi'
      notesIn: { kick: [36, 35], snare: [38, 40, 39], hats: [42, 44, 46], fm: [47, 45, 48, 50] },
      outId: '', outCh: 10, clockOut: false,
      notesOut: { o1: 36, o2: 38, o3: 42, o4: 47, seq: 50 },
      cc: {},                                                   // 'ch:cc' -> rack knob id
      cv: { on: false, sink: '', level: 0.8, ms: 10, ch: { clk: -1, o1: -1, o2: -1, o3: -1, o4: -1, seq: -1 } },
    };
  }
  // keep stored settings usable when new fields appear
  function merge(saved) {
    const d = defaults();
    if (!saved || typeof saved !== 'object') return d;
    const out = Object.assign(d, saved);
    out.notesIn = Object.assign(defaults().notesIn, saved.notesIn || {});
    out.notesOut = Object.assign(defaults().notesOut, saved.notesOut || {});
    out.cv = Object.assign(defaults().cv, saved.cv || {});
    out.cv.ch = Object.assign(defaults().cv.ch, (saved.cv && saved.cv.ch) || {});
    out.cc = Object.assign({}, saved.cc || {});
    return out;
  }

  // raw bytes -> event
  function parse(data) {
    const s = data[0];
    if (s === 0xF8) return { type: 'clock' };
    if (s === 0xFA) return { type: 'start' };
    if (s === 0xFB) return { type: 'continue' };
    if (s === 0xFC) return { type: 'stop' };
    if (s >= 0xF0) return { type: 'other' };
    const kind = s & 0xF0, ch = (s & 0x0F) + 1;
    if (kind === 0x90 && data[2] > 0) return { type: 'on', ch, note: data[1], vel: data[2] };
    if (kind === 0x80 || kind === 0x90) return { type: 'off', ch, note: data[1] };
    if (kind === 0xB0) return { type: 'cc', ch, cc: data[1], val: data[2] };
    return { type: 'other', ch };
  }

  function voiceForNote(cfg, note) {
    for (const v of VOICES) if ((cfg.notesIn[v] || []).includes(note)) return v;
    return null;
  }
  function learnNote(cfg, voice, note) {
    for (const v of VOICES) cfg.notesIn[v] = (cfg.notesIn[v] || []).filter(n => n !== note);
    cfg.notesIn[voice] = [note];
  }
  function ccKey(ch, cc) { return ch + ':' + cc; }

  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  function noteName(n) { return NAMES[n % 12] + (Math.floor(n / 12) - 1); }

  function noteOn(ch, note, vel) { return [0x90 | ((ch - 1) & 15), note & 127, Math.max(1, Math.min(127, vel | 0))]; }
  function noteOff(ch, note) { return [0x80 | ((ch - 1) & 15), note & 127, 0]; }

  // follows a MIDI clock (24 ticks per quarter): a 16th step every 6 ticks, tempo from the tick spacing
  function clockFollower() {
    let ticks = -1, last = null, avg = null, running = false;
    return {
      start() { ticks = -1; running = true; },
      cont() { running = true; },
      stop() { running = false; },
      get running() { return running; },
      // t in ms; returns true when this tick starts a new 16th step
      tick(t) {
        if (last != null) { const dt = t - last; if (dt > 2 && dt < 200) avg = avg == null ? dt : avg * 0.85 + dt * 0.15; }
        last = t;
        if (!running) return false;
        ticks++;
        return ticks % 6 === 0;
      },
      bpm() { return avg ? 60000 / (avg * 24) : null; },
    };
  }

  const api = { VOICES, SOURCES, CV_SIGNALS, defaults, merge, parse, voiceForNote, learnNote, ccKey, noteName, noteOn, noteOff, clockFollower };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.D1Y = Object.assign(root.D1Y || {}, { midi: api });
})(typeof window !== 'undefined' ? window : globalThis);
