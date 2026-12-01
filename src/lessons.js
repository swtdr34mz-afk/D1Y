// D1Y – shared texts: part kinds, roles of the parts every board has, and the
// combined power + trigger lesson used by the later kits.
(function (root) {
  'use strict';
  const L = (en, de) => ({ en, de });

  const KINDS = {
    res: L('Resistor', 'Widerstand'),
    film: L('Film capacitor', 'Folienkondensator'),
    cer: L('Ceramic capacitor', 'Keramikkondensator'),
    elec: L('Electrolytic capacitor', 'Elektrolytkondensator (Elko)'),
    dip8: L('Chip (DIP-8)', 'Chip (DIP-8)'),
    dip14: L('Chip (DIP-14)', 'Chip (DIP-14)'),
    dip16: L('Chip (DIP-16)', 'Chip (DIP-16)'),
    to92: L('Transistor', 'Transistor'),
    diode: L('Signal diode', 'Signaldiode'),
    led: L('LED', 'LED'),
    pot: L('Potentiometer', 'Potentiometer'),
    jack: L('3.5 mm jack', '3,5-mm-Buchse'),
    header: L('Eurorack power header', 'Eurorack-Stromstecker'),
    toggle: L('Toggle switch', 'Kippschalter'),
  };

  const COMMON_ROLES = {
    J3: L('Brings ±12 V from the case.', 'Holt ±12 V aus dem Gehäuse.'),
    C5: L('Smooths the +12 V rail.', 'Glättet die +12-V-Leitung.'),
    C6: L('Smooths the −12 V rail.', 'Glättet die −12-V-Leitung.'),
    R6: L('Limits the LED current. Bigger = dimmer.', 'Begrenzt den LED-Strom. Größer = dunkler.'),
    D4: L('Power light.', 'Betriebsanzeige.'),
    J1: L('Trigger input from a sequencer.', 'Trigger-Eingang vom Sequencer.'),
    C1: L('Passes only the trigger edge. Bigger = longer, softer spike.', 'Lässt nur die Trigger-Flanke durch. Größer = längere, weichere Spitze.'),
    R1: L('Drains C1 between hits. Spike length = R1 × C1.', 'Entlädt C1 zwischen den Schlägen. Spitzenlänge = R1 × C1.'),
    J2: L('Output to the mixer.', 'Ausgang zum Mixer.'),
  };

  const POWER_TRIG = {
    title: L('Power and trigger', 'Strom und Trigger'),
    intro: L('You know this block from the KICK: J3 with the buffer caps C5/C6, the power LED with R6 – and the trigger input J1, where C1 and R1 turn a gate into a short spike.', 'Diesen Block kennst du von der KICK: J3 mit den Puffer-Kondensatoren C5/C6, die Betriebs-LED mit R6 – und der Trigger-Eingang J1, an dem C1 und R1 aus einem Gate eine kurze Spitze machen.'),
    done: L('LED on, and TRIG gives you the click at TP1. Same as every drum module – now comes the part that makes this one different.', 'LED an, und TRIG liefert das Klicken an TP1. Wie bei jedem Drum-Modul – jetzt kommt der Teil, der dieses hier besonders macht.'),
    tip: L('Same spots on every board: power bottom left, trigger on the left, output on the right.', 'Auf jeder Platine an derselben Stelle: Strom unten links, Trigger links, Ausgang rechts.'),
  };

  function role(kit, ref) { return (kit.ROLES && kit.ROLES[ref]) || COMMON_ROLES[ref] || null; }

  const api = { KINDS, COMMON_ROLES, POWER_TRIG, role };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.D1Y = Object.assign(root.D1Y || {}, { lessons: api });
})(typeof window !== 'undefined' ? window : globalThis);
