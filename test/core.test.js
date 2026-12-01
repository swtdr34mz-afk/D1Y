// D1Y core tests: every kit's circuit, sound, lessons, tasks, layout; school logic.
// Run: node test/core.test.js
'use strict';
const assert = require('assert');
const C = require('../src/circuit.js');
const S = require('../src/synth.js');
for (const k of ['kick', 'snare', 'hats', 'fm', 'seq']) require('../src/kits/' + k + '.js');
const A = require('../src/art.js');
const LS = require('../src/lessons.js');
const SC = require('../src/school.js');
const T = require('../src/challenges.js');

let n = 0;
function t(name, fn) { fn(); n++; console.log('ok  ' + name); }
const SR = 48000;
const KITS = C.kits();

t('values parse and format', () => {
  assert.strictEqual(C.parseValue('4.7k'), 4700);
  assert.ok(Math.abs(C.parseValue('33n') - 33e-9) < 1e-15);
  assert.ok(Math.abs(C.parseValue('5.6n') - 5.6e-9) < 1e-15);
  assert.strictEqual(C.parseValue('2.2M'), 2.2e6);
  assert.strictEqual(C.fmtValue(47000, 'Ω'), '47kΩ');
});

t('five kits are registered in order', () => {
  assert.deepStrictEqual(KITS.map(k => k.id), ['kick', 'snare', 'hats', 'fm', 'seq']);
});

for (const k of KITS) {
  t(`${k.id}: parts unique, lessons and roles complete`, () => {
    const refs = k.PARTS.map(p => p.ref);
    assert.strictEqual(new Set(refs).size, refs.length, 'duplicate refs');
    assert.strictEqual(k.LESSONS.length, k.STEPS, 'one lesson per step');
    for (let s = 1; s <= k.STEPS; s++) assert.ok(k.PARTS.some(p => p.step === s), 'step ' + s);
    for (const L of k.LESSONS) if (L) for (const key of ['title', 'intro', 'done', 'tip']) assert.ok(L[key].en && L[key].de, key);
    for (const p of k.PARTS) assert.ok(LS.role(k, p.ref), 'role for ' + p.ref);
    for (const p of k.PARTS) assert.ok(A.PADS[p.kind] && A.FOOT[p.kind], 'art for kind ' + p.kind);
    for (const p of k.PARTS) if (p.choices) assert.ok(p.choices.includes(p.value), p.ref + ' default value in choices');
  });

  t(`${k.id}: nets reference real pads`, () => {
    for (const net of k.NETS) for (const pad of net.pads) {
      if (pad.startsWith('TP')) { assert.ok(k.TESTPOINTS.find(x => x.ref === pad), pad); continue; }
      const [ref, p] = pad.split('.');
      assert.ok(k.BY_REF[ref], `${k.id} net part ${ref}`);
      assert.ok(A.PADS[k.BY_REF[ref].kind][p], `${k.id} pad ${pad}`);
    }
  });

  t(`${k.id}: layout – nothing overlaps, everything on the board`, () => {
    const boxes = A.layoutBoxes(k);
    const bad = [];
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if ((a.own || a.id) === (b.own || b.id)) continue;
      if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) bad.push(a.id + ' × ' + b.id);
    }
    for (const b of boxes) if (b.x0 < 44 || b.x1 > 1156 || b.y0 < 44 || b.y1 > 656) bad.push(b.id + ' off board');
    assert.deepStrictEqual(bad, [], k.id + ' overlaps');
  });

  t(`${k.id}: underground – mod pads and bend points sit on free board space`, () => {
    const boxes = A.layoutBoxes(k), sp = A.modSpots(k);
    assert.strictEqual(Object.keys(sp.mods).length, k.MODS.length, 'every mod has a pad');
    assert.strictEqual(sp.bends.length, C.BEND_POINTS);
    const mine = Object.values(sp.mods).map(m => ({ x0: m.x - 20, x1: m.x + 20, y0: m.y - 34, y1: m.y + 20 })).concat(sp.bends.map(b => ({ x0: b.x - 13, x1: b.x + 13, y0: b.y - 28, y1: b.y + 13 })));
    for (const m of mine) for (const b of boxes) assert.ok(!(m.x0 < b.x1 && b.x0 < m.x1 && m.y0 < b.y1 && b.y0 < m.y1), k.id + ' spot overlaps ' + b.id);
    for (let i = 0; i < mine.length; i++) for (let j = i + 1; j < mine.length; j++) { const a = mine[i], c = mine[j]; assert.ok(!(a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1), k.id + ' spots overlap each other'); }
  });

  t(`${k.id}: every mod changes the sound, bends stay safe`, () => {
    assert.ok(k.MODS.length >= 3);
    const base = C.fullBoard(k);
    const w0 = S.renderHit(k, C.analyze(k, base), 'jack');
    for (const m of k.MODS) {
      assert.ok(m.title.de && m.note.de && m.note.en, m.id);
      for (const v of [0, 1]) {
        const b = C.fullBoard(k); b.mods = { [m.id]: v };
        const d = C.analyze(k, b);
        const w = S.renderHit(k, d, 'jack');
        let diff = 0; for (let i = 0; i < Math.min(w.length, w0.length); i++) diff = Math.max(diff, Math.abs(w[i] - w0[i]));
        assert.ok(diff > 0.02 || w.length !== w0.length, `${m.id}@${v} audible`);
        for (const x of w) assert.ok(Number.isFinite(x) && Math.abs(x) <= 1);
      }
    }
    // all mods + all ten bend wires at once: still finite, still limited
    const all = C.fullBoard(k); all.mods = {}; for (const m of k.MODS) all.mods[m.id] = 1;
    all.bends = []; for (let a = 0; a < 5; a++) for (let c = a + 1; c < 5; c++) all.bends.push([a, c]);
    const da = C.analyze(k, all);
    assert.strictEqual(new Set(da.bends.map(x => x.fx)).size, 10, 'ten different bend effects');
    for (const x of S.renderHit(k, da, 'jack')) assert.ok(Number.isFinite(x) && Math.abs(x) <= 1);
  });

  t(`${k.id}: building step by step, every step makes something new to hear`, () => {
    let prev = null;
    for (let s = 1; s <= k.STEPS; s++) {
      const d = C.analyze(k, C.boardUpToStep(k, s));
      assert.ok(d.led, 'LED after step ' + s);
      if (s >= 2) assert.notStrictEqual(d.reach, 'none', `step ${s} has something to hear`);
      const sig = d.reach + JSON.stringify(d.freqs || '');
      if (prev && k.id !== 'kick') assert.notStrictEqual(sig, prev, `${k.id} step ${s} changes what you hear`);
      prev = sig;
    }
    const full = C.analyze(k, C.fullBoard(k));
    assert.strictEqual(full.reach, 'jack');
    assert.ok(full.complete && full.outJack && full.issues.length === 0, 'full board is clean: ' + full.issues);
  });

  t(`${k.id}: renders are finite, loud enough and deterministic`, () => {
    const d = C.analyze(k, C.fullBoard(k));
    const a = S.renderHit(k, d, 'jack'), b = S.renderHit(k, d, 'jack');
    assert.ok(S.peak(a) > 0.3 && S.peak(a) <= 1.0001, 'peak ' + S.peak(a));
    for (let i = 0; i < a.length; i++) { assert.ok(Number.isFinite(a[i])); assert.strictEqual(a[i], b[i]); }
    for (const tp of k.TESTPOINTS) {
      const w = S.renderHit(k, d, tp.node);
      for (const v of w) assert.ok(Number.isFinite(v));
      assert.ok(S.peak(w) > 0.05, tp.ref + ' has signal');
    }
    for (const val of [0, 1]) {
      const x = C.fullBoard(k); for (const r in x.pots) if (r.startsWith('RV')) x.pots[r] = val;
      for (const v of S.renderHit(k, C.analyze(k, x), 'jack')) assert.ok(Number.isFinite(v) && Math.abs(v) <= 1.0001);
    }
  });

  t(`${k.id}: tasks – start boards fail, targets reachable, repairs fixable`, () => {
    assert.ok(k.TASKS.length >= 3);
    for (const task of k.TASKS) {
      assert.ok(task.title.de && task.brief.de && task.hint.de, task.id);
      assert.ok(!T.evaluate(k.id, task, T.startBoard(k.id, task)).done, task.id + ' must not be solved at the start');
      if (task.kind === 'target') {
        const e = T.evaluate(k.id, task, T.targetBoard(k.id, task));
        assert.ok(e.done, `${task.id} target should pass, score ${e.score} ${JSON.stringify(task.checks(e.d).map(c => +(+c.v).toFixed(3)))}`);
      } else {
        const b = T.startBoard(k.id, task), f = C.fullBoard(k);
        for (const r in task.start.parts || {}) b.parts[r] = Object.assign({}, f.parts[r]);
        assert.ok(T.evaluate(k.id, task, b).done, task.id + ' fixable');
      }
    }
  });
}

t('kick: pitch law, TUNE direction, default pitch', () => {
  const k = C.kit('kick');
  const b = C.fullBoard(k); const f1 = C.analyze(k, b).f0;
  assert.ok(f1 > 45 && f1 < 53);
  const a = S.renderHit(k, C.analyze(k, b), 'jack');
  assert.ok(Math.abs(S.zcFreq(a, SR, Math.round(SR * 0.15), Math.round(SR * 0.4)) - f1) < 3);
  b.parts.C2.value = '68n'; b.parts.C3.value = '68n';
  assert.ok(Math.abs(C.analyze(k, b).f0 / f1 - 33 / 68) < 0.01);
  const up = C.fullBoard(k); up.pots.RV1 = 1;
  assert.ok(C.analyze(k, up).f0 > f1, 'TUNE up = higher');
});

t('kick: reversed chip is silent at the jack, missing decoupling hums', () => {
  const k = C.kit('kick');
  const b = C.fullBoard(k); b.parts.U1.flipped = true;
  const d = C.analyze(k, b);
  assert.ok(S.peak(S.renderHit(k, d, 'jack')) < 0.03, 'only hiss and hum left');
  assert.ok(S.peak(S.renderHit(k, d, 'trig')) > 0.3);
  const h = C.fullBoard(k); h.parts.C5.placed = false;
  const tail = S.renderHit(k, C.analyze(k, h), 'jack', { seconds: 2.2 });
  assert.ok(S.rms(tail, Math.round(SR * 1.9), Math.round(SR * 2.1)) > 0.02);
});

t('snare: noise makes it brighter, TONE moves the high-pass', () => {
  const k = C.kit('snare');
  const d = C.analyze(k, C.fullBoard(k));
  assert.ok(d.f1 > 150 && d.f1 < 210, 'body ' + d.f1);
  const body = S.renderHit(k, d, 'body'), all = S.renderHit(k, d, 'jack');
  assert.ok(S.brightness(all, SR) > S.brightness(body, SR) * 3, S.brightness(all, SR) + ' vs ' + S.brightness(body, SR));
  const hi = C.fullBoard(k); hi.pots.RV4 = 1;
  assert.ok(C.analyze(k, hi).hpf > d.hpf);
});

t('hats: six oscillators, open is longer than closed', () => {
  const k = C.kit('hats');
  const d = C.analyze(k, C.fullBoard(k));
  assert.strictEqual(d.oscN, 6);
  assert.strictEqual(new Set(d.freqs.map(f => Math.round(f))).size, 6);
  const o = C.fullBoard(k); o.pots.SW1 = 1;
  assert.ok(C.analyze(k, o).tau > d.tau * 4);
  assert.ok(S.brightness(S.renderHit(k, d, 'jack'), SR) > 0.5, 'hats are bright');
});

t('fm: FM adds brightness, ratio follows RATIO', () => {
  const k = C.kit('fm');
  const plain = C.fullBoard(k); plain.pots.RV3 = 0;
  const rich = C.fullBoard(k); rich.pots.RV3 = 0.9;
  assert.ok(S.brightness(S.renderHit(k, C.analyze(k, rich), 'jack'), SR) > S.brightness(S.renderHit(k, C.analyze(k, plain), 'jack'), SR));
  const r1 = C.fullBoard(k); r1.pots.RV2 = 0; const r2 = C.fullBoard(k); r2.pots.RV2 = 1;
  assert.ok(C.analyze(k, r2).ratio > C.analyze(k, r1).ratio * 3);
});

t('seq: clock about 110 BPM, pattern follows the switches, mixer plays a beat', () => {
  const k = C.kit('seq');
  const d = C.analyze(k, C.fullBoard(k));
  assert.ok(d.bpm > 100 && d.bpm < 120, 'bpm ' + d.bpm);
  const clicks = a => { let c = 0, on = false; for (const v of a) { if (Math.abs(v) > 0.3 && !on) { c++; on = true; } else if (Math.abs(v) < 0.05) on = false; } return c; };
  const all = C.fullBoard(k); all.pots.SW1 = all.pots.SW2 = all.pots.SW3 = all.pots.SW4 = 1;
  const one = C.fullBoard(k); one.pots.SW1 = 1; one.pots.SW2 = one.pots.SW3 = one.pots.SW4 = 0;
  const ca = clicks(S.renderHit(k, C.analyze(k, all), 'pattern')), co = clicks(S.renderHit(k, C.analyze(k, one), 'pattern'));
  assert.ok(ca >= 14 && Math.abs(ca / co - 4) < 0.6, `clicks ${ca} vs ${co}`);
  assert.ok(S.rms(S.renderHit(k, d, 'jack')) > 0.05);
});

t('bends: each pair of a kit maps to its own effect, every effect works alone', () => {
  for (const fx of C.BEND_FX) {
    const k = C.kit('kick'); const d = C.analyze(k, C.fullBoard(k)); d.bends = [{ fx, amount: 0.8 }];
    const w = S.renderHit(k, d, 'jack');
    for (const x of w) assert.ok(Number.isFinite(x) && Math.abs(x) <= 1, fx);
  }
  const maps = C.kits().map(k => JSON.stringify([[0, 1], [2, 4]].map(p => C.bendEffect(k.id, p[0], p[1]).fx)));
  assert.ok(new Set(maps).size > 1, 'kits have different secret maps');
});

t('analog life: every hit differs a little, every build has its own tuning', () => {
  for (const k of KITS) {
    const d = C.analyze(k, C.fullBoard(k));
    const a = S.renderHit(k, d, 'jack', { hitSeed: 1 }), b = S.renderHit(k, d, 'jack', { hitSeed: 2 });
    let diff = 0; for (let i = 0; i < Math.min(a.length, b.length); i++) diff = Math.max(diff, Math.abs(a[i] - b[i]));
    assert.ok(diff > 0.01, k.id + ' takes differ');
    for (const v of a) assert.ok(Number.isFinite(v) && Math.abs(v) <= 1);
  }
  const k = C.kit('kick');
  const ideal = C.analyze(k, C.fullBoard(k)).f0;
  const fs = [];
  for (let seed = 1; seed <= 20; seed++) { const b = C.fullBoard(k); b.seed = seed; fs.push(C.analyze(k, b).f0); }
  assert.ok(new Set(fs.map(f => f.toFixed(2))).size > 15, 'builds differ');
  for (const f of fs) assert.ok(Math.abs(f / ideal - 1) < 0.12, 'within tolerance ' + f);
  // a hit keeps its pitch roughly (drift < 3 %), it does not go out of tune wildly
  const w = S.renderHit(k, C.analyze(k, C.fullBoard(k)), 'jack', { hitSeed: 77 });
  const f = S.zcFreq(w, SR, Math.round(SR * 0.15), Math.round(SR * 0.4));
  assert.ok(Math.abs(f / ideal - 1) < 0.04, 'pitch ' + f);
});

t('school: levels go up on right and down on wrong answers', () => {
  const st = SC.newState();
  let r = 0.3; const rand = () => (r = (r * 16807 + 0.12345) % 1);
  for (let i = 0; i < 12; i++) { const q = SC.pick(st, rand); SC.answer(st, q, true); }
  assert.strictEqual(SC.level(st), 5);
  for (let i = 0; i < 3; i++) { const q = SC.pick(st, rand); SC.answer(st, q, false); }
  assert.ok(SC.level(st) <= 4);
});

t('school: every question is well formed; listen questions differ', () => {
  let r = 0.7; const rand = () => (r = (r * 16807 + 0.12345) % 1);
  const B = SC.bank();
  for (let lv = 1; lv <= 5; lv++) assert.ok(B.filter(q => q.lvl === lv).length >= 5, 'level ' + lv);
  for (const q0 of B) {
    for (let j = 0; j < (q0.gen ? 30 : 1); j++) {
      const q = q0.gen ? SC.generate(q0.gen, rand) : q0;
      assert.ok(q.q.en && q.q.de && q.why.en && q.why.de, q.id);
      if (q.type === 'listen') {
        const k = C.kit(q.kit);
        const da = C.analyze(k, C.modBoard(k, q.A)), db = C.analyze(k, C.modBoard(k, q.B));
        assert.notStrictEqual(JSON.stringify(da), JSON.stringify(db), q.id + ' A and B differ');
        continue;
      }
      assert.ok(q.a.length >= 2 && q.ok >= 0 && q.ok < q.a.length, q.id);
      const ens = q.a.map(x => x.en); assert.strictEqual(new Set(ens).size, ens.length, 'unique answers ' + q.id);
    }
  }
  const ids = B.map(q => q.id); assert.strictEqual(new Set(ids).size, ids.length, 'unique question ids');
});

t('school: shuffled answers keep the right answer; bands match the value', () => {
  const B = SC.bank();
  for (let i = 0; i < 400; i++) {
    const s = SC.newState(); s.skill = 1 + (i % 5);
    const q = SC.pick(s);
    if (q.type !== 'mc' || q.id.startsWith('gen')) continue;
    const orig = B.find(x => x.id === q.id);
    assert.strictEqual(q.a[q.ok].en, orig.a[orig.ok].en, q.id);
  }
  const BANDS = ['#151515', '#6b3a1e', '#c4261d', '#e8701e', '#f2c81d', '#2f8f3a', '#2457b8', '#7d3fa6', '#8a8a8a', '#f2f2f2'];
  let r = 0.11; const rand = () => (r = (r * 16807 + 0.12345) % 1);
  for (let i = 0; i < 40; i++) {
    const q = SC.generate('bands', rand);
    const b = A.bands(String(q.value));
    assert.strictEqual((BANDS.indexOf(b[0]) * 10 + BANDS.indexOf(b[1])) * Math.pow(10, BANDS.indexOf(b[2])), q.value);
  }
});

t('art: every kit draws a scene', () => {
  for (const k of KITS) {
    const svg = A.scene(C.fullBoard(k), { d: C.analyze(k, C.fullBoard(k)), noDefs: true });
    assert.ok(svg.length > 10000 && svg.includes('D1Y · ' + k.name), k.id);
    for (const p of k.PARTS) assert.ok(svg.includes(`data-ref="${p.ref}"`), k.id + ' ' + p.ref);
  }
});

console.log(`\n${n} tests passed`);
