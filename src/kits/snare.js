// D1Y kit: SNARE – two resonators for the body, transistor noise for the snares.
(function (root) {
  'use strict';
  const C = root.D1Y && root.D1Y.circuit || require('../circuit.js');
  const L = (en, de) => ({ en, de });

  const PARTS = C.basicParts(1, 1).concat([
    // step 2 – body: two bridged-T resonators in one dual op-amp
    { ref: 'U1', kind: 'dip8', value: 'TL072', x: 560, y: 300, rot: 0, step: 2, pol: true },
    { ref: 'R5', kind: 'res', value: '100k', choices: ['47k', '100k', '220k'], x: 340, y: 300, rot: 0, step: 2 },
    { ref: 'R3', kind: 'res', value: '56k', choices: ['22k', '56k', '100k'], x: 452, y: 300, rot: 90, step: 2 },
    { ref: 'C2', kind: 'film', value: '10n', choices: ['4.7n', '10n', '22n', '47n'], x: 452, y: 214, rot: 0, step: 2 },
    { ref: 'C3', kind: 'film', value: '10n', choices: ['4.7n', '10n', '22n', '47n'], x: 452, y: 388, rot: 0, step: 2 },
    { ref: 'C7', kind: 'film', value: '5.6n', choices: ['3.3n', '5.6n', '10n'], x: 668, y: 214, rot: 0, step: 2 },
    { ref: 'C8', kind: 'film', value: '5.6n', choices: ['3.3n', '5.6n', '10n'], x: 668, y: 388, rot: 0, step: 2 },
    { ref: 'R2', kind: 'res', value: '220k', choices: ['47k', '100k', '220k', '470k', '1M'], x: 560, y: 160, rot: 0, step: 2 },
    // step 3 – noise source: a reverse-biased transistor junction, amplified
    { ref: 'Q2', kind: 'to92', value: '2N3904', x: 770, y: 170, rot: 0, step: 3, pol: true },
    { ref: 'R9', kind: 'res', value: '100k', choices: ['47k', '100k', '220k'], x: 340, y: 150, rot: 0, step: 3 },
    { ref: 'C9', kind: 'cer', value: '100n', choices: ['10n', '100n', '1u'], x: 880, y: 170, rot: 0, step: 3 },
    { ref: 'U2', kind: 'dip8', value: 'TL072', x: 800, y: 250, rot: 0, step: 3, pol: true },
    { ref: 'R10', kind: 'res', value: '1M', choices: ['220k', '470k', '1M', '2.2M'], x: 340, y: 400, rot: 0, step: 3 },
    // step 4 – snappy: envelope + VCA on the noise, then a high-pass
    { ref: 'D5', kind: 'diode', value: '1N4148', x: 560, y: 440, rot: 0, step: 4, pol: true },
    { ref: 'C10', kind: 'elec', value: '1u', choices: ['1u', '2.2u', '4.7u'], x: 680, y: 455, rot: 0, step: 4, pol: true },
    { ref: 'R11', kind: 'res', value: '47k', choices: ['10k', '22k', '47k', '100k'], x: 780, y: 440, rot: 0, step: 4 },
    { ref: 'Q3', kind: 'to92', value: 'BC547', x: 900, y: 330, rot: 0, step: 4, pol: true },
    { ref: 'C11', kind: 'film', value: '4.7n', choices: ['2.2n', '4.7n', '10n', '22n'], x: 960, y: 230, rot: 90, step: 4 },
    { ref: 'R12', kind: 'res', value: '10k', choices: ['4.7k', '10k', '22k', '47k'], x: 1010, y: 400, rot: 90, step: 4 },
    // step 5 – mix and panel
    { ref: 'R13', kind: 'res', value: '22k', choices: ['10k', '22k', '47k'], x: 900, y: 440, rot: 0, step: 5 },
    { ref: 'RV1', kind: 'pot', label: 'TUNE', value: '50k', x: 470, y: 560, rot: 0, step: 5 },
    { ref: 'RV2', kind: 'pot', label: 'DECAY', value: '100k', x: 610, y: 560, rot: 0, step: 5 },
    { ref: 'RV3', kind: 'pot', label: 'SNAPPY', value: '100k', x: 750, y: 560, rot: 0, step: 5 },
    { ref: 'RV4', kind: 'pot', label: 'TONE', value: '10k', x: 890, y: 560, rot: 0, step: 5 },
    { ref: 'J2', kind: 'jack', label: 'OUT', x: 1090, y: 300, rot: 0, step: 5 },
  ]);

  const TESTPOINTS = [
    { ref: 'TP1', x: 268, y: 250, node: 'trig', label: 'TP1' },
    { ref: 'TP2', x: 668, y: 300, node: 'body', label: 'TP2' },
    { ref: 'TP3', x: 990, y: 165, node: 'noise', label: 'TP3' },
    { ref: 'TP4', x: 1060, y: 470, node: 'snap', label: 'TP4' },
  ];

  const NETS = [
    { pads: ['J1.T', 'C1.1'] },
    { pads: ['C1.2', 'TP1', 'R1.1', 'R5.1', 'D5.A'] },
    { pads: ['R5.2', 'R3.1', 'C2.1', 'C3.1'] },
    { pads: ['C3.2', 'U1.2', 'R2.1'] },
    { pads: ['U1.1', 'C2.2', 'R2.2', 'C7.1', 'TP2', 'C8.1'] },
    { pads: ['C7.2', 'U1.7'] },
    { pads: ['R3.2', 'RV1.2'] },
    { pads: ['R9.2', 'Q2.E', 'C9.1'] },
    { pads: ['C9.2', 'U2.3'] },
    { pads: ['U2.1', 'R10.2', 'TP3', 'Q3.C'] },
    { pads: ['D5.K', 'C10.1', 'R11.1', 'RV2.3'] },
    { pads: ['R11.2', 'Q3.B'] },
    { pads: ['Q3.E', 'C11.1'] },
    { pads: ['C11.2', 'R12.1', 'TP4', 'RV3.3'] },
    { pads: ['RV3.2', 'R13.2', 'J2.T'] },
    { pads: ['R12.2', 'RV4.3'] },
    { pads: ['R6.2', 'D4.A'] },
    { pads: ['J3.P', 'C5.1', 'R6.1', 'R9.1', 'U1.8', 'U2.8'], power: true },
    { pads: ['J3.N', 'C6.2', 'U1.4', 'U2.4'], power: true },
  ];

  function analyze(h) {
    const d = { issues: [] };
    C.powerBlock(h, d); C.triggerBlock(h, d);
    d.chip = d.power && (h.ok('U1') || h.ok('U2'));
    if (h.placed('U1') && !h.ok('U1')) d.issues.push('u1-flipped');
    if (h.placed('U2') && !h.ok('U2')) d.issues.push('u2-flipped');
    const u1 = h.ok('U1') && d.power;
    d.body = d.pulse && u1 && h.ok('R5') && h.ok('R3') && h.ok('C2') && h.ok('C3');
    d.body2 = d.body && h.ok('C7') && h.ok('C8');
    const ra = h.valOr('R3', 56e3) + (h.placed('RV1') ? (1 - h.pot('RV1')) * 47e3 : 23.5e3);
    const rb = h.valOr('R5', 100e3);
    const c2 = h.valOr('C2', 10e-9), c3 = h.valOr('C3', 10e-9);
    d.f1 = 1 / (2 * Math.PI * Math.sqrt(ra * rb * c2 * c3));
    const c7 = h.valOr('C7', 5.6e-9), c8 = h.valOr('C8', 5.6e-9);
    d.f2 = d.f1 * Math.sqrt((c2 * c3) / (c7 * c8));
    d.tauBody = h.placed('R2') ? Math.min(0.6, h.val('R2') * (c2 + c3) * 18) : 0.01;
    // noise: transistor junction (Q2 base-emitter in reverse) + U2 gain
    d.noise = d.power && h.ok('Q2') && h.ok('R9') && h.ok('C9') && h.ok('U2') && h.ok('R10');
    if (h.placed('Q2') && !h.ok('Q2')) d.issues.push('q2-flipped');
    d.noiseGain = d.noise ? Math.min(1.5, h.val('R10') / 1e6) * Math.min(1.3, 100e3 / h.val('R9') * 0.8 + 0.2) : 0;
    // snappy: D5 charges C10 from the trigger, C10 drains via R11 (+ DECAY pot) and opens Q3
    d.snapEnv = d.pulse && h.ok('D5') && h.ok('C10') && h.ok('R11') && h.ok('Q3');
    if (h.placed('D5') && !h.ok('D5')) d.issues.push('d5-flipped');
    d.snap = d.noise && d.snapEnv && h.ok('C11') && h.ok('R12');
    d.tauNoise = d.snapEnv ? Math.min(0.8, h.val('R11') * h.val('C10') * (1.2 + h.potOr('RV2', 0.5) * 4)) : 0;
    d.hpf = d.snap ? Math.min(12000, 1 / (2 * Math.PI * h.val('R12') * h.val('C11')) * (0.35 + h.potOr('RV4', 0.5) * 1.3)) : 0;
    d.snappy = 0.15 + h.potOr('RV3', 0.5) * 1.7;
    d.mix = (d.body || d.snap) && h.ok('R13');
    d.outJack = h.ok('J2');
    d.complete = d.body2 && d.snap && d.mix;
    d.res = d.body;
    d.f0 = d.f1;
    d.tau = Math.max(d.tauBody, d.tauNoise);
    d.reach = d.mix && d.body && d.snap ? (d.outJack ? 'jack' : 'snap') : d.snap ? 'snap' : d.noise && d.body ? 'noise' : d.body ? 'body' : d.pulse ? 'trig' : 'none';
    return d;
  }

  function render(d, node, o, X) {
    const sr = o.sampleRate;
    const dur = node === 'noise' ? 0.6 : X.seconds(Math.max(d.tauBody * 5, d.tauNoise * 5) + 0.12, 0.3, 1.6);
    const len = Math.round(sr * (o.seconds || dur));
    const out = new Float32Array(len);
    if (node === 'noise') {
      if (!d.noise) return out;
      const n = X.noise(len, o.seed || 21);
      for (let i = 0; i < len; i++) out[i] = n[i] * 0.45 * Math.min(1, d.noiseGain);
      return out;
    }
    if (!d.pulse) return out;
    const p = X.pulse(len, d.pulseTau, sr);
    if (node === 'trig') { for (let i = 0; i < len; i++) out[i] = p[i] * 0.85; return out; }
    // body: two rings with a tiny pitch drop
    let body = null;
    if (d.body) {
      const drop = i => 1 + 0.12 * Math.exp(-(i / sr) / 0.012);
      const a = X.ring(p, i => d.f1 * drop(i), d.tauBody, sr);
      body = X.normalise(a, 1);
      if (d.body2) { const b = X.normalise(X.ring(p, i => d.f2 * drop(i), d.tauBody * 0.8, sr), 1); for (let i = 0; i < len; i++) body[i] += 0.65 * b[i]; }
      X.normalise(body, 0.9);
    }
    if (node === 'body') return body ? X.fadeOut(body, sr) : out;
    let snap = null;
    if (d.snap) {
      const n = X.noise(len, o.seed || 21), e = X.env(len, d.tauNoise, 0.001, sr);
      for (let i = 0; i < len; i++) n[i] *= e[i] * Math.min(1, d.noiseGain);
      snap = X.normalise(X.svf(n, d.hpf, 0.7, 'hp', sr), 0.9);
    }
    if (node === 'snap') return snap ? X.fadeOut(snap, sr) : out;
    if (!d.mix) return out;
    for (let i = 0; i < len; i++) out[i] = (body ? body[i] : 0) * 0.8 + (snap ? snap[i] * d.snappy * 0.7 : 0);
    X.softClip(out, 1.4);
    return X.fadeOut(X.normalise(out, 0.9), sr);
  }

  const LESSONS = [
    null, // power + trigger (shared lesson)
    { title: L('The body', 'Der Körper'),
      intro: L('A snare drum has a drum body that rings and wires that rattle. The body first: the same bridged-T resonator as in the KICK, but twice and much smaller caps – so it rings higher (around 180 Hz). The second half of U1 with C7/C8 rings a bit above it. Two tones that do not fit together make it sound like a drum skin, not like a bell.', 'Eine Snare hat einen Kessel, der klingt, und Teppichsaiten, die rasseln. Zuerst der Kessel: derselbe Bridged-T-Resonator wie in der KICK, aber zweimal und mit viel kleineren Kondensatoren – also höher (um 180 Hz). Die zweite Hälfte von U1 mit C7/C8 klingt etwas darüber. Zwei Töne, die nicht zusammenpassen, klingen nach Fell, nicht nach Glocke.'),
      done: L('TRIG: a short "tock" at TP2 – the body. Sounds like a tom with a cold. The rattle is missing.', 'TRIG: ein kurzes „Tock“ an TP2 – der Kessel. Klingt wie eine verschnupfte Tom. Das Rasseln fehlt noch.'),
      tip: L('Ratio of the two tones = √(C2·C3) / √(C7·C8). Equal caps would give one tone only.', 'Verhältnis der beiden Töne = √(C2·C3) / √(C7·C8). Gleiche Kondensatoren gäben nur einen Ton.') },
    { title: L('Noise', 'Rauschen'),
      intro: L('Where does noise come from? From a transistor used the wrong way: Q2 has its base-emitter junction in reverse. At a few volts it breaks down and fizzles – that tiny fizz is pure white noise. U2 amplifies it a lot (R10 sets how much).', 'Woher kommt Rauschen? Von einem falsch benutzten Transistor: Bei Q2 liegt die Basis-Emitter-Strecke rückwärts. Bei ein paar Volt bricht sie durch und knistert – dieses winzige Knistern ist reines weißes Rauschen. U2 verstärkt es kräftig (R10 bestimmt, wie stark).'),
      done: L('Listen at TP3: constant hiss, like an old TV. It never stops – it does not care about the trigger yet.', 'Hör an TP3: dauerndes Rauschen wie ein alter Fernseher. Es hört nie auf – der Trigger ist ihm noch egal.'),
      tip: L('Not every transistor fizzles the same. In real kits you sometimes swap Q2 until it sounds right.', 'Nicht jeder Transistor rauscht gleich. In echten Kits tauscht man Q2 manchmal, bis es gut klingt.') },
    { title: L('Snappy', 'Snappy'),
      intro: L('Now the noise must follow the hit. D5 lets the trigger charge C10, C10 drains through R11 – that is an envelope. It opens the transistor Q3, a simple VCA: noise only passes while C10 is charged. C11 and R12 then cut the low part of the noise (high-pass), so only the crisp "tss" stays.', 'Jetzt muss das Rauschen dem Schlag folgen. D5 lässt den Trigger C10 laden, C10 entleert sich über R11 – das ist eine Hüllkurve. Sie öffnet den Transistor Q3, einen einfachen VCA: Rauschen kommt nur durch, solange C10 geladen ist. C11 und R12 schneiden danach den tiefen Teil weg (Hochpass), nur das knackige „Tss“ bleibt.'),
      done: L('TP4: a short "tss" on every hit. Body and snares are both there – just not mixed yet.', 'TP4: ein kurzes „Tss“ bei jedem Schlag. Kessel und Teppich sind beide da – nur noch nicht gemischt.'),
      tip: L('High-pass corner = 1 / (2π · R12 · C11) ≈ 3.4 kHz.', 'Hochpass-Grenze = 1 / (2π · R12 · C11) ≈ 3,4 kHz.') },
    { title: L('Mix and panel', 'Mischen und Frontplatte'),
      intro: L('R13 and the SNAPPY pot add body and snares together. TUNE, DECAY (noise length) and TONE (high-pass) go on the panel, J2 sends it out.', 'R13 und das SNAPPY-Poti mischen Kessel und Teppich zusammen. TUNE, DECAY (Länge des Rauschens) und TONE (Hochpass) kommen auf die Frontplatte, J2 schickt alles raus.'),
      done: L('A real snare! Turn SNAPPY up for more rattle, TONE for a brighter "tss". Off to the RACK.', 'Eine echte Snare! SNAPPY auf für mehr Rasseln, TONE für ein helleres „Tss“. Ab ins RACK.'),
      tip: L('Classic trick: short DECAY + high TONE = tight, dry snare. Long DECAY + low TONE = 80s.', 'Klassiker: kurzes DECAY + hoher TONE = trocken und knapp. Langes DECAY + tiefer TONE = 80er.') },
  ];

  const ROLES = {
    U1: L('Dual op-amp: two resonators for the drum body.', 'Doppel-OpAmp: zwei Resonatoren für den Kessel.'),
    R5: L('Feeds the spike into the resonators.', 'Führt die Spitze in die Resonatoren.'),
    R3: L('Tuning resistor (with TUNE). Bigger = deeper.', 'Stimm-Widerstand (mit TUNE). Größer = tiefer.'),
    C2: L('Body tone 1. Bigger = deeper.', 'Kesselton 1. Größer = tiefer.'),
    C3: L('Body tone 1. Bigger = deeper.', 'Kesselton 1. Größer = tiefer.'),
    C7: L('Body tone 2 – sits above tone 1.', 'Kesselton 2 – liegt über Ton 1.'),
    C8: L('Body tone 2 – sits above tone 1.', 'Kesselton 2 – liegt über Ton 1.'),
    R2: L('Feedback – how long the body rings.', 'Rückkopplung – wie lang der Kessel klingt.'),
    Q2: L('The noise source: a transistor junction in reverse.', 'Die Rauschquelle: eine Transistor-Strecke rückwärts.'),
    R9: L('Feeds current into the noise junction.', 'Liefert Strom in die Rausch-Strecke.'),
    C9: L('Passes only the noise, not the DC.', 'Lässt nur das Rauschen durch, keinen Gleichstrom.'),
    U2: L('Amplifies the tiny noise.', 'Verstärkt das winzige Rauschen.'),
    R10: L('Noise gain. Bigger = louder hiss.', 'Rausch-Verstärkung. Größer = lauteres Rauschen.'),
    D5: L('Lets the trigger charge C10 – one way only.', 'Lässt den Trigger C10 laden – nur in eine Richtung.'),
    C10: L('Envelope cap for the snares. Bigger = longer.', 'Hüllkurven-Kondensator für den Teppich. Größer = länger.'),
    R11: L('Drains C10. Bigger = longer snares.', 'Entleert C10. Größer = längerer Teppich.'),
    Q3: L('Simple VCA: lets the noise through while C10 is charged.', 'Einfacher VCA: lässt das Rauschen durch, solange C10 geladen ist.'),
    C11: L('High-pass cap. Smaller = only the very top passes.', 'Hochpass-Kondensator. Kleiner = nur die ganz hohen Töne.'),
    R12: L('High-pass resistor (with TONE).', 'Hochpass-Widerstand (mit TONE).'),
    R13: L('Mixes the body into the output.', 'Mischt den Kessel in den Ausgang.'),
    RV1: L('TUNE – body pitch.', 'TUNE – Tonhöhe des Kessels.'),
    RV2: L('DECAY – length of the snares.', 'DECAY – Länge des Teppichs.'),
    RV3: L('SNAPPY – how loud the snares are.', 'SNAPPY – wie laut der Teppich ist.'),
    RV4: L('TONE – brightness of the snares.', 'TONE – Helligkeit des Teppichs.'),
  };

  const range = (v, lo, hi) => ({ v, lo, hi });
  const TASKS = [
    { id: 's-tight', kind: 'target', title: L('Tight and dry', 'Knapp und trocken'),
      brief: L('A dry, modern snare: snares shorter than 0.1 s, high-pass above 4 kHz.', 'Eine trockene, moderne Snare: Teppich kürzer als 0,1 s, Hochpass über 4 kHz.'),
      hint: L('DECAY down, TONE up.', 'DECAY runter, TONE hoch.'),
      start: {}, target: { pots: { RV2: 0.0, RV4: 0.9 } },
      checks: d => [range(d.tauNoise, 0.01, 0.1), range(d.hpf, 4000, 20000)] },
    { id: 's-eighties', kind: 'target', title: L('80s snare', '80er-Snare'),
      brief: L('Long and fat: snares at least 0.25 s, body around 150–200 Hz, lots of SNAPPY.', 'Lang und fett: Teppich mindestens 0,25 s, Kessel um 150–200 Hz, viel SNAPPY.'),
      hint: L('DECAY and SNAPPY up. A bigger C10 helps too.', 'DECAY und SNAPPY auf. Ein größeres C10 hilft auch.'),
      start: {}, target: { pots: { RV2: 0.9, RV3: 0.9 }, parts: { C10: '2.2u' } },
      checks: d => [range(d.tauNoise, 0.25, 9), range(d.f1, 150, 200), range(d.snappy, 1.2, 9)] },
    { id: 's-fix-noise', kind: 'repair', title: L('No snares', 'Kein Teppich'),
      brief: L('"It only goes tock – no tss at all." Probe TP3 and TP4.', '„Es macht nur Tock – überhaupt kein Tss.“ Miss an TP3 und TP4.'),
      hint: L('TP3 silent? Then the noise source is the problem.', 'TP3 stumm? Dann liegt es an der Rauschquelle.'),
      start: { parts: { Q2: { flipped: true } } }, fixed: d => d.noise },
    { id: 's-fix-env', kind: 'repair', title: L('Hiss that never stops', 'Rauschen ohne Ende'),
      brief: L('"The snares do not follow the hit." Something in the envelope is wrong.', '„Der Teppich folgt dem Schlag nicht.“ In der Hüllkurve stimmt was nicht.'),
      hint: L('Which part only conducts one way?', 'Welches Bauteil leitet nur in eine Richtung?'),
      start: { parts: { D5: { flipped: true } } }, fixed: d => d.snapEnv },
    { id: 's-fix-onetone', kind: 'repair', title: L('Sounds like a bell', 'Klingt wie eine Glocke'),
      brief: L('"The body sounds like one pure tone, not like a drum." Compare with the kit list.', '„Der Kessel klingt wie ein reiner Ton, nicht wie eine Trommel.“ Vergleich mit der Stückliste.'),
      hint: L('The second tone needs different caps than the first.', 'Der zweite Ton braucht andere Kondensatoren als der erste.'),
      start: { parts: { C7: '10n', C8: '10n' } }, fixed: d => d.f2 > d.f1 * 1.2 },
  ];

  const QUESTIONS = [
    { id: 's-noise-src', lvl: 2, q: L('Where does the snare noise come from in this kit?', 'Woher kommt das Snare-Rauschen in diesem Kit?'),
      a: [L('A transistor junction used in reverse', 'Von einer rückwärts betriebenen Transistor-Strecke'), L('From the op-amp oscillating', 'Vom schwingenden OpAmp'), L('From the power supply', 'Vom Netzteil'), L('From a sample chip', 'Von einem Sample-Chip')], ok: 0,
      why: L('Q2\'s base-emitter junction breaks down in reverse and fizzles. U2 makes it loud.', 'Die Basis-Emitter-Strecke von Q2 bricht rückwärts durch und knistert. U2 macht es laut.') },
    { id: 's-listen-tone', lvl: 2, type: 'listen', kit: 'snare', q: L('Which snare has the brighter "tss"?', 'Welche Snare hat das hellere „Tss“?'),
      A: { pots: { RV4: 0.05 } }, B: { pots: { RV4: 0.95 } }, ok: 1,
      why: L('B has TONE up: the high-pass lets only the top through – brighter.', 'Bei B ist TONE oben: Der Hochpass lässt nur die Höhen durch – heller.') },
    { id: 's-hp', lvl: 3, q: L('What does a high-pass filter do to noise?', 'Was macht ein Hochpass mit Rauschen?'),
      a: [L('Removes the low part, keeps the hiss', 'Entfernt den tiefen Teil, das Zischen bleibt'), L('Removes the hiss', 'Entfernt das Zischen'), L('Makes it longer', 'Macht es länger'), L('Turns it into a tone', 'Macht einen Ton daraus')], ok: 0,
      why: L('High-pass = only highs pass. What is left of the noise is the crisp "tss".', 'Hochpass = nur Höhen kommen durch. Vom Rauschen bleibt das knackige „Tss“.') },
    { id: 's-vca', lvl: 3, q: L('Q3 in the snare is a simple VCA. What does a VCA do?', 'Q3 in der Snare ist ein einfacher VCA. Was macht ein VCA?'),
      a: [L('Sets the volume by a control voltage', 'Regelt die Lautstärke per Steuerspannung'), L('Changes the pitch', 'Ändert die Tonhöhe'), L('Makes noise', 'Macht Rauschen'), L('Filters the highs', 'Filtert die Höhen')], ok: 0,
      why: L('Voltage Controlled Amplifier: the envelope on C10 is the control voltage – it opens and closes the noise.', 'Voltage Controlled Amplifier: Die Hüllkurve auf C10 ist die Steuerspannung – sie öffnet und schließt das Rauschen.') },
    { id: 's-two-tones', lvl: 4, q: L('Why does the snare body use two resonators with different caps?', 'Warum hat der Snare-Kessel zwei Resonatoren mit verschiedenen Kondensatoren?'),
      a: [L('Two unrelated tones sound like a drum skin', 'Zwei unpassende Töne klingen nach Fell'), L('To make it louder', 'Damit sie lauter ist'), L('To filter the noise', 'Um das Rauschen zu filtern'), L('For stereo', 'Für Stereo')], ok: 0,
      why: L('A real drum skin vibrates in several modes that are not in tune with each other. Two rings imitate that.', 'Ein echtes Fell schwingt in mehreren Moden, die nicht zueinander gestimmt sind. Zwei Resonatoren ahmen das nach.') },
    { id: 's-hp-calc', lvl: 5, q: L('R12 = 10 kΩ, C11 = 4.7 nF. Where is the high-pass corner?', 'R12 = 10 kΩ, C11 = 4,7 nF. Wo liegt die Hochpass-Grenze?'),
      a: [L('≈ 3.4 kHz', '≈ 3,4 kHz'), L('≈ 340 Hz', '≈ 340 Hz'), L('≈ 34 kHz', '≈ 34 kHz'), L('≈ 21 kHz', '≈ 21 kHz')], ok: 0,
      why: L('f = 1 / (2π · 10 kΩ · 4.7 nF) = 1 / (2π · 47 µs) ≈ 3.4 kHz.', 'f = 1 / (2π · 10 kΩ · 4,7 nF) = 1 / (2π · 47 µs) ≈ 3,4 kHz.') },
  ];

  const MODS = [
    { id: 's-tune', kind: 'trim', to: 'R3.2', title: L('Snare tune mod', 'Snare-Stimm-Mod'),
      note: L('A classic on old drum boxes: the body pitch resistor becomes a big pot with a trimmer. From fat 70s snare to tiny rimshot.', 'Ein Klassiker an alten Drumboxen: Der Widerstand für die Kesseltonhöhe wird ein großes Poti mit Trimmer. Von der fetten 70er-Snare bis zum winzigen Rimshot.'),
      apply: (d, v) => { const m = Math.pow(2, (v - 0.5) * 2.2); d.f1 *= m; d.f2 *= m; d.f0 = d.f1; } },
    { id: 's-gate', kind: 'wire', to: 'Q3.C', title: L('VCA bypass', 'VCA-Brücke'),
      note: L('One wire around the noise VCA and the snares never close. Endless hiss on every hit – industrial, trashy, perfect for noise breaks.', 'Ein Draht um den Rausch-VCA, und der Teppich schließt nie. Endloses Rauschen bei jedem Schlag – industriell, trashig, perfekt für Noise-Breaks.'),
      warn: L('Loud and bright. Ears first.', 'Laut und hell. Ohren zuerst.'),
      apply: (d, v) => { if (d.snapEnv) d.tauNoise = 0.6 + v * 2; } },
    { id: 's-metal', kind: 'part', to: 'C7.2', title: L('Metal body', 'Metall-Kessel'),
      note: L('Bodge a small cap across the second resonator: its tone jumps far above the first and rings longer. The snare starts sounding like a hit pipe.', 'Ein kleiner Kondensator quer über den zweiten Resonator: Sein Ton springt weit über den ersten und klingt länger. Die Snare klingt plötzlich wie ein angeschlagenes Rohr.'),
      apply: (d, v) => { d.f2 = d.f1 * (2.2 + v * 1.4); d.tauBody *= 2 + v * 3; } },
  ];

  C.register({
    id: 'snare', name: 'SNARE', sub: 'BODY + NOISE DRUM VOICE', title: L('Snare drum', 'Snare'),
    PARTS, TESTPOINTS, NETS, POTS: { RV1: 0.5, RV2: 0.4, RV3: 0.55, RV4: 0.5 },
    analyze, render, LESSONS, ROLES, TASKS, QUESTIONS, MODS,
    readout: d => d.body ? `${Math.round(d.f1)} Hz` : '',
    stats: d => [[d.body ? Math.round(d.f1) : '–', 'HZ'], [d.snapEnv ? d.tauNoise.toFixed(2) : '–', 'SNARES S'], [d.snap ? (d.hpf / 1000).toFixed(1) + 'k' : '–', 'TONE HZ'], [d.snappy.toFixed(1), 'SNAPPY']],
    rack: { w: 150, knobs: [['RV1', 'TUNE'], ['RV2', 'DECAY'], ['RV3', 'SNAPPY'], ['RV4', 'TONE']] },
  });
})(typeof window !== 'undefined' ? window : globalThis);
