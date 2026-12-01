// D1Y – sound engine core. Each kit describes its own sound in render();
// this file holds the shared building blocks (pulse, filters, noise, drive)
// and the measurements used by tests and the scope.
// Pure JS: renders into Float32Array, runs in Node tests as well.

(function (root) {
  'use strict';
  const SR = 48000;

  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  }

  // trigger spike after the C1/R1 differentiator
  function pulse(len, tau, sr) {
    sr = sr || SR;
    const a = new Float32Array(len);
    const pk = Math.max(1, Math.round(sr * 0.0004));
    for (let i = 0; i < len; i++) a[i] = Math.min(1, i / pk) * Math.exp(-(i / sr) / Math.max(1e-5, tau));
    return a;
  }

  // state-variable filter (TPT). f and q may be numbers or functions of the sample index.
  function svf(input, f, q, mode, sr) {
    sr = sr || SR;
    const out = new Float32Array(input.length);
    let ic1 = 0, ic2 = 0;
    const fF = typeof f === 'function' ? f : () => f;
    const qF = typeof q === 'function' ? q : () => q;
    for (let i = 0; i < input.length; i++) {
      const fr = Math.min(sr * 0.45, Math.max(5, fF(i)));
      const qq = Math.max(0.3, qF(i));
      const g = Math.tan(Math.PI * fr / sr), k = 1 / qq;
      const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
      const v3 = input[i] - ic2;
      const v1 = a1 * ic1 + a2 * v3;
      const v2 = ic2 + a2 * ic1 + a3 * v3;
      ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
      out[i] = mode === 'lp' ? v2 : mode === 'hp' ? input[i] - k * v1 - v2 : v1 * k;
    }
    return out;
  }

  // a struck resonator: band-pass ringing at f (Hz, or function of i) with envelope time tau
  function ring(input, f, tau, sr) {
    sr = sr || SR;
    const fF = typeof f === 'function' ? f : () => f;
    return svf(input, fF, i => Math.max(0.5, Math.PI * fF(i) * tau), 'bp', sr);
  }

  function noise(len, seed) { const r = rng(seed || 11); const a = new Float32Array(len); for (let i = 0; i < len; i++) a[i] = r(); return a; }
  function env(len, tau, attack, sr) {
    sr = sr || SR;
    const a = new Float32Array(len), at = Math.max(1, Math.round((attack || 0.0005) * sr));
    for (let i = 0; i < len; i++) a[i] = Math.min(1, i / at) * Math.exp(-(i / sr) / Math.max(1e-4, tau));
    return a;
  }
  function normalise(a, pk) {
    let m = 0;
    for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i]));
    if (m > 1e-9) for (let i = 0; i < a.length; i++) a[i] *= (pk || 0.9) / m;
    return a;
  }
  function fadeOut(a, sr) {
    const f = Math.min(a.length, Math.round((sr || SR) * 0.03));
    for (let i = 0; i < f; i++) a[a.length - 1 - i] *= i / f;
    return a;
  }
  function softClip(a, g) { const n = Math.tanh(Math.max(1, g)); for (let i = 0; i < a.length; i++) a[i] = Math.tanh(a[i] * g) / n; return a; }
  // hum and hiss on dirty supply rails (missing / reversed decoupling caps)
  function hum(a, sr, seed) {
    const r = rng(seed || 5);
    for (let i = 0; i < a.length; i++) { const t = i / sr; a[i] += 0.06 * Math.sin(2 * Math.PI * 50 * t) + 0.03 * Math.sin(2 * Math.PI * 150 * t) + 0.02 * r(); }
    return a;
  }
  function seconds(d, min, max) { return Math.min(max || 2.2, Math.max(min || 0.35, d)); }

  // node: test point name, 'jack', or 'auto' (furthest working point, d.reach)
  function renderHit(k, d, node, opts) {
    opts = opts || {};
    const sr = opts.sampleRate || SR;
    if (!node || node === 'auto') node = d.reach === 'none' ? (k.TESTPOINTS[0] && k.TESTPOINTS[0].node) : d.reach;
    if (node === 'jack' && !d.outJack) return new Float32Array(Math.round(sr * 0.3));
    const out = k.render(d, node, Object.assign({ sampleRate: sr }, opts), DSP);
    if (d.hum && d.chip && node !== (k.TESTPOINTS[0] && k.TESTPOINTS[0].node)) hum(out, sr, opts.seed);
    return out;
  }

  // ---------- measurements ----------
  function peak(a) { let m = 0; for (const v of a) m = Math.max(m, Math.abs(v)); return m; }
  function rms(a, from, to) {
    from = from || 0; to = to || a.length;
    let s = 0; for (let i = from; i < to; i++) s += a[i] * a[i];
    return Math.sqrt(s / Math.max(1, to - from));
  }
  function zcFreq(a, sr, from, to) {
    let n = 0, first = -1, last = -1;
    for (let i = from + 1; i < to; i++) if (a[i - 1] <= 0 && a[i] > 0) { n++; if (first < 0) first = i; last = i; }
    return n > 1 ? (n - 1) * sr / (last - first) : 0;
  }
  function decayTime(a, sr) {
    const p = peak(a); if (!p) return 0;
    const thr = p * 0.01, win = Math.round(sr * 0.005);
    let lastLoud = 0;
    for (let i = 0; i < a.length; i += win) if (rms(a, i, Math.min(a.length, i + win)) * 1.414 > thr) lastLoud = i;
    return lastLoud / sr;
  }
  // share of energy above ~3 kHz (crude brightness), via a one-pole high-pass
  function brightness(a, sr) {
    const c = Math.exp(-2 * Math.PI * 3000 / sr); let lp = 0, eh = 0, et = 0;
    for (const v of a) { lp = (1 - c) * v + c * lp; const h = v - lp; eh += h * h; et += v * v; }
    return et ? eh / et : 0;
  }

  const DSP = { SR, rng, pulse, svf, ring, noise, env, normalise, fadeOut, softClip, hum, seconds };
  const api = Object.assign({ renderHit, peak, rms, zcFreq, decayTime, brightness }, { DSP });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.D1Y = Object.assign(root.D1Y || {}, { synth: api });
})(typeof window !== 'undefined' ? window : globalThis);
