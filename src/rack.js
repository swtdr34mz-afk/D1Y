// D1Y – the rack: finished modules on rails, patched by hand.
// Draws SVG; the app wires up knobs, jacks, steps and cables.

(function (root) {
  'use strict';
  const W = 1200, H = 560;
  const RAIL = 34;

  const MODULES = [
    { id: 'step', x: 20, w: 380, title: 'STEP', sub: 'TRIGGER SEQUENCER', look: 'alu' },
    { id: 'kick', x: 410, w: 200, title: 'KICK', sub: 'D1Y · YOUR BUILD', look: 'black' },
    { id: 'mon', x: 620, w: 160, title: 'MONITOR', sub: 'SPEAKER OUT', look: 'graphite' },
    { id: 'snare', x: 790, w: 120, title: 'SNARE', locked: true },
    { id: 'hats', x: 920, w: 120, title: 'HATS', locked: true },
    { id: 'fm', x: 1050, w: 130, title: 'FM DRUM', locked: true },
  ];

  const JACKS = [
    { id: 'step.trig', x: 340, y: 470, dir: 'out', label: 'TRIG OUT' },
    { id: 'kick.trig', x: 460, y: 470, dir: 'in', label: 'TRIG' },
    { id: 'kick.out', x: 560, y: 470, dir: 'out', label: 'OUT' },
    { id: 'mon.in', x: 700, y: 470, dir: 'in', label: 'IN' },
  ];
  const KNOBS = [
    { id: 'RV1', x: 465, y: 170, r: 29, label: 'TUNE', cap: '#1b1c1f', line: '#f2a93b' },
    { id: 'RV2', x: 555, y: 170, r: 29, label: 'DECAY', cap: '#1d1e21', line: '#f2a93b' },
    { id: 'RV3', x: 465, y: 290, r: 29, label: 'PUNCH', cap: '#1a1b1e', line: '#ece6d6' },
    { id: 'RV4', x: 555, y: 290, r: 29, label: 'DRIVE', cap: '#1e1f22', line: '#d34d2a' },
    { id: 'bpm', x: 72, y: 165, r: 34, label: 'BPM', cap: '#25272b', line: '#ece6d6' },
    { id: 'vol', x: 700, y: 165, r: 24, label: 'VOL', cap: '#232528', line: '#ece6d6' },
  ];
  function stepPos(i) { return [160 + (i % 8) * 30.5, i < 8 ? 175 : 290]; }

  function hash(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

  function defs() {
    return `
    <linearGradient id="rRail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3e6e9"/><stop offset=".45" stop-color="#9aa1a8"/><stop offset=".55" stop-color="#7d848b"/><stop offset="1" stop-color="#c7ccd1"/></linearGradient>
    <linearGradient id="rAlu" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c9ced3"/><stop offset=".5" stop-color="#aeb4ba"/><stop offset="1" stop-color="#959ca3"/></linearGradient>
    <linearGradient id="rBlack" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#26282c"/><stop offset="1" stop-color="#141518"/></linearGradient>
    <linearGradient id="rGraph" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a3e44"/><stop offset="1" stop-color="#25282c"/></linearGradient>
    <filter id="rBrush" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9 0.004" numOctaves="2" seed="3" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .22 -.02"/><feComposite in2="SourceGraphic" operator="in"/></filter>
    <filter id="rGrain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="9" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .1 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
    <radialGradient id="rKnobTop" cx="40%" cy="32%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity=".03"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient>
    <radialGradient id="rCapAlu" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#c3c8cd"/><stop offset="1" stop-color="#6f767d"/></radialGradient>
    <radialGradient id="rNut" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#cfd4d9"/><stop offset=".75" stop-color="#7d858d"/><stop offset="1" stop-color="#4a5056"/></radialGradient>
    <radialGradient id="rLedOn" cx="45%" cy="45%" r="65%"><stop offset="0" stop-color="#fff4ea"/><stop offset=".3" stop-color="#ffb24d"/><stop offset=".8" stop-color="#e3770f"/><stop offset="1" stop-color="#7a3a06"/></radialGradient>
    <radialGradient id="rLedOff" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#9a7b55"/><stop offset=".5" stop-color="#4a3218"/><stop offset="1" stop-color="#1e1409"/></radialGradient>
    <radialGradient id="rGlow"><stop offset="0" stop-color="#ffb04a" stop-opacity=".8"/><stop offset="1" stop-color="#ffb04a" stop-opacity="0"/></radialGradient>
    <radialGradient id="rLamp" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(240 60) scale(700 420)"><stop offset="0" stop-color="#fff6e6" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <filter id="rSoft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.5"/></filter>`;
  }

  function screw(x, y, seed) {
    const a = hash(seed) % 180;
    return `<circle cx="${x + 1}" cy="${y + 1.5}" r="6.5" fill="#000" opacity=".4" filter="url(#rSoft)"/><circle cx="${x}" cy="${y}" r="6.5" fill="url(#rNut)"/>` +
      `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-4.2" y="-1" width="8.4" height="2" fill="#3a3f44"/><rect x="-1" y="-4.2" width="2" height="8.4" fill="#3a3f44"/></g>`;
  }
  function txt(x, y, s, size, fill, extra) {
    return `<text x="${x}" y="${y}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-weight="700" font-size="${size}" fill="${fill}" text-anchor="middle" letter-spacing="1.5" ${extra || ''}>${s}</text>`;
  }

  function knob(k, v, ink) {
    const ang = -135 + v * 270;
    const jit = (hash(k.id) % 40) - 20;
    let s = `<g class="knob" data-knob="${k.id}" style="cursor:ns-resize">`;
    // scale ticks on the panel
    for (let i = 0; i <= 10; i++) {
      const a = (-135 + i * 27) * Math.PI / 180, r1 = k.r + 6, r2 = k.r + (i % 5 === 0 ? 12 : 9);
      s += `<line x1="${(k.x + Math.sin(a) * r1).toFixed(1)}" y1="${(k.y - Math.cos(a) * r1).toFixed(1)}" x2="${(k.x + Math.sin(a) * r2).toFixed(1)}" y2="${(k.y - Math.cos(a) * r2).toFixed(1)}" stroke="${ink}" stroke-opacity=".7" stroke-width="1.6"/>`;
    }
    s += `<circle cx="${k.x + 3}" cy="${k.y + 5}" r="${k.r + 1}" fill="#000" opacity=".55" filter="url(#rSoft)"/>`;
    s += `<g class="krot" transform="translate(${k.x} ${k.y}) rotate(${(ang).toFixed(1)})">`;
    // skirt with grip, body, aluminium cap
    s += `<circle r="${k.r}" fill="${k.cap}"/>`;
    for (let i = 0; i < 24; i++) s += `<rect x="-1.2" y="${-k.r}" width="2.4" height="${k.r * 0.28}" fill="#000" opacity=".45" transform="rotate(${i * 15 + jit})"/>`;
    s += `<circle r="${k.r * 0.72}" fill="${k.cap}"/><circle r="${k.r * 0.72}" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="1.2"/>`;
    s += `<circle r="${k.r * 0.5}" fill="url(#rCapAlu)"/>`;
    s += `<rect x="-1.8" y="${-k.r + 2}" width="3.6" height="${k.r * 0.5}" rx="1.2" fill="${k.line}"/>`;
    s += `</g><circle cx="${k.x}" cy="${k.y}" r="${k.r}" fill="url(#rKnobTop)" pointer-events="none"/>`;
    s += txt(k.x, k.y + k.r + 26, k.label, 13, ink);
    s += `<circle cx="${k.x}" cy="${k.y}" r="${k.r + 8}" fill="transparent"/></g>`;
    return s;
  }

  function jack(j, ink) {
    return `<g class="jack" data-jack="${j.id}" style="cursor:crosshair">` +
      `<circle cx="${j.x}" cy="${j.y}" r="26" fill="transparent"/>` +
      (j.dir === 'out' ? `<rect x="${j.x - 22}" y="${j.y - 22}" width="44" height="44" rx="6" fill="#0d0e10" opacity=".85"/>` : '') +
      `<circle cx="${j.x + 1.5}" cy="${j.y + 2}" r="14" fill="#000" opacity=".5" filter="url(#rSoft)"/>` +
      `<polygon points="${hex(j.x, j.y, 14)}" fill="url(#rNut)"/>` +
      `<circle cx="${j.x}" cy="${j.y}" r="9.5" fill="#9aa1a8"/><circle cx="${j.x}" cy="${j.y}" r="7.8" fill="url(#rNut)"/><circle cx="${j.x}" cy="${j.y}" r="4.6" fill="#050506"/>` +
      txt(j.x, j.y - 30, j.label, 12, j.dir === 'out' ? '#ece6d6' : ink) + '</g>';
  }
  function hex(x, y, r) { const a = []; for (let i = 0; i < 6; i++) { const t = i * Math.PI / 3 + (hash(x + ',' + y) % 30) * Math.PI / 180; a.push((x + Math.cos(t) * r).toFixed(1) + ',' + (y + Math.sin(t) * r).toFixed(1)); } return a.join(' '); }

  function led(x, y, on, id) {
    return `<g class="led" ${id ? `id="${id}"` : ''}><circle class="glow" cx="${x}" cy="${y}" r="16" fill="url(#rGlow)" opacity="${on ? 1 : 0}"/>` +
      `<circle cx="${x}" cy="${y}" r="5.5" fill="#111"/><circle class="lamp" cx="${x}" cy="${y}" r="4.3" fill="url(#${on ? 'rLedOn' : 'rLedOff'})"/>` +
      `<circle cx="${x - 1.4}" cy="${y - 1.6}" r="1.2" fill="#fff" opacity=".7"/></g>`;
  }
  function setLed(el, on) {
    if (!el) return;
    el.querySelector('.glow').setAttribute('opacity', on ? 1 : 0);
    el.querySelector('.lamp').setAttribute('fill', `url(#${on ? 'rLedOn' : 'rLedOff'})`);
  }

  function panel(m) {
    const top = RAIL - 6, h = H - 2 * RAIL + 12;
    const fill = m.look === 'alu' ? 'url(#rAlu)' : m.look === 'black' ? 'url(#rBlack)' : 'url(#rGraph)';
    let s = `<g class="module" data-module="${m.id}">`;
    s += `<rect x="${m.x + 3}" y="${top + 4}" width="${m.w}" height="${h}" rx="2" fill="#000" opacity=".5" filter="url(#rSoft)"/>`;
    if (m.locked) {
      s += `<rect x="${m.x}" y="${top}" width="${m.w}" height="${h}" rx="2" fill="#16181b" stroke="#3a3f45" stroke-dasharray="6 5"/>`;
      s += txt(m.x + m.w / 2, H / 2 - 6, m.title, 15, '#8d949b');
      s += txt(m.x + m.w / 2, H / 2 + 18, 'SOON', 11, '#6b7178');
      return s + '</g>';
    }
    s += `<rect x="${m.x}" y="${top}" width="${m.w}" height="${h}" rx="2" fill="${fill}"/>`;
    s += `<rect x="${m.x}" y="${top}" width="${m.w}" height="${h}" rx="2" fill="#fff" filter="url(#${m.look === 'alu' ? 'rBrush' : 'rGrain'})"/>`;
    s += `<rect x="${m.x + .5}" y="${top + .5}" width="${m.w - 1}" height="${h - 1}" rx="2" fill="none" stroke="#fff" stroke-opacity=".12"/>`;
    s += screw(m.x + 14, top + 12, m.id + 'a') + screw(m.x + m.w - 14, top + h - 12, m.id + 'b');
    if (m.w > 150) s += screw(m.x + m.w - 14, top + 12, m.id + 'c') + screw(m.x + 14, top + h - 12, m.id + 'd');
    const ink = m.look === 'alu' ? '#1c1f23' : '#ece6d6';
    s += txt(m.x + m.w / 2, top + 50, m.title, 22, ink, 'letter-spacing="4"');
    s += txt(m.x + m.w / 2, top + 70, m.sub, 10, ink, 'fill-opacity=".65"');
    if (m.id === 'kick') s += txt(m.x + m.w / 2, top + h - 30, 'SWTDR34MZ', 9, ink, 'fill-opacity=".6"');
    return s + '</g>';
  }

  function cablePath(a, b) {
    const dx = b.x - a.x, dist = Math.hypot(dx, b.y - a.y);
    const sag = 34 + dist * 0.18;
    return `M${a.x} ${a.y} C${a.x + dx * 0.15} ${a.y + sag} ${b.x - dx * 0.15} ${b.y + sag} ${b.x} ${b.y}`;
  }
  const CABLE_COLS = ['#e0b13a', '#d3532f', '#3f8fcf', '#5fae5a', '#c8c3b8'];
  function cable(a, b, col, ghost) {
    const d = cablePath(a, b);
    const plug = (p) => `<g class="plug" data-plug="${p.id || ''}" style="cursor:pointer"><circle cx="${p.x}" cy="${p.y}" r="11" fill="#1a1b1d"/><circle cx="${p.x}" cy="${p.y}" r="11" fill="url(#rKnobTop)"/><circle cx="${p.x}" cy="${p.y}" r="7" fill="${col}"/><circle cx="${p.x - 2}" cy="${p.y - 2.5}" r="2.2" fill="#fff" opacity=".45"/></g>`;
    return `<g class="cable" opacity="${ghost ? .6 : 1}" pointer-events="${ghost ? 'none' : 'auto'}"><path d="${d}" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="9" transform="translate(3 6)" filter="url(#rSoft)"/>` +
      `<path d="${d}" fill="none" stroke="#111" stroke-width="8.5" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round"/>` +
      `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.6" transform="translate(-1 -1.5)"/>` +
      plug(a) + plug(b) + '</g>';
  }

  // state: { pots, bpm, vol, steps[16], cur, run, cables:[{a,b}], kickLed, locked }
  function scene(st, drag) {
    let s = `<defs>${defs()}</defs>`;
    s += `<rect x="0" y="0" width="${W}" height="${H}" fill="#0c0d0f"/>`;
    // rails with threaded strip holes
    for (const y of [0, H - RAIL]) {
      s += `<rect x="0" y="${y}" width="${W}" height="${RAIL}" fill="url(#rRail)"/><rect x="0" y="${y + 13}" width="${W}" height="8" fill="#4d545b" opacity=".5"/>`;
      for (let x = 12; x < W; x += 24) s += `<ellipse cx="${x}" cy="${y + 17}" rx="5" ry="3" fill="#1f2327" opacity=".85"/>`;
    }
    for (const m of MODULES) s += panel(m);

    // STEP module contents
    const ink = '#1c1f23';
    s += knob(KNOBS[4], (st.bpm - 60) / 120, ink);
    s += `<text x="72" y="256" font-family="'IBM Plex Mono', monospace" font-weight="700" font-size="16" fill="#1c1f23" text-anchor="middle">${Math.round(st.bpm)}</text>`;
    s += `<g class="runbtn" data-run="1" style="cursor:pointer"><rect x="40" y="300" width="64" height="44" rx="6" fill="#000" opacity=".35" transform="translate(2 3)"/><rect x="40" y="300" width="64" height="44" rx="6" fill="${st.run ? '#c7612a' : '#2a2d31'}"/><rect x="40" y="300" width="64" height="44" rx="6" fill="url(#rKnobTop)"/>` +
      txt(72, 328, st.run ? 'STOP' : 'RUN', 15, '#ece6d6') + '</g>';
    for (let i = 0; i < 16; i++) {
      const [x, y] = stepPos(i);
      const on = st.steps[i];
      s += `<g class="stepbtn" data-step="${i}" style="cursor:pointer">` + led(x, y - 28, st.run && st.cur === i, 'sled' + i) +
        `<rect x="${x - 11}" y="${y - 12}" width="22" height="30" rx="4" fill="#000" opacity=".35" transform="translate(1.5 2.5)"/>` +
        `<rect x="${x - 11}" y="${y - 12}" width="22" height="30" rx="4" fill="${on ? '#e8a43c' : '#d8dcdf'}"/>` +
        `<rect x="${x - 11}" y="${y - 12}" width="22" height="30" rx="4" fill="url(#rKnobTop)"/>` +
        txt(x, y + 38, String(i + 1), 11, ink) + '</g>';
    }
    s += txt(275, 380, '4 / 4 · 16TH NOTES', 10, ink, 'fill-opacity=".6"');

    // KICK module
    if (st.locked) {
      s += txt(510, 260, 'NOT BUILT', 16, '#ece6d6', 'fill-opacity=".6"');
    } else {
      for (let i = 0; i < 4; i++) s += knob(KNOBS[i], st.pots[KNOBS[i].id], '#ece6d6');
      s += led(510, 395, st.kickLed, 'kickLed');
    }
    // MONITOR
    s += knob(KNOBS[5], st.vol, '#ece6d6');
    s += `<circle cx="700" cy="330" r="54" fill="#141518"/>`;
    for (let yy = -48; yy <= 48; yy += 8) for (let xx = -48; xx <= 48; xx += 8) if (xx * xx + yy * yy < 46 * 46) s += `<circle cx="${700 + xx + (yy / 8 % 2 ? 4 : 0)}" cy="${330 + yy}" r="2.4" fill="#050506"/>`;
    s += `<circle cx="700" cy="330" r="54" fill="url(#rKnobTop)"/>`;

    for (const j of JACKS) if (!(st.locked && j.id.startsWith('kick'))) s += jack(j, j.id.startsWith('step') ? ink : '#ece6d6');
    // cables
    st.cables.forEach((c, i) => {
      const a = JACKS.find(j => j.id === c.a), b = JACKS.find(j => j.id === c.b);
      if (a && b) s += cable(Object.assign({}, a), Object.assign({}, b), CABLE_COLS[(c.col == null ? i : c.col) % CABLE_COLS.length]);
    });
    if (drag) s += cable(drag.from, drag.to, CABLE_COLS[st.cables.length % CABLE_COLS.length], true);
    s += `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#rLamp)" pointer-events="none"/>`;
    return s;
  }

  function knobTransform(k, v) { return `translate(${k.x} ${k.y}) rotate(${(-135 + v * 270).toFixed(1)})`; }
  const api = { W, H, MODULES, JACKS, KNOBS, scene, stepPos, setLed, knobTransform };
  root.D1Y = Object.assign(root.D1Y || {}, { rack: api });
})(typeof window !== 'undefined' ? window : globalThis);
