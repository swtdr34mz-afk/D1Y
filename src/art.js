// D1Y – photo-style drawing of the PCB and its parts (SVG strings).
// Light comes from a lamp at the top left; every part gets a little random
// tilt / tint (seeded by its reference) so no two look exactly the same.

(function (root) {
  'use strict';
  const C = (root.D1Y && root.D1Y.circuit) || (typeof require !== 'undefined' ? require('./circuit.js') : null);

  const W = 1200, H = 700;
  const BOARD = { x: 40, y: 40, w: 1120, h: 620, r: 26 };
  const S = 1.18; // part scale on the board
  let K = null; // the kit being drawn
  function useKit(b) { K = C.kit((b && b.kit) || 'kick'); return K; }

  // ---------- seeded random ----------
  function hash(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rnd(seed) { let s = hash(seed) || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

  // ---------- pads per kind (local coordinates, before rotation) ----------
  function dipPads(n) {
    const o = {}, x0 = -(n - 1) * 7.5;
    for (let i = 0; i < n; i++) { o[i + 1] = [x0 + i * 15, 23]; o[2 * n - i] = [x0 + i * 15, -23]; }
    return o;
  }
  const PADS = {
    res: { 1: [-36, 0], 2: [36, 0] },
    film: { 1: [-17, 0], 2: [17, 0] },
    cer: { 1: [-10, 0], 2: [10, 0] },
    elec: { 1: [-9, 0], 2: [9, 0] },
    dip8: dipPads(4), dip14: dipPads(7), dip16: dipPads(8),
    toggle: { 1: [0, -15], 2: [0, 0], 3: [0, 15] },
    to92: { E: [-13, 0], B: [0, 0], C: [13, 0] },
    diode: { A: [-30, 0], K: [30, 0] },
    led: { A: [-7, 0], K: [7, 0] },
    pot: { 1: [-17, 34], 2: [0, 34], 3: [17, 34] },
    jack: { T: [0, 24], S: [-14, -22], N: [14, -22] },
    header: { N: [-32, 9], G: [0, 9], P: [32, 9], N2: [-32, -9], G2: [0, -9], P2: [32, -9], a: [-16, 9], b: [16, 9], c: [-16, -9], d: [16, -9] },
  };
  // footprint (silkscreen) size per kind
  const FOOT = {
    res: [50, 17], film: [52, 24], cer: [30, 30], elec: [48, 48], dip8: [70, 38], dip14: [115, 38], dip16: [130, 38], to92: [34, 26], toggle: [40, 54],
    diode: [30, 12], led: [26, 26], pot: [62, 62], jack: [44, 52], header: [100, 48],
  };

  function rot(p, deg) {
    const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
  }
  function padPos(ref, pad) {
    if (ref.startsWith('TP')) { const t = K.TESTPOINTS.find(x => x.ref === ref); return [t.x, t.y]; }
    const p = K.BY_REF[ref]; const l = PADS[p.kind][pad];
    const r = rot([l[0] * S, l[1] * S], p.rot); return [p.x + r[0], p.y + r[1]];
  }

  // ---------- defs ----------
  function defs() {
    return `
    <radialGradient id="gGold" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#fff1b8"/><stop offset=".35" stop-color="#e3b85a"/><stop offset=".8" stop-color="#a8792a"/><stop offset="1" stop-color="#7a5418"/></radialGradient>
    <radialGradient id="gHeat"><stop offset="0" stop-color="#ffb347" stop-opacity=".9"/><stop offset=".5" stop-color="#ff5a1f" stop-opacity=".35"/><stop offset="1" stop-color="#ff2a00" stop-opacity="0"/></radialGradient>
    <radialGradient id="gFrost"><stop offset="0" stop-color="#e8f6ff" stop-opacity=".85"/><stop offset=".55" stop-color="#8fd0ff" stop-opacity=".35"/><stop offset="1" stop-color="#5ab4ff" stop-opacity="0"/></radialGradient>
    <radialGradient id="gScorch"><stop offset="0" stop-color="#050404" stop-opacity=".95"/><stop offset=".55" stop-color="#1c1611" stop-opacity=".75"/><stop offset="1" stop-color="#3a2a1a" stop-opacity="0"/></radialGradient>
    <radialGradient id="gSolder" cx="32%" cy="28%" r="75%"><stop offset="0" stop-color="#ffffff"/><stop offset=".18" stop-color="#e9ecef"/><stop offset=".55" stop-color="#9aa1a8"/><stop offset=".85" stop-color="#5d646b"/><stop offset="1" stop-color="#3a3f44"/></radialGradient>
    <linearGradient id="gLead" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2f4f6"/><stop offset=".5" stop-color="#a7adb3"/><stop offset="1" stop-color="#5b6167"/></linearGradient>
    <linearGradient id="gResBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7e2" stop-opacity=".75"/><stop offset=".28" stop-color="#ffffff" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>
    <linearGradient id="gCyl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".3" stop-color="#fff" stop-opacity=".05"/><stop offset=".75" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>
    <linearGradient id="gBox" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
    <radialGradient id="gDisc" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#f3b27a"/><stop offset=".5" stop-color="#c2652b"/><stop offset="1" stop-color="#7c3612"/></radialGradient>
    <radialGradient id="gCanTop" cx="38%" cy="32%" r="78%"><stop offset="0" stop-color="#ffffff"/><stop offset=".25" stop-color="#d9dde1"/><stop offset=".7" stop-color="#8b9299"/><stop offset="1" stop-color="#4c5258"/></radialGradient>
    <radialGradient id="gChipSheen" cx="25%" cy="15%" r="90%"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity=".02"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></radialGradient>
    <radialGradient id="gKnurl" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#f7f8f9"/><stop offset=".4" stop-color="#b6bcc2"/><stop offset=".85" stop-color="#626a72"/><stop offset="1" stop-color="#3b4046"/></radialGradient>
    <radialGradient id="gNut" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#cfd4d9"/><stop offset=".75" stop-color="#7d858d"/><stop offset="1" stop-color="#4a5056"/></radialGradient>
    <radialGradient id="gLedOff" cx="38%" cy="32%" r="70%"><stop offset="0" stop-color="#ffb4a8"/><stop offset=".45" stop-color="#a3241a"/><stop offset="1" stop-color="#4d0b07"/></radialGradient>
    <radialGradient id="gLedOn" cx="45%" cy="45%" r="65%"><stop offset="0" stop-color="#fff4ea"/><stop offset=".3" stop-color="#ff6a4d"/><stop offset=".75" stop-color="#d91f12"/><stop offset="1" stop-color="#7a0d06"/></radialGradient>
    <radialGradient id="gLedGlow"><stop offset="0" stop-color="#ff4a2e" stop-opacity=".75"/><stop offset=".4" stop-color="#ff3a20" stop-opacity=".25"/><stop offset="1" stop-color="#ff3a20" stop-opacity="0"/></radialGradient>
    <radialGradient id="gLamp" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(250 120) scale(620 420)"><stop offset="0" stop-color="#fff6e6" stop-opacity=".22"/><stop offset=".35" stop-color="#fff2dc" stop-opacity=".09"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <linearGradient id="gVignette" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".6" stop-color="#000" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient>
    <filter id="fMask" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .09 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
    <filter id="fSpec" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".006 .012" numOctaves="3" seed="11" result="t"/><feColorMatrix in="t" type="matrix" values="0 0 0 0 1  0 0 0 0 .97  0 0 0 0 .92  0 0 0 2.6 -1.25" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>
    <filter id="fSmudge" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>
    <filter id="fSoft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2"/></filter>
    <filter id="fShadow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3"/></filter>
    <filter id="fGlow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="6"/></filter>
    <clipPath id="cBoard"><rect x="${BOARD.x}" y="${BOARD.y}" width="${BOARD.w}" height="${BOARD.h}" rx="${BOARD.r}"/></clipPath>`;
  }

  // ---------- board ----------
  function board() {
    const b = BOARD;
    let s = '';
    // shadow on the mat
    s += `<rect x="${b.x + 10}" y="${b.y + 16}" width="${b.w}" height="${b.h}" rx="${b.r}" fill="#000" opacity=".55" filter="url(#fShadow)"/>`;
    // FR4 edge (seen slightly from above) and the black solder mask
    s += `<rect x="${b.x}" y="${b.y + 3}" width="${b.w}" height="${b.h}" rx="${b.r}" fill="#6b6440"/>`;
    s += `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${b.r}" fill="#121417"/>`;
    s += `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${b.r}" fill="#fff" filter="url(#fMask)"/>`;
    s += `<rect x="${b.x + .5}" y="${b.y + .5}" width="${b.w - 1}" height="${b.h - 1}" rx="${b.r}" fill="none" stroke="#2c3036" stroke-width="1.2"/>`;
    // mounting holes
    for (const [x, y] of [[b.x + 30, b.y + 30], [b.x + b.w - 30, b.y + 30], [b.x + 30, b.y + b.h - 30], [b.x + b.w - 30, b.y + b.h - 30]]) {
      s += `<circle cx="${x}" cy="${y}" r="15" fill="url(#gGold)"/><circle cx="${x}" cy="${y}" r="8.5" fill="#07080a"/><circle cx="${x}" cy="${y}" r="8.5" fill="none" stroke="#000" stroke-opacity=".6" stroke-width="2"/>`;
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; s += `<circle cx="${(x + Math.cos(a) * 11.5).toFixed(1)}" cy="${(y + Math.sin(a) * 11.5).toFixed(1)}" r="1.1" fill="#3a2a0c"/>`; }
    }
    return s;
  }

  function traces() {
    let s = '<g clip-path="url(#cBoard)">';
    const draw = (pts, w, power) => {
      let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
      for (let i = 1; i < pts.length; i++) {
        const [x1, y1] = pts[i - 1], [x2, y2] = pts[i];
        const dx = x2 - x1, dy = y2 - y1, ax = Math.abs(dx), ay = Math.abs(dy);
        if (ax > ay) d += ` L${(x2 - Math.sign(dx) * ay).toFixed(1)} ${y1.toFixed(1)}`;
        else d += ` L${x1.toFixed(1)} ${(y2 - Math.sign(dy) * ax).toFixed(1)}`;
        d += ` L${x2.toFixed(1)} ${y2.toFixed(1)}`;
      }
      return `<path d="${d}" fill="none" stroke="#1c2024" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path d="${d}" fill="none" stroke="#2d3339" stroke-width="${w * 0.42}" stroke-linecap="round" stroke-linejoin="round" transform="translate(-.6 -.8)" opacity="${power ? .8 : .65}"/>`;
    };
    for (const n of K.NETS) {
      const pts = n.pads.map(p => { const [ref, pad] = p.includes('.') ? p.split('.') : [p, null]; return padPos(ref, pad); });
      s += draw(pts, n.power ? 9 : 5, n.power);
    }
    // a few stitching vias (ground plane)
    const r = rnd('vias');
    for (let i = 0; i < 26; i++) {
      const x = BOARD.x + 70 + r() * (BOARD.w - 140), y = BOARD.y + 60 + r() * (BOARD.h - 120);
      if (nearPart(x, y, 34)) continue;
      s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.2" fill="url(#gGold)" opacity=".85"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.8" fill="#050607"/>`;
    }
    return s + '</g>';
  }

  function nearPart(x, y, m) {
    for (const p of K.PARTS) {
      const f = FOOT[p.kind].map(v => v * S); const vertical = Math.abs(p.rot % 180) === 90;
      const w = (vertical ? f[1] : f[0]) / 2 + (p.kind === 'res' || p.kind === 'diode' ? 40 : 10) + m;
      const h = (vertical ? f[0] : f[1]) / 2 + m;
      if (Math.abs(x - p.x) < w && Math.abs(y - p.y) < h) return true;
    }
    for (const t of K.TESTPOINTS) if (Math.hypot(x - t.x, y - t.y) < 30 + m) return true;
    if (y > 600 && x > 860) return true; // maker tag
    if (y < 110 && x > 680 && x < 1120) return true; // title
    return false;
  }

  // dust specks, a lint fibre and two faint finger smudges — only on free board areas
  function grime() {
    let s = '<g clip-path="url(#cBoard)">';
    const r = rnd('dust-d1y');
    let placed = 0;
    for (let i = 0; i < 400 && placed < 70; i++) {
      const x = BOARD.x + 20 + r() * (BOARD.w - 40), y = BOARD.y + 20 + r() * (BOARD.h - 40);
      if (nearPart(x, y, 6)) continue;
      placed++;
      const rr = 0.5 + r() * r() * 1.8, o = 0.18 + r() * 0.35;
      s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rr.toFixed(2)}" fill="#d8d2c4" opacity="${o.toFixed(2)}"/>`;
    }
    // lint fibre in a free spot
    s += `<path d="M362 466 q10 -6 18 -2 t16 3 q5 2 9 -3" fill="none" stroke="#cfc8b8" stroke-width=".7" opacity=".35"/>`;
    s += `<path d="M1040 470 q-6 8 -2 14 t-4 11" fill="none" stroke="#d6cfbf" stroke-width=".6" opacity=".3"/>`;
    // grease: faint finger-print smudges (low contrast, below the parts)
    s += `<ellipse cx="380" cy="640" rx="26" ry="16" fill="#9aa3ad" opacity=".05" filter="url(#fSmudge)"/>`;
    s += `<g opacity=".05" transform="translate(1060 545) rotate(-24)">` +
      [0, 1, 2, 3, 4, 5].map(i => `<ellipse cx="0" cy="0" rx="${16 - i * 2.4}" ry="${11 - i * 1.6}" fill="none" stroke="#c9d1d9" stroke-width=".9"/>`).join('') + '</g>';
    return s + '</g>';
  }

  function silkText(x, y, t, size, anchor, extra) {
    return `<text x="${x}" y="${y}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-weight="600" font-size="${size}" fill="#ece6d6" fill-opacity=".9" text-anchor="${anchor || 'middle'}" letter-spacing=".5" ${extra || ''}>${t}</text>`;
  }

  function silkscreen() {
    let s = '';
    s += silkText(BOARD.x + 650, BOARD.y + 50, 'D1Y · ' + K.name, 26, 'start', 'letter-spacing="4"');
    s += silkText(BOARD.x + 650, BOARD.y + 74, K.sub + ' · REV 1', 13, 'start', 'letter-spacing="2" fill-opacity=".7"');
    s += silkText(BOARD.x + BOARD.w - 60, BOARD.y + BOARD.h - 24, 'SWTDR34MZ', 16, 'end', 'letter-spacing="3" fill-opacity=".8"');
    s += silkText(BOARD.x + BOARD.w - 60, BOARD.y + BOARD.h - 46, 'SWTD AUDIO · DIY', 11, 'end', 'letter-spacing="2" fill-opacity=".55"');
    // signal-flow arrows
    s += `<path d="M150 255 h40 m-6 -5 l6 5 -6 5" fill="none" stroke="#ece6d6" stroke-opacity=".35" stroke-width="1.6"/>`;
    // power warning near the header
    return s;
  }

  function testpoints(active) {
    let s = '';
    for (const t of K.TESTPOINTS) {
      const on = active === t.node;
      s += `<g class="tp" data-tp="${t.node}" style="cursor:pointer">` +
        `<circle cx="${t.x}" cy="${t.y}" r="22" fill="transparent"/>` +
        `<circle cx="${t.x}" cy="${t.y}" r="10" fill="url(#gGold)"/><circle cx="${t.x}" cy="${t.y}" r="4" fill="#0a0b0c"/>` +
        `<circle cx="${t.x}" cy="${t.y}" r="13.5" fill="none" stroke="#ece6d6" stroke-opacity=".75" stroke-width="1.4"/>` +
        silkText(t.x, t.y - 20, t.label, 13) +
        (on ? `<circle cx="${t.x}" cy="${t.y}" r="18" fill="none" stroke="var(--amber)" stroke-width="2.5" class="pulse"/>` : '') +
        '</g>';
    }
    return s;
  }

  // ---------- footprint (empty) ----------
  function footprint(p, state, opts) {
    const f = FOOT[p.kind];
    const padsL = PADS[p.kind];
    let s = `<g transform="translate(${p.x} ${p.y}) rotate(${p.rot}) scale(${S})">`;
    const silk = 'fill="none" stroke="#ece6d6" stroke-opacity=".8" stroke-width="1.5"';
    if (p.kind === 'res' || p.kind === 'diode') {
      s += `<rect x="${-f[0] / 2}" y="${-f[1] / 2}" width="${f[0]}" height="${f[1]}" rx="2" ${silk}/>`;
      s += `<line x1="${-f[0] / 2}" y1="0" x2="-30" y2="0" ${silk}/><line x1="${f[0] / 2}" y1="0" x2="30" y2="0" ${silk}/>`;
      if (p.kind === 'diode') s += `<line x1="${f[0] / 2 - 5}" y1="${-f[1] / 2}" x2="${f[0] / 2 - 5}" y2="${f[1] / 2}" ${silk} stroke-width="3"/>`;
    } else if (p.kind === 'cer' || p.kind === 'led' || p.kind === 'elec') {
      s += `<circle r="${f[0] / 2}" ${silk}/>`;
      if (p.kind === 'elec') s += `<path d="M${f[0] / 2} 0 A${f[0] / 2} ${f[0] / 2} 0 0 1 ${-f[0] / 2 * 0} ${f[0] / 2}" fill="none"/><path d="M0 ${-f[0] / 2} A${f[0] / 2} ${f[0] / 2} 0 0 1 0 ${f[0] / 2} Z" fill="#ece6d6" fill-opacity=".22"/>` + silkText(-15, -10, '+', 13);
      if (p.kind === 'led') s += `<line x1="${f[0] / 2 - 4}" y1="-9" x2="${f[0] / 2 - 4}" y2="9" ${silk}/>`;
    } else if (p.kind === 'dip8' || p.kind === 'dip14' || p.kind === 'dip16') {
      s += `<rect x="${-f[0] / 2}" y="${-f[1] / 2}" width="${f[0]}" height="${f[1]}" ${silk}/><path d="M${-f[0] / 2} -7 a7 7 0 0 1 0 14" ${silk}/>`;
      s += `<circle cx="${padsL[1][0]}" cy="36" r="2.5" fill="#ece6d6" fill-opacity=".8"/>`;
    } else if (p.kind === 'toggle') {
      s += `<rect x="${-f[0] / 2}" y="${-f[1] / 2}" width="${f[0]}" height="${f[1]}" rx="3" ${silk}/><circle r="13" ${silk}/>`;
    } else if (p.kind === 'to92') {
      s += `<path d="M-17 4 A17 17 0 1 1 17 4 Z" ${silk}/>`;
    } else if (p.kind === 'pot') {
      s += `<rect x="${-f[0] / 2}" y="${-f[1] / 2}" width="${f[0]}" height="${f[1] - 8}" rx="3" ${silk}/><circle r="16" ${silk} stroke-dasharray="3 3"/>`;
    } else if (p.kind === 'jack') {
      s += `<rect x="${-f[0] / 2}" y="${-f[1] / 2}" width="${f[0]}" height="${f[1]}" rx="2" ${silk}/><circle r="13" ${silk}/>`;
    } else if (p.kind === 'header') {
      s += `<rect x="${-f[0] / 2}" y="${-f[1] / 2}" width="${f[0]}" height="${f[1]}" ${silk}/><rect x="-10" y="${f[1] / 2 - 2}" width="20" height="6" fill="#ece6d6" fill-opacity=".8"/>`;
      s += `<rect x="${-f[0] / 2 + 2}" y="${-f[1] / 2 + 2}" width="12" height="${f[1] - 4}" fill="#c8402c" fill-opacity=".55"/>`;
    } else {
      s += `<rect x="${-f[0] / 2}" y="${-f[1] / 2}" width="${f[0]}" height="${f[1]}" ${silk}/>`;
    }
    // pads
    for (const k in padsL) {
      const [x, y] = padsL[k];
      const sq = ((p.kind === 'dip8' || p.kind === 'dip14' || p.kind === 'dip16') && k === '1') || (p.kind === 'elec' && k === '1') || (p.kind === 'header' && k === 'N');
      const r = p.kind === 'header' || p.kind.startsWith('dip') || p.kind === 'to92' || p.kind === 'toggle' ? 5.4 : 6.2;
      s += sq ? `<rect x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2}" fill="url(#gGold)"/>` : `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#gGold)"/>`;
      s += `<circle cx="${x}" cy="${y}" r="${r * 0.42}" fill="#060708"/>`;
    }
    s += '</g>';
    // labels (not rotated, always readable)
    const lab = refLabelPos(p);
    s += silkText(lab[0], lab[1], p.ref, 15);
    if (p.kind === 'pot') s += silkText(p.x, p.y - 50, p.label, 18, 'middle', 'letter-spacing="2"');
    if (p.kind === 'jack') s += silkText(p.x, p.y - 42, p.label, 15, 'middle', 'letter-spacing="2"');
    if (p.kind === 'toggle') s += silkText(p.x, p.y - 42, p.label, 15, 'middle', 'letter-spacing="1"');
    return s;
  }

  function refLabelPos(p) {
    const f = FOOT[p.kind].map(v => v * S); const vertical = Math.abs(p.rot % 180) === 90;
    if (p.kind === 'pot') return [p.x - 50, p.y + 62];
    if (p.kind === 'jack') return [p.x, p.y + 52];
    if (p.kind === 'header') return [p.x, p.y - 36];
    if (p.kind.startsWith('dip')) return [p.x, p.y - 42];
    if (p.kind === 'toggle') return [p.x, p.y + 50];
    if (vertical) return [p.x + (p.kind === 'diode' ? 0 : 26), p.kind === 'diode' ? p.y - 50 : p.y + 5];
    return [p.x, p.y - (f[1] / 2) - 8];
  }

  // ---------- placed parts ----------
  const BAND = ['#151515', '#6b3a1e', '#c4261d', '#e8701e', '#f2c81d', '#2f8f3a', '#2457b8', '#7d3fa6', '#8a8a8a', '#f2f2f2'];
  function bands(value) {
    let v = C.parseValue(value);
    let exp = 0;
    while (v >= 100) { v /= 10; exp++; }
    while (v < 10 && exp > -2) { v *= 10; exp--; }
    const d = Math.round(v);
    return [BAND[Math.floor(d / 10)], BAND[d % 10], exp >= 0 ? BAND[exp] : '#c9a24a', '#c9a24a'];
  }

  function solder(x, y, r) {
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#gSolder)"/><circle cx="${x - r * .32}" cy="${y - r * .36}" r="${r * .26}" fill="#fff" opacity=".85"/>`;
  }

  function part(p, st, extra, opts) {
    extra = extra || {};
    const r = rnd(p.ref + (st.value || ''));
    const jitter = (r() - 0.5) * (p.kind === 'pot' || p.kind === 'jack' || p.kind === 'header' || p.kind === 'toggle' ? 0.6 : p.kind.startsWith('dip') ? 1.4 : 3.2);
    const flip = st.flipped ? 180 : 0;
    const padsL = PADS[p.kind];
    let s = `<g class="pb"><g transform="translate(${p.x} ${p.y}) rotate(${p.rot}) scale(${opts && opts.icon ? 1 : S})">`;
    // solder joints on all pads
    for (const k in padsL) { const [x, y] = padsL[k]; s += solder(x, y, p.kind === 'header' || p.kind.startsWith('dip') || p.kind === 'toggle' ? 5.2 : 6); }
    s += `<g transform="rotate(${(jitter + flip).toFixed(2)})">`;
    s += drawBody(p, st, r, extra);
    s += '</g></g></g>';
    return s;
  }

  function shadow(w, h, rx, dx, dy) {
    return `<rect x="${-w / 2 + (dx || 4)}" y="${-h / 2 + (dy || 5)}" width="${w}" height="${h}" rx="${rx || 3}" fill="#000" opacity=".55" filter="url(#fSoft)"/>`;
  }

  function drawBody(p, st, r, extra) {
    let s = '';
    const tint = (base, amt) => base; // hook for future variation
    switch (p.kind) {
      case 'res': {
        const b = bands(st.value);
        const hue = 36 + r() * 6, light = 70 + r() * 6;
        s += `<path d="M-36 0 H-21 M21 0 H36" stroke="url(#gLead)" stroke-width="3.2" stroke-linecap="round"/>`;
        s += shadow(44, 15, 7);
        s += `<path d="M-22 -6 q0 -2.5 3 -2.5 h5 q2 1.6 4 1.6 h20 q2 0 4 -1.6 h5 q3 0 3 2.5 v12 q0 2.5 -3 2.5 h-5 q-2 -1.6 -4 -1.6 h-20 q-2 0 -4 1.6 h-5 q-3 0 -3 -2.5 z" fill="hsl(${hue} 42% ${light}%)"/>`;
        const xs = [-15, -8, -1, 13];
        b.forEach((c, i) => { s += `<rect x="${xs[i] - 1.9}" y="${i === 0 || i === 3 ? -8.5 : -7}" width="3.8" height="${i === 0 || i === 3 ? 17 : 14}" fill="${c}"/>`; });
        s += `<path d="M-22 -6 q0 -2.5 3 -2.5 h5 q2 1.6 4 1.6 h20 q2 0 4 -1.6 h5 q3 0 3 2.5 v12 q0 2.5 -3 2.5 h-5 q-2 -1.6 -4 -1.6 h-20 q-2 0 -4 1.6 h-5 q-3 0 -3 -2.5 z" fill="url(#gResBody)"/>`;
        s += `<path d="M-18 -6 h36" stroke="#fff" stroke-opacity=".5" stroke-width="1.1" stroke-linecap="round"/>`;
        break;
      }
      case 'film': {
        const col = ['#c8322a', '#b92b25', '#cf3a2c'][Math.floor(r() * 3)];
        s += shadow(48, 22, 2, 5, 6);
        s += `<rect x="-24" y="-11" width="48" height="22" rx="2.5" fill="${col}"/>`;
        s += `<rect x="-24" y="-11" width="48" height="22" rx="2.5" fill="url(#gBox)"/>`;
        s += `<rect x="-22.5" y="-9.6" width="45" height="2" rx="1" fill="#fff" opacity=".28"/>`;
        s += `<text x="0" y="4.2" font-family="Arial, sans-serif" font-weight="700" font-size="9.5" fill="#f3e9dc" text-anchor="middle" opacity=".92">${st.value} 63V</text>`;
        break;
      }
      case 'cer': {
        s += `<circle cx="3.5" cy="4.5" r="14" fill="#000" opacity=".5" filter="url(#fSoft)"/>`;
        s += `<ellipse cx="0" cy="0" rx="14" ry="13" fill="url(#gDisc)"/>`;
        s += `<ellipse cx="-4" cy="-5" rx="6" ry="3.2" fill="#fff" opacity=".28" transform="rotate(-25)"/>`;
        s += `<text x="0" y="3.5" font-family="Arial, sans-serif" font-weight="700" font-size="9" fill="#3b1606" text-anchor="middle" opacity=".85">${capCode(st.value)}</text>`;
        break;
      }
      case 'elec': {
        const rr = st.value === '47u' ? 21 : st.value === '1u' ? 15 : 18;
        const sleeve = r() > .5 ? '#1d2a4a' : '#202d50';
        s += `<circle cx="5" cy="6" r="${rr}" fill="#000" opacity=".55" filter="url(#fSoft)"/>`;
        s += `<circle r="${rr}" fill="${sleeve}"/>`;
        // minus stripe on the sleeve (pad 2 side)
        s += `<path d="M${rr * .5} ${-rr * .866} A${rr} ${rr} 0 0 1 ${rr * .5} ${rr * .866} L${rr * .38} ${rr * .66} A${rr * .76} ${rr * .76} 0 0 0 ${rr * .38} ${-rr * .66} Z" fill="#b9c2d4" opacity=".75"/>`;
        s += `<circle r="${rr * .64}" fill="url(#gCanTop)"/><circle r="${rr * .64}" fill="none" stroke="#11182b" stroke-width="1.4"/>`;
        // vent cross
        s += `<path d="M${-rr * .38} 0 H${rr * .38} M0 ${-rr * .38} V${rr * .38}" stroke="#4d545b" stroke-width="1.6"/>`;
        s += `<text x="${rr * .66}" y="4" font-family="Arial" font-weight="900" font-size="10" fill="#1a2238" text-anchor="middle">−</text>`;
        break;
      }
      case 'dip8': case 'dip14': case 'dip16': {
        const n = p.kind === 'dip8' ? 4 : p.kind === 'dip14' ? 7 : 8;
        const w = n * 15 + 6, x0 = -(n - 1) * 7.5;
        for (let i = 0; i < n; i++) {
          const x = x0 + i * 15;
          s += `<rect x="${x - 3}" y="16" width="6" height="9" rx="1" fill="url(#gLead)"/><rect x="${x - 3}" y="-25" width="6" height="9" rx="1" fill="url(#gLead)"/>`;
        }
        s += shadow(w, 34, 3, 5, 6);
        s += `<rect x="${-w / 2}" y="-17" width="${w}" height="34" rx="2.5" fill="#17181a"/>`;
        s += `<rect x="${-w / 2}" y="-17" width="${w}" height="34" rx="2.5" fill="url(#gChipSheen)"/>`;
        s += `<path d="M${-w / 2} -6 a6 6 0 0 1 0 12" fill="#0a0a0b"/>`;
        s += `<circle cx="${-w / 2 + 9}" cy="9" r="2.4" fill="#0b0b0c"/>`;
        const name = { TL072: 'TL072CP', NE555: 'NE555P', '40106': 'CD40106BE', CD4015: 'CD4015BE', LM13700: 'LM13700N' }[st.value] || st.value;
        s += `<text x="4" y="-1" font-family="Arial, sans-serif" font-weight="700" font-size="10.5" fill="#c9c9c4" text-anchor="middle" opacity=".85">${name}</text>`;
        s += `<text x="4" y="11" font-family="Arial, sans-serif" font-size="7.5" fill="#b9b9b4" text-anchor="middle" opacity=".6">${['K1T 2648', 'MLY 2631', 'TX 2702', 'HG 2519'][Math.floor(r() * 4)]}</text>`;
        if (extra.hot) s += `<rect x="${-w / 2}" y="-17" width="${w}" height="34" rx="2.5" fill="#ff4a1a" opacity=".22" filter="url(#fSoft)"/>`;
        break;
      }
      case 'toggle': {
        // PCB toggle seen from above: body, washer, hex nut, threaded bushing, chrome lever with ball tip
        const up = extra.on ? -1 : 1;
        s += shadow(34, 40, 3, 5, 7);
        s += `<rect x="-17" y="-20" width="34" height="40" rx="3" fill="#1b2a44"/><rect x="-17" y="-20" width="34" height="40" rx="3" fill="url(#gBox)" opacity=".55"/>`;
        s += `<circle r="16.5" fill="#8e959c"/><circle r="16.5" fill="none" stroke="#3a3f44" stroke-width="1"/>`;
        s += `<polygon points="${hex(14.5)}" fill="url(#gNut)" transform="rotate(${(r() * 50).toFixed(1)})"/>`;
        s += `<circle r="9.5" fill="url(#gKnurl)"/>`;
        for (let i = 0; i < 4; i++) s += `<circle r="${5.5 + i * 1.1}" fill="none" stroke="#5d646b" stroke-width=".5" opacity=".7"/>`;
        // lever (tilted towards up/down), with shadow on the opposite side
        s += `<path d="M-3.4 0 L-2.6 ${up * 24} L2.6 ${up * 24} L3.4 0 Z" fill="#000" opacity=".45" filter="url(#fSoft)" transform="translate(5 ${up > 0 ? 9 : 4})"/>`;
        s += `<defs><linearGradient id="lev${p.ref}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6c737a"/><stop offset=".35" stop-color="#ffffff"/><stop offset=".6" stop-color="#c3c8cd"/><stop offset="1" stop-color="#555b61"/></linearGradient></defs>`;
        s += `<path d="M-3.6 0 L-2.6 ${up * 24} L2.6 ${up * 24} L3.6 0 Z" fill="url(#lev${p.ref})"/>`;
        s += `<circle cy="${up * 25}" r="5.6" fill="url(#gNut)"/><circle cx="-1.6" cy="${up * 25 - 1.8}" r="1.6" fill="#fff" opacity=".8"/>`;
        s += `<circle r="4" fill="url(#gNut)"/>`;
        break;
      }
      case 'to92': {
        s += `<path d="M-14 6 A15 15 0 1 1 14 6 Z" transform="translate(4 5)" fill="#000" opacity=".5" filter="url(#fSoft)"/>`;
        s += `<path d="M-14.5 5 A15.5 15.5 0 1 1 14.5 5 Z" fill="#18191b"/>`;
        s += `<path d="M-14.5 5 A15.5 15.5 0 1 1 14.5 5 Z" fill="url(#gChipSheen)"/>`;
        s += `<text x="0" y="-3" font-family="Arial, sans-serif" font-weight="700" font-size="7" fill="#cfcfca" text-anchor="middle" opacity=".8">${st.value || 'BC547'}</text>`;
        break;
      }
      case 'diode': {
        s += `<path d="M-30 0 H-11 M11 0 H30" stroke="url(#gLead)" stroke-width="2.6" stroke-linecap="round"/>`;
        s += shadow(22, 9, 4.5, 3, 4);
        s += `<rect x="-11" y="-4.6" width="22" height="9.2" rx="4.4" fill="#d9772a" opacity=".92"/>`;
        s += `<rect x="-6" y="-1.2" width="12" height="2.4" fill="#5b5f63" opacity=".8"/>`;
        s += `<rect x="5.5" y="-4.6" width="3.4" height="9.2" fill="#121212"/>`;
        s += `<rect x="-10" y="-3.6" width="20" height="2" rx="1" fill="#fff" opacity=".55"/>`;
        break;
      }
      case 'led': {
        if (extra.ledLevel > 0) s += `<circle r="${26 + extra.ledLevel * 18}" fill="url(#gLedGlow)" opacity="${0.4 + extra.ledLevel * .6}"/>`;
        s += `<circle cx="3" cy="4" r="11" fill="#000" opacity=".5" filter="url(#fSoft)"/>`;
        s += `<path d="M-11 0 A11 11 0 1 1 8 7.5 L8 -7.5 A11 11 0 0 1 -11 0" fill="#8d1b12"/>`;
        s += `<circle r="9" fill="url(#${extra.ledLevel > 0 ? 'gLedOn' : 'gLedOff'})"/>`;
        s += `<ellipse cx="-3" cy="-3.5" rx="3.5" ry="2.2" fill="#fff" opacity=".7" transform="rotate(-30)"/>`;
        break;
      }
      case 'pot': {
        const tint = 18 + Math.floor(r() * 6);
        s += shadow(58, 52, 4, 6, 8);
        s += `<rect x="-29" y="-27" width="58" height="52" rx="3" fill="rgb(${tint},${tint + 2},${tint + 5})"/>`;
        s += `<rect x="-29" y="-27" width="58" height="52" rx="3" fill="url(#gBox)" opacity=".6"/>`;
        // mounting tabs
        s += `<rect x="-33" y="-6" width="5" height="12" fill="url(#gLead)"/><rect x="28" y="-6" width="5" height="12" fill="url(#gLead)"/>`;
        // bushing + knurled shaft, slot shows the position
        s += `<circle r="18" fill="url(#gNut)"/><circle r="18" fill="none" stroke="#2f3439" stroke-width="1"/>`;
        s += `<circle r="12.5" fill="url(#gKnurl)"/>`;
        for (let i = 0; i < 18; i++) { const a = i * 20; s += `<line x1="0" y1="-12.5" x2="0" y2="-9.8" stroke="#3c4248" stroke-width="1" transform="rotate(${a})"/>`; }
        const ang = -135 + (extra.pos == null ? 0.5 : extra.pos) * 270;
        s += `<g transform="rotate(${ang.toFixed(1)})"><rect x="-1.6" y="-11" width="3.2" height="22" rx="1" fill="#2a2f34"/><rect x="-1.6" y="-11" width="3.2" height="5" rx="1" fill="#d34d2a"/></g>`;
        s += `<text x="0" y="21.5" font-family="Arial" font-size="6.5" font-weight="700" fill="#b8bec4" text-anchor="middle" opacity=".7">B${String(st.value || '100k').toUpperCase()}</text>`;
        break;
      }
      case 'jack': {
        s += shadow(40, 46, 3, 5, 7);
        s += `<rect x="-20" y="-23" width="40" height="46" rx="2.5" fill="#141517"/>`;
        s += `<rect x="-20" y="-23" width="40" height="46" rx="2.5" fill="url(#gChipSheen)"/>`;
        s += `<polygon points="${hex(15.5)}" fill="url(#gNut)" transform="rotate(${(r() * 30).toFixed(1)})"/>`;
        s += `<circle r="11" fill="#9aa1a8"/><circle r="9.2" fill="url(#gNut)"/><circle r="5.2" fill="#050506"/><circle r="5.2" fill="none" stroke="#000" stroke-width="1.5"/>`;
        break;
      }
      case 'header': {
        s += shadow(96, 44, 2, 6, 7);
        s += `<rect x="-48" y="-22" width="96" height="44" rx="2" fill="#151618"/>`;
        s += `<rect x="-48" y="-22" width="96" height="44" rx="2" fill="url(#gChipSheen)"/>`;
        s += `<rect x="-42" y="-16" width="84" height="32" fill="#0b0c0d"/>`;
        s += `<rect x="-9" y="16" width="18" height="6" fill="#0b0c0d"/>`;
        for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) {
          const x = -32 + i * 16, y = -9 + j * 18;
          s += `<rect x="${x - 2.6}" y="${y - 2.6}" width="5.2" height="5.2" fill="url(#gGold)"/>`;
        }
        s += `<text x="-38" y="31" font-family="Arial" font-size="8" font-weight="700" fill="#e05a45" opacity=".85">-12V</text>`;
        break;
      }
    }
    return s;
  }

  function hex(r) { const a = []; for (let i = 0; i < 6; i++) { const t = Math.PI / 6 + i * Math.PI / 3; a.push((Math.cos(t) * r).toFixed(1) + ',' + (Math.sin(t) * r).toFixed(1)); } return a.join(' '); }
  function capCode(v) {
    const pf = C.parseValue(v) / 1e-12;
    let exp = 0, m = pf; while (m >= 100) { m /= 10; exp++; }
    return `${Math.round(m)}${exp}`;
  }

  // the global lamp: soft warm light from the top left, its reflection only visible in patches
  function lamp() {
    return `<g clip-path="url(#cBoard)" pointer-events="none">` +
      `<rect x="${BOARD.x}" y="${BOARD.y}" width="${BOARD.w}" height="${BOARD.h}" fill="url(#gLamp)"/>` +
      `<g filter="url(#fSpec)"><ellipse cx="300" cy="170" rx="300" ry="160" fill="#fff8ea" opacity=".05"/></g>` +
      `<rect x="${BOARD.x}" y="${BOARD.y}" width="${BOARD.w}" height="${BOARD.h}" fill="url(#gVignette)"/></g>`;
  }

  // one footprint (+ part if placed) as its own group, so the app can redraw a single part
  function ledFor(ref, d, b) {
    if (ref === 'D4') return d.ledLevel || 0;
    if (ref === 'D5' && K.id === 'seq') return d.clkLed ? 0.8 : 0;
    const m = /^D([6-9])$/.exec(ref);
    if (m && K.id === 'seq') return d.seq && d.pattern && d.pattern[+m[1] - 6] ? 0.6 : 0;
    return 0;
  }
  function fpGroup(p, boardState, opts) {
    opts = opts || {};
    useKit(boardState);
    const d = opts.d || {};
    const st = boardState.parts[p.ref];
    const cls = ['fp', p.kind, opts.highlight && opts.highlight.has(p.ref) ? 'hl' : '', opts.selected === p.ref ? 'sel' : '', st.placed ? 'placed' : 'empty', opts.clickable && opts.clickable(p) ? 'clickable' : ''].join(' ');
    let s = `<g class="${cls}" data-ref="${p.ref}">`;
    s += footprint(p, st);
    if (st.placed) {
      const extra = { pos: boardState.pots[p.ref], on: !!boardState.pots[p.ref], ledLevel: !st.flipped ? ledFor(p.ref, d, boardState) : 0, hot: p.kind.startsWith('dip') && st.flipped && d.power };
      s += part(p, st, extra);
    }
    const f = FOOT[p.kind].map(v => v * S); const vertical = Math.abs(p.rot % 180) === 90;
    const hw = (vertical ? f[1] : f[0]) / 2 + (p.kind === 'res' || p.kind === 'diode' ? (vertical ? 6 : 30) : 8);
    const hh = (vertical ? f[0] : f[1]) / 2 + (p.kind === 'res' || p.kind === 'diode' ? (vertical ? 30 : 6) : 8);
    s += `<rect class="hit" fill="transparent" x="${p.x - hw}" y="${p.y - hh}" width="${hw * 2}" height="${hh * 2}" rx="6"/>`;
    return s + '</g>';
  }

  // ---------- layout boxes (parts, labels, test points, fixed zones) ----------
  // Used to place mod pads and bend points on free board space, and by the tests.
  function layoutBoxes(k) {
    const boxes = [];
    for (const p of k.PARTS) {
      const f = FOOT[p.kind].map(v => v * S);
      const v = Math.abs(p.rot % 180) === 90;
      const lead = (p.kind === 'res' || p.kind === 'diode') ? 36 * S + 6 : 0;
      let w = (v ? f[1] : f[0]) / 2, h = (v ? f[0] : f[1]) / 2;
      if (lead) { if (v) h = Math.max(h, lead); else w = Math.max(w, lead); }
      if (p.kind === 'pot') h += 12;
      if (p.kind.startsWith('dip')) h = 30;
      boxes.push({ id: p.ref, x0: p.x - w, x1: p.x + w, y0: p.y - h, y1: p.y + h });
      const [lx, ly] = refLabelPos(p);
      boxes.push({ id: p.ref + '-label', own: p.ref, x0: lx - p.ref.length * 5, x1: lx + p.ref.length * 5, y0: ly - 12, y1: ly + 2 });
      if (p.label && (p.kind === 'pot' || p.kind === 'jack' || p.kind === 'toggle')) {
        const ty = p.kind === 'pot' ? p.y - 50 : p.y - 42, sz = p.kind === 'pot' ? 6 : 5;
        boxes.push({ id: p.ref + '-name', own: p.ref, x0: p.x - p.label.length * sz, x1: p.x + p.label.length * sz, y0: ty - 14, y1: ty + 2 });
      }
    }
    for (const tp of k.TESTPOINTS) {
      boxes.push({ id: tp.ref, x0: tp.x - 15, x1: tp.x + 15, y0: tp.y - 15, y1: tp.y + 15 });
      boxes.push({ id: tp.ref + '-label', own: tp.ref, x0: tp.x - 14, x1: tp.x + 14, y0: tp.y - 32, y1: tp.y - 18 });
    }
    boxes.push({ id: 'TITLE', x0: 685, x1: 950, y0: 62, y1: 118 });
    boxes.push({ id: 'MAKER', x0: 930, x1: 1110, y0: 590, y1: 640 });
    for (const [x, y] of [[70, 70], [1130, 70], [70, 630], [1130, 630]]) boxes.push({ id: 'HOLE', x0: x - 16, x1: x + 16, y0: y - 16, y1: y + 16 });
    return boxes;
  }
  const hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
  const spotCache = {};
  // free spots for the kit's mod pads (near the part they modify) and five bend points (spread out)
  function modSpots(k) {
    if (spotCache[k.id]) return spotCache[k.id];
    const taken = layoutBoxes(k);
    const box = (x, y, r) => ({ x0: x - r, x1: x + r, y0: y - r - 16, y1: y + r });
    const free = (x, y, r) => { const b = box(x, y, r + 6); return b.x0 > 50 && b.x1 < 1150 && b.y0 > 50 && b.y1 < 650 && !taken.some(t => hit(t, b)); };
    const cands = [];
    for (let y = 80; y <= 630; y += 10) for (let x = 80; x <= 1120; x += 10) cands.push([x, y]);
    const mods = {};
    const prev = K; K = k;
    for (const m of k.MODS || []) {
      const [ref, pad] = m.to.split('.');
      const [tx, ty] = padPos(ref, pad);
      let best = null, bd = 1e9;
      for (const [x, y] of cands) { if (!free(x, y, 18)) continue; const dd = Math.hypot(x - tx, y - ty); if (dd < bd && dd > 40) { bd = dd; best = [x, y]; } }
      if (best) { mods[m.id] = { x: best[0], y: best[1], tx, ty }; taken.push(box(best[0], best[1], 20)); }
    }
    K = prev;
    const bends = [];
    let start = cands.find(([x, y]) => free(x, y, 11) && x > 900 && y > 140) || cands.find(([x, y]) => free(x, y, 11));
    while (bends.length < C.BEND_POINTS && start) {
      bends.push({ x: start[0], y: start[1] });
      taken.push(box(start[0], start[1], 14));
      let far = null, fd = -1;
      for (const [x, y] of cands) {
        if (!free(x, y, 11)) continue;
        const md = Math.min(...bends.map(b => Math.hypot(b.x - x, b.y - y)));
        if (md > fd) { fd = md; far = [x, y]; }
      }
      start = far;
    }
    return (spotCache[k.id] = { mods, bends });
  }

  function wirePath(x1, y1, x2, y2, sag) {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + (sag == null ? Math.min(60, Math.hypot(x2 - x1, y2 - y1) * 0.25) : sag);
    return `M${x1.toFixed(1)} ${y1.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }
  function kynar(d, col) {
    return `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="4.5" transform="translate(2 3)" filter="url(#fSoft)"/>` +
      `<path d="${d}" fill="none" stroke="${col}" stroke-width="3.2" stroke-linecap="round"/>` +
      `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1" transform="translate(-.6 -.8)"/>`;
  }
  // underground layer: installed mods always, empty mod pads + bend points only in UNDERGROUND mode
  function underground(boardState, opts) {
    const k = K, sp = modSpots(k);
    const mods = boardState.mods || {};
    let s = '<g id="ug">';
    for (const m of k.MODS || []) {
      const spot = sp.mods[m.id]; if (!spot) continue;
      const on = mods[m.id] != null;
      if (!on && !opts.underground) continue;
      s += `<g class="modpad ${on ? 'on' : ''}" data-mod="${m.id}" style="cursor:pointer">`;
      s += `<circle cx="${spot.x}" cy="${spot.y}" r="26" fill="transparent"/>`;
      if (!on) {
        s += `<circle cx="${spot.x}" cy="${spot.y}" r="17" fill="none" stroke="#c48bff" stroke-width="2" stroke-dasharray="5 4" class="pulse"/>`;
        s += `<circle cx="${spot.x}" cy="${spot.y}" r="6" fill="url(#gGold)"/><circle cx="${spot.x}" cy="${spot.y}" r="2.4" fill="#060708"/>`;
        s += silkText(spot.x, spot.y - 22, 'MOD', 12, 'middle', 'fill="#c48bff" fill-opacity="1"');
      } else {
        const v = +mods[m.id];
        s += kynar(wirePath(spot.x, spot.y, spot.tx, spot.ty), m.kind === 'wire' ? '#e8c547' : m.kind === 'part' ? '#5fae5a' : '#e07a4a');
        s += solder(spot.tx, spot.ty, 6) + solder(spot.x, spot.y, 6.5);
        if (m.kind === 'trim') {
          s += `<g transform="translate(${spot.x} ${spot.y}) rotate(-6)"><rect x="-13" y="-13" width="26" height="26" rx="2.5" fill="#000" opacity=".5" filter="url(#fSoft)" transform="translate(3 4)"/>` +
            `<rect x="-13" y="-13" width="26" height="26" rx="2.5" fill="#2f5fb8"/><rect x="-13" y="-13" width="26" height="26" rx="2.5" fill="url(#gBox)" opacity=".7"/>` +
            `<circle r="7.5" fill="url(#gGold)"/><g transform="rotate(${(-135 + v * 270).toFixed(0)})"><rect x="-1.3" y="-7" width="2.6" height="14" fill="#5a3d0e"/></g>` +
            `<text x="7" y="11" font-family="Arial" font-size="5" fill="#dfe8ff" opacity=".8">103</text></g>`;
        } else if (m.kind === 'part') {
          s += `<g transform="translate(${spot.x} ${spot.y}) rotate(-28)">${drawBody({ kind: 'res', ref: m.id }, { value: '22k' }, rnd(m.id), {})}</g>`;
        } else {
          s += `<path d="M${spot.x - 8} ${spot.y + 6} q8 -14 16 0" fill="none" stroke="#e8c547" stroke-width="3"/>`;
        }
      }
      s += '</g>';
    }
    // bend wires (always visible once they are there)
    const cols = ['#d3532f', '#3f8fcf', '#5fae5a', '#e0b13a', '#b35fc8', '#e07a9a'];
    (boardState.bends || []).forEach((p, i) => {
      const a = sp.bends[p[0]], b = sp.bends[p[1]]; if (!a || !b) return;
      const type = p[2] || 'wire';
      s += `<g class="bendwire" data-wire="${i}" style="cursor:pointer">`;
      if (type === 'wire') s += kynar(wirePath(a.x, a.y, b.x, b.y, 50), cols[i % cols.length]);
      else {
        // a part dangling in the air between the two points, on two kynar legs
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + 34, ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
        const r = rnd('bend' + i + type);
        s += kynar(wirePath(a.x, a.y, mx - 22 * Math.cos(ang * Math.PI / 180), my - 22 * Math.sin(ang * Math.PI / 180), 14), cols[i % cols.length]);
        s += kynar(wirePath(mx + 22 * Math.cos(ang * Math.PI / 180), my + 22 * Math.sin(ang * Math.PI / 180), b.x, b.y, 14), cols[i % cols.length]);
        s += `<g transform="translate(${mx.toFixed(1)} ${my.toFixed(1)}) rotate(${ang.toFixed(0)}) scale(.62)">`;
        if (type === 'res') s += drawBody({ kind: 'res', ref: 'X' + i }, { value: '10k' }, r, {});
        else if (type === 'diode') s += drawBody({ kind: 'diode', ref: 'X' + i }, { value: '1N4148' }, r, {});
        else if (type === 'cap') s += `<path d="M-36 0 H-10 M10 0 H36" stroke="url(#gLead)" stroke-width="3.2"/><ellipse cx="2" cy="4" rx="15" ry="13" fill="#000" opacity=".35"/><ellipse cx="0" cy="0" rx="14" ry="12.5" fill="#c9762f"/><ellipse cx="-4" cy="-4" rx="6" ry="3.5" fill="#fff" opacity=".22"/><text x="0" y="3.5" font-family="Arial" font-size="8" font-weight="700" fill="#3a1d07" text-anchor="middle">104</text>`;
        else s += `<path d="M-36 0 H-10 M10 0 H36" stroke="url(#gLead)" stroke-width="3.2"/><circle cx="2" cy="4" r="13" fill="#000" opacity=".35"/><circle r="12.5" fill="#e6c58a"/><circle r="12.5" fill="none" stroke="#a88246" stroke-width="1.5"/><path d="M-7 -6 h10 v3 h-10 v3 h10 v3 h-10 v3 h10" fill="none" stroke="#b3261e" stroke-width="1.6"/><ellipse cx="-4" cy="-6" rx="5" ry="2.5" fill="#fff" opacity=".35"/>`;
        s += '</g>';
      }
      s += solder(a.x, a.y, 5) + solder(b.x, b.y, 5) + '</g>';
    });
    // heat gun / freeze spray glow, burnt parts
    const u = boardState.ug || {};
    for (const [ref, h] of Object.entries(u.heat || {})) {
      const p = k.BY_REF[ref]; if (!p || Math.abs(h) < 0.05) continue;
      const hot = h > 0, a = Math.min(1, Math.abs(h));
      s += `<g pointer-events="none"><circle cx="${p.x}" cy="${p.y}" r="${34 + 10 * a}" fill="url(#${hot ? 'gHeat' : 'gFrost'})" opacity="${(0.35 + 0.55 * a).toFixed(2)}"/>`;
      if (!hot) for (let j = 0; j < 7; j++) { const an = j * 0.9, rr = 14 + (j % 3) * 7; s += `<path d="M${(p.x + Math.cos(an) * rr).toFixed(1)} ${(p.y + Math.sin(an) * rr).toFixed(1)} l3 -3 m-3 0 l3 3" stroke="#e8f6ff" stroke-width="1" opacity="${a.toFixed(2)}"/>`; }
      s += '</g>';
    }
    for (const ref of Object.keys(u.burnt || {})) {
      const p = k.BY_REF[ref]; if (!p) continue;
      const r = rnd('burn' + ref);
      s += `<g pointer-events="none"><ellipse cx="${p.x}" cy="${p.y}" rx="${30 + r() * 8}" ry="${22 + r() * 6}" fill="url(#gScorch)" opacity=".9"/>`;
      for (let j = 0; j < 4; j++) { const an = r() * 6.28, l = 8 + r() * 12; s += `<path d="M${p.x} ${p.y} l${(Math.cos(an) * l).toFixed(1)} ${(Math.sin(an) * l).toFixed(1)}" stroke="#0b0a09" stroke-width="${1 + r()}" opacity=".8"/>`; }
      s += `<circle cx="${p.x + 4}" cy="${p.y - 3}" r="2" fill="#ff7b2e" opacity=".6"/></g>`;
    }
    if (opts.underground) sp.bends.forEach((b, i) => {
      s += `<g class="bend" data-bend="${i}" style="cursor:crosshair"><circle cx="${b.x}" cy="${b.y}" r="20" fill="transparent"/>` +
        `<circle cx="${b.x}" cy="${b.y}" r="9" fill="url(#gSolder)"/><circle cx="${b.x}" cy="${b.y}" r="3.5" fill="#0a0b0c"/>` +
        `<circle cx="${b.x}" cy="${b.y}" r="12" fill="none" stroke="#c48bff" stroke-opacity=".9" stroke-width="1.6"/>` +
        silkText(b.x, b.y - 17, 'B' + (i + 1), 12, 'middle', 'fill="#c48bff" fill-opacity="1"') + '</g>';
    });
    return s + '</g>';
  }

  // ---------- whole scene ----------
  // opts: { highlight: Set(ref), selected: ref, d: analysis, probe: node, hot: bool }
  function scene(boardState, opts) {
    opts = opts || {};
    const d = opts.d || {};
    useKit(boardState);
    let s = opts.noDefs ? '' : `<defs>${defs()}</defs>`;
    s += board() + traces() + grime() + silkscreen();
    s += '<g id="parts">';
    for (const p of K.PARTS) s += fpGroup(p, boardState, opts);
    s += '</g>';
    s += underground(boardState, opts);
    s += testpoints(opts.probe);
    s += lamp();
    return s;
  }

  // small stand-alone icon of a part (tray / quiz)
  function icon(kind, value, opts) {
    opts = opts || {};
    const p = { ref: opts.ref || kind, kind, x: 0, y: 0, rot: 0 };
    const st = { value: value, placed: true, flipped: false };
    const f = FOOT[kind];
    const w = (kind === 'res' || kind === 'diode' ? 84 : f[0] + 16), h = Math.max(f[1] + 22, 40);
    return `<svg viewBox="${-w / 2} ${-h / 2} ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${opts.noDefs ? '' : `<defs>${defs()}</defs>`}${part(p, st, { pos: 0.5 }, { icon: true })}</svg>`;
  }

  const api = { layoutBoxes, modSpots, W, H, BOARD, PADS, FOOT, S, scene, fpGroup, icon, bands, padPos, defs, part, useKit, refLabelPos };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.D1Y = Object.assign(root.D1Y || {}, { art: api });
})(typeof window !== 'undefined' ? window : globalThis);
