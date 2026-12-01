// D1Y – school mode: question bank and the adaptive level logic.
// Pure logic, runs in Node (tests) and in the browser.
// Levels 1 (easy) … 5 (tricky). Right answers raise your level, wrong ones
// lower it and come with an explanation.

(function (root) {
  'use strict';

  const L = (en, de) => ({ en, de });

  // type: 'mc' (text choices), 'listen' (A/B sound: mods on a full board), 'bands' (resistor picture)
  // general electronics questions; each kit adds its own (kit.QUESTIONS)
  const GENERAL = [
    { id: 'led-res', lvl: 1, q: L('What must sit in series with an LED so it does not burn out?', 'Was muss mit einer LED in Reihe sitzen, damit sie nicht durchbrennt?'),
      a: [L('A resistor', 'Ein Widerstand'), L('A capacitor', 'Ein Kondensator'), L('A second LED', 'Eine zweite LED'), L('Nothing', 'Nichts')], ok: 0,
      why: L('The resistor limits the current. Without it the LED pulls as much as it can – and dies.', 'Der Widerstand begrenzt den Strom. Ohne ihn zieht die LED so viel sie kann – und stirbt.') },
    { id: 'elec-stripe', lvl: 1, q: L('The light stripe on an electrolytic capacitor marks …', 'Der helle Streifen auf einem Elko markiert …'),
      a: [L('the minus side', 'die Minus-Seite'), L('the plus side', 'die Plus-Seite'), L('the value', 'den Wert'), L('the voltage', 'die Spannung')], ok: 0,
      why: L('The stripe is minus. Reversed, an electrolytic cap can bulge or even pop.', 'Der Streifen ist Minus. Falsch herum kann ein Elko sich aufblähen oder sogar platzen.') },
    { id: 'chip-notch', lvl: 1, q: L('What does the notch on a chip tell you?', 'Was sagt dir die Kerbe auf einem Chip?'),
      a: [L('Where pin 1 is', 'Wo Pin 1 ist'), L('That it is broken', 'Dass er kaputt ist'), L('Where to solder first', 'Wo man zuerst lötet'), L('The speed', 'Die Geschwindigkeit')], ok: 0,
      why: L('Notch (or dot) = pin 1 side. Match it with the notch printed on the board.', 'Kerbe (oder Punkt) = Seite von Pin 1. Sie muss zur aufgedruckten Kerbe auf der Platine passen.') },
    { id: 'cer-473', lvl: 2, q: L('A ceramic cap is printed "473". Its value?', 'Auf einem Keramik-Kondensator steht „473“. Welcher Wert?'),
      a: [L('47 nF', '47 nF'), L('473 pF', '473 pF'), L('4.7 µF', '4,7 µF'), L('47 pF', '47 pF')], ok: 0,
      why: L('47 + three zeros = 47 000 pF = 47 nF.', '47 und drei Nullen = 47 000 pF = 47 nF.') },
    { id: 'diode-ring', lvl: 2, q: L('The black ring on a 1N4148 diode is …', 'Der schwarze Ring auf einer 1N4148-Diode ist …'),
      a: [L('the cathode (K)', 'die Kathode (K)'), L('the anode (A)', 'die Anode (A)'), L('just decoration', 'nur Deko'), L('the tolerance', 'die Toleranz')], ok: 0,
      why: L('Current flows from anode to cathode – towards the ring.', 'Der Strom fließt von der Anode zur Kathode – zum Ring hin.') },
    { id: 'why-decouple', lvl: 2, q: L('Why do C5 and C6 sit right next to the power header?', 'Warum sitzen C5 und C6 direkt am Stromstecker?'),
      a: [L('To swallow noise on the supply', 'Um Störungen auf der Versorgung zu schlucken'), L('To make the sound louder', 'Um den Sound lauter zu machen'), L('To tune the module', 'Um das Modul zu stimmen'), L('To light the LED', 'Um die LED zu beleuchten')], ok: 0,
      why: L('They are buffer tanks. Without them hum and hiss from the case get into the sound.', 'Sie sind Puffertanks. Ohne sie gelangen Brummen und Rauschen aus dem Gehäuse in den Sound.') },
    { id: 'gen-bands', lvl: 2, gen: 'bands' },
    { id: 'gen-rc', lvl: 3, gen: 'rc' },
    { id: 'hum', lvl: 4, q: L('Your module hums at 50 Hz, the LED is fine. What do you check first?', 'Dein Modul brummt mit 50 Hz, die LED ist okay. Was prüfst du zuerst?'),
      a: [L('The decoupling caps C5/C6', 'Die Puffer-Kondensatoren C5/C6'), L('The output jack', 'Die Ausgangsbuchse'), L('The pots', 'Die Potis'), L('The trigger jack', 'Die Trigger-Buchse')], ok: 0,
      why: L('Hum on every active stage = dirty supply. C5/C6 missing or reversed.', 'Brummen auf allen aktiven Stufen = schmutzige Versorgung. C5/C6 fehlen oder stecken falsch.') },
    { id: 'led-dim', lvl: 4, q: L('The power LED is too dim. What do you change?', 'Die Betriebs-LED ist zu dunkel. Was änderst du?'),
      a: [L('A smaller R6', 'Ein kleineres R6'), L('A bigger R6', 'Ein größeres R6'), L('A bigger C5', 'Ein größeres C5'), L('Turn the LED round', 'Die LED umdrehen')], ok: 0,
      why: L('Less resistance → more current → brighter. 1 kΩ is about four times brighter than 4.7 kΩ.', 'Weniger Widerstand → mehr Strom → heller. 1 kΩ ist etwa viermal heller als 4,7 kΩ.') },
    { id: 'opamp-fb', lvl: 5, q: L('An op-amp with no feedback resistor at all will …', 'Ein OpAmp ganz ohne Rückkopplungs-Widerstand wird …'),
      a: [L('amplify as much as it can and clip', 'so stark verstärken wie er kann und übersteuern'), L('stay silent', 'stumm bleiben'), L('act as a filter', 'als Filter arbeiten'), L('get quieter', 'leiser werden')], ok: 0,
      why: L('Open-loop gain is huge (100 000×). Feedback is what tames it to a useful gain.', 'Ohne Rückkopplung ist die Verstärkung riesig (100 000-fach). Erst die Rückkopplung zähmt sie.') },
  ];
  // the full bank: general questions + every registered kit's questions (tagged with their kit)
  function bank() {
    const C = root.D1Y && root.D1Y.circuit;
    const out = GENERAL.slice();
    if (C) for (const k of C.kits()) for (const q of k.QUESTIONS || []) out.push(Object.assign({ kit: k.id }, q));
    return out;
  }

  const RANKS = [
    L('Solder rookie', 'Lötlehrling'), L('Board builder', 'Platinenbauer'), L('Circuit reader', 'Schaltplanleser'),
    L('Signal tracer', 'Signalverfolger'), L('Analog wizard', 'Analog-Zauberer'),
  ];

  // ---------- generators ----------
  const E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];
  function fmtR(v) { return v >= 1e6 ? (+(v / 1e6).toFixed(2)) + ' MΩ' : v >= 1e3 ? (+(v / 1e3).toFixed(2)) + ' kΩ' : v + ' Ω'; }
  function fmtRde(v) { return fmtR(v).replace('.', ','); }
  function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function generate(kind, r) {
    if (kind === 'bands') {
      const base = E12[Math.floor(r() * E12.length)], exp = 1 + Math.floor(r() * 4); // 100 Ω … 820 kΩ
      const v = base * Math.pow(10, exp);
      // wrong answers: one decade off, and neighbours in the E12 row (no loops, always 3 distinct)
      const bi = E12.indexOf(base);
      const pool = [v * 10, v / 10, E12[(bi + 1) % 12] * Math.pow(10, exp), E12[(bi + 11) % 12] * Math.pow(10, exp), E12[(bi + 4) % 12] * Math.pow(10, exp)]
        .filter(c => c >= 10 && Math.abs(c - v) > 1e-9);
      const wrong = shuffle(pool, r).slice(0, 3);
      const opts = shuffle([v, ...wrong], r);
      return { id: 'gen-bands', lvl: 2, type: 'bands', value: v,
        q: L('Read the colour bands. Which value is this resistor?', 'Lies die Farbringe. Welchen Wert hat dieser Widerstand?'),
        a: opts.map(x => L(fmtR(x), fmtRde(x))), ok: opts.indexOf(v),
        why: L('Band 1 and 2 are digits, band 3 is the number of zeros, gold = 5 % tolerance.', 'Ring 1 und 2 sind Ziffern, Ring 3 ist die Anzahl der Nullen, Gold = 5 % Toleranz.') };
    }
    if (kind === 'rc') {
      const rs = [1e3, 4.7e3, 10e3, 22e3, 47e3, 100e3], cs = [10e-9, 100e-9, 1e-6, 2.2e-6];
      const R = rs[Math.floor(r() * rs.length)], Cc = cs[Math.floor(r() * cs.length)];
      const t = R * Cc;
      const f = s => s >= 1 ? (+s.toFixed(2)) + ' s' : s >= 1e-3 ? (+(s * 1e3).toFixed(2)) + ' ms' : (+(s * 1e6).toFixed(1)) + ' µs';
      const cands = shuffle([t, t * 10, t / 10, t * 100], r);
      const cf = v => v >= 1e-6 ? (+(v * 1e6).toFixed(1)) + ' µF' : (+(v * 1e9).toFixed(0)) + ' nF';
      return { id: 'gen-rc', lvl: 3, type: 'mc',
        q: L(`An envelope cap C = ${cf(Cc)} drains through R = ${fmtR(R)}. How long is R × C?`, `Ein Hüllkurven-Kondensator C = ${cf(Cc).replace('.', ',')} entlädt sich über R = ${fmtRde(R)}. Wie lang ist R × C?`),
        a: cands.map(x => L(f(x), f(x).replace('.', ','))), ok: cands.indexOf(t),
        why: L(`${fmtR(R)} × ${cf(Cc)} = ${f(t)}. Tip: kΩ × µF = ms.`, `${fmtRde(R)} × ${cf(Cc).replace('.', ',')} = ${f(t).replace('.', ',')}. Tipp: kΩ × µF = ms.`) };
    }
    return null;
  }

  function swapAB(o) {
    const f = x => x.replace(/\b([AB])\b/g, m => (m === 'A' ? 'B' : 'A'));
    return { en: f(o.en), de: f(o.de) };
  }

  // ---------- adaptive state ----------
  function newState() { return { skill: 1, streak: 0, answered: 0, correct: 0, recent: [], best: 1 }; }
  function level(st) { return Math.max(1, Math.min(5, Math.floor(st.skill + 0.0001))); }

  function pick(st, r) {
    r = r || Math.random;
    const lv = level(st);
    const B = bank();
    let pool = B.filter(q => q.lvl === lv && !st.recent.includes(q.id));
    if (!pool.length) pool = B.filter(q => q.lvl === lv);
    // now and then a question from one level below to keep it fair
    if (lv > 1 && r() < 0.15) { const lower = B.filter(q => q.lvl === lv - 1 && !st.recent.includes(q.id)); if (lower.length) pool = lower; }
    const q = pool[Math.floor(r() * pool.length)];
    if (q.gen) return generate(q.gen, r);
    const out = Object.assign({ type: 'mc' }, q);
    if (out.type === 'listen') {
      // swap A and B now and then, so the answer is not always the same button
      if (r() < 0.5) { out.A = q.B; out.B = q.A; out.ok = 1 - q.ok; out.why = swapAB(q.why); }
      return out;
    }
    // shuffle answers; keep track of the right one
    const order = shuffle(q.a.map((_, i) => i), r);
    out.a = order.map(i => q.a[i]);
    out.ok = order.indexOf(q.ok);
    return out;
  }

  function answer(st, q, correct) {
    st.answered++;
    st.recent = [q.id, ...st.recent.filter(x => x !== q.id)].slice(0, 10);
    if (correct) {
      st.correct++; st.streak++;
      st.skill = Math.min(5.99, st.skill + 0.34 + Math.min(0.24, st.streak * 0.06));
    } else {
      st.streak = 0;
      st.skill = Math.max(1, st.skill - 0.5);
    }
    st.best = Math.max(st.best, level(st));
    return st;
  }

  const api = { GENERAL, bank, RANKS, newState, level, pick, answer, generate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.D1Y = Object.assign(root.D1Y || {}, { school: api });
})(typeof window !== 'undefined' ? window : globalThis);
