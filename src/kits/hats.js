// D1Y kit: HATS – six square-wave oscillators, band-pass, VCA. The classic metallic hi-hat.
(function (root) {
  'use strict';
  const C = root.D1Y && root.D1Y.circuit || require('../circuit.js');
  const L = (en, de) => ({ en, de });

  const OSC_C = ['56n', '39n', '33n', '22n', '18n', '15n'];
  const oscParts = [];
  for (let i = 0; i < 6; i++) {
    const x = 380 + i * 80, step = i < 2 ? 2 : 3;
    oscParts.push({ ref: 'C' + (i + 12), kind: 'film', value: OSC_C[i], choices: ['10n', '15n', '18n', '22n', '33n', '39n', '56n', '82n'], x, y: 162, rot: 0, step, osc: i });
    oscParts.push({ ref: 'R' + (i + 12), kind: 'res', value: '100k', choices: ['47k', '68k', '100k', '150k'], x, y: 247, rot: 90, step, osc: i });
  }

  const PARTS = C.basicParts(1, 1).concat([
    { ref: 'U1', kind: 'dip14', value: '40106', x: 580, y: 330, rot: 0, step: 2, pol: true },
  ], oscParts, [
    // step 4 – band-pass filter
    { ref: 'U2', kind: 'dip8', value: 'TL072', x: 840, y: 345, rot: 0, step: 4, pol: true },
    { ref: 'C8', kind: 'film', value: '2.2n', choices: ['1n', '2.2n', '4.7n'], x: 900, y: 162, rot: 0, step: 4 },
    { ref: 'C9', kind: 'film', value: '2.2n', choices: ['1n', '2.2n', '4.7n'], x: 900, y: 245, rot: 0, step: 4 },
    { ref: 'R8', kind: 'res', value: '10k', choices: ['4.7k', '10k', '22k'], x: 995, y: 205, rot: 90, step: 4 },
    // step 5 – envelope + VCA
    { ref: 'D5', kind: 'diode', value: '1N4148', x: 340, y: 400, rot: 0, step: 5, pol: true },
    { ref: 'C10', kind: 'elec', value: '2.2u', choices: ['1u', '2.2u', '4.7u'], x: 460, y: 430, rot: 0, step: 5, pol: true },
    { ref: 'R10', kind: 'res', value: '22k', choices: ['10k', '22k', '47k'], x: 580, y: 430, rot: 0, step: 5 },
    { ref: 'R11', kind: 'res', value: '220k', choices: ['100k', '220k', '470k'], x: 720, y: 430, rot: 0, step: 5 },
    { ref: 'Q2', kind: 'to92', value: 'BC547', x: 920, y: 330, rot: 0, step: 5, pol: true },
    // step 6 – panel
    { ref: 'RV1', kind: 'pot', label: 'TUNE', value: '100k', x: 470, y: 560, rot: 0, step: 6 },
    { ref: 'RV2', kind: 'pot', label: 'DECAY', value: '100k', x: 610, y: 560, rot: 0, step: 6 },
    { ref: 'RV3', kind: 'pot', label: 'TONE', value: '10k', x: 750, y: 560, rot: 0, step: 6 },
    { ref: 'SW1', kind: 'toggle', label: 'OPEN', x: 890, y: 556, rot: 0, step: 6 },
    { ref: 'J2', kind: 'jack', label: 'OUT', x: 1090, y: 330, rot: 0, step: 6 },
  ]);

  const TESTPOINTS = [
    { ref: 'TP1', x: 268, y: 250, node: 'trig', label: 'TP1' },
    { ref: 'TP2', x: 690, y: 330, node: 'osc', label: 'TP2' },
    { ref: 'TP3', x: 1060, y: 160, node: 'filt', label: 'TP3' },
    { ref: 'TP4', x: 1010, y: 430, node: 'vca', label: 'TP4' },
  ];

  const NETS = [
    { pads: ['J1.T', 'C1.1'] },
    { pads: ['C1.2', 'TP1', 'R1.1', 'D5.A'] },
  ];
  for (let i = 0; i < 6; i++) {
    NETS.push({ pads: ['C' + (i + 12) + '.2', 'R' + (i + 12) + '.1'] });
    NETS.push({ pads: ['R' + (i + 12) + '.2', 'U1.' + (i < 3 ? 2 * i + 1 : 2 * i + 2)] });
  }
  NETS.push(
    { pads: ['U1.13', 'TP2', 'C8.1'] },
    { pads: ['C8.2', 'C9.1', 'R8.1', 'U2.2'] },
    { pads: ['C9.2', 'U2.1', 'TP3', 'Q2.C'] },
    { pads: ['D5.K', 'C10.1', 'R10.1', 'R11.1'] },
    { pads: ['R10.2', 'Q2.B', 'SW1.2'] },
    { pads: ['R11.2', 'SW1.3'] },
    { pads: ['Q2.E', 'TP4', 'RV3.3'] },
    { pads: ['RV3.2', 'J2.T'] },
    { pads: ['R6.2', 'D4.A'] },
    { pads: ['J3.P', 'C5.1', 'R6.1', 'U1.14', 'U2.8'], power: true },
    { pads: ['J3.N', 'C6.2', 'U2.4'], power: true },
  );

  function analyze(h, board) {
    const d = { issues: [] };
    C.powerBlock(h, d); C.triggerBlock(h, d);
    d.chip = d.power && h.ok('U1');
    if (h.placed('U1') && !h.ok('U1')) d.issues.push('u1-flipped');
    const m = 0.6 + h.potOr('RV1', 0.5) * 0.8;
    d.freqs = [];
    if (d.chip) for (let i = 0; i < 6; i++) {
      const r = 'R' + (i + 12), c = 'C' + (i + 12);
      if (h.ok(r) && h.ok(c)) d.freqs.push(1.2 / (h.val(r) * h.val(c)) * m);
    }
    d.oscN = d.freqs.length;
    d.f0 = d.freqs.length ? d.freqs[0] : 0;
    d.filt = d.oscN > 0 && h.ok('U2') && d.power && h.ok('C8') && h.ok('C9') && h.ok('R8');
    if (h.placed('U2') && !h.ok('U2')) d.issues.push('u2-flipped');
    const tone = h.potOr('RV3', 0.5);
    d.bpf = d.filt ? Math.min(16000, 1 / (2 * Math.PI * h.val('R8') * Math.sqrt(h.val('C8') * h.val('C9'))) * (0.55 + tone * 0.9)) : 0;
    d.env = d.pulse && h.ok('D5') && h.ok('C10') && h.ok('R10') && h.ok('Q2');
    if (h.placed('D5') && !h.ok('D5')) d.issues.push('d5-flipped');
    d.open = !!(h.placed('SW1') && board.pots.SW1);
    const rd = h.val('R10') + (d.open && h.ok('R11') ? h.val('R11') : 0);
    d.tau = d.env ? Math.min(1.5, rd * h.val('C10') * (0.3 + h.potOr('RV2', 0.5) * 1.5)) : 0;
    d.vca = d.filt && d.env;
    d.outJack = h.ok('J2') && h.ok('RV3');
    d.complete = d.vca && d.oscN === 6;
    d.reach = d.vca ? (d.outJack ? 'jack' : 'vca') : d.filt ? 'filt' : d.oscN ? 'osc' : d.pulse ? 'trig' : 'none';
    return d;
  }

  function squares(len, freqs, sr, liquid) {
    const out = new Float32Array(len);
    freqs.forEach((f, k) => {
      // real 40106 oscillators: duty cycle never exactly 50 %, a little thermal drift
      let ph = (k * 0.137) % 1; const inc = f / sr; const duty = 0.5 + 0.035 * Math.sin(k * 12.9898 + f);
      for (let i = 0; i < len; i++) { out[i] += ph < duty ? 1 : -1; ph += inc * (1 + 0.002 * Math.sin(i / sr * (1.3 + k * 0.7)) + (liquid || 0) * 0.35 * Math.sin(2 * Math.PI * (2.3 + k * 0.9) * i / sr + k)); if (ph >= 1) ph -= 1; }
    });
    for (let i = 0; i < len; i++) out[i] /= Math.max(1, freqs.length);
    return out;
  }

  function render(d, node, o, X) {
    const sr = o.sampleRate;
    const cont = node === 'osc' || node === 'filt';
    const len = Math.round(sr * (o.seconds || (cont ? 0.6 : X.seconds(d.tau * 5 + 0.08, 0.25, 1.8))));
    const out = new Float32Array(len);
    if (node === 'trig') { if (d.pulse) { const p = X.pulse(len, d.pulseTau, sr); for (let i = 0; i < len; i++) out[i] = p[i] * 0.85; } return out; }
    if (!d.oscN) return out;
    const sq = squares(len, d.freqs, sr, d.liquid);
    if (node === 'osc') { for (let i = 0; i < len; i++) out[i] = sq[i] * 0.6; return out; }
    if (!d.filt) return out;
    let f = X.svf(sq, d.bpf, 1.6, 'bp', sr);
    f = X.svf(f, d.bpf * 0.55, 0.7, 'hp', sr);
    X.normalise(f, 0.8);
    if (node === 'filt') return f;
    if (!d.vca) return out;
    const e = X.env(len, d.tau, 0.0004, sr);
    for (let i = 0; i < len; i++) out[i] = f[i] * e[i];
    return X.fadeOut(X.normalise(out, 0.9), sr);
  }

  const LESSONS = [
    null,
    { title: L('Two oscillators', 'Zwei Oszillatoren'),
      intro: L('U1 (40106) holds six "Schmitt-trigger inverters". Give one of them a resistor from output to input and a cap to ground, and it flips back and forth forever – a square-wave oscillator. Start with two: C12/R12 and C13/R13.', 'U1 (40106) enthält sechs „Schmitt-Trigger-Inverter“. Gibt man einem davon einen Widerstand vom Ausgang zum Eingang und einen Kondensator nach Masse, kippt er endlos hin und her – ein Rechteck-Oszillator. Fang mit zweien an: C12/R12 und C13/R13.'),
      done: L('TP2: a buzzing chord of two square waves. It runs all the time – oscillators do not need a trigger.', 'TP2: ein brummender Akkord aus zwei Rechtecken. Er läuft die ganze Zeit – Oszillatoren brauchen keinen Trigger.'),
      tip: L('Frequency ≈ 1.2 / (R × C). Bigger cap = lower tone.', 'Frequenz ≈ 1,2 / (R × C). Größerer Kondensator = tieferer Ton.') },
    { title: L('Six squares = metal', 'Sechs Rechtecke = Metall'),
      intro: L('Now the other four. The six frequencies are chosen so they do NOT fit into any scale. Lots of squares with all their overtones, clashing – that is what metal (cymbals, hi-hats) sounds like.', 'Jetzt die anderen vier. Die sechs Frequenzen sind so gewählt, dass sie in KEINE Tonleiter passen. Viele Rechtecke mit all ihren Obertönen, die sich reiben – so klingt Metall (Becken, Hi-Hats).'),
      done: L('TP2 now sounds like an angry fridge. Ugly on its own – but that is the raw material of every classic hi-hat.', 'TP2 klingt jetzt wie ein wütender Kühlschrank. Allein hässlich – aber das ist der Rohstoff jeder klassischen Hi-Hat.'),
      tip: L('Two oscillators with the same values would sound like one. Try it in experiment mode later.', 'Zwei Oszillatoren mit gleichen Werten klingen wie einer. Probier es später im Experimentiermodus.') },
    { title: L('Band-pass', 'Bandpass'),
      intro: L('A hi-hat lives up high. U2 with C8, C9 and R8 is a band-pass: it keeps only a band around 7 kHz and throws away the low buzz.', 'Eine Hi-Hat wohnt ganz oben. U2 mit C8, C9 und R8 ist ein Bandpass: Er behält nur ein Band um 7 kHz und wirft das tiefe Brummen weg.'),
      done: L('TP3: a shimmering, metallic hiss. Already sounds like a cymbal – just one that never stops.', 'TP3: ein schimmerndes, metallisches Zischen. Klingt schon nach Becken – nur nach einem, das nie aufhört.'),
      tip: L('Smaller caps or a smaller R8 move the band higher.', 'Kleinere Kondensatoren oder ein kleineres R8 schieben das Band höher.') },
    { title: L('Envelope and VCA', 'Hüllkurve und VCA'),
      intro: L('Same trick as the snare: D5 lets the trigger charge C10, R10 drains it, and Q2 opens only while C10 is charged. R11 is extra decay for the OPEN hat – the switch adds it later.', 'Derselbe Trick wie bei der Snare: D5 lässt den Trigger C10 laden, R10 entleert ihn, und Q2 öffnet nur, solange C10 geladen ist. R11 ist zusätzlicher Ausklang für die OFFENE Hi-Hat – der Schalter schaltet ihn später zu.'),
      done: L('TP4: "tsk"! A closed hi-hat on every trigger.', 'TP4: „Tsk“! Eine geschlossene Hi-Hat bei jedem Trigger.'),
      tip: L('Closed hat = R10 alone. Open hat = R10 + R11, about ten times longer.', 'Geschlossen = nur R10. Offen = R10 + R11, etwa zehnmal länger.') },
    { title: L('Panel', 'Frontplatte'),
      intro: L('TUNE moves all six oscillators together, DECAY sets the length, TONE moves the band-pass. The toggle switch SW1 adds R11: open hat.', 'TUNE verschiebt alle sechs Oszillatoren zusammen, DECAY bestimmt die Länge, TONE verschiebt den Bandpass. Der Kippschalter SW1 schaltet R11 dazu: offene Hi-Hat.'),
      done: L('Done! Flip SW1 on the board and hit TRIG: "tsk" becomes "tssshhh". Off to the RACK.', 'Fertig! Leg SW1 auf der Platine um und drück TRIG: Aus „Tsk“ wird „Tssshhh“. Ab ins RACK.'),
      tip: L('Low TUNE + low TONE = trashy cowbell-ish. Try it.', 'Tiefes TUNE + tiefer TONE = schepprig, fast Kuhglocke. Probier es.') },
  ];

  const ROLES = {
    U1: L('Six Schmitt-trigger inverters – six oscillators in one chip.', 'Sechs Schmitt-Trigger-Inverter – sechs Oszillatoren in einem Chip.'),
    U2: L('Op-amp for the band-pass filter.', 'OpAmp für den Bandpass.'),
    C8: L('Band-pass cap. Smaller = higher band.', 'Bandpass-Kondensator. Kleiner = höheres Band.'),
    C9: L('Band-pass cap. Smaller = higher band.', 'Bandpass-Kondensator. Kleiner = höheres Band.'),
    R8: L('Band-pass resistor. Smaller = higher band.', 'Bandpass-Widerstand. Kleiner = höheres Band.'),
    D5: L('Lets the trigger charge C10.', 'Lässt den Trigger C10 laden.'),
    C10: L('Envelope cap. Bigger = longer hat.', 'Hüllkurven-Kondensator. Größer = längere Hi-Hat.'),
    R10: L('Closed decay. Bigger = longer.', 'Ausklang geschlossen. Größer = länger.'),
    R11: L('Extra decay for the open hat.', 'Zusätzlicher Ausklang für die offene Hi-Hat.'),
    Q2: L('VCA: lets the metal through while C10 is charged.', 'VCA: lässt das Metall durch, solange C10 geladen ist.'),
    RV1: L('TUNE – all six oscillators at once.', 'TUNE – alle sechs Oszillatoren zugleich.'),
    RV2: L('DECAY – length.', 'DECAY – Länge.'),
    RV3: L('TONE – moves the band-pass (and sets the output level).', 'TONE – verschiebt den Bandpass (und regelt den Ausgang).'),
    SW1: L('OPEN / CLOSED: adds R11 for a long, open hat.', 'OFFEN / ZU: schaltet R11 zu für eine lange, offene Hi-Hat.'),
  };
  for (let i = 0; i < 6; i++) {
    ROLES['C' + (i + 12)] = L(`Oscillator ${i + 1} cap. Bigger = lower.`, `Kondensator von Oszillator ${i + 1}. Größer = tiefer.`);
    ROLES['R' + (i + 12)] = L(`Oscillator ${i + 1} feedback resistor. Bigger = lower.`, `Rückkopplungs-Widerstand von Oszillator ${i + 1}. Größer = tiefer.`);
  }

  const range = (v, lo, hi) => ({ v, lo, hi });
  const TASKS = [
    { id: 'h-closed', kind: 'target', title: L('Tight closed hat', 'Knappe geschlossene Hi-Hat'),
      brief: L('Closed and short: switch on CLOSED, decay under 0.05 s, band above 7 kHz.', 'Geschlossen und kurz: Schalter auf ZU, Ausklang unter 0,05 s, Band über 7 kHz.'),
      hint: L('DECAY down, TONE up.', 'DECAY runter, TONE hoch.'),
      start: { pots: { SW1: 1 } }, target: { pots: { SW1: 0, RV2: 0.05, RV3: 0.8 } },
      checks: d => [range(d.open ? 1 : 0, 0, 0), range(d.tau, 0.005, 0.05), range(d.bpf, 7000, 20000)] },
    { id: 'h-open', kind: 'target', title: L('Long open hat', 'Lange offene Hi-Hat'),
      brief: L('Open and washy: switch on OPEN, decay at least 0.4 s.', 'Offen und rauschig: Schalter auf OFFEN, Ausklang mindestens 0,4 s.'),
      hint: L('Flip SW1 and turn DECAY up.', 'SW1 umlegen und DECAY aufdrehen.'),
      start: {}, target: { pots: { SW1: 1, RV2: 0.8 } },
      checks: d => [range(d.open ? 1 : 0, 1, 1), range(d.tau, 0.4, 9)] },
    { id: 'h-fix-thin', kind: 'repair', title: L('Thin and whistly', 'Dünn und pfeifend'),
      brief: L('"It whistles instead of sizzling." Count the oscillators.', '„Es pfeift statt zu zischen.“ Zähl die Oszillatoren.'),
      hint: L('Probe TP2 – how many tones do you hear? Look for missing parts.', 'Miss an TP2 – wie viele Töne hörst du? Such nach fehlenden Bauteilen.'),
      start: { parts: { R14: { placed: false }, R16: { placed: false } } }, fixed: d => d.oscN === 6 },
    { id: 'h-fix-silent', kind: 'repair', title: L('Hats are dead', 'Hi-Hat ist tot'),
      brief: L('"LED on, TP1 clicks, but no hat at all."', '„LED an, TP1 klickt, aber gar keine Hi-Hat.“'),
      hint: L('All six oscillators live in one chip.', 'Alle sechs Oszillatoren wohnen in einem Chip.'),
      start: { parts: { U1: { flipped: true } } }, fixed: d => d.chip },
  ];

  const QUESTIONS = [
    { id: 'h-why-six', lvl: 2, q: L('Why does the hi-hat use six square waves at odd frequencies?', 'Warum nutzt die Hi-Hat sechs Rechtecke mit krummen Frequenzen?'),
      a: [L('Clashing overtones sound metallic', 'Sich reibende Obertöne klingen metallisch'), L('To play a chord', 'Um einen Akkord zu spielen'), L('To save power', 'Um Strom zu sparen'), L('For a deeper sound', 'Für einen tieferen Klang')], ok: 0,
      why: L('Metal plates vibrate in many unrelated modes. Six squares with all their overtones imitate that dense, clashing spectrum.', 'Metallplatten schwingen in vielen unabhängigen Moden. Sechs Rechtecke mit all ihren Obertönen ahmen dieses dichte, reibende Spektrum nach.') },
    { id: 'h-listen-open', lvl: 1, type: 'listen', kit: 'hats', q: L('Which one is the OPEN hi-hat?', 'Welche ist die OFFENE Hi-Hat?'),
      A: { pots: { SW1: 1 } }, B: { pots: { SW1: 0 } }, ok: 0,
      why: L('A rings much longer – R11 is switched in.', 'A klingt viel länger – R11 ist zugeschaltet.') },
    { id: 'h-schmitt', lvl: 3, q: L('What turns a Schmitt-trigger inverter into an oscillator?', 'Was macht aus einem Schmitt-Trigger-Inverter einen Oszillator?'),
      a: [L('A resistor from output to input and a cap to ground', 'Ein Widerstand vom Ausgang zum Eingang und ein Kondensator nach Masse'), L('A diode across it', 'Eine Diode darüber'), L('Two LEDs', 'Zwei LEDs'), L('A bigger supply voltage', 'Mehr Versorgungsspannung')], ok: 0,
      why: L('The cap charges through R until the input flips the output, then discharges – forever. f ≈ 1.2 / (R·C).', 'Der Kondensator lädt über R, bis der Eingang den Ausgang umkippt, dann entlädt er – endlos. f ≈ 1,2 / (R·C).') },
    { id: 'h-osc-calc', lvl: 4, q: L('Hat oscillator: R = 100 kΩ, C = 22 nF, f ≈ 1.2 / (R·C). Roughly?', 'Hi-Hat-Oszillator: R = 100 kΩ, C = 22 nF, f ≈ 1,2 / (R·C). Ungefähr?'),
      a: [L('≈ 545 Hz', '≈ 545 Hz'), L('≈ 55 Hz', '≈ 55 Hz'), L('≈ 5.5 kHz', '≈ 5,5 kHz'), L('≈ 2.2 kHz', '≈ 2,2 kHz')], ok: 0,
      why: L('R·C = 100 000 × 0.000 000 022 = 2.2 ms. 1.2 / 2.2 ms ≈ 545 Hz.', 'R·C = 100 000 × 0,000 000 022 = 2,2 ms. 1,2 / 2,2 ms ≈ 545 Hz.') },
    { id: 'h-bandpass', lvl: 3, q: L('A band-pass filter …', 'Ein Bandpass …'),
      a: [L('keeps a band of frequencies, cuts below and above', 'behält ein Frequenzband, schneidet darunter und darüber ab'), L('cuts only the highs', 'schneidet nur die Höhen ab'), L('cuts only the lows', 'schneidet nur die Tiefen ab'), L('makes things louder', 'macht alles lauter')], ok: 0,
      why: L('It is a low-pass and a high-pass at once – only the band in between survives.', 'Er ist Tiefpass und Hochpass zugleich – nur das Band dazwischen überlebt.') },
  ];

  const MODS = [
    { id: 'h-liquid', kind: 'trim', to: 'R12.2', title: L('Liquid hats', 'Flüssige Hi-Hats'),
      note: L('Old DIY-forum favourite: slow wobble into the 40106 oscillators. The metal melts – every hit sounds like it is under water.', 'Alter Favorit aus den DIY-Foren: langsames Wabern in die 40106-Oszillatoren. Das Metall schmilzt – jeder Schlag klingt wie unter Wasser.'),
      apply: (d, v) => { d.liquid = 0.15 + v * 0.85; } },
    { id: 'h-unison', kind: 'wire', to: 'U1.13', title: L('One pitch for all six', 'Alle sechs auf einem Ton'),
      note: L('Tie the six oscillators together and they lock to one note. No more metal – suddenly it is a chiptune blip.', 'Verbinde die sechs Oszillatoren, und sie rasten auf einen Ton ein. Kein Metall mehr – plötzlich ein Chiptune-Blip.'),
      apply: (d, v) => { if (d.freqs.length) { const f = d.freqs[0] * (1 + v); d.freqs = d.freqs.map((_, i) => f * (1 + i * 0.002)); } } },
    { id: 'h-wash', kind: 'trim', to: 'R10.2', title: L('Endless wash', 'Endloses Rauschen'),
      note: L('A trimmer in series with the decay resistor: the open hat turns into a crash, then into a wash that never ends.', 'Ein Trimmer in Reihe zum Decay-Widerstand: Die offene Hi-Hat wird zum Crash, dann zu einem Rauschen ohne Ende.'),
      apply: (d, v) => { d.tau *= 1.6 + v * 10; } },
  ];

  C.register({
    id: 'hats', name: 'HATS', sub: '6-OSCILLATOR METAL VOICE', title: L('Hi-hat', 'Hi-Hat'),
    PARTS, TESTPOINTS, NETS, POTS: { RV1: 0.5, RV2: 0.35, RV3: 0.55, SW1: 0 },
    analyze, render, LESSONS, ROLES, TASKS, QUESTIONS, MODS,
    readout: d => d.filt ? `${(d.bpf / 1000).toFixed(1)} kHz` : d.oscN ? `${d.oscN} osc` : '',
    stats: d => [[d.oscN, 'OSC'], [d.filt ? (d.bpf / 1000).toFixed(1) + 'k' : '–', 'BAND HZ'], [d.env ? d.tau.toFixed(2) : '–', 'DECAY S'], [d.open ? 'OPEN' : 'CLOSED', 'SW1']],
    rack: { w: 150, knobs: [['RV1', 'TUNE'], ['RV2', 'DECAY'], ['RV3', 'TONE']], toggle: ['SW1', 'OPEN'] },
  });
})(typeof window !== 'undefined' ? window : globalThis);
