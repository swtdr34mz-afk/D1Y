// D1Y – UNDERGROUND sanity check: what is crazy-but-fine, what makes no sense, what will smoke.
// Pure logic, runs in Node (tests) and in the browser.
(function (root) {
  'use strict';
  const C = (root.D1Y && root.D1Y.circuit) || require('./circuit.js');
  const L = (en, de) => ({ en, de });

  const VOLT = { min: 5, max: 18, def: 12 };
  // how many hits a part survives in a dangerous state before it gives up
  const STRESS = { elecFlip: 2, chipFlip: 3, overvolt: 3, ledRes: 2 };

  function ug(board) { return board.ug || {}; }
  function def(k, ref) { const p = k.BY_REF[ref]; return p && p.value != null ? C.parseValue(p.value) : NaN; }

  // list of { level: 'odd' | 'danger', ref?, key, text, burn? } – burn: part dies after STRESS hits
  function sanity(k, board) {
    const out = [], u = ug(board), st = board.parts;
    const add = (level, key, text, extra) => out.push(Object.assign({ level, key, text }, extra || {}));
    for (const p of k.PARTS) {
      const ps = st[p.ref]; if (!ps) continue;
      if ((u.burnt || {})[p.ref]) { add('danger', 'burnt:' + p.ref, L(`${p.ref} is burnt. It does nothing until you replace it.`, `${p.ref} ist durchgebrannt. Er tut nichts mehr, bis du ihn ersetzt.`), { ref: p.ref, burnt: true }); continue; }
      if (!ps.placed) { add('odd', 'missing:' + p.ref, L(`${p.ref} is pulled out – that part of the circuit is simply gone.`, `${p.ref} ist ausgelötet – dieser Teil der Schaltung fehlt einfach.`), { ref: p.ref }); continue; }
      if (ps.flipped && p.pol) {
        if (p.kind === 'elec') add('danger', 'flip:' + p.ref, L(`${p.ref} is in backwards. Reversed electrolytics bulge, hiss and pop – it will not survive long.`, `${p.ref} steckt falsch herum. Verpolte Elkos blähen sich auf, zischen und platzen – lange hält er das nicht aus.`), { ref: p.ref, burn: STRESS.elecFlip });
        else if (p.kind.startsWith('dip')) add('danger', 'flip:' + p.ref, L(`${p.ref} is in backwards: power on the wrong pins. The chip gets hot fast and dies.`, `${p.ref} steckt verkehrt herum: Strom auf den falschen Beinen. Der Chip wird schnell heiß und stirbt.`), { ref: p.ref, burn: STRESS.chipFlip });
        else if (p.kind === 'led') add('odd', 'flip:' + p.ref, L(`${p.ref} is reversed – it just stays dark. No harm done.`, `${p.ref} ist verpolt – sie bleibt einfach dunkel. Kein Schaden.`), { ref: p.ref });
        else if (p.kind === 'diode') add('odd', 'flip:' + p.ref, L(`${p.ref} is reversed – it blocks where it should let current through.`, `${p.ref} ist verpolt – sie sperrt, wo sie durchlassen sollte.`), { ref: p.ref });
        else if (p.kind === 'header') add('danger', 'flip:' + p.ref, L('The power cable is in backwards. On a real board: dead chips in a second. Here the board just stays off.', 'Das Stromkabel steckt falsch herum. Auf einer echten Platine: tote Chips in einer Sekunde. Hier bleibt die Platine einfach aus.'), { ref: p.ref });
        else add('odd', 'flip:' + p.ref, L(`${p.ref} is in the wrong way round.`, `${p.ref} steckt falsch herum.`), { ref: p.ref });
      }
      const v = C.parseValue(ps.value), d0 = def(k, p.ref);
      if (isFinite(v) && isFinite(d0) && d0 > 0 && (p.kind === 'res' || p.kind === 'film' || p.kind === 'cer' || p.kind === 'elec')) {
        const r = v / d0;
        if (p.kind === 'res' && p.ref === 'R6' && v < 220) add('danger', 'led:' + p.ref, L(`R6 = ${ps.value} lets far too much current into the LED. It will flash bright – once.`, `R6 = ${ps.value} lässt viel zu viel Strom in die LED. Sie blitzt hell auf – ein einziges Mal.`), { ref: 'D4', burn: STRESS.ledRes });
        else if (p.kind === 'res' && v < 10) add('odd', 'short:' + p.ref, L(`${p.ref} = ${ps.value} is almost a piece of wire. The stage around it can’t do its job any more.`, `${p.ref} = ${ps.value} ist fast ein Stück Draht. Die Stufe drumherum kann ihre Arbeit nicht mehr machen.`), { ref: p.ref });
        else if (r > 200) add('odd', 'huge:' + p.ref, L(`${p.ref} is ${Math.round(r)}× its normal value – for the circuit it’s nearly not there.`, `${p.ref} hat das ${Math.round(r)}-fache seines Normalwerts – für die Schaltung ist er fast nicht mehr da.`), { ref: p.ref });
        else if (r < 0.005) add('odd', 'tiny:' + p.ref, L(`${p.ref} is a tiny fraction of its normal value – expect very fast, thin or no sound.`, `${p.ref} ist nur noch ein Bruchteil seines Normalwerts – rechne mit sehr schnellem, dünnem oder gar keinem Klang.`), { ref: p.ref });
        if (p.kind === 'elec' && v > 0.1) add('odd', 'farad:' + p.ref, L(`${p.ref} = ${ps.value}: that is a can the size of a beer bottle. It takes ages to charge.`, `${p.ref} = ${ps.value}: das ist eine Dose so groß wie eine Bierflasche. Die braucht ewig zum Laden.`), { ref: p.ref });
      }
    }
    const volt = u.volt == null ? VOLT.def : u.volt;
    if (volt >= 17) add('danger', 'volt', L(`${volt} V is above what the chips are rated for. They run hot and will burn out.`, `${volt} V liegt über dem, was die Chips aushalten. Sie werden heiß und brennen durch.`), { burn: STRESS.overvolt, volt: true });
    else if (volt > 15) add('odd', 'volt', L(`${volt} V: more headroom, but the 16 V electrolytics are already sweating.`, `${volt} V: mehr Headroom, aber die 16-V-Elkos schwitzen schon.`));
    else if (volt < 6.5) add('odd', 'volt', L(`${volt} V: the chips barely wake up. Sputtering and dropouts – that’s the sound of a dying battery.`, `${volt} V: die Chips wachen kaum auf. Stottern und Aussetzer – so klingt eine sterbende Batterie.`));
    for (const [ref, h] of Object.entries(u.heat || {})) {
      const p = k.BY_REF[ref]; if (!p) continue;
      if (h > 0.75 && p.kind === 'elec') add('danger', 'heat:' + ref, L(`${ref} is getting cooked. Electrolytics dry out in the heat and lose their value for good.`, `${ref} wird gegart. Elkos trocknen in der Hitze aus und verlieren ihren Wert für immer.`), { ref, dry: true });
      else if (h > 0.75 && p.kind.startsWith('dip')) add('odd', 'heat:' + ref, L(`${ref} is very hot – it starts to glitch. Fine for a moment.`, `${ref} ist sehr heiß – er fängt an zu glitchen. Kurz geht das.`), { ref });
    }
    for (const b of (board.bends || [])) {
      const info = C.bendEffect(k.id, b[0], b[1], b[2]);
      if (info.sense !== 'ok') add(info.sense, 'bend:' + info.key + ':' + info.type, info.why, { bend: true });
    }
    return out;
  }

  // a random crazy setup that won't burn anything
  function surprise(k, board, r) {
    r = r || Math.random;
    const b = JSON.parse(JSON.stringify(board));
    const roles = C.bendRoles(k.id);
    const sig = roles.map((x, i) => x === 's' ? i : -1).filter(i => i >= 0);
    const types = ['wire', 'res', 'cap', 'diode', 'ldr'];
    b.bends = [];
    const n = 1 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const a = sig[Math.floor(r() * sig.length)], c = sig[Math.floor(r() * sig.length)];
      if (a !== c && !b.bends.some(p => (p[0] === a && p[1] === c) || (p[0] === c && p[1] === a))) b.bends.push([a, c, types[Math.floor(r() * types.length)]]);
    }
    b.ug = Object.assign({}, b.ug || {}, { volt: Math.round((7 + r() * 7) * 2) / 2, heat: {} });
    const heatable = k.PARTS.filter(p => p.kind === 'res' || p.kind === 'film' || p.kind === 'cer');
    for (let i = 0; i < 2; i++) { const p = heatable[Math.floor(r() * heatable.length)]; if (p) b.ug.heat[p.ref] = (r() < 0.5 ? -1 : 1) * (0.4 + r() * 0.3); }
    return b;
  }

  const api = { VOLT, STRESS, sanity, surprise };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.D1Y = Object.assign(root.D1Y || {}, { chaos: api });
})(typeof window !== 'undefined' ? window : globalThis);
