// D1Y core tests: circuit analysis, sound engine, school logic, test-mode tasks.
// Run: node test/core.test.js
'use strict';
const assert = require('assert');
const C = require('../src/circuit.js');
globalThis.D1Y = { circuit: C };
const S = require('../src/synth.js');
const SC = require('../src/school.js');
const T = require('../src/challenges.js');
const LS = require('../src/lessons.js');

let n = 0;
function t(name, fn) { fn(); n++; console.log('ok  ' + name); }
const SR = 48000;

t('values parse and format', () => {
  assert.strictEqual(C.parseValue('4.7k'), 4700);
  assert.ok(Math.abs(C.parseValue('33n') - 33e-9) < 1e-15);
  assert.ok(Math.abs(C.parseValue('1u') - 1e-6) < 1e-12);
  assert.strictEqual(C.parseValue('2.2M'), 2.2e6);
  assert.strictEqual(C.fmtValue(47000, 'Ω'), '47kΩ');
});

t('every step places parts and the kit has 7 steps', () => {
  for (let s = 1; s <= C.STEPS; s++) assert.ok(C.PARTS.some(p => p.step === s), 'step ' + s);
  assert.strictEqual(LS.STEPS.length, C.STEPS);
  for (const p of C.PARTS) assert.ok(LS.ROLES[p.ref], 'role text for ' + p.ref);
});

t('nets only reference existing pads', () => {
  globalThis.D1Y.circuit = C;
  const A = require('../src/art.js');
  for (const net of C.NETS) for (const pad of net.pads) {
    if (pad.startsWith('TP')) continue;
    const [ref, p] = pad.split('.');
    assert.ok(C.BY_REF[ref], 'part ' + ref);
    assert.ok(A.PADS[C.BY_REF[ref].kind][p], 'pad ' + pad);
  }
});

t('beginner steps: sound grows step by step', () => {
  const reach = [];
  for (let s = 0; s <= 7; s++) reach.push(C.analyze(C.boardUpToStep(s)).reach);
  assert.deepStrictEqual(reach, ['none', 'none', 'trig', 'res', 'res', 'res', 'out', 'jack']);
  assert.ok(C.analyze(C.boardUpToStep(1)).led, 'LED lights after step 1');
  assert.ok(!C.analyze(C.boardUpToStep(0)).led);
  const blip = C.analyze(C.boardUpToStep(3)), boom = C.analyze(C.boardUpToStep(4));
  const a = S.renderHit(blip, 'auto'), b = S.renderHit(boom, 'auto');
  assert.ok(S.decayTime(a, SR) < 0.12, 'step 3 is a blip: ' + S.decayTime(a, SR));
  assert.ok(S.decayTime(b, SR) > 0.5, 'step 4 booms: ' + S.decayTime(b, SR));
});

t('default kick sits around 49 Hz and the engine hits that pitch', () => {
  const d = C.analyze(C.fullBoard());
  assert.ok(d.f0 > 45 && d.f0 < 53, 'f0 ' + d.f0);
  const a = S.renderHit(d, 'jack');
  const f = S.zcFreq(a, SR, Math.round(SR * 0.15), Math.round(SR * 0.4));
  assert.ok(Math.abs(f - d.f0) < 3, 'measured ' + f);
  assert.ok(S.peak(a) > 0.5 && S.peak(a) <= 1.0001);
});

t('punch: pitch starts high and falls', () => {
  const d = C.analyze(C.fullBoard());
  const a = S.renderHit(d, 'jack');
  const early = S.zcFreq(a, SR, 0, Math.round(SR * 0.03));
  assert.ok(early > d.f0 * 1.5, 'early ' + early);
  const b = C.fullBoard(); b.parts.D1.flipped = true;
  const d2 = C.analyze(b);
  assert.ok(!d2.punchOn && d2.issues.includes('d1-flipped'));
});

t('pitch law: doubling both caps halves the pitch', () => {
  const b = C.fullBoard(); const f1 = C.analyze(b).f0;
  b.parts.C2.value = '68n'; b.parts.C3.value = '68n';
  const f2 = C.analyze(b).f0;
  assert.ok(Math.abs(f2 / f1 - 33 / 68) < 0.01);
});

t('faults: reversed chip is silent at the jack, missing decoupling hums', () => {
  const b = C.fullBoard(); b.parts.U1.flipped = true;
  const d = C.analyze(b);
  assert.strictEqual(S.peak(S.renderHit(d, 'jack')), 0);
  assert.ok(S.peak(S.renderHit(d, 'trig')) > 0.3, 'TP1 still clicks');
  const h = C.fullBoard(); h.parts.C5.placed = false;
  const dh = C.analyze(h);
  assert.ok(dh.hum);
  const tail = S.renderHit(dh, 'jack', { seconds: 2.2 });
  assert.ok(S.rms(tail, Math.round(SR * 1.9), Math.round(SR * 2.1)) > 0.02, 'hum audible in the tail');
  const n0 = S.renderHit(C.analyze(C.fullBoard()), 'jack', { seconds: 2.2 });
  assert.ok(S.rms(n0, Math.round(SR * 1.9), Math.round(SR * 2.1)) < 0.01, 'clean board is quiet');
});

t('renders are finite and deterministic', () => {
  const d = C.analyze(C.fullBoard());
  const a = S.renderHit(d, 'jack'), b = S.renderHit(d, 'jack');
  for (let i = 0; i < a.length; i++) { assert.ok(Number.isFinite(a[i])); assert.strictEqual(a[i], b[i]); }
  // extreme values stay stable
  const x = C.fullBoard(); x.parts.C2.value = '10n'; x.parts.C3.value = '10n'; x.pots.RV1 = 0; x.pots.RV3 = 1; x.pots.RV4 = 1; x.parts.R7.value = '4.7k';
  const y = S.renderHit(C.analyze(x), 'jack');
  for (const v of y) assert.ok(Number.isFinite(v) && Math.abs(v) <= 1.0001);
});

t('school: levels go up on right and down on wrong answers', () => {
  const st = SC.newState();
  let r = 0.3; const rand = () => (r = (r * 16807 + 0.12345) % 1);
  for (let i = 0; i < 12; i++) { const q = SC.pick(st, rand); SC.answer(st, q, true); }
  assert.strictEqual(SC.level(st), 5);
  for (let i = 0; i < 3; i++) { const q = SC.pick(st, rand); SC.answer(st, q, false); }
  assert.ok(SC.level(st) <= 4);
  assert.strictEqual(SC.level(SC.newState()), 1);
});

t('school: every question is well formed, generators too', () => {
  let r = 0.7; const rand = () => (r = (r * 16807 + 0.12345) % 1);
  for (const q0 of SC.BANK) {
    for (let k = 0; k < (q0.gen ? 30 : 1); k++) {
      const q = q0.gen ? SC.generate(q0.gen, rand) : q0;
      assert.ok(q.q.en && q.q.de && q.why.en && q.why.de, q.id);
      if (q.type === 'listen') { assert.ok(q.A && q.B && (q.ok === 0 || q.ok === 1)); continue; }
      assert.ok(q.a.length >= 2 && q.ok >= 0 && q.ok < q.a.length, q.id);
      const ens = q.a.map(x => x.en); assert.strictEqual(new Set(ens).size, ens.length, 'unique answers ' + q.id + ' ' + ens);
    }
  }
  for (let lv = 1; lv <= 5; lv++) assert.ok(SC.BANK.filter(q => q.lvl === lv).length >= 4, 'level ' + lv);
});

t('school: resistor generator answer matches the bands', () => {
  globalThis.D1Y.circuit = C;
  const A = require('../src/art.js');
  let r = 0.11; const rand = () => (r = (r * 16807 + 0.12345) % 1);
  const BANDS = ['#151515', '#6b3a1e', '#c4261d', '#e8701e', '#f2c81d', '#2f8f3a', '#2457b8', '#7d3fa6', '#8a8a8a', '#f2f2f2'];
  for (let i = 0; i < 40; i++) {
    const q = SC.generate('bands', rand);
    const b = A.bands(String(q.value));
    const v = (BANDS.indexOf(b[0]) * 10 + BANDS.indexOf(b[1])) * Math.pow(10, BANDS.indexOf(b[2]));
    assert.strictEqual(v, q.value);
  }
});

t('listen questions really differ in the stated way', () => {
  const mk = m => { const b = C.fullBoard(); for (const r in m.parts || {}) b.parts[r].value = m.parts[r]; Object.assign(b.pots, m.pots || {}); return C.analyze(b); };
  const q = id => SC.BANK.find(x => x.id === id);
  let a = mk(q('listen-decay').A), b = mk(q('listen-decay').B); assert.ok(a.tau > b.tau);
  a = mk(q('listen-punch').A); b = mk(q('listen-punch').B); assert.ok(b.punch > a.punch);
  a = mk(q('listen-caps').A); b = mk(q('listen-caps').B); assert.ok(b.f0 < a.f0);
  a = mk(q('listen-c1').A); b = mk(q('listen-c1').B); assert.ok(b.pulseTau > a.pulseTau);
});

t('test mode: start boards fail, target boards pass', () => {
  for (const task of T.TASKS) {
    const s = T.evaluate(task, T.startBoard(task));
    assert.ok(!s.done, task.id + ' must not be solved at the start');
    if (task.kind === 'target') {
      const e = T.evaluate(task, T.targetBoard(task));
      assert.ok(e.done, task.id + ' target should pass, score ' + e.score + ' f0 ' + e.d.f0.toFixed(1) + ' tau ' + e.d.tau.toFixed(3) + ' punch ' + e.d.punch.toFixed(2) + ' drive ' + e.d.drive.toFixed(1));
      assert.ok(task.title.de && task.brief.de && task.hint.de);
    }
  }
});

t('test mode: repairs pass once the fault is fixed', () => {
  const fix = {
    'fix-silent': b => { b.parts.U1.flipped = false; },
    'fix-punch': b => { b.parts.D1.flipped = false; },
    'fix-mud': b => { b.parts.C2.value = '33n'; },
    'fix-hum': b => { b.parts.C6.placed = true; },
    'fix-blip': b => { b.parts.R2.placed = true; },
  };
  for (const task of T.TASKS.filter(x => x.kind === 'repair')) {
    const b = T.startBoard(task); fix[task.id](b);
    assert.ok(T.evaluate(task, b).done, task.id);
  }
});


t('school: shuffled answers keep the right answer', () => {
  for (let i = 0; i < 300; i++) {
    const s = SC.newState(); s.skill = 1 + (i % 5);
    const q = SC.pick(s);
    if (q.type !== 'mc' || q.id.startsWith('gen')) continue;
    const orig = SC.BANK.find(x => x.id === q.id);
    assert.strictEqual(q.a[q.ok].en, orig.a[orig.ok].en, q.id);
  }
});
console.log(`\n${n} tests passed`);
