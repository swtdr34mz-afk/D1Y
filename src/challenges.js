// D1Y – test mode: sound targets and repair jobs for the KICK kit.
// Each task gives a starting board and a check on the analysed circuit.

(function (root) {
  'use strict';
  const C = (root.D1Y && root.D1Y.circuit) || (typeof require !== 'undefined' ? require('./circuit.js') : null);
  const L = (en, de) => ({ en, de });

  function base(mods) {
    const b = C.fullBoard();
    mods = mods || {};
    for (const r in mods.parts || {}) Object.assign(b.parts[r], mods.parts[r]);
    Object.assign(b.pots, mods.pots || {});
    return b;
  }
  const inRange = (v, lo, hi) => v >= lo && v <= hi;
  // closeness 0..1 of a value to a range, on a log scale
  function near(v, lo, hi) {
    if (inRange(v, lo, hi)) return 1;
    const x = v < lo ? Math.log(lo / Math.max(v, 1e-6)) : Math.log(v / hi);
    return Math.max(0, 1 - x / Math.log(3));
  }

  const TASKS = [
    // ---- sound targets: tweak pots and part values
    { id: 'deep-boom', kind: 'target', title: L('Deep boom', 'Tiefes Wummern'),
      brief: L('Build a deep, long 808-style boom: pitch 38–48 Hz, decay at least 0.35 s, little punch.', 'Bau ein tiefes, langes Wummern im 808-Stil: Tonhöhe 38–48 Hz, Ausklang mindestens 0,35 s, wenig Punch.'),
      hint: L('DECAY up, or a bigger R2. Bigger C2/C3 go deeper.', 'DECAY auf oder ein größeres R2. Größere C2/C3 gehen tiefer.'),
      start: {}, target: { pots: { RV1: 0.75, RV2: 0.95, RV3: 0.05, RV4: 0.15 }, parts: { R2: { value: '1M' } } },
      score: d => [near(d.f0, 38, 48), near(d.tau, 0.35, 3), d.punch <= 1.3 ? 1 : near(1.3 / d.punch, 1, 9)] },
    { id: 'tight-techno', kind: 'target', title: L('Tight techno kick', 'Knackige Techno-Kick'),
      brief: L('Short and punchy: pitch 50–65 Hz, decay 0.08–0.18 s, strong punch.', 'Kurz und druckvoll: Tonhöhe 50–65 Hz, Ausklang 0,08–0,18 s, kräftiger Punch.'),
      hint: L('DECAY down, PUNCH up, TUNE a bit higher.', 'DECAY runter, PUNCH hoch, TUNE etwas höher.'),
      start: {}, target: { pots: { RV1: 0.15, RV2: 0.1, RV3: 0.8, RV4: 0.3 } },
      score: d => [near(d.f0, 50, 65), near(d.tau, 0.08, 0.18), d.punch >= 2.2 ? 1 : near(d.punch, 2.2, 9)] },
    { id: 'tom', kind: 'target', title: L('Turn it into a tom', 'Mach eine Tom draus'),
      brief: L('The same circuit can be a tom: pitch 90–140 Hz, decay 0.1–0.3 s. Hint: TUNE alone will not get you there.', 'Dieselbe Schaltung kann eine Tom sein: Tonhöhe 90–140 Hz, Ausklang 0,1–0,3 s. Tipp: Mit TUNE allein schaffst du das nicht.'),
      hint: L('Swap C2 and C3 for smaller caps – and give it more DECAY.', 'Tausch C2 und C3 gegen kleinere Kondensatoren – und gib mehr DECAY.'),
      start: {}, target: { parts: { C2: { value: '10n' }, C3: { value: '22n' } }, pots: { RV1: 0.5, RV2: 0.8, RV3: 0.3, RV4: 0.2 } },
      score: d => [near(d.f0, 90, 140), near(d.tau, 0.1, 0.3)] },
    { id: 'dirty', kind: 'target', title: L('Distorted rumble', 'Verzerrtes Grollen'),
      brief: L('Low and dirty: pitch 35–55 Hz, drive at least 6×.', 'Tief und dreckig: Tonhöhe 35–55 Hz, Drive mindestens 6-fach.'),
      hint: L('DRIVE up – or a smaller R7 for even more gain.', 'DRIVE auf – oder ein kleineres R7 für noch mehr Verstärkung.'),
      start: {}, target: { pots: { RV1: 0.6, RV2: 0.6, RV3: 0.4, RV4: 0.9 } },
      score: d => [near(d.f0, 35, 55), d.drive >= 6 ? 1 : near(d.drive, 6, 99)] },

    // ---- repair jobs: something is wrong, find and fix it
    { id: 'fix-silent', kind: 'repair', title: L('Silent module', 'Stummes Modul'),
      brief: L('A customer says: "LED on, but no sound." Probe the test points, find the faulty part and fix it.', 'Ein Kunde sagt: „LED an, aber kein Ton.“ Miss an den Testpunkten, finde das kaputte Bauteil und reparier es.'),
      hint: L('TP1 clicks? Then look at the chip right after it.', 'Klickt TP1? Dann schau dir den Chip direkt danach an.'),
      start: { parts: { U1: { flipped: true } } }, target: {},
      fixed: (d, b) => !b.parts.U1.flipped && d.res },
    { id: 'fix-punch', kind: 'repair', title: L('No punch', 'Kein Punch'),
      brief: L('"PUNCH does nothing." The kick rings fine but starts flat. Find out why.', '„PUNCH macht gar nichts.“ Die Kick klingt, startet aber flach. Finde heraus, warum.'),
      hint: L('Which part only conducts one way?', 'Welches Bauteil leitet nur in eine Richtung?'),
      start: { parts: { D1: { flipped: true } } }, target: {},
      fixed: d => d.punchOn },
    { id: 'fix-mud', kind: 'repair', title: L('Muddy and too low', 'Matschig und zu tief'),
      brief: L('"Even with TUNE fully up it sounds like mud." Compare the parts with the kit list.', '„Selbst mit TUNE ganz auf klingt es nach Matsch.“ Vergleich die Bauteile mit der Stückliste.'),
      hint: L('Both resonator caps should be the same value.', 'Beide Resonator-Kondensatoren sollten den gleichen Wert haben.'),
      start: { parts: { C2: { value: '100n' } } }, target: {},
      fixed: (d, b) => C.parseValue(b.parts.C2.value) <= 47e-9 && d.f0 > 40 },
    { id: 'fix-hum', kind: 'repair', title: L('Humming', 'Es brummt'),
      brief: L('"There is a hum under every hit." Something on the power side is off.', '„Unter jedem Schlag liegt ein Brummen.“ Auf der Stromseite stimmt was nicht.'),
      hint: L('Look at the two buffer tanks next to the header.', 'Schau dir die beiden Puffertanks neben dem Stecker an.'),
      start: { parts: { C6: { placed: false } } }, target: {},
      fixed: d => !d.hum && d.power },
    { id: 'fix-blip', kind: 'repair', title: L('Only a blip', 'Nur ein Blip'),
      brief: L('"It just goes blip, even with DECAY fully up."', '„Es macht nur Blip, selbst mit DECAY ganz auf.“'),
      hint: L('Which resistor keeps the bell ringing?', 'Welcher Widerstand hält die Glocke am Klingen?'),
      start: { parts: { R2: { placed: false } } }, target: {},
      fixed: d => d.tau > 0.1 },
  ];

  function startBoard(task) { return base(task.start); }
  function targetBoard(task) { return base(task.target); }

  // 0..100 score for targets; repairs: 100 when fixed
  function evaluate(task, board) {
    const d = C.analyze(board);
    if (!d.outJack || !d.drvStage) return { score: 0, done: false, d };
    if (task.kind === 'repair') { const ok = !!task.fixed(d, board) && d.issues.length === 0 && !d.hum; return { score: ok ? 100 : 0, done: ok, d }; }
    const parts = task.score(d);
    const score = Math.round(100 * parts.reduce((a, b) => a * b, 1));
    return { score, done: score >= 100, d, parts };
  }

  const api = { TASKS, startBoard, targetBoard, evaluate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.D1Y = Object.assign(root.D1Y || {}, { challenges: api });
})(typeof window !== 'undefined' ? window : globalThis);
