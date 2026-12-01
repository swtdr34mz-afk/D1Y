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

  // ---------- analog life ----------
  // Every hit is a little different: the supply sags, parts warm up, nothing is exact.
  function gauss(r) { return (r() + r() + r()) / 1.5; } // roughly -1 … 1, bell-shaped
  const FREQ = ['f0', 'f1', 'f2', 'fc', 'fm', 'bpf', 'hpf', 'rate'];
  const TIME = ['tau', 'tauBody', 'tauNoise', 'punchTau'];
  function drift(d, seed) {
    const r = rng(seed * 7919 + 17);
    const dd = Object.assign({}, d);
    const pitch = 1 + 0.009 * gauss(r), decay = 1 + 0.07 * gauss(r);
    for (const f of FREQ) if (typeof d[f] === 'number') dd[f] = d[f] * pitch * (1 + 0.003 * gauss(r));
    for (const f of TIME) if (typeof d[f] === 'number') dd[f] = d[f] * decay;
    if (Array.isArray(d.freqs)) dd.freqs = d.freqs.map(f => f * pitch * (1 + 0.006 * gauss(r)));
    if (typeof d.punch === 'number') dd.punch = d.punch * (1 + 0.06 * gauss(r));
    if (typeof d.index === 'number') dd.index = d.index * (1 + 0.08 * gauss(r));
    dd.ratio = dd.fc && dd.fm ? dd.fm / dd.fc : d.ratio;
    dd._amp = Math.pow(10, (1.2 * gauss(r)) / 20);
    return dd;
  }
  // after the circuit: supply sag + slow wobble (time warp), uneven op-amp clipping,
  // a dull top end, mains hum, hiss, a little DC – then clamp like a real output would
  function analogize(a, sr, seed, d) {
    const r = rng(seed * 104729 + 3);
    const len = a.length;
    // 1) wobble and sag: read the signal at a slightly varying speed
    const wf = 2.5 + 4 * Math.abs(r()), wd = 0.0022 + 0.0018 * Math.abs(r()), ph = r() * 6.28;
    const wf2 = 0.4 + 0.6 * Math.abs(r()), wd2 = 0.0015 * Math.abs(r());
    const sag = 0.008 + 0.01 * Math.abs(r());
    const w = new Float32Array(len);
    let pos = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const i0 = Math.floor(pos), fr = pos - i0;
      w[i] = i0 + 1 < len ? a[i0] * (1 - fr) + a[i0 + 1] * fr : 0;
      pos += 1 + wd * Math.sin(2 * Math.PI * wf * t + ph) + wd2 * Math.sin(2 * Math.PI * wf2 * t) - sag * Math.exp(-t / 0.05);
    }
    // 2) uneven clipping (even harmonics), 3) dull top end, 4) hum, hiss, DC
    const drive = 1.15 + 0.25 * Math.abs(r()), asym = 0.1 + 0.08 * Math.abs(r());
    const fcut = 9000 + 6000 * Math.abs(r()), c = Math.exp(-2 * Math.PI * fcut / sr);
    const humA = 0.0025 + 0.002 * Math.abs(r()), hissA = 0.0012, dc = 0.01 * r();
    const nz = rng(seed + 99);
    const amp = d && d._amp ? d._amp : 1;
    let lp = 0, dcState = dc;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      let x = w[i] * amp;
      x = Math.tanh(drive * (x + asym * x * x)) / Math.tanh(drive);
      lp = (1 - c) * x + c * lp;
      dcState *= 0.99995;
      let y = lp + dcState + humA * (Math.sin(2 * Math.PI * 50 * t) + 0.45 * Math.sin(2 * Math.PI * 100 * t + 1) + 0.25 * Math.sin(2 * Math.PI * 150 * t)) + hissA * nz();
      a[i] = Math.max(-1, Math.min(1, y));
    }
    // soft edges so nothing clicks at the end
    const f = Math.min(len, Math.round(sr * 0.02));
    for (let i = 0; i < f; i++) a[len - 1 - i] *= i / f;
    return a;
  }

  // ---------- circuit bends: what a wire between two bend points does ----------
  const BENDS = {
    starve(a, sr, amt) { // power starve: the chip sputters, holds, gates
      const hold = Math.round(2 + amt * 10), lfo = 12 + amt * 20; let held = 0;
      for (let i = 0; i < a.length; i++) {
        if (i % hold === 0) held = a[i];
        const gate = Math.sin(2 * Math.PI * lfo * i / sr) > -0.2 ? 1 : 0.15;
        a[i] = Math.abs(held) < 0.06 * amt ? 0 : held * gate * 1.3;
      }
    },
    ring(a, sr, amt) { const f = 90 + amt * 640; for (let i = 0; i < a.length; i++) a[i] *= Math.sin(2 * Math.PI * f * i / sr) >= 0 ? 1 : -1; },
    fold(a, sr, amt) { const g = 2 + amt * 5; for (let i = 0; i < a.length; i++) a[i] = Math.sin(a[i] * g * Math.PI / 2) * 0.9; },
    stutter(a, sr, amt) {
      const L = Math.round((0.03 + amt * 0.07) * sr), n = 3 + Math.round(amt * 3), src = a.slice(0, L);
      const out = new Float32Array(a.length);
      for (let r = 0; r < n; r++) for (let i = 0; i < L && r * L + i < a.length; i++) out[r * L + i] = src[i] * (1 - r * 0.12);
      for (let i = n * L; i < a.length; i++) out[i] = a[i - (n - 1) * L] || 0;
      a.set(out);
    },
    scream(a, sr, amt) { const D = Math.round((0.002 + amt * 0.008) * sr), fb = 0.8 + amt * 0.12; for (let i = D; i < a.length; i++) a[i] = Math.tanh(a[i] + fb * a[i - D]); },
    octdown(a) { let st = 1, prev = 0, up = false; for (let i = 0; i < a.length; i++) { const x = a[i]; if (prev <= 0 && x > 0) { up = !up; if (up) st = -st; } prev = x; a[i] = 0.4 * x + 0.75 * Math.abs(x) * st; } },
    crush(a, sr, amt) { const lv = 3 + Math.round((1 - amt) * 12), dec = 2 + Math.round(amt * 6); let h = 0; for (let i = 0; i < a.length; i++) { if (i % dec === 0) h = Math.round(a[i] * lv) / lv; a[i] = h; } },
    short(a, sr) { const p = Math.round(sr * 0.02); for (let i = 0; i < a.length; i++) a[i] *= i < p ? 1 : 0.015; },
    warp(a, sr, amt) {
      const src = a.slice(); let pos = 0;
      for (let i = 0; i < a.length; i++) {
        const t = i / sr; const i0 = Math.floor(pos), fr = pos - i0;
        a[i] = i0 + 1 < src.length ? src[i0] * (1 - fr) + src[i0 + 1] * fr : 0;
        pos += Math.max(0.2, 1 + 0.45 * amt * Math.sin(2 * Math.PI * 6.3 * t) + 0.3 * amt * Math.sin(2 * Math.PI * 1.7 * t + 1));
      }
    },
    swell(a) { a.reverse(); const f = Math.min(a.length, 400); for (let i = 0; i < f; i++) a[i] *= i / f; },
    // bends to ground / to +12 V / across the rails
    mute(a) { for (let i = 0; i < a.length; i++) a[i] *= 0.02; },
    dull(a, sr, amt) { const c = Math.exp(-2 * Math.PI * (2600 - 2200 * amt) / sr); let lp = 0; for (let i = 0; i < a.length; i++) { lp = (1 - c) * a[i] + c * lp; a[i] = lp * (1 - 0.45 * amt); } },
    muffle(a, sr, amt) { const c = Math.exp(-2 * Math.PI * (500 - 380 * amt) / sr); let l1 = 0, l2 = 0; for (let i = 0; i < a.length; i++) { l1 = (1 - c) * a[i] + c * l1; l2 = (1 - c) * l1 + c * l2; a[i] = l2 * 1.6; } },
    rectify(a, sr, amt) { for (let i = 0; i < a.length; i++) { const x = a[i]; a[i] = (x > 0 ? x : x * (1 - amt) * 0.2) * 1.5; } let m = 0; for (const v of a) m += v; m /= a.length || 1; for (let i = 0; i < a.length; i++) a[i] -= m; },
    slam(a) { for (let i = 0; i < a.length; i++) { const x = a[i] * 9 + 0.35; a[i] = x > 0.8 ? 0.8 : x < -0.8 ? -0.8 : x; } },
    bias(a, sr, amt) { const off = 0.25 + 0.5 * amt; for (let i = 0; i < a.length; i++) a[i] = Math.tanh((a[i] + off) * (2 + 3 * amt)) - Math.tanh(off * (2 + 3 * amt)); },
    thump(a, sr) { const L = Math.min(a.length, Math.round(sr * 0.09)); for (let i = 0; i < L; i++) a[i] += 0.8 * Math.exp(-i / (sr * 0.018)) * Math.sin(2 * Math.PI * 38 * i / sr); },
    clipone(a, sr, amt) { const lim = 0.5 - 0.35 * amt; for (let i = 0; i < a.length; i++) if (a[i] > lim) a[i] = lim + (a[i] - lim) * 0.08; },
    sag(a, sr, amt) { for (let i = 0; i < a.length; i++) { const t = i / sr; a[i] *= 1 - 0.35 * amt * (1 - Math.exp(-t / 0.08)); } },
    clean() { /* handled in analyze: no more hum */ },
    dead(a) { a.fill(0); },
  };
  // the part between two points changes the flavour of a bend between signal points
  function bendWith(b, a, sr, lamp) {
    const fx = BENDS[b.fx]; if (!fx) return;
    let amt = b.amount;
    if (b.cls === 'sig') {
      if (b.type === 'res') amt *= 0.5;
      if (b.type === 'ldr') amt *= Math.max(0.05, lamp);
      if (b.type === 'diode') { // only one half of the wave gets bent
        const c = a.slice(); fx(c, sr, amt);
        for (let i = 0; i < a.length; i++) if (a[i] > 0) a[i] = c[i];
        return;
      }
      fx(a, sr, amt);
      if (b.type === 'cap') BENDS.dull(a, sr, 0.5); // through a cap: the bend comes out darker
      return;
    }
    if (b.type === 'ldr') amt *= Math.max(0.05, lamp);
    fx(a, sr, amt);
  }
  function applyBends(k, d, out, sr) {
    for (const m of d.mods || []) { const def = (k.MODS || []).find(x => x.id === m.id); if (def && def.post) def.post(out, d, sr, DSP, m.v); }
    for (const b of d.bends || []) bendWith(b, out, sr, d.lamp == null ? 0.5 : d.lamp);
    if (d.voltGain && d.voltGain !== 1) for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * d.voltGain * 1.1) / 1.1;
    for (let i = 0; i < out.length; i++) if (!isFinite(out[i])) out[i] = 0; // a crazy part value must never break the audio
    if ((d.bends && d.bends.length) || (d.mods && d.mods.length)) { let p = 0; for (const v of out) p = Math.max(p, Math.abs(v)); if (p > 0.95) for (let i = 0; i < out.length; i++) out[i] *= 0.95 / p; }
  }

  // node: test point name, 'jack', or 'auto' (furthest working point, d.reach)
  // opts.hitSeed: which "take" this is (every trigger in the app passes a new one)
  // opts.clean: true = the ideal circuit without analog life (used for analysis)
  function renderHit(k, d, node, opts) {
    opts = opts || {};
    const sr = opts.sampleRate || SR;
    if (!node || node === 'auto') node = d.reach === 'none' ? (k.TESTPOINTS[0] && k.TESTPOINTS[0].node) : d.reach;
    if (node === 'jack' && (!d.outJack || d.dead)) return new Float32Array(Math.round(sr * 0.3)); // a dead short: nothing at all
    const seed = opts.hitSeed == null ? 1234 : opts.hitSeed;
    const dd = opts.clean ? d : drift(d, seed);
    const out = k.render(dd, node, Object.assign({ sampleRate: sr }, opts), DSP);
    for (let i = 0; i < out.length; i++) if (!isFinite(out[i])) out[i] = 0; else if (out[i] > 4) out[i] = 4; else if (out[i] < -4) out[i] = -4;
    if (node === 'jack') applyBends(k, dd, out, sr);
    if (d.hum && d.chip && node !== (k.TESTPOINTS[0] && k.TESTPOINTS[0].node)) hum(out, sr, opts.seed);
    if (!opts.clean) analogize(out, sr, seed, dd);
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
  const api = Object.assign({ BENDS, renderHit, drift, analogize, peak, rms, zcFreq, decayTime, brightness }, { DSP });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.D1Y = Object.assign(root.D1Y || {}, { synth: api });
})(typeof window !== 'undefined' ? window : globalThis);
