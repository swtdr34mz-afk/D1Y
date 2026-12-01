// D1Y – school mode: question bank and the adaptive level logic.
// Pure logic, runs in Node (tests) and in the browser.
// Levels 1 (easy) … 5 (tricky). Right answers raise your level, wrong ones
// lower it and come with an explanation.

(function (root) {
  'use strict';

  const L = (en, de) => ({ en, de });

  // type: 'mc' (text choices), 'listen' (A/B sound: mods on a full board), 'bands' (resistor picture)
  const BANK = [
    // ---- level 1
    { id: 'led-res', lvl: 1, q: L('What must sit in series with an LED so it does not burn out?', 'Was muss mit einer LED in Reihe sitzen, damit sie nicht durchbrennt?'),
      a: [L('A resistor', 'Ein Widerstand'), L('A capacitor', 'Ein Kondensator'), L('A second LED', 'Eine zweite LED'), L('Nothing', 'Nichts')], ok: 0,
      why: L('The resistor limits the current. Without it the LED pulls as much as it can – and dies.', 'Der Widerstand begrenzt den Strom. Ohne ihn zieht die LED so viel sie kann – und stirbt.') },
    { id: 'elec-stripe', lvl: 1, q: L('The light stripe on an electrolytic capacitor marks …', 'Der helle Streifen auf einem Elko markiert …'),
      a: [L('the minus side', 'die Minus-Seite'), L('the plus side', 'die Plus-Seite'), L('the value', 'den Wert'), L('the voltage', 'die Spannung')], ok: 0,
      why: L('The stripe is minus. Reversed, an electrolytic cap can bulge or even pop.', 'Der Streifen ist Minus. Falsch herum kann ein Elko sich aufblähen oder sogar platzen.') },
    { id: 'chip-notch', lvl: 1, q: L('What does the notch on a chip tell you?', 'Was sagt dir die Kerbe auf einem Chip?'),
      a: [L('Where pin 1 is', 'Wo Pin 1 ist'), L('That it is broken', 'Dass er kaputt ist'), L('Where to solder first', 'Wo man zuerst lötet'), L('The speed', 'Die Geschwindigkeit')], ok: 0,
      why: L('Notch (or dot) = pin 1 side. Match it with the notch printed on the board.', 'Kerbe (oder Punkt) = Seite von Pin 1. Sie muss zur aufgedruckten Kerbe auf der Platine passen.') },
    { id: 'listen-decay', lvl: 1, type: 'listen', q: L('Which kick rings longer?', 'Welche Kick klingt länger aus?'),
      A: { parts: { R2: '1M' } }, B: { parts: { R2: '100k' } }, ok: 0,
      why: L('A has the bigger R2 (feedback). Less damping = longer decay.', 'A hat das größere R2 (Rückkopplung). Weniger Bremse = längerer Ausklang.') },
    { id: 'pitch-part', lvl: 1, q: L('Which parts mainly decide how deep the kick sounds?', 'Welche Bauteile bestimmen vor allem, wie tief die Kick klingt?'),
      a: [L('C2 and C3', 'C2 und C3'), L('C5 and C6', 'C5 und C6'), L('The LED', 'Die LED'), L('The jacks', 'Die Buchsen')], ok: 0,
      why: L('C2 and C3 (with R3, R5 and TUNE) set the resonator frequency. C5/C6 only clean the power.', 'C2 und C3 (mit R3, R5 und TUNE) bestimmen die Resonatorfrequenz. C5/C6 putzen nur den Strom.') },

    // ---- level 2
    { id: 'cer-473', lvl: 2, q: L('A ceramic cap is printed "473". Its value?', 'Auf einem Keramik-Kondensator steht „473“. Welcher Wert?'),
      a: [L('47 nF', '47 nF'), L('473 pF', '473 pF'), L('4.7 µF', '4,7 µF'), L('47 pF', '47 pF')], ok: 0,
      why: L('47 + three zeros = 47 000 pF = 47 nF.', '47 und drei Nullen = 47 000 pF = 47 nF.') },
    { id: 'listen-punch', lvl: 2, type: 'listen', q: L('Which kick has more punch (a stronger "thock" at the start)?', 'Welche Kick hat mehr Punch (ein stärkeres „Tock“ am Anfang)?'),
      A: { pots: { RV3: 0.05 } }, B: { pots: { RV3: 0.95 } }, ok: 1,
      why: L('B has PUNCH turned up: it starts much higher and sweeps down.', 'Bei B ist PUNCH aufgedreht: Sie startet viel höher und fällt dann ab.') },
    { id: 'diode-ring', lvl: 2, q: L('The black ring on a 1N4148 diode is …', 'Der schwarze Ring auf einer 1N4148-Diode ist …'),
      a: [L('the cathode (K)', 'die Kathode (K)'), L('the anode (A)', 'die Anode (A)'), L('just decoration', 'nur Deko'), L('the tolerance', 'die Toleranz')], ok: 0,
      why: L('Current flows from anode to cathode – towards the ring.', 'Der Strom fließt von der Anode zur Kathode – zum Ring hin.') },
    { id: 'why-decouple', lvl: 2, q: L('Why do C5 and C6 sit right next to the power header?', 'Warum sitzen C5 und C6 direkt am Stromstecker?'),
      a: [L('To swallow noise on the supply', 'Um Störungen auf der Versorgung zu schlucken'), L('To make the kick louder', 'Um die Kick lauter zu machen'), L('To tune the kick', 'Um die Kick zu stimmen'), L('To light the LED', 'Um die LED zu beleuchten')], ok: 0,
      why: L('They are buffer tanks. Without them hum and hiss from the case get into the sound.', 'Sie sind Puffertanks. Ohne sie gelangen Brummen und Rauschen aus dem Gehäuse in den Sound.') },
    { id: 'gen-bands', lvl: 2, gen: 'bands' },

    // ---- level 3
    { id: 'rc-trig', lvl: 3, q: L('R1 = 10 kΩ, C1 = 100 nF. How long is the trigger spike (R × C)?', 'R1 = 10 kΩ, C1 = 100 nF. Wie lang ist die Trigger-Spitze (R × C)?'),
      a: [L('1 ms', '1 ms'), L('10 ms', '10 ms'), L('0.1 ms', '0,1 ms'), L('100 ms', '100 ms')], ok: 0,
      why: L('10 000 Ω × 0.000 000 1 F = 0.001 s = 1 ms.', '10 000 Ω × 0,000 000 1 F = 0,001 s = 1 ms.') },
    { id: 'gen-rc', lvl: 3, gen: 'rc' },
    { id: 'r2-double', lvl: 3, q: L('You swap R2 for one twice as big. What happens?', 'Du tauschst R2 gegen einen doppelt so großen. Was passiert?'),
      a: [L('The decay gets longer', 'Der Ausklang wird länger'), L('The pitch goes up an octave', 'Die Tonhöhe geht eine Oktave hoch'), L('It gets quieter', 'Es wird leiser'), L('Nothing', 'Nichts')], ok: 0,
      why: L('R2 is the feedback: more resistance, less damping, longer ring. The pitch stays.', 'R2 ist die Rückkopplung: mehr Widerstand, weniger Bremse, längeres Klingen. Die Tonhöhe bleibt.') },
    { id: 'listen-caps', lvl: 3, type: 'listen', q: L('One kick has bigger resonator caps (C2/C3). Which one?', 'Eine Kick hat größere Resonator-Kondensatoren (C2/C3). Welche?'),
      A: { parts: { C2: '22n', C3: '22n' } }, B: { parts: { C2: '47n', C3: '47n' } }, ok: 1,
      why: L('B is deeper: bigger caps take longer to charge, so the resonator swings slower.', 'B ist tiefer: Größere Kondensatoren brauchen länger zum Laden, der Resonator schwingt langsamer.') },
    { id: 'debug-u1', lvl: 3, q: L('LED on, TP1 clicks, but TP2 stays silent. Most likely culprit?', 'LED an, TP1 klickt, aber an TP2 ist Stille. Wer ist am ehesten schuld?'),
      a: [L('U1 missing or in the wrong way', 'U1 fehlt oder steckt falsch herum'), L('C1', 'C1'), L('The power header', 'Der Stromstecker'), L('D2', 'D2')], ok: 0,
      why: L('The spike reaches TP1, so input and power work. The first thing after TP1 is the resonator around U1.', 'Die Spitze kommt an TP1 an, also funktionieren Eingang und Strom. Das Erste nach TP1 ist der Resonator um U1.') },
    { id: 'd1-back', lvl: 3, q: L('D1 is soldered in backwards. What do you lose?', 'D1 ist falsch herum eingelötet. Was fehlt dann?'),
      a: [L('The punch (pitch sweep)', 'Der Punch (Pitch-Sweep)'), L('The whole sound', 'Der ganze Sound'), L('The decay', 'Der Ausklang'), L('The LED', 'Die LED')], ok: 0,
      why: L('D1 lets the trigger charge C4. Reversed it blocks, C4 stays empty – no sweep, but the kick still rings.', 'D1 lässt den Trigger C4 laden. Falsch herum sperrt sie, C4 bleibt leer – kein Sweep, aber die Kick klingt noch.') },

    // ---- level 4
    { id: 'caps-both', lvl: 4, q: L('You double both C2 and C3. The pitch …', 'Du verdoppelst C2 und C3. Die Tonhöhe …'),
      a: [L('halves (one octave down)', 'halbiert sich (eine Oktave tiefer)'), L('drops to a quarter', 'fällt auf ein Viertel'), L('drops by ~30 %', 'sinkt um ~30 %'), L('doubles', 'verdoppelt sich')], ok: 0,
      why: L('f = 1 / (2π·√(Ra·Rb·C2·C3)). Doubling both caps doubles the root → half the frequency.', 'f = 1 / (2π·√(Ra·Rb·C2·C3)). Beide verdoppeln verdoppelt die Wurzel → halbe Frequenz.') },
    { id: 'caps-one', lvl: 4, q: L('You double only C2. The pitch …', 'Du verdoppelst nur C2. Die Tonhöhe …'),
      a: [L('drops by about 30 %', 'sinkt um etwa 30 %'), L('halves', 'halbiert sich'), L('stays the same', 'bleibt gleich'), L('goes up', 'steigt')], ok: 0,
      why: L('Only one cap under the root: f falls by √2 ≈ 1.41, i.e. to about 71 %.', 'Nur ein Kondensator unter der Wurzel: f fällt um √2 ≈ 1,41, also auf etwa 71 %.') },
    { id: 'no-clip', lvl: 4, q: L('D2 and D3 are missing and you turn DRIVE up. What do you hear?', 'D2 und D3 fehlen und du drehst DRIVE auf. Was hörst du?'),
      a: [L('Harsh, one-sided clipping', 'Harte, einseitige Verzerrung'), L('Nothing changes', 'Nichts ändert sich'), L('Silence', 'Stille'), L('A higher pitch', 'Eine höhere Tonhöhe')], ok: 0,
      why: L('Without the diodes the transistor itself runs into its limits – abruptly and only on one side.', 'Ohne die Dioden läuft der Transistor selbst an seine Grenzen – abrupt und nur auf einer Seite.') },
    { id: 'hum', lvl: 4, q: L('Your kick hums at 50 Hz, the LED is fine. What do you check first?', 'Deine Kick brummt mit 50 Hz, die LED ist okay. Was prüfst du zuerst?'),
      a: [L('The decoupling caps C5/C6', 'Die Puffer-Kondensatoren C5/C6'), L('R2', 'R2'), L('D1', 'D1'), L('The TRIG jack', 'Die TRIG-Buchse')], ok: 0,
      why: L('Hum on every active stage = dirty supply. C5/C6 missing or reversed.', 'Brummen auf allen aktiven Stufen = schmutzige Versorgung. C5/C6 fehlen oder stecken falsch.') },
    { id: 'led-dim', lvl: 4, q: L('The LED is too dim. What do you change?', 'Die LED ist zu dunkel. Was änderst du?'),
      a: [L('A smaller R6', 'Ein kleineres R6'), L('A bigger R6', 'Ein größeres R6'), L('A bigger C5', 'Ein größeres C5'), L('Turn the LED round', 'Die LED umdrehen')], ok: 0,
      why: L('Less resistance → more current → brighter. 1 kΩ is about four times brighter than 4.7 kΩ.', 'Weniger Widerstand → mehr Strom → heller. 1 kΩ ist etwa viermal heller als 4,7 kΩ.') },

    // ---- level 5
    { id: 'calc-f', lvl: 5, q: L('R3 + TUNE = 97 kΩ, R5 = 100 kΩ, C2 = C3 = 33 nF. Roughly which pitch?', 'R3 + TUNE = 97 kΩ, R5 = 100 kΩ, C2 = C3 = 33 nF. Ungefähr welche Tonhöhe?'),
      a: [L('≈ 49 Hz', '≈ 49 Hz'), L('≈ 15 Hz', '≈ 15 Hz'), L('≈ 150 Hz', '≈ 150 Hz'), L('≈ 490 Hz', '≈ 490 Hz')], ok: 0,
      why: L('√(97k·100k) ≈ 98.5 kΩ; × 33 nF = 3.25 ms; 1 / (2π · 3.25 ms) ≈ 49 Hz.', '√(97k·100k) ≈ 98,5 kΩ; × 33 nF = 3,25 ms; 1 / (2π · 3,25 ms) ≈ 49 Hz.') },
    { id: 'octave-up', lvl: 5, q: L('One octave higher, only by swapping caps. How?', 'Eine Oktave höher, nur durch Kondensatoren tauschen. Wie?'),
      a: [L('Halve both C2 and C3', 'C2 und C3 halbieren'), L('Halve only C2', 'Nur C2 halbieren'), L('Double C4', 'C4 verdoppeln'), L('Halve C1', 'C1 halbieren')], ok: 0,
      why: L('Halving both makes the root half as big → double frequency. (Quartering just one cap works too.)', 'Beide halbieren macht die Wurzel halb so groß → doppelte Frequenz. (Nur einen geviertelt geht auch.)') },
    { id: 'sweep-long', lvl: 5, q: L('You want a longer pitch sweep but the same depth. What do you change?', 'Du willst einen längeren Pitch-Sweep, aber gleiche Tiefe. Was änderst du?'),
      a: [L('A bigger C4 (or R4)', 'Ein größeres C4 (oder R4)'), L('PUNCH up', 'PUNCH aufdrehen'), L('A bigger C2', 'Ein größeres C2'), L('A smaller R2', 'Ein kleineres R2')], ok: 0,
      why: L('R4 × C4 is the sweep time. PUNCH changes how far it sweeps, not how long.', 'R4 × C4 ist die Sweep-Zeit. PUNCH ändert, wie weit es fällt, nicht wie lange.') },
    { id: 'listen-c1', lvl: 5, type: 'listen', q: L('Tricky: one kick has a much bigger C1. Which? (Listen to the very start.)', 'Knifflig: Eine Kick hat ein viel größeres C1. Welche? (Achte auf den allerersten Moment.)'),
      A: { parts: { C1: '10n' } }, B: { parts: { C1: '1u' } }, ok: 1,
      why: L('Bigger C1 = longer, softer spike: B has less click and a rounder attack.', 'Größeres C1 = längere, weichere Spitze: B hat weniger Klick und einen runderen Anfang.') },
    { id: 'sweep-down', lvl: 5, q: L('Why does the punch sweep go down and not up?', 'Warum geht der Punch-Sweep nach unten und nicht nach oben?'),
      a: [L('C4 empties, so its pull on the pitch fades', 'C4 entleert sich, sein Zug an der Tonhöhe lässt nach'), L('D1 reverses after the hit', 'D1 dreht sich nach dem Schlag um'), L('R2 gets bigger over time', 'R2 wird mit der Zeit größer'), L('The op-amp gets warm', 'Der OpAmp wird warm')], ok: 0,
      why: L('Right after the trigger C4 is full and pushes the pitch up. As it drains through R4 the push fades.', 'Direkt nach dem Trigger ist C4 voll und schiebt die Tonhöhe hoch. Während er sich über R4 leert, lässt der Schub nach.') },
  ];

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
        q: L(`R4 = ${fmtR(R)}, C4 = ${cf(Cc)}. How long is the sweep (R × C)?`, `R4 = ${fmtRde(R)}, C4 = ${cf(Cc).replace('.', ',')}. Wie lang ist der Sweep (R × C)?`),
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
    let pool = BANK.filter(q => q.lvl === lv && !st.recent.includes(q.id));
    if (!pool.length) pool = BANK.filter(q => q.lvl === lv);
    // now and then a question from one level below to keep it fair
    if (lv > 1 && r() < 0.15) { const lower = BANK.filter(q => q.lvl === lv - 1 && !st.recent.includes(q.id)); if (lower.length) pool = lower; }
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

  const api = { BANK, RANKS, newState, level, pick, answer, generate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.D1Y = Object.assign(root.D1Y || {}, { school: api });
})(typeof window !== 'undefined' ? window : globalThis);
