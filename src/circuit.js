// D1Y – circuit definition and analysis for the KICK kit.
// Pure logic (no DOM): runs in the browser and in Node (tests).
// A board state says which parts are placed, with which value and orientation.
// analyze() turns that into the parameters the sound engine needs, plus
// diagnostics (what works, what is missing, what is wrong).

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

  // ---------- parts ----------
  // kind: res | film | cer | elec | dip8 | to92 | diode | led | pot | jack | header | tp
  // x/y: centre on the board (SVG units, board is 1200 × 700), rot: degrees
  // step: beginner lesson step that places this part (1-based)
  // pol: has an orientation that matters
  const PARTS = [
    // step 1 – power
    { ref: 'J3', kind: 'header', label: 'POWER ±12V', x: 150, y: 560, rot: 0, step: 1, pol: true },
    { ref: 'C5', kind: 'elec', value: '10u', choices: ['10u', '47u'], x: 268, y: 520, rot: 0, step: 1, pol: true, role: 'decouple+' },
    { ref: 'C6', kind: 'elec', value: '10u', choices: ['10u', '47u'], x: 268, y: 608, rot: 0, step: 1, pol: true, role: 'decouple-' },
    { ref: 'R6', kind: 'res', value: '4.7k', choices: ['1k', '4.7k', '10k'], x: 160, y: 452, rot: 0, step: 1 },
    { ref: 'D4', kind: 'led', value: 'RED', x: 244, y: 452, rot: 0, step: 1, pol: true },
    // step 2 – trigger input
    { ref: 'J1', kind: 'jack', label: 'TRIG', x: 104, y: 300, rot: 0, step: 2 },
    { ref: 'C1', kind: 'cer', value: '100n', choices: ['10n', '47n', '100n', '220n', '1u'], x: 212, y: 300, rot: 0, step: 2 },
    { ref: 'R1', kind: 'res', value: '10k', choices: ['1k', '4.7k', '10k', '47k', '100k'], x: 212, y: 372, rot: 90, step: 2 },
    // step 3 – resonator core
    { ref: 'U1', kind: 'dip8', value: 'TL072', x: 560, y: 300, rot: 0, step: 3, pol: true },
    { ref: 'R5', kind: 'res', value: '100k', choices: ['47k', '100k', '220k'], x: 340, y: 300, rot: 0, step: 3 },
    { ref: 'C2', kind: 'film', value: '33n', choices: ['10n', '22n', '33n', '47n', '68n', '100n'], x: 452, y: 214, rot: 0, step: 3 },
    { ref: 'C3', kind: 'film', value: '33n', choices: ['10n', '22n', '33n', '47n', '68n', '100n'], x: 452, y: 388, rot: 0, step: 3 },
    { ref: 'R3', kind: 'res', value: '47k', choices: ['22k', '47k', '100k'], x: 452, y: 300, rot: 90, step: 3 },
    // step 4 – decay
    { ref: 'R2', kind: 'res', value: '470k', choices: ['10k', '100k', '220k', '470k', '1M', '2.2M'], x: 680, y: 214, rot: 0, step: 4 },
    // step 5 – punch (pitch envelope)
    { ref: 'D1', kind: 'diode', value: '1N4148', x: 340, y: 150, rot: 0, step: 5, pol: true },
    { ref: 'C4', kind: 'elec', value: '1u', choices: ['1u', '2.2u', '4.7u'], x: 452, y: 112, rot: 0, step: 5, pol: true },
    { ref: 'R4', kind: 'res', value: '22k', choices: ['4.7k', '10k', '22k', '47k', '100k'], x: 560, y: 150, rot: 0, step: 5 },
    // step 6 – drive
    { ref: 'R7', kind: 'res', value: '10k', choices: ['4.7k', '10k', '22k'], x: 764, y: 300, rot: 0, step: 6 },
    { ref: 'Q1', kind: 'to92', value: 'BC547', x: 860, y: 300, rot: 0, step: 6, pol: true },
    { ref: 'D2', kind: 'diode', value: '1N4148', x: 940, y: 220, rot: 90, step: 6, pol: true },
    { ref: 'D3', kind: 'diode', value: '1N4148', x: 990, y: 220, rot: 270, step: 6, pol: true },
    // step 7 – panel: pots and output
    { ref: 'RV1', kind: 'pot', label: 'TUNE', value: '100k', x: 470, y: 560, rot: 0, step: 7 },
    { ref: 'RV2', kind: 'pot', label: 'DECAY', value: '1M', x: 610, y: 560, rot: 0, step: 7 },
    { ref: 'RV3', kind: 'pot', label: 'PUNCH', value: '100k', x: 750, y: 560, rot: 0, step: 7 },
    { ref: 'RV4', kind: 'pot', label: 'DRIVE', value: '100k', x: 890, y: 560, rot: 0, step: 7 },
    { ref: 'J2', kind: 'jack', label: 'OUT', x: 1090, y: 300, rot: 0, step: 7 },
  ];
  const BY_REF = Object.fromEntries(PARTS.map(p => [p.ref, p]));

  // Test points (always on the board, gold rings): probe positions.
  const TESTPOINTS = [
    { ref: 'TP1', x: 268, y: 250, node: 'trig', label: 'TP1' },
    { ref: 'TP2', x: 680, y: 380, node: 'res', label: 'TP2' },
    { ref: 'TP3', x: 1010, y: 380, node: 'out', label: 'TP3' },
  ];

  // Nets for drawing traces (pad names per kind are defined in the art module).
  // 'GND' and the supply rails are drawn as planes / thick traces.
  const NETS = [
    { name: 'TRIG_IN', pads: ['J1.T', 'C1.1'] },
    { name: 'TRG', pads: ['C1.2', 'TP1', 'R1.1', 'R5.1', 'D1.A'] },
    { name: 'A', pads: ['R5.2', 'R3.1', 'C2.1', 'C3.1'] },
    { name: 'INV', pads: ['C3.2', 'U1.2', 'R2.1'] },
    { name: 'OUT1', pads: ['U1.1', 'C2.2', 'RV2.3', 'TP2', 'R7.1'] },
    { name: 'R2B', pads: ['R2.2', 'RV2.2'] },
    { name: 'TUNE', pads: ['R3.2', 'RV1.2'] },
    { name: 'PE', pads: ['D1.K', 'C4.1', 'R4.1', 'RV3.3'] },
    { name: 'PEW', pads: ['RV3.2', 'U1.3'] },
    { name: 'B', pads: ['R7.2', 'Q1.B'] },
    { name: 'DRV', pads: ['Q1.C', 'D2.A', 'D3.K', 'TP3', 'RV4.3'] },
    { name: 'OUTJ', pads: ['RV4.2', 'J2.T'] },
    { name: 'LED', pads: ['R6.2', 'D4.A'] },
    { name: '+12V', pads: ['J3.P', 'C5.1', 'R6.1', 'U1.8'], power: true },
    { name: '-12V', pads: ['J3.N', 'C6.2', 'U1.4'], power: true },
  ];

  const STEPS = 7;

  // ---------- board state ----------
  function emptyBoard() {
    const parts = {};
    for (const p of PARTS) parts[p.ref] = { placed: false, value: p.value, flipped: false };
    return { parts, pots: { RV1: 0.5, RV2: 0.5, RV3: 0.5, RV4: 0.2 } };
  }
  function fullBoard() {
    const b = emptyBoard();
    for (const r in b.parts) b.parts[r].placed = true;
    return b;
  }
  function boardUpToStep(n) {
    const b = emptyBoard();
    for (const p of PARTS) if (p.step <= n) b.parts[p.ref].placed = true;
    return b;
  }
  function cloneBoard(b) { return JSON.parse(JSON.stringify(b)); }

  // ---------- analysis ----------
  function analyze(board) {
    const st = board.parts;
    const placed = r => !!(st[r] && st[r].placed);
    const ok = r => placed(r) && !(BY_REF[r].pol && st[r].flipped);
    const val = r => parseValue(st[r].value);
    const pot = r => Math.min(1, Math.max(0, board.pots[r] == null ? 0.5 : board.pots[r]));
    const issues = [];
    const d = {};

    // power
    d.power = ok('J3');
    if (placed('J3') && !ok('J3')) issues.push('j3-flipped');
    d.hum = d.power && (!ok('C5') || !ok('C6'));
    if (d.power && (placed('C5') && !ok('C5') || placed('C6') && !ok('C6'))) issues.push('elec-flipped');
    d.led = d.power && ok('R6') && ok('D4');
    // LED brightness from the series resistor: I = (12 - 2) / R
    d.ledLevel = d.led ? Math.min(1, (10 / val('R6')) / 0.004) : 0;

    // trigger pulse: differentiator C1 → R1 to ground. Passive, needs no power.
    d.pulse = ok('J1') && ok('C1');
    const r1 = placed('R1') ? val('R1') : 5e6; // without R1 the cap barely discharges
    d.pulseTau = d.pulse ? Math.min(0.06, r1 * val('C1')) : 0;
    if (d.pulse && !placed('R1')) issues.push('no-r1');

    // resonator (bridged-T around U1)
    d.chip = ok('U1') && d.power;
    if (placed('U1') && !ok('U1')) issues.push('u1-flipped');
    d.res = d.pulse && d.chip && ok('R5') && ok('C2') && ok('C3') && ok('R3');
    const ra = (placed('R3') ? val('R3') : 47e3) + (placed('RV1') ? pot('RV1') * 100e3 : 50e3);
    const rb = placed('R5') ? val('R5') : 100e3;
    const c2 = placed('C2') ? val('C2') : 33e-9;
    const c3 = placed('C3') ? val('C3') : 33e-9;
    d.f0 = 1 / (2 * Math.PI * Math.sqrt(ra * rb * c2 * c3));
    // decay: feedback resistor R2 (+ DECAY pot). Without it only leakage damps the ring.
    const rd = placed('R2') ? val('R2') + (placed('RV2') ? pot('RV2') * 1e6 : 0.5e6) : 0;
    d.tau = rd > 0 ? Math.min(3, rd * (c2 + c3) * 3) : 0.012;
    if (d.res && !placed('R2')) issues.push('no-r2');

    // punch: pitch envelope through D1, C4 discharges via R4
    d.punchOn = d.res && ok('D1') && ok('C4') && ok('R4');
    if (placed('D1') && !ok('D1')) issues.push('d1-flipped');
    d.punch = d.punchOn ? 0.4 + (placed('RV3') ? pot('RV3') : 0.5) * 3.2 : 0;
    d.punchTau = d.punchOn ? Math.min(0.2, val('R4') * val('C4')) : 0;

    // drive stage: Q1 with clipping diodes D2/D3
    d.drvStage = d.res && ok('R7') && ok('Q1');
    if (placed('Q1') && !ok('Q1')) issues.push('q1-flipped');
    d.clipSoft = d.drvStage && ok('D2') && ok('D3');
    d.drive = d.drvStage ? 1 + (placed('RV4') ? pot("RV4") : 0.2) * 9 * (10e3 / val('R7')) : 1;
    if (d.drvStage && !(ok('D2') && ok('D3'))) issues.push('no-clip-diodes');

    d.outJack = ok('J2');

    // furthest working node (where the beginner probe clips on)
    d.reach = d.drvStage ? (d.outJack ? 'jack' : 'out') : d.res ? 'res' : d.pulse ? 'trig' : 'none';
    d.issues = issues;
    return d;
  }

  // which steps are complete for a board
  function stepDone(board, step) {
    return PARTS.filter(p => p.step === step).every(p => board.parts[p.ref].placed);
  }

  const api = { PARTS, BY_REF, TESTPOINTS, NETS, STEPS, parseValue, fmtValue, emptyBoard, fullBoard, boardUpToStep, cloneBoard, analyze, stepDone };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.D1Y = Object.assign(root.D1Y || {}, { circuit: api });
})(typeof window !== 'undefined' ? window : globalThis);
