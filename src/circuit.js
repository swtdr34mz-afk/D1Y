// D1Y – circuit core: values, kit registry and board helpers.
// Pure logic (no DOM): runs in the browser and in Node (tests).
// Every kit (src/kits/*.js) registers itself with register(): its parts,
// nets, test points, lessons, an analyze() that turns a board into sound
// parameters and a render() that turns those into one hit.

(function (root) {
  'use strict';

  // ---------- values ----------
  const MULT = { p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6 };
  function parseValue(s) {
    if (typeof s === 'number') return s;
    const m = String(s).trim().match(/^([0-9.]+)\s*([pnuµmkKM]?)/);
    if (!m) return NaN;
    return parseFloat(m[1]) * (m[2] ? MULT[m[2]] : 1);
  }
  function fmtValue(v, unit) {
    const steps = [[1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
    for (const [f, p] of steps) {
      if (Math.abs(v) >= f * 0.999) {
        const n = v / f;
        const s = n >= 100 ? n.toFixed(0) : n >= 10 ? (+n.toFixed(1)).toString() : (+n.toFixed(2)).toString();
        return s + p + (unit || '');
      }
    }
    return v.toExponential(1) + (unit || '');
  }

  // ---------- kits ----------
  const KITS = {};
  const ORDER = ['kick', 'snare', 'hats', 'fm', 'seq'];
  function register(kit) {
    kit.BY_REF = Object.fromEntries(kit.PARTS.map(p => [p.ref, p]));
    kit.STEPS = Math.max(...kit.PARTS.map(p => p.step));
    KITS[kit.id] = kit;
    return kit;
  }
  function kit(id) { return KITS[id]; }
  function kits() { return ORDER.filter(k => KITS[k]).map(k => KITS[k]); }

  // ---------- board state ----------
  function emptyBoard(k) {
    const parts = {};
    for (const p of k.PARTS) parts[p.ref] = { placed: false, value: p.value, flipped: false };
    return { kit: k.id, parts, pots: Object.assign({}, k.POTS) };
  }
  function fullBoard(k) {
    const b = emptyBoard(k);
    for (const r in b.parts) b.parts[r].placed = true;
    return b;
  }
  function boardUpToStep(k, n) {
    const b = emptyBoard(k);
    for (const p of k.PARTS) if (p.step <= n) b.parts[p.ref].placed = true;
    return b;
  }
  function modBoard(k, mods) {
    const b = fullBoard(k);
    mods = mods || {};
    for (const r in mods.parts || {}) {
      const m = mods.parts[r];
      Object.assign(b.parts[r], typeof m === 'string' ? { value: m } : m);
    }
    Object.assign(b.pots, mods.pots || {});
    return b;
  }
  function cloneBoard(b) { return JSON.parse(JSON.stringify(b)); }
  function stepDone(k, board, step) {
    return k.PARTS.filter(p => p.step === step).every(p => board.parts[p.ref].placed);
  }

  // helpers handed to each kit's analyze()
  // Real parts are never exact. A board with a seed (every board you build) gets
  // its own component tolerances: resistors ±5 %, film caps ±5 %, ceramics ±10 %,
  // electrolytics ±20 %, pots with a slightly bent taper. Same board = same "sound
  // fingerprint", but no two builds are identical.
  const TOL = { res: 0.05, film: 0.05, cer: 0.1, elec: 0.2 };
  function h32(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function u(seed, key) { return (h32(seed + '|' + key) / 4294967295) * 2 - 1; } // -1 … 1
  function tolerance(board, k, ref) {
    if (board.seed == null) return 1;
    const kind = k.BY_REF[ref] && k.BY_REF[ref].kind;
    return 1 + (TOL[kind] || 0) * u(board.seed, ref);
  }
  function helpers(k, board) {
    const st = board.parts;
    const placed = r => !!(st[r] && st[r].placed);
    const ok = r => placed(r) && !(k.BY_REF[r].pol && st[r].flipped);
    const val = r => parseValue(st[r].value) * tolerance(board, k, r);
    const valOr = (r, def) => placed(r) ? val(r) : def;
    const pot = r => {
      let v = Math.min(1, Math.max(0, board.pots[r] == null ? 0.5 : board.pots[r]));
      if (board.seed != null && /^RV/.test(r)) v = Math.min(1, Math.max(0, Math.pow(v, 1 + 0.12 * u(board.seed, r + 'taper')) + 0.012 * u(board.seed, r + 'off')));
      return v;
    };
    const potOr = (r, def) => placed(r) ? pot(r) : def;
    const sw = r => !!board.pots[r];
    return { placed, ok, val, valOr, pot, potOr, sw, parts: st };
  }
  function newSeed() { return Math.floor(Math.random() * 1e9); }
  function analyze(k, board) {
    const d = k.analyze(helpers(k, board), board);
    d.issues = d.issues || [];
    return d;
  }
  // common power / trigger block used by every kit (refs J3, C5, C6, R6, D4, J1, C1, R1)
  function powerBlock(h, d) {
    d.power = h.ok('J3');
    if (h.placed('J3') && !h.ok('J3')) d.issues.push('j3-flipped');
    d.hum = d.power && (!h.ok('C5') || !h.ok('C6'));
    d.led = d.power && h.ok('R6') && h.ok('D4');
    d.ledLevel = d.led ? Math.min(1, (10 / h.val('R6')) / 0.004) : 0;
  }
  function triggerBlock(h, d) {
    d.pulse = h.ok('J1') && h.ok('C1');
    const r1 = h.placed('R1') ? h.val('R1') : 5e6;
    d.pulseTau = d.pulse ? Math.min(0.06, r1 * h.val('C1')) : 0;
    if (d.pulse && !h.placed('R1')) d.issues.push('no-r1');
  }

  // power + trigger parts, the same spot on every board
  function basicParts(stepPower, stepTrig, opts) {
    opts = opts || {};
    const P = [
      { ref: 'J3', kind: 'header', label: 'POWER ±12V', x: 150, y: 560, rot: 0, step: stepPower, pol: true },
      { ref: 'C5', kind: 'elec', value: '10u', choices: ['10u', '47u'], x: 268, y: 520, rot: 0, step: stepPower, pol: true },
      { ref: 'C6', kind: 'elec', value: '10u', choices: ['10u', '47u'], x: 268, y: 608, rot: 0, step: stepPower, pol: true },
      { ref: 'R6', kind: 'res', value: '4.7k', choices: ['1k', '4.7k', '10k'], x: 160, y: 452, rot: 0, step: stepPower },
      { ref: 'D4', kind: 'led', value: 'RED', x: 244, y: 452, rot: 0, step: stepPower, pol: true },
    ];
    if (opts.noTrigger) return P;
    return P.concat([
      { ref: 'J1', kind: 'jack', label: opts.trigLabel || 'TRIG', x: 104, y: 300, rot: 0, step: stepTrig },
      { ref: 'C1', kind: 'cer', value: '100n', choices: ['10n', '47n', '100n', '220n', '1u'], x: 212, y: 300, rot: 0, step: stepTrig },
      { ref: 'R1', kind: 'res', value: '10k', choices: ['1k', '4.7k', '10k', '47k', '100k'], x: 212, y: 372, rot: 90, step: stepTrig },
    ]);
  }

  const api = { newSeed, tolerance, basicParts, parseValue, fmtValue, register, kit, kits, KITS, ORDER, emptyBoard, fullBoard, boardUpToStep, modBoard, cloneBoard, stepDone, analyze, helpers, powerBlock, triggerBlock };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.D1Y = Object.assign(root.D1Y || {}, { circuit: api });
})(typeof window !== 'undefined' ? window : globalThis);
