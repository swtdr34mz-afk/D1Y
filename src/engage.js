// D1Y – daily challenge, streaks, badges and the soldering-station rank.
// Pure logic, runs in Node (tests) and in the browser.
(function (root) {
  'use strict';
  const C = (root.D1Y && root.D1Y.circuit) || require('./circuit.js');
  const T = (root.D1Y && root.D1Y.challenges) || require('./challenges.js');
  const L = (en, de) => ({ en, de });

  // ---------- daily challenge (same for everyone: UTC date) ----------
  function dayKey(date) { const d = date || new Date(); return d.toISOString().slice(0, 10); }
  function dayNum(key) { return Math.round(Date.parse(key + 'T00:00:00Z') / 864e5); }
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function pool() {
    const out = [];
    for (const k of C.kits()) for (const t of T.tasks(k.id)) if (t.kind === 'target') out.push({ kit: k.id, id: t.id });
    return out;
  }
  // which sound target is today's, and a scrambled start board (knobs thrown around)
  function daily(key) {
    const P = pool();
    // walk through the pool in a shuffled order so the same target never comes twice in a row
    const n = dayNum(key), round = Math.floor(n / P.length), order = P.map((_, i) => i);
    const r = rng(hash('d1y-round-' + round));
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const pick = P[order[((n % P.length) + P.length) % P.length]];
    return Object.assign({ day: key }, pick);
  }
  function dailyBoard(dc) {
    const k = C.kit(dc.kit), task = T.find(dc.kit, dc.id);
    for (let tries = 0; tries < 20; tries++) {
      const b = T.startBoard(dc.kit, task), r = rng(hash(dc.day + ':' + tries));
      const toggles = new Set(k.PARTS.filter(p => p.kind === 'toggle').map(p => p.ref));
      for (const p in b.pots) if (!toggles.has(p)) b.pots[p] = Math.round((0.05 + r() * 0.9) * 100) / 100;
      b.seed = hash('seed' + dc.day) % 100000;
      if (T.evaluate(dc.kit, task, b).score < 60) return b;
    }
    return T.startBoard(dc.kit, task);
  }

  // streak state: { last: 'YYYY-MM-DD', streak, best, days: n }
  function newStreak() { return { last: null, streak: 0, best: 0, days: 0 }; }
  function markSolved(s, key) {
    if (s.last === key) return false;
    s.streak = s.last && dayNum(key) - dayNum(s.last) === 1 ? s.streak + 1 : 1;
    s.best = Math.max(s.best, s.streak); s.days++; s.last = key;
    return true;
  }
  function liveStreak(s, key) { if (!s.last) return 0; const gap = dayNum(key) - dayNum(s.last); return gap <= 1 ? s.streak : 0; }

  // ---------- badges + rank ----------
  // facts: { built: [kitIds], targets: n, repairs: n, allTargets, allRepairs, schoolBest, bends: n, modded: bool,
  //          presets: n, recs: n, best: daily best streak, days: daily solved count }
  const BADGES = [
    { id: 'first-build', icon: 'iron', name: L('First smoke', 'Erster Rauch'), desc: L('Finish your first kit.', 'Bau dein erstes Kit fertig.'), test: f => f.built.length >= 1 },
    { id: 'all-kits', icon: 'rack', name: L('Full rack', 'Volles Rack'), desc: L('Build all five kits.', 'Bau alle fünf Kits.'), test: f => f.built.length >= f.kitCount },
    { id: 'first-repair', icon: 'probe', name: L('Bench doctor', 'Werkbank-Doktor'), desc: L('Fix your first broken board.', 'Repariere deine erste kaputte Platine.'), test: f => f.repairs >= 1 },
    { id: 'all-repairs', icon: 'cross', name: L('Nothing stays broken', 'Nichts bleibt kaputt'), desc: L('Solve every repair job.', 'Löse alle Reparaturen.'), test: f => f.allRepairs },
    { id: 'first-target', icon: 'ear', name: L('Good ear', 'Gutes Ohr'), desc: L('Hit your first sound target.', 'Triff dein erstes Klangziel.'), test: f => f.targets >= 1 },
    { id: 'all-targets', icon: 'wave', name: L('Golden ears', 'Goldohren'), desc: L('Hit every sound target.', 'Triff alle Klangziele.'), test: f => f.allTargets },
    { id: 'school-3', icon: 'book', name: L('Schematic reader', 'Schaltplanleser'), desc: L('Reach school level 3.', 'Erreiche Schul-Level 3.'), test: f => f.schoolBest >= 3 },
    { id: 'school-5', icon: 'hat', name: L('Analog wizard', 'Analog-Zauberer'), desc: L('Reach school level 5.', 'Erreiche Schul-Level 5.'), test: f => f.schoolBest >= 5 },
    { id: 'modder', icon: 'trim', name: L('Warranty void', 'Garantie futsch'), desc: L('Solder in your first underground mod.', 'Löte deinen ersten Underground-Mod ein.'), test: f => f.modded },
    { id: 'bender', icon: 'bolt', name: L('Circuit bender', 'Circuit Bender'), desc: L('Find a bend.', 'Finde einen Bend.'), test: f => f.bends >= 1 },
    { id: 'bend-hunter', icon: 'skull', name: L('Bend hunter', 'Bend-Jäger'), desc: L('Find 15 different bends.', 'Finde 15 verschiedene Bends.'), test: f => f.bends >= 15 },
    { id: 'smoke', icon: 'smoke', name: L('Magic smoke', 'Magischer Rauch'), desc: L('Burn a part in the underground.', 'Lass im Underground ein Bauteil abrauchen.'), test: f => f.smoke >= 1 },
    { id: 'mad', icon: 'flask', name: L('Mad scientist', 'Verrückter Professor'), desc: L('Try 12 different crazy things.', 'Probier 12 verschiedene verrückte Sachen.'), test: f => f.chaos >= 12 },
    { id: 'preset', icon: 'disk', name: L('Patch keeper', 'Patch-Sammler'), desc: L('Save a rack preset.', 'Speichere ein Rack-Preset.'), test: f => f.presets >= 1 },
    { id: 'recorder', icon: 'tape', name: L('On tape', 'Auf Band'), desc: L('Record your rack as a WAV.', 'Nimm dein Rack als WAV auf.'), test: f => f.recs >= 1 },
    { id: 'daily-1', icon: 'sun', name: L('Daily grind', 'Tagesschicht'), desc: L('Solve a daily challenge.', 'Löse eine Tages-Challenge.'), test: f => f.days >= 1 },
    { id: 'streak-3', icon: 'flame', name: L('Warm iron', 'Warmer Kolben'), desc: L('Daily streak of 3.', 'Tages-Serie von 3.'), test: f => f.best >= 3 },
    { id: 'streak-7', icon: 'flame2', name: L('Never cools down', 'Wird nie kalt'), desc: L('Daily streak of 7.', 'Tages-Serie von 7.'), test: f => f.best >= 7 },
  ];
  const RANKS = [
    { at: 0, name: L('Cold iron', 'Kalter Kolben') },
    { at: 4, name: L('Flux sniffer', 'Flussmittel-Schnüffler') },
    { at: 12, name: L('Bench tech', 'Werkbank-Techniker') },
    { at: 24, name: L('Board doctor', 'Platinen-Doktor') },
    { at: 40, name: L('Circuit bender', 'Circuit Bender') },
    { at: 60, name: L('Master builder', 'Meisterbauer') },
  ];
  function points(f) {
    return f.built.length * 4 + f.repairs * 2 + f.targets * 2 + Math.max(0, f.schoolBest - 1) * 3 +
      Math.min(f.bends, 25) + (f.modded ? 2 : 0) + Math.min(f.days, 30) + (f.recs ? 2 : 0) + (f.presets ? 1 : 0) + Math.min(f.chaos || 0, 12) + (f.smoke ? 2 : 0);
  }
  function rank(f) {
    const p = points(f); let i = 0;
    while (i + 1 < RANKS.length && p >= RANKS[i + 1].at) i++;
    const next = RANKS[i + 1];
    return { level: i + 1, of: RANKS.length, name: RANKS[i].name, points: p, next: next ? next.at : null, from: RANKS[i].at };
  }
  function earned(f) { return BADGES.filter(b => b.test(f)).map(b => b.id); }

  // facts from the app's saved state
  function facts(s) {
    const kits = C.kits();
    const all = kind => { const out = []; for (const k of kits) for (const t of T.tasks(k.id)) if (t.kind === kind) out.push(k.id + ':' + t.id); return out; };
    const sc = s.scores || {};
    const tg = all('target'), rp = all('repair');
    const solved = list => list.filter(x => sc[x] >= 100).length;
    let bends = 0; for (const k in (s.found || {})) bends += Object.keys(s.found[k]).length;
    const builds = s.builds || {};
    const st = s.stats || {}, d = s.daily || newStreak();
    return {
      kitCount: kits.length,
      built: kits.filter(k => builds[k.id] && builds[k.id].done).map(k => k.id),
      targets: solved(tg), repairs: solved(rp), allTargets: solved(tg) === tg.length, allRepairs: solved(rp) === rp.length,
      schoolBest: (s.school && s.school.best) || 1, bends,
      modded: !!st.modded || kits.some(k => builds[k.id] && builds[k.id].board && Object.keys(builds[k.id].board.mods || {}).length),
      presets: st.presets || 0, recs: st.recs || 0, smoke: st.smoke || 0, chaos: (st.chaosSet || []).length, best: d.best || 0, days: d.days || 0,
    };
  }

  // ---------- WAV ----------
  function wav(samples, sr) {
    const n = samples.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
    const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true);
    v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) { const x = Math.max(-1, Math.min(1, samples[i])); v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true); }
    return buf;
  }
  // mix recorded hits ({wave, at (s), gain}) into one take; tape-ish soft limit at the end
  function mixdown(events, seconds, sr) {
    const out = new Float32Array(Math.ceil(seconds * sr));
    for (const e of events) {
      const o = Math.round(e.at * sr);
      for (let i = 0; i < e.wave.length && o + i < out.length; i++) if (o + i >= 0) out[o + i] += e.wave[i] * e.gain;
    }
    let pk = 0; for (let i = 0; i < out.length; i++) pk = Math.max(pk, Math.abs(out[i]));
    if (pk > 0.9) for (let i = 0; i < out.length; i++) out[i] = 0.95 * Math.tanh(out[i] / 0.95);
    const fade = Math.min(out.length, Math.round(0.02 * sr));
    for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
    return out;
  }

  const api = { dayKey, dayNum, daily, dailyBoard, pool, newStreak, markSolved, liveStreak, BADGES, RANKS, points, rank, earned, facts, wav, mixdown };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.D1Y = Object.assign(root.D1Y || {}, { engage: api });
})(typeof window !== 'undefined' ? window : globalThis);
