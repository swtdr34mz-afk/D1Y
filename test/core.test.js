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
const E = require('../src/engage.js');
const MI = require('../src/midi.js');
const CH = require('../src/chaos.js');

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
    const sig = C.bendRoles(k.id).map((r, i) => r === 's' ? i : -1).filter(i => i >= 0);
    all.bends = []; for (let a = 0; a < 5; a++) for (let c = a + 1; c < 5; c++) all.bends.push([sig[a], sig[c]]);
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

t('daily: same pick for the same day, scrambled but solvable start', () => {
  const seen = new Set();
  let prev = null;
  for (let i = 0; i < 60; i++) {
    const key = E.dayKey(new Date(Date.UTC(2026, 11, 1 + i)));
    const a = E.daily(key), b = E.daily(key);
    assert.deepStrictEqual(a, b);
    const task = T.find(a.kit, a.id);
    assert.ok(task && task.kind === 'target', key);
    if (prev) assert.ok(prev.kit + prev.id !== a.kit + a.id || i % E.pool().length === 0, 'no repeat ' + key);
    seen.add(a.kit + ':' + a.id); prev = a;
    const sb = E.dailyBoard(a);
    assert.deepStrictEqual(sb, E.dailyBoard(a), 'deterministic board');
    assert.ok(T.evaluate(a.kit, task, sb).score < 100, 'not solved at start ' + key);
    const k = C.kit(a.kit);
    for (const p of k.PARTS.filter(p => p.kind === 'toggle')) assert.ok(sb.pots[p.ref] === 0 || sb.pots[p.ref] === 1, 'toggle stays a toggle');
    // the target itself is reachable from this board: copy target pots + parts
    const tb = T.targetBoard(a.kit, task);
    assert.strictEqual(T.evaluate(a.kit, task, tb).score, 100, 'target scores 100 ' + a.id);
  }
  assert.strictEqual(seen.size, E.pool().length, 'every target shows up');
});

t('daily: streak counting', () => {
  const s = E.newStreak();
  assert.ok(E.markSolved(s, '2026-12-01'));
  assert.ok(!E.markSolved(s, '2026-12-01'), 'twice a day counts once');
  E.markSolved(s, '2026-12-02'); E.markSolved(s, '2026-12-03');
  assert.strictEqual(s.streak, 3); assert.strictEqual(E.liveStreak(s, '2026-12-04'), 3);
  assert.strictEqual(E.liveStreak(s, '2026-12-05'), 0, 'missed a day');
  E.markSolved(s, '2026-12-06');
  assert.strictEqual(s.streak, 1); assert.strictEqual(s.best, 3); assert.strictEqual(s.days, 4);
  E.markSolved(s, '2027-01-01'); assert.strictEqual(s.streak, 1);
  const y = E.newStreak(); E.markSolved(y, '2026-12-31'); E.markSolved(y, '2027-01-01'); assert.strictEqual(y.streak, 2, 'over new year');
});

t('badges + rank', () => {
  const empty = E.facts({});
  assert.deepStrictEqual(E.earned(empty), []);
  assert.strictEqual(E.rank(empty).level, 1);
  const builds = {}; for (const k of KITS) builds[k.id] = { done: true, board: C.fullBoard(k) };
  const scores = {}; for (const k of KITS) for (const x of T.tasks(k.id)) scores[k.id + ':' + x.id] = 100;
  const found = { kick: {} }; for (let i = 0; i < 20; i++) found.kick['p' + i] = 'fold';
  const full = E.facts({ builds, scores, found, school: { best: 5 }, stats: { modded: 1, presets: 2, recs: 1, smoke: 1, chaosSet: Array.from({ length: 14 }, (_, i) => 'c' + i) }, daily: { best: 8, days: 30, streak: 8, last: '2026-12-01' } });
  assert.strictEqual(E.earned(full).length, E.BADGES.length, 'everything earnable');
  assert.strictEqual(E.rank(full).level, E.RANKS.length, 'top rank reachable');
  const ids = E.BADGES.map(b => b.id); assert.strictEqual(new Set(ids).size, ids.length);
  for (const b of E.BADGES) assert.ok(b.name.en && b.name.de && b.desc.en && b.desc.de, b.id);
  // ranks climb with points
  let last = 0; for (const r of E.RANKS) { assert.ok(r.at >= last); last = r.at; }
});

t('recorder: mixdown + wav', () => {
  const hitW = new Float32Array(4800).map((_, i) => Math.sin(i / 5) * Math.exp(-i / 900));
  const ev = []; for (let i = 0; i < 40; i++) ev.push({ wave: hitW, at: i * 0.25, gain: 0.9 });
  const mix = E.mixdown(ev, 10.5, 48000);
  assert.strictEqual(mix.length, 504000);
  let pk = 0; for (const x of mix) { assert.ok(isFinite(x)); pk = Math.max(pk, Math.abs(x)); }
  assert.ok(pk > 0.3 && pk <= 1, 'peak ' + pk);
  const w = new DataView(E.wav(mix, 48000));
  assert.strictEqual(String.fromCharCode(w.getUint8(0), w.getUint8(1), w.getUint8(2), w.getUint8(3)), 'RIFF');
  assert.strictEqual(w.getUint32(24, true), 48000);
  assert.strictEqual(w.byteLength, 44 + mix.length * 2);
});

t('midi: parse, note maps, learn', () => {
  assert.deepStrictEqual(MI.parse([0x99, 36, 100]), { type: 'on', ch: 10, note: 36, vel: 100 });
  assert.strictEqual(MI.parse([0x99, 36, 0]).type, 'off', 'note-on velocity 0 is note-off');
  assert.deepStrictEqual(MI.parse([0xB0, 74, 64]), { type: 'cc', ch: 1, cc: 74, val: 64 });
  assert.strictEqual(MI.parse([0xF8]).type, 'clock'); assert.strictEqual(MI.parse([0xFA]).type, 'start'); assert.strictEqual(MI.parse([0xFC]).type, 'stop');
  const cfg = MI.defaults();
  assert.strictEqual(MI.voiceForNote(cfg, 36), 'kick'); assert.strictEqual(MI.voiceForNote(cfg, 38), 'snare'); assert.strictEqual(MI.voiceForNote(cfg, 42), 'hats'); assert.strictEqual(MI.voiceForNote(cfg, 60), null);
  MI.learnNote(cfg, 'fm', 36);
  assert.strictEqual(MI.voiceForNote(cfg, 36), 'fm', 'a learned note moves to its new voice');
  assert.ok(!cfg.notesIn.kick.includes(36));
  assert.strictEqual(MI.noteName(60), 'C4'); assert.strictEqual(MI.noteName(36), 'C2');
  assert.deepStrictEqual(MI.noteOn(10, 36, 200), [0x99, 36, 127]); assert.deepStrictEqual(MI.noteOff(1, 38), [0x80, 38, 0]);
  const m = MI.merge({ outCh: 3, cv: { on: true, ch: { clk: 2 } } });
  assert.strictEqual(m.outCh, 3); assert.strictEqual(m.cv.ch.clk, 2); assert.strictEqual(m.cv.ch.o1, -1); assert.strictEqual(m.cv.level, 0.8); assert.ok(m.notesIn.kick.length);
  assert.deepStrictEqual(MI.merge('junk'), MI.defaults());
});

t('midi: clock follower steps every 6 ticks and reads the tempo', () => {
  const f = MI.clockFollower();
  const ms = 60000 / (128 * 24);
  let steps = 0, t0 = 1000;
  for (let i = 0; i < 24; i++) f.tick(t0 + i * ms); // not started: no steps
  f.start();
  const at = [];
  for (let i = 0; i < 96; i++) if (f.tick(t0 + (24 + i) * ms)) { steps++; at.push(i); }
  assert.strictEqual(steps, 16, 'four beats = 16 steps');
  assert.strictEqual(at[0], 0, 'first tick after start is step 1');
  assert.ok(Math.abs(f.bpm() - 128) < 0.5, 'bpm ' + f.bpm());
  f.stop(); assert.ok(!f.tick(t0 + 200 * ms));
});

t('underground: every connection of every kit, with every part, stays finite', () => {
  for (const k of KITS) {
    const roles = C.bendRoles(k.id);
    assert.strictEqual(roles.filter(r => r === 'V').length, 1); assert.strictEqual(roles.filter(r => r === 'G').length, 1);
    const seen = new Set();
    for (let a = 0; a < C.BEND_POINTS; a++) for (let b = a + 1; b < C.BEND_POINTS; b++) for (const type of C.BEND_TYPES) {
      const info = C.bendEffect(k.id, a, b, type);
      assert.ok(info.fx && ['ok', 'odd', 'danger'].includes(info.sense), k.id + a + b + type);
      if (info.sense !== 'ok') assert.ok(info.why && info.why.en && info.why.de, 'warning text ' + info.fx);
      seen.add(info.fx);
      if (type === 'wire' || type === 'diode' || type === 'ldr') {
        const bd = C.fullBoard(k); bd.bends = [[a, b, type]]; bd.ug = { lamp: 0.9 };
        const w = S.renderHit(k, C.analyze(k, bd), 'jack', { hitSeed: a * 7 + b });
        for (const x of w) assert.ok(Number.isFinite(x) && Math.abs(x) <= 1, `${k.id} B${a}-B${b} ${type}`);
      }
    }
    assert.ok(seen.size >= 18, k.id + ' has lots of different results: ' + seen.size);
    // a dead short is silent and flagged
    const vg = [roles.indexOf('V'), roles.indexOf('G')];
    const bd = C.fullBoard(k); bd.bends = [[vg[0], vg[1], 'wire']];
    const d = C.analyze(k, bd);
    assert.ok(d.dead);
    assert.ok(S.peak(S.renderHit(k, d, 'jack', { clean: true })) < 0.01, 'short = silence');
    assert.ok(CH.sanity(k, bd).some(w => w.level === 'danger'), 'short gets a warning');
    // a decoupling cap across the rails makes sense of nothing – but kills the hum
    bd.bends = [[vg[0], vg[1], 'cap']]; bd.parts.C5.placed = false;
    assert.ok(!C.analyze(k, bd).hum && CH.sanity(k, bd).some(w => w.key.startsWith('bend:')));
  }
});

t('underground: absurd part values, voltage, heat – never NaN, always warned', () => {
  for (const k of KITS) {
    for (const f of [1e-6, 1e-3, 1e3, 1e6]) {
      const b = C.fullBoard(k);
      for (const p of k.PARTS) if (['res', 'film', 'cer', 'elec'].includes(p.kind)) b.parts[p.ref].value = String(C.parseValue(p.value) * f);
      const d = C.analyze(k, b);
      const w = S.renderHit(k, d, d.reach === 'none' ? 'jack' : d.reach, { hitSeed: 3 });
      assert.ok(w.length < 48000 * 4, k.id + ' length ' + w.length);
      for (const x of w) assert.ok(Number.isFinite(x) && Math.abs(x) <= 1, `${k.id} ×${f}`);
      assert.ok(CH.sanity(k, b).length > 0, k.id + ' warns about ×' + f);
    }
    for (const volt of [5, 6, 9, 15, 18]) {
      const b = C.fullBoard(k); b.ug = { volt };
      const w = S.renderHit(k, C.analyze(k, b), 'jack', { hitSeed: volt });
      for (const x of w) assert.ok(Number.isFinite(x) && Math.abs(x) <= 1, k.id + ' ' + volt + 'V');
      const warn = CH.sanity(k, b);
      if (volt >= 17) assert.ok(warn.some(x => x.level === 'danger' && x.burn), 'overvolt burns');
      if (volt === 12) assert.strictEqual(warn.length, 0);
    }
    const fresh = C.fullBoard(k);
    assert.deepStrictEqual(CH.sanity(k, fresh), [], k.id + ' a stock board is sane');
    // a flipped electrolytic and a flipped chip are dangerous, a burnt chip is silent
    const b = C.fullBoard(k); b.parts.C5.flipped = true;
    assert.ok(CH.sanity(k, b).some(x => x.ref === 'C5' && x.burn));
    const chip = k.PARTS.find(p => p.kind.startsWith('dip'));
    if (chip) {
      const c = C.fullBoard(k); c.ug = { burnt: { [chip.ref]: true } };
      const d = C.analyze(k, c);
      assert.ok(S.peak(S.renderHit(k, d, 'jack', { clean: true })) < 0.05 || !d.outJack || !d.complete || d.reach !== 'jack', k.id + ' burnt chip kills it');
    }
    // heat moves the sound
    const r = k.PARTS.find(p => p.kind === 'res' && p.step > 2);
    const hb = C.fullBoard(k); hb.ug = { heat: { [r.ref]: 1 } };
    assert.ok(C.isModded(hb));
    // surprise me never burns anything
    for (let i = 0; i < 20; i++) {
      const rr = S.DSP.rng(i + 1), sb = CH.surprise(k, C.fullBoard(k), () => (rr() + 1) / 2 * 0.999);
      assert.ok(!CH.sanity(k, sb).some(x => x.burn), 'surprise is safe');
      for (const x of S.renderHit(k, C.analyze(k, sb), 'jack', { hitSeed: i })) assert.ok(Number.isFinite(x) && Math.abs(x) <= 1);
    }
  }
});

console.log(`\n${n} tests passed`);
