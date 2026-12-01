// D1Y kit: FM DRUM – one oscillator bends the pitch of another. Bells, clangs, zaps.
(function (root) {
  'use strict';
  const C = root.D1Y && root.D1Y.circuit || require('../circuit.js');
  const L = (en, de) => ({ en, de });

  const PARTS = C.basicParts(1, 1).concat([
    // step 2 – carrier oscillator (integrator + comparator)
    { ref: 'U1', kind: 'dip8', value: 'TL072', x: 560, y: 190, rot: 0, step: 2, pol: true },
    { ref: 'C2', kind: 'film', value: '10n', choices: ['4.7n', '10n', '22n', '47n'], x: 430, y: 130, rot: 0, step: 2 },
    { ref: 'R2', kind: 'res', value: '100k', choices: ['47k', '100k', '220k'], x: 430, y: 220, rot: 0, step: 2 },
    { ref: 'R3', kind: 'res', value: '47k', choices: ['22k', '47k', '100k'], x: 690, y: 150, rot: 0, step: 2 },
    // step 3 – envelope + VCA (an OTA chip)
    { ref: 'U2', kind: 'dip16', value: 'LM13700', x: 610, y: 350, rot: 0, step: 3, pol: true },
    { ref: 'D5', kind: 'diode', value: '1N4148', x: 340, y: 400, rot: 0, step: 3, pol: true },
    { ref: 'C3', kind: 'elec', value: '1u', choices: ['1u', '2.2u', '4.7u'], x: 450, y: 450, rot: 0, step: 3, pol: true },
    { ref: 'R4', kind: 'res', value: '100k', choices: ['22k', '47k', '100k', '220k'], x: 440, y: 350, rot: 0, step: 3 },
    // step 4 – modulator oscillator
    { ref: 'U3', kind: 'dip8', value: 'TL072', x: 880, y: 190, rot: 0, step: 4, pol: true },
    { ref: 'C4', kind: 'film', value: '10n', choices: ['4.7n', '10n', '22n', '47n'], x: 1000, y: 140, rot: 0, step: 4 },
    { ref: 'R5', kind: 'res', value: '47k', choices: ['22k', '47k', '100k', '220k'], x: 1010, y: 220, rot: 90, step: 4 },
    // step 5 – FM link
    { ref: 'R7', kind: 'res', value: '47k', choices: ['10k', '22k', '47k', '100k', '220k'], x: 800, y: 300, rot: 0, step: 5 },
    { ref: 'C7', kind: 'film', value: '100n', choices: ['10n', '100n'], x: 920, y: 300, rot: 0, step: 5 },
    // step 6 – panel
    { ref: 'RV1', kind: 'pot', label: 'PITCH', value: '100k', x: 470, y: 560, rot: 0, step: 6 },
    { ref: 'RV2', kind: 'pot', label: 'RATIO', value: '100k', x: 610, y: 560, rot: 0, step: 6 },
    { ref: 'RV3', kind: 'pot', label: 'FM', value: '100k', x: 750, y: 560, rot: 0, step: 6 },
    { ref: 'RV4', kind: 'pot', label: 'DECAY', value: '1M', x: 890, y: 560, rot: 0, step: 6 },
    { ref: 'J2', kind: 'jack', label: 'OUT', x: 1090, y: 330, rot: 0, step: 6 },
  ]);

  const TESTPOINTS = [
    { ref: 'TP1', x: 268, y: 250, node: 'trig', label: 'TP1' },
    { ref: 'TP2', x: 690, y: 220, node: 'car', label: 'TP2' },
    { ref: 'TP3', x: 760, y: 420, node: 'vca', label: 'TP3' },
    { ref: 'TP4', x: 1080, y: 175, node: 'mod', label: 'TP4' },
  ];

  const NETS = [
    { pads: ['J1.T', 'C1.1'] },
    { pads: ['C1.2', 'TP1', 'R1.1', 'D5.A'] },
    { pads: ['C2.1', 'U1.2', 'R2.2'] },
    { pads: ['C2.2', 'U1.1', 'R3.1', 'TP2'] },
    { pads: ['R3.2', 'U1.7', 'R2.1'] },
    { pads: ['U1.1', 'U2.4'] },
    { pads: ['D5.K', 'C3.1', 'R4.2', 'RV4.3'] },
    { pads: ['R4.1', 'U2.1'] },
    { pads: ['U2.5', 'TP3', 'J2.T'] },
    { pads: ['C4.1', 'U3.2', 'R5.2'] },
    { pads: ['C4.2', 'U3.1', 'TP4', 'R7.2'] },
    { pads: ['R7.1', 'C7.1', 'RV3.3'] },
    { pads: ['C7.2', 'U1.3'] },
    { pads: ['R5.1', 'RV2.2'] },
    { pads: ['R6.2', 'D4.A'] },
    { pads: ['J3.P', 'C5.1', 'R6.1', 'U1.8', 'U2.11', 'U3.8'], power: true },
    { pads: ['J3.N', 'C6.2', 'U1.4', 'U2.6', 'U3.4'], power: true },
  ];

  function analyze(h) {
    const d = { issues: [] };
    C.powerBlock(h, d); C.triggerBlock(h, d);
    d.chip = d.power && (h.ok('U1') || h.ok('U2') || h.ok('U3'));
    ['U1', 'U2', 'U3'].forEach(u => { if (h.placed(u) && !h.ok(u)) d.issues.push(u.toLowerCase() + '-flipped'); });
    d.car = d.power && h.ok('U1') && h.ok('C2') && h.ok('R2') && h.ok('R3');
    const pitch = h.potOr('RV1', 0.5);
    // triangle core: f = R3 / (4 · R2 · C2 · Rhyst), normalised so the kit values give ~220 Hz
    d.fc = d.car ? Math.min(4000, (h.val('R3') / 47e3) / (4 * h.val('R2') * h.val('C2')) * 0.88 * Math.pow(2, (pitch - 0.5) * 3)) : 0;
    d.env = d.pulse && h.ok('D5') && h.ok('C3') && h.ok('R4');
    if (h.placed('D5') && !h.ok('D5')) d.issues.push('d5-flipped');
    d.vca = d.car && d.env && h.ok('U2') && d.power;
    d.tau = d.env ? Math.min(2, h.val('R4') * h.val('C3') * (0.6 + h.potOr('RV4', 0.5) * 6)) : 0;
    d.mod = d.power && h.ok('U3') && h.ok('C4') && h.ok('R5');
    const ratioPot = h.potOr('RV2', 0.3);
    d.fm = d.mod ? Math.min(8000, (d.fc || 220) * (0.5 + ratioPot * 3.5) * (47e3 / h.val('R5')) * (10e-9 / h.val('C4'))) : 0;
    d.ratio = d.fc && d.fm ? d.fm / d.fc : 0;
    d.link = d.vca && d.mod && h.ok('R7') && h.ok('C7');
    d.index = d.link ? Math.min(12, (0.2 + h.potOr('RV3', 0.4) * 7) * (47e3 / h.val('R7'))) : 0;
    d.outJack = h.ok('J2');
    d.f0 = d.fc;
    d.complete = d.link;
    d.res = d.vca;
    d.reach = d.link ? (d.outJack ? 'jack' : 'vca') : d.vca && d.mod ? 'mod' : d.vca ? 'vca' : d.mod ? 'mod' : d.car ? 'car' : d.pulse ? 'trig' : 'none';
    return d;
  }

  function osc(len, f, sr, phase) {
    const a = new Float32Array(len); let ph = phase || 0;
    for (let i = 0; i < len; i++) { a[i] = Math.sin(2 * Math.PI * ph); ph += f / sr; if (ph > 1) ph -= 1; }
    return a;
  }
  function tri(len, f, sr) {
    const a = new Float32Array(len); let ph = 0;
    for (let i = 0; i < len; i++) { a[i] = 4 * Math.abs(ph - 0.5) - 1; ph += f / sr; if (ph > 1) ph -= 1; }
    return a;
  }

  function render(d, node, o, X) {
    const sr = o.sampleRate;
    const cont = node === 'car' || node === 'mod';
    const len = Math.round(sr * (o.seconds || (cont ? 0.5 : X.seconds(d.tau * 5 + 0.1, 0.3, 2.2))));
    const out = new Float32Array(len);
    if (node === 'trig') { if (d.pulse) { const p = X.pulse(len, d.pulseTau, sr); for (let i = 0; i < len; i++) out[i] = p[i] * 0.85; } return out; }
    if (node === 'car') { if (!d.car) return out; const t = tri(len, d.fc, sr); for (let i = 0; i < len; i++) out[i] = t[i] * 0.6; return out; }
    if (node === 'mod') { if (!d.mod) return out; const t = tri(len, d.fm, sr); for (let i = 0; i < len; i++) out[i] = t[i] * 0.6; return out; }
    if (!d.vca) return out;
    // phase modulation, index and amplitude follow the same envelope, a small pitch drop on top
    const e = X.env(len, d.tau, 0.0008, sr);
    let pc = 0, pm = 0;
    for (let i = 0; i < len; i++) {
      const sweep = 1 + (d.sweep || 0.35) * Math.exp(-(i / sr) / (d.sweep ? 0.03 : 0.015));
      const ie = d.revIndex ? 1 - e[i] : e[i];
      const m = d.link ? Math.sin(2 * Math.PI * pm) * d.index * (0.25 + 0.75 * ie) : 0;
      out[i] = Math.sin(2 * Math.PI * pc + m) * e[i];
      pc += d.fc * sweep / sr; if (pc > 1) pc -= 1;
      pm += (d.fm || 0) * sweep / sr; if (pm > 1) pm -= 1;
    }
    return X.fadeOut(X.normalise(out, 0.9), sr);
  }

  const LESSONS = [
    null,
    { title: L('Carrier oscillator', 'Träger-Oszillator'),
      intro: L('One half of U1 is an integrator: it ramps up and down while C2 charges through R2. The other half is a comparator that flips the direction at the top and bottom. Together: a triangle wave that never stops.', 'Eine Hälfte von U1 ist ein Integrator: Sie fährt hoch und runter, während C2 über R2 lädt. Die andere Hälfte ist ein Komparator, der oben und unten die Richtung umdreht. Zusammen: eine Dreieckswelle, die nie aufhört.'),
      done: L('TP2: a steady, flute-like tone (about 220 Hz). That is the "carrier" – the voice you will hear.', 'TP2: ein gleichmäßiger, flötenartiger Ton (etwa 220 Hz). Das ist der „Träger“ – die Stimme, die man hört.'),
      tip: L('Bigger C2 or R2 = slower ramp = lower tone.', 'Größeres C2 oder R2 = langsamere Rampe = tieferer Ton.') },
    { title: L('Envelope and VCA', 'Hüllkurve und VCA'),
      intro: L('U2 (LM13700) is an OTA – a chip that amplifies as much as the current you feed it. D5 lets the trigger charge C3, R4 drains it: the tone swells in on each hit and fades out.', 'U2 (LM13700) ist ein OTA – ein Chip, der so stark verstärkt, wie viel Strom man ihm gibt. D5 lässt den Trigger C3 laden, R4 entleert ihn: Der Ton kommt bei jedem Schlag und klingt aus.'),
      done: L('TP3: "boop" – a plain sine-ish drum. Nice, but a bit boring.', 'TP3: „Bup“ – eine schlichte, sinusartige Trommel. Nett, aber etwas langweilig.'),
      tip: L('An OTA also rounds the triangle off into something close to a sine.', 'Ein OTA rundet das Dreieck außerdem zu etwas Sinusähnlichem ab.') },
    { title: L('Modulator', 'Modulator'),
      intro: L('A second triangle oscillator, built the same way, with U3, C4 and R5. On its own it is just another tone – listen at TP4.', 'Ein zweiter Dreieck-Oszillator, genauso gebaut, mit U3, C4 und R5. Allein ist er nur ein weiterer Ton – hör an TP4.'),
      done: L('TP4: a second, higher tone. TP3 still sounds the same – the two do not talk to each other yet.', 'TP4: ein zweiter, höherer Ton. TP3 klingt noch gleich – die beiden reden noch nicht miteinander.'),
      tip: L('The ratio between the two frequencies decides everything in FM.', 'Das Verhältnis der beiden Frequenzen entscheidet bei FM alles.') },
    { title: L('The FM link', 'Die FM-Verbindung'),
      intro: L('R7 and C7 feed the modulator into the carrier. Now the modulator wobbles the carrier\'s pitch hundreds of times per second – too fast to hear as vibrato. Instead you hear new tones (sidebands): bells, clangs, metal.', 'R7 und C7 führen den Modulator in den Träger. Jetzt wackelt der Modulator hunderte Male pro Sekunde an der Tonhöhe des Trägers – zu schnell für ein Vibrato. Stattdessen hörst du neue Töne (Seitenbänder): Glocken, Scheppern, Metall.'),
      done: L('TP3 clangs! The more modulation (smaller R7), the brighter. Because the depth follows the envelope, it starts bright and gets pure as it fades.', 'TP3 scheppert! Je mehr Modulation (kleineres R7), desto heller. Weil die Tiefe der Hüllkurve folgt, startet es hell und wird beim Ausklingen rein.'),
      tip: L('Whole-number ratio (2:1, 3:1) = musical. Odd ratio (1.4:1) = metallic.', 'Ganzzahliges Verhältnis (2:1, 3:1) = musikalisch. Krummes Verhältnis (1,4:1) = metallisch.') },
    { title: L('Panel', 'Frontplatte'),
      intro: L('PITCH, RATIO (modulator speed), FM (depth) and DECAY go on the panel. J2 sends it out.', 'PITCH, RATIO (Tempo des Modulators), FM (Tiefe) und DECAY kommen auf die Frontplatte. J2 schickt alles raus.'),
      done: L('Done! Sweep RATIO with a little FM: from toms to cowbells to laser zaps. Off to the RACK.', 'Fertig! Dreh RATIO mit etwas FM: von Toms über Kuhglocken bis Laser-Zaps. Ab ins RACK.'),
      tip: L('FM fully down = the plain drum from step 3. FM is extra, not a different circuit.', 'FM ganz zu = die schlichte Trommel aus Schritt 3. FM ist eine Zugabe, keine andere Schaltung.') },
  ];

  const ROLES = {
    U1: L('Carrier: integrator + comparator = triangle oscillator.', 'Träger: Integrator + Komparator = Dreieck-Oszillator.'),
    C2: L('Carrier timing cap. Bigger = lower.', 'Zeit-Kondensator des Trägers. Größer = tiefer.'),
    R2: L('Carrier timing resistor. Bigger = lower.', 'Zeit-Widerstand des Trägers. Größer = tiefer.'),
    R3: L('Sets the comparator threshold – and so the range.', 'Setzt die Schwelle des Komparators – und damit den Bereich.'),
    U2: L('OTA (LM13700): a VCA whose gain follows a current.', 'OTA (LM13700): ein VCA, dessen Verstärkung einem Strom folgt.'),
    D5: L('Lets the trigger charge C3.', 'Lässt den Trigger C3 laden.'),
    C3: L('Envelope cap. Bigger = longer.', 'Hüllkurven-Kondensator. Größer = länger.'),
    R4: L('Drains C3. Bigger = longer.', 'Entleert C3. Größer = länger.'),
    U3: L('Modulator oscillator.', 'Modulator-Oszillator.'),
    C4: L('Modulator timing cap. Bigger = lower.', 'Zeit-Kondensator des Modulators. Größer = tiefer.'),
    R5: L('Modulator timing resistor (with RATIO).', 'Zeit-Widerstand des Modulators (mit RATIO).'),
    R7: L('FM depth. Smaller = more modulation = brighter.', 'FM-Tiefe. Kleiner = mehr Modulation = heller.'),
    C7: L('Couples the modulator into the carrier.', 'Koppelt den Modulator in den Träger.'),
    RV1: L('PITCH – carrier frequency.', 'PITCH – Frequenz des Trägers.'),
    RV2: L('RATIO – modulator speed relative to the carrier.', 'RATIO – Tempo des Modulators im Verhältnis zum Träger.'),
    RV3: L('FM – modulation depth.', 'FM – Modulationstiefe.'),
    RV4: L('DECAY – length.', 'DECAY – Länge.'),
  };

  const range = (v, lo, hi) => ({ v, lo, hi });
  const TASKS = [
    { id: 'f-bell', kind: 'target', title: L('Bell', 'Glocke'),
      brief: L('A ringing bell: ratio between 3.3 and 3.7, FM index at least 2, decay at least 0.5 s.', 'Eine klingende Glocke: Verhältnis zwischen 3,3 und 3,7, FM-Index mindestens 2, Ausklang mindestens 0,5 s.'),
      hint: L('RATIO a bit under 1 o\'clock, FM up, DECAY up.', 'RATIO knapp über Mitte, FM auf, DECAY auf.'),
      start: {}, target: { pots: { RV2: 0.84, RV3: 0.5, RV4: 0.95 } },
      checks: d => [range(d.ratio, 3.3, 3.7), range(d.index, 2, 99), range(d.tau, 0.5, 9)] },
    { id: 'f-tom', kind: 'target', title: L('Clean tom', 'Saubere Tom'),
      brief: L('No clang at all: FM index under 0.5, pitch 80–160 Hz, decay 0.15–0.5 s.', 'Gar kein Scheppern: FM-Index unter 0,5, Tonhöhe 80–160 Hz, Ausklang 0,15–0,5 s.'),
      hint: L('FM fully down, PITCH lower.', 'FM ganz zu, PITCH tiefer.'),
      start: {}, target: { pots: { RV1: 0.2, RV3: 0, RV4: 0.3 } },
      checks: d => [range(d.index, 0, 0.5), range(d.fc, 80, 160), range(d.tau, 0.15, 0.5)] },
    { id: 'f-fix-plain', kind: 'repair', title: L('FM does nothing', 'FM tut nichts'),
      brief: L('"The FM knob does nothing – it only goes boop." TP4 is fine.', '„Der FM-Regler tut nichts – es macht nur Bup.“ TP4 ist in Ordnung.'),
      hint: L('Look at what connects the modulator to the carrier.', 'Schau, was den Modulator mit dem Träger verbindet.'),
      start: { parts: { C7: { placed: false } } }, fixed: d => d.link },
    { id: 'f-fix-drone', kind: 'repair', title: L('No hits, no sound', 'Kein Schlag, kein Ton'),
      brief: L('"TP2 has a tone, but the output stays silent on every trigger."', '„An TP2 ist ein Ton, aber der Ausgang bleibt bei jedem Trigger stumm.“'),
      hint: L('The VCA needs a working envelope.', 'Der VCA braucht eine funktionierende Hüllkurve.'),
      start: { parts: { D5: { flipped: true } } }, fixed: d => d.env },
  ];

  const QUESTIONS = [
    { id: 'f-what', lvl: 2, q: L('What does FM do in the FM drum?', 'Was macht FM in der FM-Trommel?'),
      a: [L('One oscillator wobbles the pitch of the other very fast', 'Ein Oszillator wackelt sehr schnell an der Tonhöhe des anderen'), L('It mixes two tones', 'Es mischt zwei Töne'), L('It filters the tone', 'Es filtert den Ton'), L('It adds noise', 'Es fügt Rauschen hinzu')], ok: 0,
      why: L('Frequency modulation: the modulator moves the carrier frequency up and down – so fast that you hear new tones instead of vibrato.', 'Frequenzmodulation: Der Modulator schiebt die Trägerfrequenz rauf und runter – so schnell, dass man neue Töne statt Vibrato hört.') },
    { id: 'f-listen-fm', lvl: 1, type: 'listen', kit: 'fm', q: L('Which FM drum has more modulation?', 'Welche FM-Trommel hat mehr Modulation?'),
      A: { pots: { RV3: 0 } }, B: { pots: { RV3: 0.8 } }, ok: 1,
      why: L('B is bright and clangy – that is FM. A is the plain "boop".', 'B ist hell und scheppernd – das ist FM. A ist das schlichte „Bup“.') },
    { id: 'f-ratio', lvl: 3, q: L('Which ratio sounds most metallic?', 'Welches Verhältnis klingt am metallischsten?'),
      a: [L('1.41 : 1', '1,41 : 1'), L('2 : 1', '2 : 1'), L('1 : 1', '1 : 1'), L('4 : 1', '4 : 1')], ok: 0,
      why: L('Whole-number ratios put the sidebands on harmonics (musical). An odd ratio scatters them – metal.', 'Ganzzahlige Verhältnisse legen die Seitenbänder auf Obertöne (musikalisch). Ein krummes Verhältnis verstreut sie – Metall.') },
    { id: 'f-ota', lvl: 4, q: L('What is special about an OTA like the LM13700?', 'Was ist besonders an einem OTA wie dem LM13700?'),
      a: [L('Its gain follows a control current', 'Seine Verstärkung folgt einem Steuerstrom'), L('It makes noise', 'Er rauscht'), L('It only works at 5 V', 'Er geht nur mit 5 V'), L('It stores samples', 'Er speichert Samples')], ok: 0,
      why: L('Operational Transconductance Amplifier: more current in = more gain. Perfect as a VCA.', 'Operational Transconductance Amplifier: mehr Strom rein = mehr Verstärkung. Perfekt als VCA.') },
    { id: 'f-index-env', lvl: 5, q: L('Why does the FM drum start bright and end pure?', 'Warum startet die FM-Trommel hell und endet rein?'),
      a: [L('The modulation depth follows the envelope', 'Die Modulationstiefe folgt der Hüllkurve'), L('The carrier gets slower', 'Der Träger wird langsamer'), L('C7 discharges', 'C7 entlädt sich'), L('The filter closes', 'Der Filter schließt')], ok: 0,
      why: L('Fewer modulation = fewer sidebands. As the envelope falls, the index falls – the clang melts into a sine.', 'Weniger Modulation = weniger Seitenbänder. Fällt die Hüllkurve, fällt der Index – das Scheppern schmilzt zum Sinus.') },
  ];

  const MODS = [
    { id: 'f-feedback', kind: 'wire', to: 'U3.2', title: L('Feedback FM', 'Feedback-FM'),
      note: L('Wire the carrier back into the modulator: the two push each other. More index, a crooked ratio – snarling, metallic, aggressive.', 'Führ den Träger zurück in den Modulator: Die beiden schaukeln sich gegenseitig hoch. Mehr Index, ein schiefes Verhältnis – knurrend, metallisch, aggressiv.'),
      apply: (d, v) => { if (d.link) { d.index *= 1.8 + v * 1.5; d.fm *= 1.37; d.ratio = d.fm / d.fc; } } },
    { id: 'f-reverse', kind: 'wire', to: 'C3.1', title: L('Reverse index', 'Umgedrehter Index'),
      note: L('Invert the envelope that drives the FM depth: the hit starts pure and gets brighter and harsher as it fades. Sounds backwards, but it is not.', 'Dreh die Hüllkurve um, die die FM-Tiefe steuert: Der Schlag startet rein und wird beim Ausklingen heller und härter. Klingt rückwärts, ist es aber nicht.'),
      apply: (d) => { d.revIndex = true; } },
    { id: 'f-drop', kind: 'trim', to: 'U1.3', title: L('Laser drop', 'Laser-Drop'),
      note: L('A trimmer on the pitch sweep: from a tiny thock to a full laser zap that falls octaves in a few milliseconds.', 'Ein Trimmer am Pitch-Sweep: vom winzigen Tock bis zum Laser-Zap, der in ein paar Millisekunden Oktaven fällt.'),
      apply: (d, v) => { d.sweep = 0.5 + v * 7; } },
  ];

  C.register({
    id: 'fm', name: 'FM DRUM', sub: '2-OPERATOR FM VOICE', title: L('FM drum', 'FM-Trommel'),
    PARTS, TESTPOINTS, NETS, POTS: { RV1: 0.5, RV2: 0.3, RV3: 0.4, RV4: 0.4 },
    analyze, render, LESSONS, ROLES, TASKS, QUESTIONS, MODS,
    readout: d => d.car ? `${Math.round(d.fc)} Hz${d.link ? ' · ' + d.ratio.toFixed(2) + ':1' : ''}` : '',
    stats: d => [[d.car ? Math.round(d.fc) : '–', 'HZ'], [d.ratio ? d.ratio.toFixed(2) : '–', 'RATIO'], [d.link ? d.index.toFixed(1) : '0', 'FM INDEX'], [d.env ? d.tau.toFixed(2) : '–', 'DECAY S']],
    rack: { w: 150, knobs: [['RV1', 'PITCH'], ['RV2', 'RATIO'], ['RV3', 'FM'], ['RV4', 'DECAY']] },
  });
})(typeof window !== 'undefined' ? window : globalThis);
