// D1Y kit: SEQ + MIX – a 555 clock, a 4-step shift-register sequencer and a 4-channel mixer.
(function (root) {
  'use strict';
  const C = root.D1Y && root.D1Y.circuit || require('../circuit.js');
  const L = (en, de) => ({ en, de });

  const steps = [];
  for (let i = 0; i < 4; i++) {
    steps.push({ ref: 'SW' + (i + 1), kind: 'toggle', label: String(i + 1), x: 470 + i * 80, y: 188, rot: 0, step: 3 });
    steps.push({ ref: 'D' + (i + 6), kind: 'led', value: 'RED', x: 470 + i * 80, y: 380, rot: 0, step: 3, pol: true });
  }
  const mixIn = [];
  const jackPos = [[1030, 150], [1100, 150], [1030, 275], [1100, 275]];
  for (let i = 0; i < 4; i++) {
    mixIn.push({ ref: 'R' + (i + 10), kind: 'res', value: '100k', choices: ['47k', '100k', '220k'], x: 900, y: 150 + i * 45, rot: 0, step: 4 });
    mixIn.push({ ref: 'J' + (i + 5), kind: 'jack', label: 'IN' + (i + 1), x: jackPos[i][0], y: jackPos[i][1], rot: 0, step: 5 });
  }

  const PARTS = C.basicParts(1, 1, { noTrigger: true }).concat([
    // step 2 – clock: a 555 astable
    { ref: 'U1', kind: 'dip8', value: 'NE555', x: 210, y: 230, rot: 0, step: 2, pol: true },
    { ref: 'C2', kind: 'elec', value: '1u', choices: ['470n', '1u', '2.2u'], x: 96, y: 160, rot: 0, step: 2, pol: true },
    { ref: 'R2', kind: 'res', value: '1k', choices: ['1k', '10k'], x: 220, y: 135, rot: 0, step: 2 },
    { ref: 'R3', kind: 'res', value: '47k', choices: ['22k', '47k', '100k'], x: 330, y: 245, rot: 90, step: 2 },
    { ref: 'C3', kind: 'cer', value: '10n', choices: ['10n', '100n'], x: 330, y: 345, rot: 0, step: 2 },
    { ref: 'D5', kind: 'led', value: 'RED', x: 330, y: 135, rot: 0, step: 2, pol: true },
    { ref: 'J1', kind: 'jack', label: 'CLK IN', x: 104, y: 330, rot: 0, step: 2 },
    // step 3 – shift register + step switches + step LEDs + trigger out
    { ref: 'U2', kind: 'dip16', value: 'CD4015', x: 590, y: 300, rot: 0, step: 3, pol: true },
    { ref: 'R8', kind: 'res', value: '4.7k', choices: ['1k', '4.7k', '10k'], x: 590, y: 440, rot: 0, step: 3 },
    { ref: 'J4', kind: 'jack', label: 'TRIG', x: 770, y: 300, rot: 0, step: 3 },
  ], steps, [
    // step 4 – mixer: four inputs summed by an op-amp
    { ref: 'U3', kind: 'dip8', value: 'TL072', x: 905, y: 360, rot: 0, step: 4, pol: true },
    { ref: 'R14', kind: 'res', value: '100k', choices: ['47k', '100k', '220k'], x: 905, y: 440, rot: 0, step: 4 },
    { ref: 'C7', kind: 'elec', value: '10u', choices: ['10u', '47u'], x: 1000, y: 445, rot: 0, step: 4, pol: true },
  ], mixIn.filter(p => p.kind === 'res'), [
    // step 5 – panel
    { ref: 'RV1', kind: 'pot', label: 'RATE', value: '100k', x: 380, y: 560, rot: 0, step: 5 },
    { ref: 'RV2', kind: 'pot', label: 'LVL 1', value: '10k', x: 505, y: 560, rot: 0, step: 5 },
    { ref: 'RV3', kind: 'pot', label: 'LVL 2', value: '10k', x: 630, y: 560, rot: 0, step: 5 },
    { ref: 'RV4', kind: 'pot', label: 'LVL 3', value: '10k', x: 755, y: 560, rot: 0, step: 5 },
    { ref: 'RV5', kind: 'pot', label: 'LVL 4', value: '10k', x: 880, y: 560, rot: 0, step: 5 },
  ], mixIn.filter(p => p.kind === 'jack'), [
    { ref: 'J2', kind: 'jack', label: 'OUT', x: 1100, y: 420, rot: 0, step: 5 },
  ]);

  const TESTPOINTS = [
    { ref: 'TP1', x: 250, y: 330, node: 'clock', label: 'TP1' },
    { ref: 'TP2', x: 690, y: 280, node: 'pattern', label: 'TP2' },
    { ref: 'TP3', x: 1000, y: 365, node: 'mix', label: 'TP3' },
  ];

  const NETS = [
    { pads: ['C2.1', 'U1.2', 'U1.6', 'R3.2'] },
    { pads: ['R2.2', 'U1.7', 'R3.1'] },
    { pads: ['U1.5', 'C3.1'] },
    { pads: ['J1.T', 'U1.4'] },
    { pads: ['U1.3', 'TP1', 'D5.A', 'U2.1'] },
    { pads: ['U2.13', 'SW1.2'] }, { pads: ['U2.12', 'SW2.2'] }, { pads: ['U2.11', 'SW3.2'] }, { pads: ['U2.2', 'SW4.2'] },
    { pads: ['SW1.1', 'D6.A'] }, { pads: ['SW2.1', 'D7.A'] }, { pads: ['SW3.1', 'D8.A'] }, { pads: ['SW4.1', 'D9.A'] },
    { pads: ['D6.K', 'D7.K', 'D8.K', 'D9.K', 'R8.1'] },
    { pads: ['R8.2', 'TP2', 'J4.T'] },
    { pads: ['J5.T', 'RV2.3'] }, { pads: ['J6.T', 'RV3.3'] }, { pads: ['J7.T', 'RV4.3'] }, { pads: ['J8.T', 'RV5.3'] },
    { pads: ['RV2.2', 'R10.2'] }, { pads: ['RV3.2', 'R11.2'] }, { pads: ['RV4.2', 'R12.2'] }, { pads: ['RV5.2', 'R13.2'] },
    { pads: ['R10.1', 'R11.1', 'R12.1', 'R13.1', 'U3.2', 'R14.1'] },
    { pads: ['R14.2', 'U3.1', 'TP3', 'C7.1'] },
    { pads: ['C7.2', 'J2.T'] },
    { pads: ['RV1.2', 'R3.1'] },
    { pads: ['R6.2', 'D4.A'] },
    { pads: ['J3.P', 'C5.1', 'R6.1', 'R2.1', 'U1.8', 'U2.16', 'U3.8'], power: true },
    { pads: ['J3.N', 'C6.2', 'U3.4'], power: true },
  ];

  function analyze(h, board) {
    const d = { issues: [] };
    C.powerBlock(h, d);
    d.chip = d.power && (h.ok('U1') || h.ok('U2') || h.ok('U3'));
    ['U1', 'U2', 'U3'].forEach(u => { if (h.placed(u) && !h.ok(u)) d.issues.push(u.toLowerCase() + '-flipped'); });
    if (h.placed('C2') && !h.ok('C2')) d.issues.push('c2-flipped');
    // 555 astable: f = 1.44 / ((Ra + 2·Rb) · C)
    d.clk = d.power && h.ok('U1') && h.ok('C2') && h.ok('R2') && h.ok('R3');
    const rb = h.valOr('R3', 47e3) + (h.placed('RV1') ? (1 - h.pot('RV1')) * 100e3 : 50e3);
    d.rate = d.clk ? 1.44 / ((h.val('R2') + 2 * rb) * h.val('C2')) : 0;
    d.bpm = d.rate * 60 / 4; // the clock ticks in 16th notes
    d.jitter = d.clk && !h.ok('C3');
    d.clkLed = d.clk && h.ok('D5');
    d.seq = d.clk && h.ok('U2') && h.ok('R8') && h.ok('J4');
    d.pattern = [1, 2, 3, 4].map(i => h.placed('SW' + i) && !!board.pots['SW' + i]);
    d.mixer = d.power && h.ok('U3') && h.ok('R14');
    d.mixClip = d.power && h.ok('U3') && !h.placed('R14');
    d.levels = [2, 3, 4, 5].map((n, i) => h.placed('R' + (i + 10)) ? h.potOr('RV' + n, 0.7) * (100e3 / h.val('R' + (i + 10))) : 0);
    d.gain = h.placed('R14') ? h.val('R14') / 100e3 : 20;
    d.dcBlock = h.ok('C7');
    d.outJack = h.ok('J2') && d.dcBlock;
    d.complete = d.seq && d.mixer;
    d.f0 = d.rate;
    d.tau = 0.3;
    d.reach = (d.mixer || d.mixClip) && d.seq ? (d.outJack ? 'jack' : 'mix') : d.seq ? 'pattern' : d.clk ? 'clock' : 'none';
    return d;
  }

  // bench voices: your own built KICK/HATS when finished, otherwise the factory ones
  let benchCache = {};
  function bench(id, sr, take) {
    const S = root.D1Y.synth, k = C.kit(id);
    const b = (root.D1Y.benchBoards && root.D1Y.benchBoards[id]) || C.fullBoard(k);
    const key = id + (take || 0) + JSON.stringify(b);
    if (!benchCache[key]) benchCache = Object.assign({}, benchCache, { [key]: S.renderHit(k, C.analyze(k, b), 'jack', { sampleRate: sr, seconds: 0.6, hitSeed: 500 + (take || 0) }) });
    return benchCache[key];
  }

  function render(d, node, o, X) {
    const sr = o.sampleRate;
    const rate = d.rate || 7;
    const nSteps = 16;
    const stepLen = 1 / rate;
    const len = Math.round(sr * Math.min(3.2, (o.seconds || nSteps * stepLen + 0.3)));
    const out = new Float32Array(len);
    if (!d.clk) return out;
    const r = X.rng(9);
    const ticks = [];
    let t = 0.01;
    for (let k = 0; t < len / sr; k++) {
      const swing = d.swing && k % 2 === 1 ? stepLen * d.swing * 0.5 : 0;
      if (!(d.skip && r() * 0.5 + 0.5 < d.skip * 0.6)) ticks.push([t + swing, k % 4]);
      t += stepLen * (d.jitter ? 1 + 0.25 * r() : 1 + 0.006 * r());
    }
    if (d.ratchet) { const extra = []; ticks.forEach(([tt, s]) => { if (d.pattern[s]) { extra.push([tt + stepLen / 3, s, true], [tt + 2 * stepLen / 3, s, true]); } }); ticks.push(...extra); ticks.sort((a, b) => a[0] - b[0]); }
    const click = (at, amp) => { const i0 = Math.round(at * sr); for (let i = 0; i < Math.round(sr * 0.004) && i0 + i < len; i++) out[i0 + i] += amp * Math.exp(-i / (sr * 0.0006)); };
    if (node === 'clock') { ticks.forEach(([tt]) => click(tt, 0.8)); return out; }
    if (!d.seq) return out;
    if (node === 'pattern') { ticks.forEach(([tt, s]) => { if (d.pattern[s]) click(tt, 0.8); }); return out; }
    if (!(d.mixer || d.mixClip)) return out;
    const kicks = [0, 1, 2].map(n => bench('kick', sr, n)), hats = [0, 1, 2].map(n => bench('hats', sr, n));
    const add = (buf, at, g) => { const i0 = Math.round(at * sr); for (let i = 0; i < buf.length && i0 + i < len; i++) out[i0 + i] += buf[i] * g; };
    ticks.forEach(([tt, s], n) => { if (d.pattern[s]) add(kicks[n % 3], tt, d.levels[0] * 0.8); if (s % 2 === 1) add(hats[(n * 2) % 3], tt, d.levels[1] * 0.45); });
    for (let i = 0; i < len; i++) out[i] *= d.gain;
    if (d.mixClip) for (let i = 0; i < len; i++) out[i] = Math.max(-0.35, Math.min(0.35, out[i])) * 2.4;
    else for (let i = 0; i < len; i++) out[i] = Math.tanh(out[i]);
    return X.fadeOut(out, sr);
  }

  const LESSONS = [
    { title: L('Power', 'Strom'),
      intro: L('The sequencer and mixer need power like everything else – J3, the buffer caps C5/C6 and the power LED. No trigger input this time: this module MAKES the triggers.', 'Sequencer und Mixer brauchen Strom wie alles andere – J3, die Puffer-Kondensatoren C5/C6 und die Betriebs-LED. Diesmal kein Trigger-Eingang: Dieses Modul MACHT die Trigger.'),
      done: L('LED on. Silence – nothing ticks yet.', 'LED an. Stille – noch tickt nichts.'),
      tip: L('Mind the red stripe of the ribbon cable: −12 V.', 'Achte auf den roten Streifen am Flachbandkabel: −12 V.') },
    { title: L('Clock', 'Takt'),
      intro: L('The NE555 is the most famous chip ever. Wired as an "astable", it charges C2 through R2 and R3, discharges it through R3, and starts again – a steady stream of pulses. D5 blinks with it. J1 lets an outside clock take over.', 'Der NE555 ist der berühmteste Chip überhaupt. Als „Astabiler“ geschaltet, lädt er C2 über R2 und R3, entlädt ihn über R3 und fängt von vorn an – ein gleichmäßiger Strom von Pulsen. D5 blinkt mit. Über J1 kann ein fremder Takt übernehmen.'),
      done: L('TP1: tick-tick-tick, about 7 per second – sixteenth notes at roughly 110 BPM.', 'TP1: Tick-tick-tick, etwa 7 pro Sekunde – Sechzehntel bei rund 110 BPM.'),
      tip: L('f = 1.44 / ((R2 + 2·R3) · C2). C3 only keeps the 555 calm – without it the clock wobbles.', 'f = 1,44 / ((R2 + 2·R3) · C2). C3 hält den 555 nur ruhig – ohne ihn eiert der Takt.') },
    { title: L('Shift register', 'Schieberegister'),
      intro: L('The CD4015 is a shift register: on every clock tick it passes a "1" one place further – step 1, 2, 3, 4, and round again. Each step has a switch: only steps that are switched on send a trigger out of J4. The LEDs show where you are.', 'Der CD4015 ist ein Schieberegister: Bei jedem Takt gibt er eine „1“ einen Platz weiter – Schritt 1, 2, 3, 4 und wieder von vorn. Jeder Schritt hat einen Schalter: Nur eingeschaltete Schritte schicken einen Trigger aus J4. Die LEDs zeigen, wo du bist.'),
      done: L('TP2: clicks only on the steps that are on. Flip the switches on the board and listen – that is a sequencer.', 'TP2: Klicks nur auf eingeschalteten Schritten. Leg die Schalter auf der Platine um und hör hin – das ist ein Sequencer.'),
      tip: L('4 steps of 16ths = one beat. Step 1 on = four-on-the-floor.', '4 Schritte in Sechzehnteln = ein Schlag. Schritt 1 an = Four-on-the-floor.') },
    { title: L('Mixer', 'Mixer'),
      intro: L('U3 adds four signals together. Each input goes through its own resistor (R10–R13) into the same point; R14 from the output back sets the overall gain. Equal resistors = equal volume.', 'U3 zählt vier Signale zusammen. Jeder Eingang geht über seinen eigenen Widerstand (R10–R13) an denselben Punkt; R14 vom Ausgang zurück bestimmt die Gesamtverstärkung. Gleiche Widerstände = gleiche Lautstärke.'),
      done: L('TP3: a beat! On the bench, IN1 gets a KICK on your steps and IN2 a hi-hat on the off-beats – your sequencer drives both through the mixer.', 'TP3: ein Beat! Auf der Werkbank bekommt IN1 eine KICK auf deinen Schritten und IN2 eine Hi-Hat auf den Offbeats – dein Sequencer treibt beide durch den Mixer.'),
      tip: L('Gain of one channel = R14 / R-input. 100k / 100k = 1.', 'Verstärkung eines Kanals = R14 / Eingangs-R. 100k / 100k = 1.') },
    { title: L('Panel', 'Frontplatte'),
      intro: L('RATE goes into the clock, four level pots in front of the mixer inputs, five jacks: IN1–IN4 and OUT. C7 blocks DC so your speakers never get a nasty thump.', 'RATE kommt in den Takt, vier Pegel-Potis vor die Mixer-Eingänge, fünf Buchsen: IN1–IN4 und OUT. C7 blockt Gleichspannung, damit deine Boxen nie einen bösen Rumms abbekommen.'),
      done: L('All done – the whole Konstrukt-style system is yours. In the RACK, patch STEP or your SEQ into the drums, the drums into the MIX, the MIX into the monitor.', 'Alles fertig – das ganze System im Konstrukt-Stil gehört dir. Im RACK: STEP oder deinen SEQ in die Drums, die Drums in den MIX, den MIX in den Monitor.'),
      tip: L('In the rack your SEQ has a CLK IN: patch STEP\'s CLOCK into it and both run in time.', 'Im Rack hat dein SEQ einen CLK IN: Patch den CLOCK-Ausgang von STEP hinein, dann laufen beide im Takt.') },
  ];

  const ROLES = {
    U1: L('NE555 timer: the clock.', 'NE555-Timer: der Takt.'),
    C2: L('Clock timing cap. Bigger = slower.', 'Zeit-Kondensator des Takts. Größer = langsamer.'),
    R2: L('Clock: charging resistor (short part of the pulse).', 'Takt: Lade-Widerstand (kurzer Teil des Pulses).'),
    R3: L('Clock timing resistor (with RATE). Bigger = slower.', 'Zeit-Widerstand des Takts (mit RATE). Größer = langsamer.'),
    C3: L('Keeps the 555 calm. Without it the clock wobbles.', 'Hält den 555 ruhig. Ohne ihn eiert der Takt.'),
    D5: L('Clock LED.', 'Takt-LED.'),
    J1: L('CLK IN: an outside clock takes over.', 'CLK IN: ein fremder Takt übernimmt.'),
    U2: L('CD4015 shift register: moves a 1 along four steps.', 'CD4015-Schieberegister: schiebt eine 1 durch vier Schritte.'),
    R8: L('LED current resistor for the step lights.', 'Strom-Widerstand für die Schritt-LEDs.'),
    J4: L('TRIG OUT – triggers for a drum.', 'TRIG OUT – Trigger für eine Trommel.'),
    U3: L('Mixer op-amp: adds the four inputs.', 'Mixer-OpAmp: addiert die vier Eingänge.'),
    R14: L('Mixer feedback: overall gain.', 'Mixer-Rückkopplung: Gesamtverstärkung.'),
    C7: L('Blocks DC at the output.', 'Blockt Gleichspannung am Ausgang.'),
    RV1: L('RATE – clock speed.', 'RATE – Taktgeschwindigkeit.'),
    J2: L('Mixer output.', 'Mixer-Ausgang.'),
  };
  for (let i = 0; i < 4; i++) {
    ROLES['SW' + (i + 1)] = L(`Step ${i + 1} on/off.`, `Schritt ${i + 1} an/aus.`);
    ROLES['D' + (i + 6)] = L(`Step ${i + 1} light.`, `Licht von Schritt ${i + 1}.`);
    ROLES['R' + (i + 10)] = L(`Mixer input ${i + 1}. Smaller = louder.`, `Mixer-Eingang ${i + 1}. Kleiner = lauter.`);
    ROLES['J' + (i + 5)] = L(`Mixer input ${i + 1}.`, `Mixer-Eingang ${i + 1}.`);
    ROLES['RV' + (i + 2)] = L(`Level of input ${i + 1}.`, `Pegel von Eingang ${i + 1}.`);
  }

  const range = (v, lo, hi) => ({ v, lo, hi });
  const TASKS = [
    { id: 'q-120', kind: 'target', title: L('Exactly 120 BPM', 'Genau 120 BPM'),
      brief: L('Tune the clock to 116–124 BPM (16th notes, so 7.7–8.3 ticks per second).', 'Stell den Takt auf 116–124 BPM (Sechzehntel, also 7,7–8,3 Ticks pro Sekunde).'),
      hint: L('RATE a little past the middle.', 'RATE etwas über die Mitte.'),
      start: {}, target: { pots: { RV1: 0.575 } },
      checks: d => [range(d.bpm, 116, 124)] },
    { id: 'q-slow', kind: 'target', title: L('Half speed', 'Halbe Geschwindigkeit'),
      brief: L('Slow it right down: 45–60 BPM. RATE alone does not go that low.', 'Ganz langsam: 45–60 BPM. Mit RATE allein kommst du nicht so tief.'),
      hint: L('A bigger C2 slows the 555 down.', 'Ein größeres C2 bremst den 555.'),
      start: {}, target: { parts: { C2: '2.2u' }, pots: { RV1: 0.6 } },
      checks: d => [range(d.bpm, 45, 60)] },
    { id: 'q-fix-dead', kind: 'repair', title: L('Clock is dead', 'Takt ist tot'),
      brief: L('"The clock LED stays dark, nothing ticks."', '„Die Takt-LED bleibt dunkel, nichts tickt.“'),
      hint: L('Electrolytic caps have a minus side.', 'Elkos haben eine Minus-Seite.'),
      start: { parts: { C2: { flipped: true } } }, fixed: d => d.clk },
    { id: 'q-fix-distort', kind: 'repair', title: L('Mixer distorts', 'Mixer verzerrt'),
      brief: L('"Everything through the mixer is crushed and way too loud."', '„Alles durch den Mixer ist zerquetscht und viel zu laut.“'),
      hint: L('Without feedback an op-amp amplifies as much as it can.', 'Ohne Rückkopplung verstärkt ein OpAmp so viel er kann.'),
      start: { parts: { R14: { placed: false } } }, fixed: d => d.mixer },
    { id: 'q-fix-wobble', kind: 'repair', title: L('Drunk clock', 'Betrunkener Takt'),
      brief: L('"The beat stumbles, the steps are never even." Listen at TP1.', '„Der Beat stolpert, die Schritte sind nie gleichmäßig.“ Hör an TP1.'),
      hint: L('One tiny part keeps the 555 calm.', 'Ein winziges Bauteil hält den 555 ruhig.'),
      start: { parts: { C3: { placed: false } } }, fixed: d => !d.jitter },
  ];

  const QUESTIONS = [
    { id: 'q-shift', lvl: 2, q: L('What does a shift register do in a sequencer?', 'Was macht ein Schieberegister in einem Sequencer?'),
      a: [L('Moves a "1" one step further on every clock', 'Schiebt bei jedem Takt eine „1“ einen Schritt weiter'), L('Makes the clock', 'Macht den Takt'), L('Mixes the drums', 'Mischt die Drums'), L('Filters triggers', 'Filtert Trigger')], ok: 0,
      why: L('Every clock tick shifts the bits along – the "1" walks from step to step. That walking 1 is the playhead.', 'Jeder Takt schiebt die Bits weiter – die „1“ wandert von Schritt zu Schritt. Diese wandernde 1 ist der Abspielkopf.') },
    { id: 'q-listen-rate', lvl: 1, type: 'listen', kit: 'seq', q: L('Which loop is faster?', 'Welcher Loop ist schneller?'),
      A: { pots: { RV1: 0.2 } }, B: { pots: { RV1: 0.9 } }, ok: 1,
      why: L('B has RATE up: smaller resistance, C2 charges faster, more ticks per second.', 'Bei B ist RATE oben: weniger Widerstand, C2 lädt schneller, mehr Ticks pro Sekunde.') },
    { id: 'q-bpm', lvl: 3, q: L('A clock ticks 8 times per second in 16th notes. Which tempo is that?', 'Ein Takt tickt 8-mal pro Sekunde in Sechzehnteln. Welches Tempo ist das?'),
      a: [L('120 BPM', '120 BPM'), L('480 BPM', '480 BPM'), L('60 BPM', '60 BPM'), L('8 BPM', '8 BPM')], ok: 0,
      why: L('8 ticks/s × 60 = 480 sixteenths per minute; 4 sixteenths per beat → 120 BPM.', '8 Ticks/s × 60 = 480 Sechzehntel pro Minute; 4 Sechzehntel pro Schlag → 120 BPM.') },
    { id: 'q-mixer', lvl: 3, q: L('In the mixer, what happens if you make R10 smaller?', 'Was passiert im Mixer, wenn R10 kleiner wird?'),
      a: [L('Input 1 gets louder', 'Eingang 1 wird lauter'), L('Input 1 gets quieter', 'Eingang 1 wird leiser'), L('All inputs get louder', 'Alle Eingänge werden lauter'), L('Nothing', 'Nichts')], ok: 0,
      why: L('Gain of a channel = R14 / R10. Smaller R10 = more gain for that input only.', 'Verstärkung eines Kanals = R14 / R10. Kleineres R10 = mehr Verstärkung nur für diesen Eingang.') },
    { id: 'q-555', lvl: 4, q: L('555: R2 = 1 kΩ, R3 = 47 kΩ, C2 = 1 µF, f = 1.44 / ((R2 + 2·R3)·C2). Roughly?', '555: R2 = 1 kΩ, R3 = 47 kΩ, C2 = 1 µF, f = 1,44 / ((R2 + 2·R3)·C2). Ungefähr?'),
      a: [L('≈ 15 Hz', '≈ 15 Hz'), L('≈ 1.5 Hz', '≈ 1,5 Hz'), L('≈ 150 Hz', '≈ 150 Hz'), L('≈ 30 Hz', '≈ 30 Hz')], ok: 0,
      why: L('R2 + 2·R3 = 95 kΩ; × 1 µF = 95 ms; 1.44 / 0.095 ≈ 15 Hz.', 'R2 + 2·R3 = 95 kΩ; × 1 µF = 95 ms; 1,44 / 0,095 ≈ 15 Hz.') },
    { id: 'q-dc', lvl: 5, q: L('Why does the mixer output have a big capacitor (C7) in series?', 'Warum hat der Mixer-Ausgang einen großen Kondensator (C7) in Reihe?'),
      a: [L('It blocks DC so no offset reaches the next device', 'Er blockt Gleichspannung, damit kein Versatz ans nächste Gerät geht'), L('It makes the bass louder', 'Er macht den Bass lauter'), L('It sets the tempo', 'Er bestimmt das Tempo'), L('It stores the pattern', 'Er speichert das Pattern')], ok: 0,
      why: L('A cap passes changes (audio) but not steady voltage. Any DC offset from the op-amp stays behind.', 'Ein Kondensator lässt Änderungen (Audio) durch, aber keine feste Spannung. Ein Gleichspannungs-Versatz vom OpAmp bleibt zurück.') },
  ];

  const MODS = [
    { id: 'q-swing', kind: 'trim', to: 'U1.5', title: L('Swing', 'Swing'),
      note: L('Pull the 555 a little on every second tick: straight sixteenths start to shuffle. The cheapest groove upgrade there is.', 'Zieh den 555 bei jedem zweiten Tick ein bisschen nach hinten: Aus geraden Sechzehnteln wird ein Shuffle. Das billigste Groove-Upgrade überhaupt.'),
      apply: (d, v) => { d.swing = 0.15 + v * 0.55; } },
    { id: 'q-ratchet', kind: 'wire', to: 'U2.1', title: L('Ratchets', 'Ratchets'),
      note: L('A second clock into the shift register: every active step fires three times. Instant trap rolls and machine-gun kicks.', 'Ein zweiter Takt ins Schieberegister: Jeder aktive Schritt feuert dreimal. Sofort Trap-Rolls und Maschinengewehr-Kicks.'),
      apply: (d) => { d.ratchet = true; } },
    { id: 'q-skip', kind: 'trim', to: 'C3.1', title: L('Noisy clock', 'Rauschender Takt'),
      note: L('Feed a bit of noise into the 555 control pin: some ticks just do not happen. Generative chaos – the pattern never repeats exactly.', 'Ein bisschen Rauschen an den Control-Pin des 555: Manche Ticks passieren einfach nicht. Generatives Chaos – das Pattern wiederholt sich nie genau.'),
      apply: (d, v) => { d.skip = 0.1 + v * 0.8; } },
  ];

  C.register({
    id: 'seq', name: 'SEQ+MIX', sub: 'CLOCK · 4 STEPS · MIXER', title: L('Sequencer + mixer', 'Sequencer + Mixer'),
    PARTS, TESTPOINTS, NETS, POTS: { RV1: 0.5, RV2: 0.75, RV3: 0.6, RV4: 0.7, RV5: 0.7, SW1: 1, SW2: 0, SW3: 1, SW4: 0 },
    analyze, render, LESSONS, ROLES, TASKS, QUESTIONS, MODS, loop: true,
    readout: d => d.clk ? `${Math.round(d.bpm)} BPM` : '',
    stats: d => [[d.clk ? Math.round(d.bpm) : '–', 'BPM'], [d.clk ? d.rate.toFixed(1) : '–', 'TICKS/S'], [d.pattern.map(x => x ? '●' : '○').join(''), 'STEPS'], [d.mixer ? 'OK' : d.mixClip ? 'CLIP' : '–', 'MIXER']],
    rack: { w: 0 },
  });
})(typeof window !== 'undefined' ? window : globalThis);
