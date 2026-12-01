// D1Y – beginner lessons for the KICK kit (English + German).
// Each step lists what to place, why, and what you should hear afterwards.

(function (root) {
  'use strict';

  const STEPS = [
    {
      n: 1,
      title: { en: 'Power', de: 'Strom' },
      intro: {
        en: 'Every module starts with power. The ribbon header J3 brings +12 V and −12 V from the case. C5 and C6 are buffer tanks right next to it: they swallow noise on the supply. R6 and the LED D4 are your power light.',
        de: 'Jedes Modul fängt mit Strom an. Der Flachbandstecker J3 holt +12 V und −12 V aus dem Gehäuse. C5 und C6 sind kleine Puffertanks direkt daneben: Sie schlucken Störungen auf der Versorgung. R6 und die LED D4 sind deine Betriebsanzeige.',
      },
      done: {
        en: 'The LED is on: power arrives. No sound yet – nothing is making any.',
        de: 'Die LED leuchtet: Der Strom kommt an. Noch kein Ton – es gibt ja noch nichts, das einen macht.',
      },
      tip: {
        en: 'Electrolytic caps have a minus side (the light stripe). The wrong way round they can pop.',
        de: 'Elkos haben eine Minus-Seite (der helle Streifen). Falsch herum können sie platzen.',
      },
    },
    {
      n: 2,
      title: { en: 'Trigger input', de: 'Trigger-Eingang' },
      intro: {
        en: 'A trigger is a short voltage step from a sequencer. C1 passes only the change (the edge), R1 drains C1 again. Together they turn a long gate into a tiny spike – the "kick" that starts everything.',
        de: 'Ein Trigger ist ein kurzer Spannungssprung vom Sequencer. C1 lässt nur die Änderung durch (die Flanke), R1 entlädt C1 wieder. Zusammen machen sie aus einem langen Gate eine winzige Spitze – den Anstoß für alles Weitere.',
      },
      done: {
        en: 'Hit TRIG: you hear a click. That is the spike at TP1. How long it lasts is R1 × C1 – here 10 kΩ × 100 nF = 1 ms.',
        de: 'Drück TRIG: Du hörst ein Klicken. Das ist die Spitze an TP1. Wie lang sie ist, bestimmt R1 × C1 – hier 10 kΩ × 100 nF = 1 ms.',
      },
      tip: {
        en: 'Ceramic caps are printed in code: 104 = 10 + four zeros pF = 100 nF.',
        de: 'Keramik-Kondensatoren tragen einen Code: 104 = 10 und vier Nullen pF = 100 nF.',
      },
    },
    {
      n: 3,
      title: { en: 'The resonator', de: 'Der Resonator' },
      intro: {
        en: 'Now the heart: the op-amp U1 with C2, C3, R3 and R5 forms a "bridged-T" filter. Hit it with the spike and it rings at one frequency – like a bell. The pitch comes from the two caps and the resistors: bigger values, deeper note.',
        de: 'Jetzt das Herz: Der OpAmp U1 bildet mit C2, C3, R3 und R5 ein „Bridged-T“-Filter. Stößt die Spitze es an, schwingt es auf einer Frequenz – wie eine Glocke. Die Tonhöhe kommt von den beiden Kondensatoren und den Widerständen: größere Werte, tieferer Ton.',
      },
      done: {
        en: 'Hit TRIG: a short low "blip" at TP2. It dies away almost instantly, because nothing keeps the bell ringing yet.',
        de: 'Drück TRIG: ein kurzes, tiefes „Blip“ an TP2. Es ist sofort wieder weg, weil noch nichts die Glocke am Klingen hält.',
      },
      tip: {
        en: 'Mind the notch on U1: it marks pin 1. A chip in the wrong way round gets hot and stays silent.',
        de: 'Achte auf die Kerbe an U1: Sie markiert Pin 1. Ein falsch herum gesteckter Chip wird heiß und bleibt stumm.',
      },
    },
    {
      n: 4,
      title: { en: 'Decay', de: 'Ausklang' },
      intro: {
        en: 'R2 feeds the output back into the filter. The bigger R2, the less the ringing is damped – the longer the kick booms.',
        de: 'R2 führt den Ausgang zurück ins Filter. Je größer R2, desto weniger wird das Schwingen gebremst – desto länger dröhnt die Kick.',
      },
      done: {
        en: 'Now it booms! Same pitch as before, but it rings out. That single resistor turned a blip into a kick drum.',
        de: 'Jetzt wummert es! Gleiche Tonhöhe wie vorher, aber es klingt aus. Ein einziger Widerstand hat aus dem Blip eine Bassdrum gemacht.',
      },
      tip: {
        en: 'Colour bands: yellow-violet-yellow = 4, 7, four zeros = 470 kΩ.',
        de: 'Farbringe: gelb-violett-gelb = 4, 7 und vier Nullen = 470 kΩ.',
      },
    },
    {
      n: 5,
      title: { en: 'Punch', de: 'Punch' },
      intro: {
        en: 'Real kicks start high and drop fast. D1 lets the trigger charge C4, and C4 empties through R4. While it is charged, it pulls the resonator up in pitch: a fast downward sweep.',
        de: 'Echte Kicks starten hoch und fallen schnell ab. D1 lässt den Trigger C4 aufladen, C4 entleert sich über R4. Solange C4 geladen ist, zieht er den Resonator nach oben: ein schneller Pitch-Sweep nach unten.',
      },
      done: {
        en: 'Hear the "thock" at the start? That is the pitch sweep. Its length is R4 × C4 = 22 ms.',
        de: 'Hörst du das „Tock“ am Anfang? Das ist der Pitch-Sweep. Seine Länge ist R4 × C4 = 22 ms.',
      },
      tip: {
        en: 'A diode only conducts one way. The black ring is the cathode (K).',
        de: 'Eine Diode leitet nur in eine Richtung. Der schwarze Ring ist die Kathode (K).',
      },
    },
    {
      n: 6,
      title: { en: 'Drive', de: 'Drive' },
      intro: {
        en: 'Q1 amplifies the signal, D2 and D3 (one each way) clip the peaks softly. Push it and the sine turns into something rounder and dirtier – more harmonics, more presence.',
        de: 'Q1 verstärkt das Signal, D2 und D3 (je eine pro Richtung) kappen die Spitzen sanft. Drehst du auf, wird aus dem Sinus etwas Runderes, Dreckigeres – mehr Obertöne, mehr Präsenz.',
      },
      done: {
        en: 'Listen at TP3: the kick sounds fuller. Look at the scope – the top of the wave is getting flatter.',
        de: 'Hör an TP3: Die Kick klingt voller. Schau aufs Oszilloskop – die Welle wird oben flacher.',
      },
      tip: {
        en: 'The flat side of the transistor must match the flat side printed on the board.',
        de: 'Die flache Seite des Transistors muss zur aufgedruckten flachen Seite passen.',
      },
    },
    {
      n: 7,
      title: { en: 'Panel', de: 'Frontplatte' },
      intro: {
        en: 'Last step: four pots replace fixed resistors, so you can play the circuit – TUNE, DECAY, PUNCH, DRIVE – and J2 sends it out.',
        de: 'Letzter Schritt: Vier Potis ersetzen feste Widerstände, damit du die Schaltung spielen kannst – TUNE, DECAY, PUNCH, DRIVE – und J2 schickt alles raus.',
      },
      done: {
        en: 'Done – your first module! Drag the pot shafts on the board and hit TRIG. Then open the RACK and patch it.',
        de: 'Fertig – dein erstes Modul! Dreh an den Poti-Achsen auf der Platine und drück TRIG. Dann ab ins RACK und verkabeln.',
      },
      tip: {
        en: 'Click any part to swap its value and hear what changes. That is how you really learn a circuit.',
        de: 'Klick auf ein Bauteil, um seinen Wert zu tauschen und zu hören, was passiert. So lernt man eine Schaltung wirklich.',
      },
    },
  ];

  // what each part kind is, shown in the part inspector
  const KINDS = {
    res: { en: 'Resistor', de: 'Widerstand' },
    film: { en: 'Film capacitor', de: 'Folienkondensator' },
    cer: { en: 'Ceramic capacitor', de: 'Keramikkondensator' },
    elec: { en: 'Electrolytic capacitor', de: 'Elektrolytkondensator (Elko)' },
    dip8: { en: 'Dual op-amp (DIP-8)', de: 'Doppel-OpAmp (DIP-8)' },
    to92: { en: 'NPN transistor', de: 'NPN-Transistor' },
    diode: { en: 'Signal diode', de: 'Signaldiode' },
    led: { en: 'LED', de: 'LED' },
    pot: { en: 'Potentiometer', de: 'Potentiometer' },
    jack: { en: '3.5 mm jack', de: '3,5-mm-Buchse' },
    header: { en: 'Eurorack power header', de: 'Eurorack-Stromstecker' },
  };

  // role of each reference, one line
  const ROLES = {
    J3: { en: 'Brings ±12 V from the case.', de: 'Holt ±12 V aus dem Gehäuse.' },
    C5: { en: 'Smooths the +12 V rail.', de: 'Glättet die +12-V-Leitung.' },
    C6: { en: 'Smooths the −12 V rail.', de: 'Glättet die −12-V-Leitung.' },
    R6: { en: 'Limits the LED current. Bigger = dimmer.', de: 'Begrenzt den LED-Strom. Größer = dunkler.' },
    D4: { en: 'Power light.', de: 'Betriebsanzeige.' },
    J1: { en: 'Trigger input from a sequencer.', de: 'Trigger-Eingang vom Sequencer.' },
    C1: { en: 'Passes only the trigger edge. Bigger = longer, softer spike.', de: 'Lässt nur die Trigger-Flanke durch. Größer = längere, weichere Spitze.' },
    R1: { en: 'Drains C1 between hits. Spike length = R1 × C1.', de: 'Entlädt C1 zwischen den Schlägen. Spitzenlänge = R1 × C1.' },
    U1: { en: 'The op-amp that keeps the resonator ringing.', de: 'Der OpAmp, der den Resonator schwingen lässt.' },
    R5: { en: 'Feeds the spike into the resonator; part of the pitch.', de: 'Führt die Spitze in den Resonator; bestimmt die Tonhöhe mit.' },
    C2: { en: 'Resonator cap – sets the pitch. Bigger = deeper.', de: 'Resonator-Kondensator – bestimmt die Tonhöhe. Größer = tiefer.' },
    C3: { en: 'Resonator cap – sets the pitch. Bigger = deeper.', de: 'Resonator-Kondensator – bestimmt die Tonhöhe. Größer = tiefer.' },
    R3: { en: 'Tuning resistor (with the TUNE pot). Bigger = deeper.', de: 'Stimm-Widerstand (mit dem TUNE-Poti). Größer = tiefer.' },
    R2: { en: 'Feedback – sets the decay. Bigger = longer boom.', de: 'Rückkopplung – bestimmt den Ausklang. Größer = längeres Wummern.' },
    D1: { en: 'Lets the trigger charge C4 – one way only.', de: 'Lässt den Trigger C4 laden – nur in eine Richtung.' },
    C4: { en: 'Stores the punch. Bigger = longer pitch sweep.', de: 'Speichert den Punch. Größer = längerer Pitch-Sweep.' },
    R4: { en: 'Empties C4. Sweep length = R4 × C4.', de: 'Entleert C4. Sweep-Länge = R4 × C4.' },
    R7: { en: 'Base resistor of Q1. Smaller = more drive.', de: 'Basiswiderstand von Q1. Kleiner = mehr Drive.' },
    Q1: { en: 'Amplifies the kick for the drive stage.', de: 'Verstärkt die Kick für die Drive-Stufe.' },
    D2: { en: 'Clips the positive peaks softly.', de: 'Kappt die positiven Spitzen sanft.' },
    D3: { en: 'Clips the negative peaks softly.', de: 'Kappt die negativen Spitzen sanft.' },
    RV1: { en: 'TUNE – the pitch.', de: 'TUNE – die Tonhöhe.' },
    RV2: { en: 'DECAY – how long it rings.', de: 'DECAY – wie lang es klingt.' },
    RV3: { en: 'PUNCH – depth of the pitch sweep.', de: 'PUNCH – Tiefe des Pitch-Sweeps.' },
    RV4: { en: 'DRIVE – how hard it is pushed.', de: 'DRIVE – wie stark es angefahren wird.' },
    J2: { en: 'Output to the mixer.', de: 'Ausgang zum Mixer.' },
  };

  const api = { STEPS, KINDS, ROLES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.D1Y = Object.assign(root.D1Y || {}, { lessons: api });
})(typeof window !== 'undefined' ? window : globalThis);
