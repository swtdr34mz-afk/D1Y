// D1Y – test mode: sound targets and repair jobs, defined by each kit (kit.TASKS).
(function (root) {
  'use strict';
  const C = (root.D1Y && root.D1Y.circuit) || require('./circuit.js');

  // closeness 0..1 of a value to a range, on a log scale (1 inside the range)
  function near(v, lo, hi) {
    if (v >= lo && v <= hi) return 1;
    if (!(v > 0)) return lo <= 0 ? 1 : 0;
    const x = v < lo ? Math.log(lo / v) : Math.log(v / hi);
    return Math.max(0, 1 - x / Math.log(3));
  }

  function tasks(kitId) { const k = C.kit(kitId); return k ? k.TASKS || [] : []; }
  function find(kitId, id) { return tasks(kitId).find(t => t.id === id); }
  function startBoard(kitId, task) { return C.modBoard(C.kit(kitId), task.start); }
  function targetBoard(kitId, task) { return C.modBoard(C.kit(kitId), task.target); }

  // 0..100 score for targets; repairs: 100 once fixed and nothing else is wrong
  function evaluate(kitId, task, board) {
    const k = C.kit(kitId);
    const d = C.analyze(k, board);
    if (!d.complete || !d.outJack) return { score: 0, done: false, d };
    if (task.kind === 'repair') {
      const ok = !!task.fixed(d, board) && d.issues.length === 0 && !d.hum;
      return { score: ok ? 100 : 0, done: ok, d };
    }
    const parts = task.checks(d).map(c => near(c.v, c.lo, c.hi));
    const score = Math.round(100 * parts.reduce((a, b) => a * b, 1));
    return { score, done: score >= 100, d, parts };
  }

  const api = { tasks, find, startBoard, targetBoard, evaluate, near };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.D1Y = Object.assign(root.D1Y || {}, { challenges: api });
})(typeof window !== 'undefined' ? window : globalThis);
