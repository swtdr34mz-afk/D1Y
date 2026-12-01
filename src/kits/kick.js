// D1Y kit: KICK – bridged-T kick drum.
(function (root) {
  'use strict';
  const C = root.D1Y && root.D1Y.circuit || require('../circuit.js');
  const L = (en, de) => ({ en, de });

  const PARTS = C.basicParts(1, 2).concat([
    // step 3 – resonator core
    { ref: 'U1', kind: 'dip8', value: 'TL072', x: 560, y: 300, rot: 0, step: 3, pol: true },
    { ref: 'R5', kind: 'res', value: '100k', choices: ['47k', '100k', '220k'], x: 340, y: 300, rot: 0, step: 3 },
    { ref: 'C2', kind: 'film', value: '33n', choices: ['10n', '22n', '33n', '47n', '68n', '100n'], x: 452, y: 214, rot: 0, step: 3 },
    { ref: 'C3', kind: 'film', value: '33n', choices: ['10n', '22n', '33n', '47n', '68n', '100n'], x: 452, y: 388, rot: 0, step: 3 },
    { ref: 'R3', kind: 'res', value: '47k', choices: ['22k', '47k', '100k'], x: 452, y: 300, rot: 90, step: 3 },
    // step 4 – decay
    { ref: 'R2', kind: 'res', value: '470k', choices: ['10k', '100k', '220k', '470k', '1M', '2.2M'], x: 680, y: 214, rot: 0, step: 4 },
    // step 5 – punch
    { ref: 'D1', kind: 'diode', value: '1N4148', x: 340, y: 150, rot: 0, step: 5, pol: true },
    { ref: 'C4', kind: 'elec', value: '1u', choices: ['1u', '2.2u', '4.7u'], x: 452, y: 112, rot: 0, step: 5, pol: true },
    { ref: 'R4', kind: 'res', value: '22k', choices: ['4.7k', '10k', '22k', '47k', '100k'], x: 560, y: 150, rot: 0, step: 5 },
    // step 6 – drive
    { ref: 'R7', kind: 'res', value: '10k', choices: ['4.7k', '10k', '22k'], x: 764, y: 300, rot: 0, step: 6 },
    { ref: 'Q1', kind: 'to92', value: 'BC547', x: 860, y: 300, rot: 0, step: 6, pol: true },
    { ref: 'D2', kind: 'diode', value: '1N4148', x: 940, y: 220, rot: 90, step: 6, pol: true },
    { ref: 'D3', kind: 'diode', value: '1N4148', x: 990, y: 220, rot: 270, step: 6, pol: true },
    // step 7 – panel
    { ref: 'RV1', kind: 'pot', label: 'TUNE', value: '100k', x: 470, y: 560, rot: 0, step: 7 },
    { ref: 'RV2', kind: 'pot', label: 'DECAY', value: '1M', x: 610, y: 560, rot: 0, step: 7 },
    { ref: 'RV3', kind: 'pot', label: 'PUNCH', value: '100k', x: 750, y: 560, rot: 0, step: 7 },
    { ref: 'RV4', kind: 'pot', label: 'DRIVE', value: '100k', x: 890, y: 560, rot: 0, step: 7 },
    { ref: 'J2', kind: 'jack', label: 'OUT', x: 1090, y: 300, rot: 0, step: 7 },
  ]);

  const TESTPOINTS = [
    { ref: 'TP1', x: 268, y: 250, node: 'trig', label: 'TP1' },
    { ref: 'TP2', x: 680, y: 380, node: 'res', label: 'TP2' },
    { ref: 'TP3', x: 1010, y: 380, node: 'out', label: 'TP3' },
  ];

  const NETS = [
    { pads: ['J1.T', 'C1.1'] },
    { pads: ['C1.2', 'TP1', 'R1.1', 'R5.1', 'D1.A'] },
    { pads: ['R5.2', 'R3.1', 'C2.1', 'C3.1'] },
    { pads: ['C3.2', 'U1.2', 'R2.1'] },
    { pads: ['U1.1', 'C2.2', 'RV2.3', 'TP2', 'R7.1'] },
    { pads: ['R2.2', 'RV2.2'] },
    { pads: ['R3.2', 'RV1.2'] },
    { pads: ['D1.K', 'C4.1', 'R4.1', 'RV3.3'] },
    { pads: ['RV3.2', 'U1.3'] },
    { pads: ['R7.2', 'Q1.B'] },
    { pads: ['Q1.C', 'D2.A', 'D3.K', 'TP3', 'RV4.3'] },
    { pads: ['RV4.2', 'J2.T'] },
    { pads: ['R6.2', 'D4.A'] },
    { pads: ['J3.P', 'C5.1', 'R6.1', 'U1.8'], power: true },
    { pads: ['J3.N', 'C6.2', 'U1.4'], power: true },
  ];

  function analyze(h) {
    const d = { issues: [] };
    C.powerBlock(h, d); C.triggerBlock(h, d);
    d.chip = h.ok('U1') && d.power;
    if (h.placed('U1') && !h.ok('U1')) d.issues.push('u1-flipped');
    d.res = d.pulse && d.chip && h.ok('R5') && h.ok('C2') && h.ok('C3') && h.ok('R3');
    const ra = h.valOr('R3', 47e3) + (h.placed('RV1') ? (1 - h.pot('RV1')) * 100e3 : 50e3);
    const rb = h.valOr('R5', 100e3);
    const c2 = h.valOr('C2', 33e-9), c3 = h.valOr('C3', 33e-9);
    d.f0 = 1 / (2 * Math.PI * Math.sqrt(ra * rb * c2 * c3));
    const rd = h.placed('R2') ? h.val('R2') + (h.placed('RV2') ? h.pot('RV2') * 1e6 : 0.5e6) : 0;
    d.tau = rd > 0 ? Math.min(3, rd * (c2 + c3) * 3) : 0.012;
    if (d.res && !h.placed('R2')) d.issues.push('no-r2');
    d.punchOn = d.res && h.ok('D1') && h.ok('C4') && h.ok('R4');
    if (h.placed('D1') && !h.ok('D1')) d.issues.push('d1-flipped');
    d.punch = d.punchOn ? 0.4 + h.potOr('RV3', 0.5) * 3.2 : 0;
    d.punchTau = d.punchOn ? Math.min(0.2, h.val('R4') * h.val('C4')) : 0;
    d.drvStage = d.res && h.ok('R7') && h.ok('Q1');
    if (h.placed('Q1') && !h.ok('Q1')) d.issues.push('q1-flipped');
    d.clipSoft = d.drvStage && h.ok('D2') && h.ok('D3');
    d.drive = d.drvStage ? 1 + h.potOr('RV4', 0.2) * 9 * (10e3 / h.val('R7')) : 1;
    if (d.drvStage && !d.clipSoft) d.issues.push('no-clip-diodes');
    d.outJack = h.ok('J2');
    d.complete = d.drvStage;
    d.reach = d.drvStage ? (d.outJack ? 'jack' : 'out') : d.res ? 'res' : d.pulse ? 'trig' : 'none';
    return d;
  }

  function render(d, node, o, X) {
    const sr = o.sampleRate;
    const len = Math.round(sr * (o.seconds || X.seconds((d.tau || 0) * 5 + 0.15)));
    const out = new Float32Array(len);
    if (!d.pulse) return out;
    const p = X.pulse(len, d.pulseTau, sr);
    if (node === 'trig') { for (let i = 0; i < len; i++) out[i] = p[i] * 0.85; return out; }
    if (!d.res) return out;
    const f = i => d.f0 * (1 + (d.punch || 0) * Math.exp(-(i / sr) / Math.max(1e-4, d.punchTau || 1e-4)));
    let ex = p;
    if (d.noiseIn) { // audio-in mod: noise bursts shoved into the resonator
      ex = new Float32Array(len); const n = X.noise(len, 77), e = X.env(len, 0.12, 0.002, sr);
      for (let i = 0; i < len; i++) ex[i] = p[i] + n[i] * e[i] * d.noiseIn * 0.6;
    }
    const res = X.normalise(X.ring(ex, f, d.tau, sr), 0.9);
    if (node === 'res') return X.fadeOut(res, sr);
    if (!d.drvStage) return out;
    const g = d.drive;
    for (let i = 0; i < len; i++) {
      const x = res[i] * g;
      out[i] = d.clipSoft ? Math.tanh(x) / Math.tanh(Math.max(1, g)) : Math.max(-0.25, Math.min(0.95, x * 0.6));
    }
    return X.fadeOut(X.normalise(out, 0.9), sr);
  }

  const LESSONS = [
    { title: L('Power', 'Strom'),
      intro: L('Every module starts with power. The ribbon header J3 brings +12 V and −12 V from the case. C5 and C6 are buffer tanks right next to it: they swallow noise on the supply. R6 and the LED D4 are your power light.', 'Jedes Modul fängt mit Strom an. Der Flachbandstecker J3 holt +12 V und −12 V aus dem Gehäuse. C5 und C6 sind kleine Puffertanks direkt daneben: Sie schlucken Störungen auf der Versorgung. R6 und die LED D4 sind deine Betriebsanzeige.'),
      done: L('The LED is on: power arrives. No sound yet – nothing is making any.', 'Die LED leuchtet: Der Strom kommt an. Noch kein Ton – es gibt ja noch nichts, das einen macht.'),
      tip: L('Electrolytic caps have a minus side (the light stripe). The wrong way round they can pop.', 'Elkos haben eine Minus-Seite (der helle Streifen). Falsch herum können sie platzen.') },
    { title: L('Trigger input', 'Trigger-Eingang'),
      intro: L('A trigger is a short voltage step from a sequencer. C1 passes only the change (the edge), R1 drains C1 again. Together they turn a long gate into a tiny spike – the "kick" that starts everything.', 'Ein Trigger ist ein kurzer Spannungssprung vom Sequencer. C1 lässt nur die Änderung durch (die Flanke), R1 entlädt C1 wieder. Zusammen machen sie aus einem langen Gate eine winzige Spitze – den Anstoß für alles Weitere.'),
      done: L('Hit TRIG: you hear a click. That is the spike at TP1. How long it lasts is R1 × C1 – here 10 kΩ × 100 nF = 1 ms.', 'Drück TRIG: Du hörst ein Klicken. Das ist die Spitze an TP1. Wie lang sie ist, bestimmt R1 × C1 – hier 10 kΩ × 100 nF = 1 ms.'),
      tip: L('Ceramic caps are printed in code: 104 = 10 + four zeros pF = 100 nF.', 'Keramik-Kondensatoren tragen einen Code: 104 = 10 und vier Nullen pF = 100 nF.') },
    { title: L('The resonator', 'Der Resonator'),
      intro: L('Now the heart: the op-amp U1 with C2, C3, R3 and R5 forms a "bridged-T" filter. Hit it with the spike and it rings at one frequency – like a bell. The pitch comes from the two caps and the resistors: bigger values, deeper note.', 'Jetzt das Herz: Der OpAmp U1 bildet mit C2, C3, R3 und R5 ein „Bridged-T“-Filter. Stößt die Spitze es an, schwingt es auf einer Frequenz – wie eine Glocke. Die Tonhöhe kommt von den beiden Kondensatoren und den Widerständen: größere Werte, tieferer Ton.'),
      done: L('Hit TRIG: a short low "blip" at TP2. It dies away almost instantly, because nothing keeps the bell ringing yet.', 'Drück TRIG: ein kurzes, tiefes „Blip“ an TP2. Es ist sofort wieder weg, weil noch nichts die Glocke am Klingen hält.'),
      tip: L('Mind the notch on U1: it marks pin 1. A chip in the wrong way round gets hot and stays silent.', 'Achte auf die Kerbe an U1: Sie markiert Pin 1. Ein falsch herum gesteckter Chip wird heiß und bleibt stumm.') },
    { title: L('Decay', 'Ausklang'),
      intro: L('R2 feeds the output back into the filter. The bigger R2, the less the ringing is damped – the longer the kick booms.', 'R2 führt den Ausgang zurück ins Filter. Je größer R2, desto weniger wird das Schwingen gebremst – desto länger dröhnt die Kick.'),
      done: L('Now it booms! Same pitch as before, but it rings out. That single resistor turned a blip into a kick drum.', 'Jetzt wummert es! Gleiche Tonhöhe wie vorher, aber es klingt aus. Ein einziger Widerstand hat aus dem Blip eine Bassdrum gemacht.'),
      tip: L('Colour bands: yellow-violet-yellow = 4, 7, four zeros = 470 kΩ.', 'Farbringe: gelb-violett-gelb = 4, 7 und vier Nullen = 470 kΩ.') },
    { title: L('Punch', 'Punch'),
      intro: L('Real kicks start high and drop fast. D1 lets the trigger charge C4, and C4 empties through R4. While it is charged, it pulls the resonator up in pitch: a fast downward sweep.', 'Echte Kicks starten hoch und fallen schnell ab. D1 lässt den Trigger C4 aufladen, C4 entleert sich über R4. Solange C4 geladen ist, zieht er den Resonator nach oben: ein schneller Pitch-Sweep nach unten.'),
      done: L('Hear the "thock" at the start? That is the pitch sweep. Its length is R4 × C4 = 22 ms.', 'Hörst du das „Tock“ am Anfang? Das ist der Pitch-Sweep. Seine Länge ist R4 × C4 = 22 ms.'),
      tip: L('A diode only conducts one way. The black ring is the cathode (K).', 'Eine Diode leitet nur in eine Richtung. Der schwarze Ring ist die Kathode (K).') },
    { title: L('Drive', 'Drive'),
      intro: L('Q1 amplifies the signal, D2 and D3 (one each way) clip the peaks softly. Push it and the sine turns into something rounder and dirtier – more harmonics, more presence.', 'Q1 verstärkt das Signal, D2 und D3 (je eine pro Richtung) kappen die Spitzen sanft. Drehst du auf, wird aus dem Sinus etwas Runderes, Dreckigeres – mehr Obertöne, mehr Präsenz.'),
      done: L('Listen at TP3: the kick sounds fuller. Look at the scope – the top of the wave is getting flatter.', 'Hör an TP3: Die Kick klingt voller. Schau aufs Oszilloskop – die Welle wird oben flacher.'),
      tip: L('The flat side of the transistor must match the flat side printed on the board.', 'Die flache Seite des Transistors muss zur aufgedruckten flachen Seite passen.') },
    { title: L('Panel', 'Frontplatte'),
      intro: L('Last step: four pots replace fixed resistors, so you can play the circuit – TUNE, DECAY, PUNCH, DRIVE – and J2 sends it out.', 'Letzter Schritt: Vier Potis ersetzen feste Widerstände, damit du die Schaltung spielen kannst – TUNE, DECAY, PUNCH, DRIVE – und J2 schickt alles raus.'),
      done: L('Done – your first module! Drag the pot shafts on the board and hit TRIG. Then open the RACK and patch it.', 'Fertig – dein erstes Modul! Dreh an den Poti-Achsen auf der Platine und drück TRIG. Dann ab ins RACK und verkabeln.'),
      tip: L('Click any part to swap its value and hear what changes. That is how you really learn a circuit.', 'Klick auf ein Bauteil, um seinen Wert zu tauschen und zu hören, was passiert. So lernt man eine Schaltung wirklich.') },
  ];

  const ROLES = {
    U1: L('The op-amp that keeps the resonator ringing.', 'Der OpAmp, der den Resonator schwingen lässt.'),
    R5: L('Feeds the spike into the resonator; part of the pitch.', 'Führt die Spitze in den Resonator; bestimmt die Tonhöhe mit.'),
    C2: L('Resonator cap – sets the pitch. Bigger = deeper.', 'Resonator-Kondensator – bestimmt die Tonhöhe. Größer = tiefer.'),
    C3: L('Resonator cap – sets the pitch. Bigger = deeper.', 'Resonator-Kondensator – bestimmt die Tonhöhe. Größer = tiefer.'),
    R3: L('Tuning resistor (with the TUNE pot). Bigger = deeper.', 'Stimm-Widerstand (mit dem TUNE-Poti). Größer = tiefer.'),
    R2: L('Feedback – sets the decay. Bigger = longer boom.', 'Rückkopplung – bestimmt den Ausklang. Größer = längeres Wummern.'),
    D1: L('Lets the trigger charge C4 – one way only.', 'Lässt den Trigger C4 laden – nur in eine Richtung.'),
    C4: L('Stores the punch. Bigger = longer pitch sweep.', 'Speichert den Punch. Größer = längerer Pitch-Sweep.'),
    R4: L('Empties C4. Sweep length = R4 × C4.', 'Entleert C4. Sweep-Länge = R4 × C4.'),
    R7: L('Base resistor of Q1. Smaller = more drive.', 'Basiswiderstand von Q1. Kleiner = mehr Drive.'),
    Q1: L('Amplifies the kick for the drive stage.', 'Verstärkt die Kick für die Drive-Stufe.'),
    D2: L('Clips the positive peaks softly.', 'Kappt die positiven Spitzen sanft.'),
    D3: L('Clips the negative peaks softly.', 'Kappt die negativen Spitzen sanft.'),
    RV1: L('TUNE – the pitch.', 'TUNE – die Tonhöhe.'),
    RV2: L('DECAY – how long it rings.', 'DECAY – wie lang es klingt.'),
    RV3: L('PUNCH – depth of the pitch sweep.', 'PUNCH – Tiefe des Pitch-Sweeps.'),
    RV4: L('DRIVE – how hard it is pushed.', 'DRIVE – wie stark es angefahren wird.'),
  };

  const range = (v, lo, hi) => ({ v, lo, hi });
  const TASKS = [
    { id: 'deep-boom', kind: 'target', title: L('Deep boom', 'Tiefes Wummern'),
      brief: L('Build a deep, long 808-style boom: pitch 38–48 Hz, decay at least 0.35 s, little punch.', 'Bau ein tiefes, langes Wummern im 808-Stil: Tonhöhe 38–48 Hz, Ausklang mindestens 0,35 s, wenig Punch.'),
      hint: L('DECAY up, or a bigger R2. TUNE down goes deeper.', 'DECAY auf oder ein größeres R2. TUNE runter geht tiefer.'),
      start: {}, target: { pots: { RV1: 0.25, RV2: 0.95, RV3: 0.05, RV4: 0.15 }, parts: { R2: '1M' } },
      checks: d => [range(d.f0, 38, 48), range(d.tau, 0.35, 3), range(d.punch, 0, 1.3)] },
    { id: 'tight-techno', kind: 'target', title: L('Tight techno kick', 'Knackige Techno-Kick'),
      brief: L('Short and punchy: pitch 50–65 Hz, decay 0.08–0.18 s, strong punch.', 'Kurz und druckvoll: Tonhöhe 50–65 Hz, Ausklang 0,08–0,18 s, kräftiger Punch.'),
      hint: L('DECAY down, PUNCH up, TUNE a bit higher.', 'DECAY runter, PUNCH hoch, TUNE etwas höher.'),
      start: {}, target: { pots: { RV1: 0.85, RV2: 0.1, RV3: 0.8, RV4: 0.3 } },
      checks: d => [range(d.f0, 50, 65), range(d.tau, 0.08, 0.18), range(d.punch, 2.2, 9)] },
    { id: 'tom', kind: 'target', title: L('Turn it into a tom', 'Mach eine Tom draus'),
      brief: L('The same circuit can be a tom: pitch 90–140 Hz, decay 0.1–0.3 s. TUNE alone will not get you there.', 'Dieselbe Schaltung kann eine Tom sein: Tonhöhe 90–140 Hz, Ausklang 0,1–0,3 s. Mit TUNE allein schaffst du das nicht.'),
      hint: L('Swap C2 and C3 for smaller caps – and give it more DECAY.', 'Tausch C2 und C3 gegen kleinere Kondensatoren – und gib mehr DECAY.'),
      start: {}, target: { parts: { C2: '10n', C3: '22n' }, pots: { RV1: 0.5, RV2: 0.8, RV3: 0.3, RV4: 0.2 } },
      checks: d => [range(d.f0, 90, 140), range(d.tau, 0.1, 0.3)] },
    { id: 'dirty', kind: 'target', title: L('Distorted rumble', 'Verzerrtes Grollen'),
      brief: L('Low and dirty: pitch 35–55 Hz, drive at least 6×.', 'Tief und dreckig: Tonhöhe 35–55 Hz, Drive mindestens 6-fach.'),
      hint: L('DRIVE up – or a smaller R7 for even more gain.', 'DRIVE auf – oder ein kleineres R7 für noch mehr Verstärkung.'),
      start: {}, target: { pots: { RV1: 0.4, RV2: 0.6, RV3: 0.4, RV4: 0.9 } },
      checks: d => [range(d.f0, 35, 55), range(d.drive, 6, 99)] },
    { id: 'fix-silent', kind: 'repair', title: L('Silent module', 'Stummes Modul'),
      brief: L('A customer says: "LED on, but no sound." Probe the test points, find the faulty part and fix it.', 'Ein Kunde sagt: „LED an, aber kein Ton.“ Miss an den Testpunkten, finde das kaputte Bauteil und reparier es.'),
      hint: L('TP1 clicks? Then look at the chip right after it.', 'Klickt TP1? Dann schau dir den Chip direkt danach an.'),
      start: { parts: { U1: { flipped: true } } }, fixed: (d, b) => !b.parts.U1.flipped && d.res },
    { id: 'fix-punch', kind: 'repair', title: L('No punch', 'Kein Punch'),
      brief: L('"PUNCH does nothing." The kick rings fine but starts flat. Find out why.', '„PUNCH macht gar nichts.“ Die Kick klingt, startet aber flach. Finde heraus, warum.'),
      hint: L('Which part only conducts one way?', 'Welches Bauteil leitet nur in eine Richtung?'),
      start: { parts: { D1: { flipped: true } } }, fixed: d => d.punchOn },
    { id: 'fix-mud', kind: 'repair', title: L('Muddy and too low', 'Matschig und zu tief'),
      brief: L('"Even with TUNE fully up it sounds like mud." Compare the parts with the kit list.', '„Selbst mit TUNE ganz auf klingt es nach Matsch.“ Vergleich die Bauteile mit der Stückliste.'),
      hint: L('Both resonator caps should be the same value.', 'Beide Resonator-Kondensatoren sollten den gleichen Wert haben.'),
      start: { parts: { C2: '100n' } }, fixed: (d, b) => C.parseValue(b.parts.C2.value) <= 47e-9 && d.f0 > 40 },
    { id: 'fix-hum', kind: 'repair', title: L('Humming', 'Es brummt'),
      brief: L('"There is a hum under every hit." Something on the power side is off.', '„Unter jedem Schlag liegt ein Brummen.“ Auf der Stromseite stimmt was nicht.'),
      hint: L('Look at the two buffer tanks next to the header.', 'Schau dir die beiden Puffertanks neben dem Stecker an.'),
      start: { parts: { C6: { placed: false } } }, fixed: d => !d.hum && d.power },
    { id: 'fix-blip', kind: 'repair', title: L('Only a blip', 'Nur ein Blip'),
      brief: L('"It just goes blip, even with DECAY fully up."', '„Es macht nur Blip, selbst mit DECAY ganz auf.“'),
      hint: L('Which resistor keeps the bell ringing?', 'Welcher Widerstand hält die Glocke am Klingen?'),
      start: { parts: { R2: { placed: false } } }, fixed: d => d.tau > 0.1 },
  ];

  const QUESTIONS = [
    { id: 'k-listen-decay', lvl: 1, type: 'listen', q: L('Which kick rings longer?', 'Welche Kick klingt länger aus?'),
      A: { parts: { R2: '1M' } }, B: { parts: { R2: '100k' } }, ok: 0,
      why: L('A has the bigger R2 (feedback). Less damping = longer decay.', 'A hat das größere R2 (Rückkopplung). Weniger Bremse = längerer Ausklang.') },
    { id: 'k-pitch-part', lvl: 1, q: L('Which parts mainly decide how deep the kick sounds?', 'Welche Bauteile bestimmen vor allem, wie tief die Kick klingt?'),
      a: [L('C2 and C3', 'C2 und C3'), L('C5 and C6', 'C5 und C6'), L('The LED', 'Die LED'), L('The jacks', 'Die Buchsen')], ok: 0,
      why: L('C2 and C3 (with R3, R5 and TUNE) set the resonator frequency. C5/C6 only clean the power.', 'C2 und C3 (mit R3, R5 und TUNE) bestimmen die Resonatorfrequenz. C5/C6 putzen nur den Strom.') },
    { id: 'k-listen-punch', lvl: 2, type: 'listen', q: L('Which kick has more punch (a stronger "thock" at the start)?', 'Welche Kick hat mehr Punch (ein stärkeres „Tock“ am Anfang)?'),
      A: { pots: { RV3: 0.05 } }, B: { pots: { RV3: 0.95 } }, ok: 1,
      why: L('B has PUNCH turned up: it starts much higher and sweeps down.', 'Bei B ist PUNCH aufgedreht: Sie startet viel höher und fällt dann ab.') },
    { id: 'k-rc-trig', lvl: 3, q: L('R1 = 10 kΩ, C1 = 100 nF. How long is the trigger spike (R × C)?', 'R1 = 10 kΩ, C1 = 100 nF. Wie lang ist die Trigger-Spitze (R × C)?'),
      a: [L('1 ms', '1 ms'), L('10 ms', '10 ms'), L('0.1 ms', '0,1 ms'), L('100 ms', '100 ms')], ok: 0,
      why: L('10 000 Ω × 0.000 000 1 F = 0.001 s = 1 ms.', '10 000 Ω × 0,000 000 1 F = 0,001 s = 1 ms.') },
    { id: 'k-r2-double', lvl: 3, q: L('You swap R2 for one twice as big. What happens?', 'Du tauschst R2 gegen einen doppelt so großen. Was passiert?'),
      a: [L('The decay gets longer', 'Der Ausklang wird länger'), L('The pitch goes up an octave', 'Die Tonhöhe geht eine Oktave hoch'), L('It gets quieter', 'Es wird leiser'), L('Nothing', 'Nichts')], ok: 0,
      why: L('R2 is the feedback: more resistance, less damping, longer ring. The pitch stays.', 'R2 ist die Rückkopplung: mehr Widerstand, weniger Bremse, längeres Klingen. Die Tonhöhe bleibt.') },
    { id: 'k-listen-caps', lvl: 3, type: 'listen', q: L('One kick has bigger resonator caps (C2/C3). Which one?', 'Eine Kick hat größere Resonator-Kondensatoren (C2/C3). Welche?'),
      A: { parts: { C2: '22n', C3: '22n' } }, B: { parts: { C2: '47n', C3: '47n' } }, ok: 1,
      why: L('B is deeper: bigger caps take longer to charge, so the resonator swings slower.', 'B ist tiefer: Größere Kondensatoren brauchen länger zum Laden, der Resonator schwingt langsamer.') },
    { id: 'k-debug-u1', lvl: 3, q: L('Kick: LED on, TP1 clicks, but TP2 stays silent. Most likely culprit?', 'Kick: LED an, TP1 klickt, aber an TP2 ist Stille. Wer ist am ehesten schuld?'),
      a: [L('U1 missing or in the wrong way', 'U1 fehlt oder steckt falsch herum'), L('C1', 'C1'), L('The power header', 'Der Stromstecker'), L('D2', 'D2')], ok: 0,
      why: L('The spike reaches TP1, so input and power work. The first thing after TP1 is the resonator around U1.', 'Die Spitze kommt an TP1 an, also funktionieren Eingang und Strom. Das Erste nach TP1 ist der Resonator um U1.') },
    { id: 'k-d1-back', lvl: 3, q: L('In the kick, D1 is soldered in backwards. What do you lose?', 'In der Kick ist D1 falsch herum eingelötet. Was fehlt dann?'),
      a: [L('The punch (pitch sweep)', 'Der Punch (Pitch-Sweep)'), L('The whole sound', 'Der ganze Sound'), L('The decay', 'Der Ausklang'), L('The LED', 'Die LED')], ok: 0,
      why: L('D1 lets the trigger charge C4. Reversed it blocks, C4 stays empty – no sweep, but the kick still rings.', 'D1 lässt den Trigger C4 laden. Falsch herum sperrt sie, C4 bleibt leer – kein Sweep, aber die Kick klingt noch.') },
    { id: 'k-caps-both', lvl: 4, q: L('You double both C2 and C3 of the kick. The pitch …', 'Du verdoppelst C2 und C3 der Kick. Die Tonhöhe …'),
      a: [L('halves (one octave down)', 'halbiert sich (eine Oktave tiefer)'), L('drops to a quarter', 'fällt auf ein Viertel'), L('drops by ~30 %', 'sinkt um ~30 %'), L('doubles', 'verdoppelt sich')], ok: 0,
      why: L('f = 1 / (2π·√(Ra·Rb·C2·C3)). Doubling both caps doubles the root → half the frequency.', 'f = 1 / (2π·√(Ra·Rb·C2·C3)). Beide verdoppeln verdoppelt die Wurzel → halbe Frequenz.') },
    { id: 'k-caps-one', lvl: 4, q: L('You double only C2 of the kick. The pitch …', 'Du verdoppelst nur C2 der Kick. Die Tonhöhe …'),
      a: [L('drops by about 30 %', 'sinkt um etwa 30 %'), L('halves', 'halbiert sich'), L('stays the same', 'bleibt gleich'), L('goes up', 'steigt')], ok: 0,
      why: L('Only one cap under the root: f falls by √2 ≈ 1.41, i.e. to about 71 %.', 'Nur ein Kondensator unter der Wurzel: f fällt um √2 ≈ 1,41, also auf etwa 71 %.') },
    { id: 'k-no-clip', lvl: 4, q: L('D2 and D3 are missing and you turn DRIVE up. What do you hear?', 'D2 und D3 fehlen und du drehst DRIVE auf. Was hörst du?'),
      a: [L('Harsh, one-sided clipping', 'Harte, einseitige Verzerrung'), L('Nothing changes', 'Nichts ändert sich'), L('Silence', 'Stille'), L('A higher pitch', 'Eine höhere Tonhöhe')], ok: 0,
      why: L('Without the diodes the transistor itself runs into its limits – abruptly and only on one side.', 'Ohne die Dioden läuft der Transistor selbst an seine Grenzen – abrupt und nur auf einer Seite.') },
    { id: 'k-calc-f', lvl: 5, q: L('R3 + TUNE = 97 kΩ, R5 = 100 kΩ, C2 = C3 = 33 nF. Roughly which pitch?', 'R3 + TUNE = 97 kΩ, R5 = 100 kΩ, C2 = C3 = 33 nF. Ungefähr welche Tonhöhe?'),
      a: [L('≈ 49 Hz', '≈ 49 Hz'), L('≈ 15 Hz', '≈ 15 Hz'), L('≈ 150 Hz', '≈ 150 Hz'), L('≈ 490 Hz', '≈ 490 Hz')], ok: 0,
      why: L('√(97k·100k) ≈ 98.5 kΩ; × 33 nF = 3.25 ms; 1 / (2π · 3.25 ms) ≈ 49 Hz.', '√(97k·100k) ≈ 98,5 kΩ; × 33 nF = 3,25 ms; 1 / (2π · 3,25 ms) ≈ 49 Hz.') },
    { id: 'k-octave-up', lvl: 5, q: L('Kick one octave higher, only by swapping caps. How?', 'Die Kick eine Oktave höher, nur durch Kondensatoren tauschen. Wie?'),
      a: [L('Halve both C2 and C3', 'C2 und C3 halbieren'), L('Halve only C2', 'Nur C2 halbieren'), L('Double C4', 'C4 verdoppeln'), L('Halve C1', 'C1 halbieren')], ok: 0,
      why: L('Halving both makes the root half as big → double frequency. (Quartering just one cap works too.)', 'Beide halbieren macht die Wurzel halb so groß → doppelte Frequenz. (Nur einen geviertelt geht auch.)') },
    { id: 'k-sweep-long', lvl: 5, q: L('You want a longer pitch sweep but the same depth. What do you change?', 'Du willst einen längeren Pitch-Sweep, aber gleiche Tiefe. Was änderst du?'),
      a: [L('A bigger C4 (or R4)', 'Ein größeres C4 (oder R4)'), L('PUNCH up', 'PUNCH aufdrehen'), L('A bigger C2', 'Ein größeres C2'), L('A smaller R2', 'Ein kleineres R2')], ok: 0,
      why: L('R4 × C4 is the sweep time. PUNCH changes how far it sweeps, not how long.', 'R4 × C4 ist die Sweep-Zeit. PUNCH ändert, wie weit es fällt, nicht wie lange.') },
    { id: 'k-listen-c1', lvl: 5, type: 'listen', q: L('Tricky: one kick has a much bigger C1. Which? (Listen to the very start.)', 'Knifflig: Eine Kick hat ein viel größeres C1. Welche? (Achte auf den allerersten Moment.)'),
      A: { parts: { C1: '10n' } }, B: { parts: { C1: '1u' } }, ok: 1,
      why: L('Bigger C1 = longer, softer spike: B has less click and a rounder attack.', 'Größeres C1 = längere, weichere Spitze: B hat weniger Klick und einen runderen Anfang.') },
  ];

  // UNDERGROUND – mods the DIY scene really does to this kind of kick
  const MODS = [
    { id: 'k-decay', kind: 'trim', to: 'R2.2', title: L('Infinite decay', 'Endlos-Decay'),
      note: L('The most famous kick mod of all: a trimmer across the feedback resistor. Turn it up and the decay gets longer and longer – until the resonator never stops and just hums forever.', 'Der berühmteste Kick-Mod überhaupt: ein Trimmer parallel zum Rückkopplungs-Widerstand. Dreh auf, und der Ausklang wird länger und länger – bis der Resonator nie mehr aufhört und einfach ewig brummt.'),
      warn: L('Self-oscillation is pure sub bass. Mind your speakers.', 'Selbstoszillation ist reiner Sub-Bass. Pass auf deine Boxen auf.'),
      apply: (d, v) => { if (!d.res) return; d.tau = v > 0.85 ? 20 : d.tau * (1.6 + v * 7); d.selfOsc = v > 0.85; } },
    { id: 'k-tune', kind: 'trim', to: 'R3.2', title: L('Wide tune', 'Weiter Stimmbereich'),
      note: L('Swap the tuning resistor for a bigger pot and the kick goes from sub rumble to tom. Builders notice it loses some weight when tuned very low – that is real physics, not a bug.', 'Tausch den Stimm-Widerstand gegen ein größeres Poti, und die Kick geht vom Sub-Grollen bis zur Tom. Wer das baut, merkt: Ganz tief verliert sie etwas Wucht – das ist echte Physik, kein Fehler.'),
      apply: (d, v) => { d.f0 *= Math.pow(2, (v - 0.5) * 2.6); } },
    { id: 'k-audio', kind: 'wire', to: 'C1.2', title: L('Audio into the resonator', 'Audio in den Resonator'),
      note: L('Modders route outside sound straight into the circuit. Here a noise burst hits the bridged-T on every trigger: the kick turns into a tuned, breathy thump.', 'Modder schicken fremden Sound direkt in die Schaltung. Hier trifft bei jedem Trigger ein Rauschstoß den Bridged-T: Die Kick wird zum gestimmten, hauchigen Wumms.'),
      apply: (d, v) => { d.noiseIn = 0.3 + v; } },
    { id: 'k-accent', kind: 'part', to: 'R7.2', title: L('Hot accent', 'Heißer Akzent'),
      note: L('A smaller resistor on the trigger and more gain into the drive stage: more click, more push. The classic "make it louder in the club" mod.', 'Ein kleinerer Widerstand am Trigger und mehr Verstärkung in die Drive-Stufe: mehr Klick, mehr Druck. Der Klassiker „mach sie im Club lauter“.'),
      apply: (d, v) => { d.pulseTau *= 0.5; d.drive *= 1.5 + v * 2; d.punch = (d.punch || 0) + v; } },
  ];

  C.register({
    id: 'kick', name: 'KICK', sub: 'BRIDGED-T DRUM VOICE', title: L('Kick drum', 'Bassdrum'),
    PARTS, TESTPOINTS, NETS, POTS: { RV1: 0.5, RV2: 0.5, RV3: 0.5, RV4: 0.2 },
    analyze, render, LESSONS, ROLES, TASKS, QUESTIONS, MODS,
    readout: d => d.res ? `${Math.round(d.f0)} Hz` : '',
    stats: d => [[d.res ? Math.round(d.f0) : '–', 'HZ'], [d.res ? d.tau.toFixed(2) : '–', 'DECAY S'], [d.punchOn ? d.punch.toFixed(1) : '0', 'PUNCH'], [d.drvStage ? d.drive.toFixed(1) + '×' : '–', 'DRIVE']],
    rack: { w: 150, knobs: [['RV1', 'TUNE'], ['RV2', 'DECAY'], ['RV3', 'PUNCH'], ['RV4', 'DRIVE']] },
  });
})(typeof window !== 'undefined' ? window : globalThis);
