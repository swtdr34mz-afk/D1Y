// D1Y – sound engine. Turns analysed circuit parameters into one drum hit.
// Pure JS (no Web Audio needed): renders into a Float32Array, so it runs in
// Node tests as well. The browser just copies the result into an AudioBuffer.

(function (root) {
  'use strict';

  // tiny deterministic noise so renders are repeatable (tests, A/B questions)
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  }

  // node: 'trig' (TP1), 'res' (TP2), 'out' (TP3), 'jack' (J2) or 'auto' (furthest working point)
  function renderHit(d, node, opts) {
    opts = opts || {};
    const sr = opts.sampleRate || 48000;
    if (!node || node === 'auto') node = d.reach === 'none' ? 'trig' : d.reach;
    if (node === 'jack' && !d.outJack) node = 'silent';
    const len = Math.round(sr * (opts.seconds || Math.min(2.2, Math.max(0.35, (d.tau || 0) * 5 + 0.15))));
    const out = new Float32Array(len);
    const noise = rng(opts.seed || 7);

    if (node === 'silent' || !d.pulse) return withHum(out, d, sr, noise, node);

    // 1) trigger pulse after the C1/R1 differentiator
    const pulse = new Float32Array(len);
    const pk = Math.max(1, Math.round(sr * 0.0004)); // 0.4 ms rise of the gate edge
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const rise = Math.min(1, i / pk);
      pulse[i] = rise * Math.exp(-t / Math.max(1e-5, d.pulseTau));
    }
    if (node === 'trig') {
      for (let i = 0; i < len; i++) out[i] = pulse[i] * 0.85;
      return withHum(out, d, sr, noise, node);
    }
    if (!d.res) return withHum(out, d, sr, noise, node); // probe beyond a dead stage: silence

    // 2) resonator: state-variable band-pass with a pitch envelope (punch)
    const res = new Float32Array(len);
    let ic1 = 0, ic2 = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const f = Math.min(sr * 0.45, d.f0 * (1 + (d.punch || 0) * Math.exp(-t / Math.max(1e-4, d.punchTau || 1e-4))));
      const q = Math.max(0.5, Math.PI * f * d.tau);
      const g = Math.tan(Math.PI * f / sr);
      const k = 1 / q;
      const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
      const v0 = pulse[i];
      const v3 = v0 - ic2;
      const v1 = a1 * ic1 + a2 * v3;
      const v2 = ic2 + a2 * ic1 + a3 * v3;
      ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
      res[i] = v1 * k; // normalised band-pass
    }
    normalise(res, 0.9);
    if (node === 'res') { out.set(res); return finish(out, d, sr, noise, node); }
    if (!d.drvStage) return withHum(out, d, sr, noise, node);

    // 3) drive: transistor gain, soft clipping by D2/D3 (or harsh one-sided clipping without them)
    const g = d.drive || 1;
    for (let i = 0; i < len; i++) {
      const x = res[i] * g;
      out[i] = d.clipSoft ? Math.tanh(x) / Math.tanh(Math.max(1, g)) : Math.max(-0.25, Math.min(0.95, x * 0.6));
    }
    normalise(out, 0.9);
    return finish(out, d, sr, noise, node);
  }

  function finish(out, d, sr, noise, node) {
    // short fade at the end so nothing clicks
    const f = Math.min(out.length, Math.round(sr * 0.03));
    for (let i = 0; i < f; i++) out[out.length - 1 - i] *= i / f;
    return withHum(out, d, sr, noise, node);
  }

  function withHum(out, d, sr, noise, node) {
    // missing / reversed decoupling caps: the supply rails carry hum and hiss into every active stage
    if (d.hum && node !== 'trig' && node !== 'silent' && d.chip) {
      for (let i = 0; i < out.length; i++) {
        const t = i / sr;
        out[i] += 0.06 * Math.sin(2 * Math.PI * 50 * t) + 0.03 * Math.sin(2 * Math.PI * 150 * t) + 0.02 * noise();
      }
    }
    return out;
  }

  function normalise(a, peak) {
    let m = 0;
    for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i]));
    if (m > 1e-9) for (let i = 0; i < a.length; i++) a[i] *= peak / m;
  }

  // ---------- measurements (tests, test mode feedback) ----------
  function peak(a) { let m = 0; for (const v of a) m = Math.max(m, Math.abs(v)); return m; }
  function rms(a, from, to) {
    from = from || 0; to = to || a.length;
    let s = 0; for (let i = from; i < to; i++) s += a[i] * a[i];
    return Math.sqrt(s / Math.max(1, to - from));
  }
  // dominant frequency in a window via zero crossings
  function zcFreq(a, sr, from, to) {
    let n = 0, first = -1, last = -1;
    for (let i = from + 1; i < to; i++) {
      if (a[i - 1] <= 0 && a[i] > 0) { n++; if (first < 0) first = i; last = i; }
    }
    return n > 1 ? (n - 1) * sr / (last - first) : 0;
  }
  // time until the envelope falls below -40 dB of its peak
  function decayTime(a, sr) {
    const p = peak(a); if (!p) return 0;
    const thr = p * 0.01, win = Math.round(sr * 0.005);
    let lastLoud = 0;
    for (let i = 0; i < a.length; i += win) if (rms(a, i, Math.min(a.length, i + win)) * 1.414 > thr) lastLoud = i;
    return lastLoud / sr;
  }

  const api = { renderHit, peak, rms, zcFreq, decayTime };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.D1Y = Object.assign(root.D1Y || {}, { synth: api });
})(typeof window !== 'undefined' ? window : globalThis);
