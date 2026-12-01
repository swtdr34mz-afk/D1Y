// D1Y – the rack: finished modules on rails, patched by hand. Draws SVG only;
// the app owns the state, the routing and the sound.
(function (root) {
  'use strict';
  const W = 1400, H = 560, RAIL = 34;
  const VOICES = ['kick', 'snare', 'hats', 'fm'];

  function hash(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

  // ---------- layout: every module with its knobs, switches, LEDs and jacks ----------
  function layout() {
    const M = [];
    const step = { id: 'step', x: 20, w: 300, title: 'STEP', sub: '4-LANE TRIGGER SEQ', look: 'alu', knobs: [], toggles: [], leds: [], jacks: [] };
    step.knobs.push({ id: 'step.bpm', x: 70, y: 175, r: 27, label: 'BPM', cap: '#25272b', line: '#ece6d6' });
    step.jacks.push({ id: 'step.clk', x: 60, y: 470, dir: 'out', label: 'CLK' });
    for (let i = 0; i < 4; i++) step.jacks.push({ id: 'step.o' + (i + 1), x: 120 + i * 50, y: 470, dir: 'out', label: String(i + 1) });
    M.push(step);
    const seq = { id: 'seq', kit: 'seq', x: 330, w: 120, title: 'SEQ', sub: 'D1Y · 4 STEP', look: 'black', knobs: [], toggles: [], leds: [], jacks: [] };
    seq.knobs.push({ id: 'seq.RV1', x: 390, y: 150, r: 21, label: 'RATE', cap: '#1d1e21', line: '#f2a93b' });
    for (let i = 0; i < 4; i++) {
      seq.toggles.push({ id: 'seq.SW' + (i + 1), x: 380, y: 230 + i * 52, label: String(i + 1) });
      seq.leds.push({ id: 'seq.led' + i, x: 424, y: 230 + i * 52 });
    }
    seq.jacks.push({ id: 'seq.clk', x: 360, y: 470, dir: 'in', label: 'CLK' }, { id: 'seq.trig', x: 420, y: 470, dir: 'out', label: 'TRIG' });
    M.push(seq);
    const knobCols = ['#1b1c1f', '#1d1e21', '#1a1b1e', '#1e1f22'], lines = ['#f2a93b', '#f2a93b', '#ece6d6', '#d34d2a'];
    VOICES.forEach((v, i) => {
      const x = 460 + i * 150;
      M.push({ id: v, kit: v, x, w: 140, look: 'black', knobs: [], toggles: [], leds: [{ id: v + '.led', x: x + 70, y: 380 }],
        jacks: [{ id: v + '.trig', x: x + 35, y: 470, dir: 'in', label: 'TRIG' }, { id: v + '.out', x: x + 105, y: 470, dir: 'out', label: 'OUT' }],
        slots: [[x + 40, 170], [x + 100, 170], [x + 40, 285], [x + 100, 285]], knobCol: knobCols, lines });
    });
    const mix = { id: 'mix', kit: 'seq', x: 1060, w: 170, title: 'MIX', sub: 'D1Y · 4 CH', look: 'black', knobs: [], toggles: [], leds: [], jacks: [] };
    for (let i = 0; i < 4; i++) {
      mix.jacks.push({ id: 'mix.in' + (i + 1), x: 1100, y: 150 + i * 75, dir: 'in', label: 'IN' + (i + 1) });
      mix.knobs.push({ id: 'mix.RV' + (i + 2), x: 1180, y: 150 + i * 75, r: 18, label: '', cap: '#1c1d20', line: '#ece6d6' });
    }
    mix.jacks.push({ id: 'mix.out', x: 1145, y: 470, dir: 'out', label: 'OUT' });
    M.push(mix);
    const mon = { id: 'mon', x: 1240, w: 140, title: 'MONITOR', sub: 'SPEAKER', look: 'graphite', knobs: [], toggles: [], leds: [], jacks: [] };
    mon.knobs.push({ id: 'mon.vol', x: 1310, y: 160, r: 22, label: 'VOL', cap: '#232528', line: '#ece6d6' });
    mon.jacks.push({ id: 'mon.in', x: 1310, y: 470, dir: 'in', label: 'IN' });
    M.push(mon);
    return M;
  }
  function stepPos(i) { return [140 + (i % 8) * 22, i < 8 ? 222 : 318]; }
  function lanePos(j) { return [144 + j * 42, 122]; }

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
    <linearGradient id="rLever" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6c737a"/><stop offset=".35" stop-color="#ffffff"/><stop offset=".6" stop-color="#c3c8cd"/><stop offset="1" stop-color="#555b61"/></linearGradient>
    <radialGradient id="rLedOn" cx="45%" cy="45%" r="65%"><stop offset="0" stop-color="#fff4ea"/><stop offset=".3" stop-color="#ffb24d"/><stop offset=".8" stop-color="#e3770f"/><stop offset="1" stop-color="#7a3a06"/></radialGradient>
    <radialGradient id="rLedOff" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#9a7b55"/><stop offset=".5" stop-color="#4a3218"/><stop offset="1" stop-color="#1e1409"/></radialGradient>
    <radialGradient id="rGlow"><stop offset="0" stop-color="#ffb04a" stop-opacity=".8"/><stop offset="1" stop-color="#ffb04a" stop-opacity="0"/></radialGradient>
    <radialGradient id="rLamp" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(260 60) scale(820 440)"><stop offset="0" stop-color="#fff6e6" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <filter id="rSoft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.5"/></filter>`;
  }

  function txt(x, y, s, size, fill, extra) {
    return `<text x="${x}" y="${y}" font-family="'IBM Plex Mono', ui-monospace, monospace" font-weight="700" font-size="${size}" fill="${fill}" text-anchor="middle" letter-spacing="1.2" ${extra || ''}>${s}</text>`;
  }
  function screw(x, y, seed) {
    const a = hash(seed) % 180;
    return `<circle cx="${x + 1}" cy="${y + 1.5}" r="6" fill="#000" opacity=".4" filter="url(#rSoft)"/><circle cx="${x}" cy="${y}" r="6" fill="url(#rNut)"/>` +
      `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-3.8" y="-.9" width="7.6" height="1.8" fill="#3a3f44"/><rect x="-.9" y="-3.8" width="1.8" height="7.6" fill="#3a3f44"/></g>`;
  }
  function knobTransform(k, v) { return `translate(${k.x} ${k.y}) rotate(${(-135 + v * 270).toFixed(1)})`; }
  function knob(k, v, ink) {
    const jit = (hash(k.id) % 40) - 20;
    let s = `<g class="knob" data-knob="${k.id}" data-x="${k.x}" data-y="${k.y}" style="cursor:ns-resize">`;
    for (let i = 0; i <= 10; i++) {
      const a = (-135 + i * 27) * Math.PI / 180, r1 = k.r + 5, r2 = k.r + (i % 5 === 0 ? 10 : 8);
      s += `<line x1="${(k.x + Math.sin(a) * r1).toFixed(1)}" y1="${(k.y - Math.cos(a) * r1).toFixed(1)}" x2="${(k.x + Math.sin(a) * r2).toFixed(1)}" y2="${(k.y - Math.cos(a) * r2).toFixed(1)}" stroke="${ink}" stroke-opacity=".7" stroke-width="1.5"/>`;
    }
    s += `<circle cx="${k.x + 3}" cy="${k.y + 5}" r="${k.r + 1}" fill="#000" opacity=".55" filter="url(#rSoft)"/>`;
    s += `<g class="krot" transform="${knobTransform(k, v)}"><circle r="${k.r}" fill="${k.cap}"/>`;
    for (let i = 0; i < 24; i++) s += `<rect x="-1.1" y="${-k.r}" width="2.2" height="${(k.r * 0.28).toFixed(1)}" fill="#000" opacity=".45" transform="rotate(${i * 15 + jit})"/>`;
    s += `<circle r="${k.r * 0.72}" fill="${k.cap}"/><circle r="${k.r * 0.72}" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="1.1"/><circle r="${k.r * 0.5}" fill="url(#rCapAlu)"/>`;
    s += `<rect x="-1.6" y="${-k.r + 2}" width="3.2" height="${k.r * 0.5}" rx="1.1" fill="${k.line}"/></g>`;
    s += `<circle cx="${k.x}" cy="${k.y}" r="${k.r}" fill="url(#rKnobTop)" pointer-events="none"/>`;
    if (k.label) s += txt(k.x, k.y + k.r + 23, k.label, 13, ink);
    return s + `<circle cx="${k.x}" cy="${k.y}" r="${k.r + 7}" fill="transparent"/></g>`;
  }
  function hexPts(x, y, r, seed) { const a = []; const o = (hash(seed) % 30) * Math.PI / 180; for (let i = 0; i < 6; i++) { const t = i * Math.PI / 3 + o; a.push((x + Math.cos(t) * r).toFixed(1) + ',' + (y + Math.sin(t) * r).toFixed(1)); } return a.join(' '); }
  function jack(j, ink) {
    return `<g class="jack" data-jack="${j.id}" style="cursor:crosshair"><circle cx="${j.x}" cy="${j.y}" r="22" fill="transparent"/>` +
      (j.dir === 'out' ? `<rect x="${j.x - 19}" y="${j.y - 19}" width="38" height="38" rx="5" fill="#0d0e10" opacity=".85"/>` : '') +
      `<circle cx="${j.x + 1.5}" cy="${j.y + 2}" r="13" fill="#000" opacity=".5" filter="url(#rSoft)"/><polygon points="${hexPts(j.x, j.y, 13, j.id)}" fill="url(#rNut)"/>` +
      `<circle cx="${j.x}" cy="${j.y}" r="8.8" fill="#9aa1a8"/><circle cx="${j.x}" cy="${j.y}" r="7.2" fill="url(#rNut)"/><circle cx="${j.x}" cy="${j.y}" r="4.3" fill="#050506"/>` +
      txt(j.x, j.y - 27, j.label, 12, j.dir === 'out' ? '#ece6d6' : ink) + '</g>';
  }
  function ledId(id) { return 'led-' + id.replace(/\./g, '-'); }
  function led(l, on) {
    return `<g class="led" id="${ledId(l.id)}"><circle class="glow" cx="${l.x}" cy="${l.y}" r="15" fill="url(#rGlow)" opacity="${on ? 1 : 0}"/>` +
      `<circle cx="${l.x}" cy="${l.y}" r="5.3" fill="#111"/><circle class="lamp" cx="${l.x}" cy="${l.y}" r="4.1" fill="url(#${on ? 'rLedOn' : 'rLedOff'})"/>` +
      `<circle cx="${l.x - 1.3}" cy="${l.y - 1.5}" r="1.1" fill="#fff" opacity=".7"/></g>`;
  }
  function setLed(id, on) {
    const el = typeof document !== 'undefined' && document.getElementById(ledId(id));
    if (!el) return;
    el.querySelector('.glow').setAttribute('opacity', on ? 1 : 0);
    el.querySelector('.lamp').setAttribute('fill', `url(#${on ? 'rLedOn' : 'rLedOff'})`);
  }
  // photo-style toggle seen from the front: hex nut, bushing, chrome lever with a ball tip
  function toggle(t, on, ink) {
    const up = on ? -1 : 1;
    return `<g class="toggle" data-toggle="${t.id}" style="cursor:pointer"><rect x="${t.x - 18}" y="${t.y - 26}" width="36" height="52" fill="transparent"/>` +
      `<circle cx="${t.x + 2}" cy="${t.y + 3}" r="11" fill="#000" opacity=".45" filter="url(#rSoft)"/>` +
      `<polygon points="${hexPts(t.x, t.y, 10.5, t.id)}" fill="url(#rNut)"/><circle cx="${t.x}" cy="${t.y}" r="6.6" fill="#8e959c"/>` +
      `<path d="M${t.x - 3} ${t.y} L${t.x - 2.2} ${t.y + up * 18} L${t.x + 2.2} ${t.y + up * 18} L${t.x + 3} ${t.y} Z" fill="#000" opacity=".4" filter="url(#rSoft)" transform="translate(4 ${up > 0 ? 6 : 3})"/>` +
      `<path d="M${t.x - 3.2} ${t.y} L${t.x - 2.2} ${t.y + up * 18} L${t.x + 2.2} ${t.y + up * 18} L${t.x + 3.2} ${t.y} Z" fill="url(#rLever)"/>` +
      `<circle cx="${t.x}" cy="${t.y + up * 19}" r="4.6" fill="url(#rNut)"/><circle cx="${t.x - 1.3}" cy="${t.y + up * 19 - 1.5}" r="1.3" fill="#fff" opacity=".8"/>` +
      (t.label ? txt(t.x - 22, t.y + 4, t.label, 11, ink, 'text-anchor="end"') : '') + '</g>';
  }

  function panel(m, locked) {
    const top = RAIL - 6, h = H - 2 * RAIL + 12;
    const fill = m.look === 'alu' ? 'url(#rAlu)' : m.look === 'black' ? 'url(#rBlack)' : 'url(#rGraph)';
    let s = `<g class="module" data-module="${m.id}"><rect x="${m.x + 3}" y="${top + 4}" width="${m.w}" height="${h}" rx="2" fill="#000" opacity=".5" filter="url(#rSoft)"/>`;
    if (locked) {
      s += `<rect x="${m.x}" y="${top}" width="${m.w}" height="${h}" rx="2" fill="#16181b" stroke="#3a3f45" stroke-dasharray="6 5"/>`;
      s += txt(m.x + m.w / 2, H / 2 - 40, m.title, m.title.length > 6 ? 13 : 15, '#9aa1a8');
      s += txt(m.x + m.w / 2, H / 2 - 18, 'NOT BUILT', 10, '#6b7178');
      s += `<g data-borrow="${m.kit}" style="cursor:pointer"><rect x="${m.x + 12}" y="${H / 2}" width="${m.w - 24}" height="30" rx="6" fill="#23272c" stroke="#3a3f45"/>` + txt(m.x + m.w / 2, H / 2 + 20, 'BORROW', 11, '#f2a93b') + '</g>';
      s += `<g data-build="${m.kit}" style="cursor:pointer"><rect x="${m.x + 12}" y="${H / 2 + 38}" width="${m.w - 24}" height="30" rx="6" fill="#23272c" stroke="#3a3f45"/>` + txt(m.x + m.w / 2, H / 2 + 58, 'BUILD', 11, '#ece6d6') + '</g>';
      return s + '</g>';
    }
    s += `<rect x="${m.x}" y="${top}" width="${m.w}" height="${h}" rx="2" fill="${fill}"/>`;
    s += `<rect x="${m.x}" y="${top}" width="${m.w}" height="${h}" rx="2" fill="#fff" filter="url(#${m.look === 'alu' ? 'rBrush' : 'rGrain'})"/>`;
    s += `<rect x="${m.x + .5}" y="${top + .5}" width="${m.w - 1}" height="${h - 1}" rx="2" fill="none" stroke="#fff" stroke-opacity=".12"/>`;
    s += screw(m.x + 12, top + 12, m.id + 'a') + screw(m.x + m.w - 12, top + h - 12, m.id + 'b');
    if (m.w > 130) s += screw(m.x + m.w - 12, top + 12, m.id + 'c') + screw(m.x + 12, top + h - 12, m.id + 'd');
    const ink = m.look === 'alu' ? '#1c1f23' : '#ece6d6';
    s += txt(m.x + m.w / 2, top + 50, m.title, m.title.length > 6 ? 16 : 20, ink, 'letter-spacing="2.5"');
    s += txt(m.x + m.w / 2, top + 68, m.sub, 10, ink, 'fill-opacity=".65"');
    if (m.kit) s += txt(m.x + m.w / 2, top + h - 30, 'SWTDR34MZ', 8, ink, 'fill-opacity=".55"');
    return s + '</g>';
  }

  const CABLE_COLS = ['#e0b13a', '#d3532f', '#3f8fcf', '#5fae5a', '#c8c3b8', '#b35fc8', '#e07a9a'];
  function cablePath(a, b) {
    const dx = b.x - a.x, dist = Math.hypot(dx, b.y - a.y);
    const sag = 30 + dist * 0.16;
    return `M${a.x} ${a.y} C${a.x + dx * 0.15} ${a.y + sag} ${b.x - dx * 0.15} ${b.y + sag} ${b.x} ${b.y}`;
  }
  function cable(a, b, col, ghost) {
    const d = cablePath(a, b);
    const plug = p => `<g class="plug" data-plug="${p.id || ''}" style="cursor:pointer"><circle cx="${p.x}" cy="${p.y}" r="10.5" fill="#1a1b1d"/><circle cx="${p.x}" cy="${p.y}" r="10.5" fill="url(#rKnobTop)"/><circle cx="${p.x}" cy="${p.y}" r="6.6" fill="${col}"/><circle cx="${p.x - 2}" cy="${p.y - 2.4}" r="2" fill="#fff" opacity=".45"/></g>`;
    return `<g class="cable" opacity="${ghost ? .6 : 1}" pointer-events="${ghost ? 'none' : 'auto'}"><g pointer-events="none"><path d="${d}" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="8.5" transform="translate(3 6)" filter="url(#rSoft)"/>` +
      `<path d="${d}" fill="none" stroke="#111" stroke-width="8" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="5.6" stroke-linecap="round"/>` +
      `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.5" transform="translate(-1 -1.4)"/></g>` + plug(a) + plug(b) + '</g>';
  }

  // st: { mods, locked{}, titles{}, subs{}, voiceKnobs{}, voiceToggle{}, knob(id), toggle(id), bpm, run, lane, lanes, cables }
  function scene(st, drag) {
    const L = st.mods;
    let s = `<defs>${defs()}</defs><rect x="0" y="0" width="${W}" height="${H}" fill="#0c0d0f"/>`;
    for (const y of [0, H - RAIL]) {
      s += `<rect x="0" y="${y}" width="${W}" height="${RAIL}" fill="url(#rRail)"/><rect x="0" y="${y + 13}" width="${W}" height="8" fill="#4d545b" opacity=".5"/>`;
      for (let x = 12; x < W; x += 24) s += `<ellipse cx="${x}" cy="${y + 17}" rx="5" ry="3" fill="#1f2327" opacity=".85"/>`;
    }
    for (const m of L) {
      const locked = !!st.locked[m.id];
      s += panel(Object.assign({}, m, { title: st.titles[m.id] || m.title, sub: st.subs[m.id] || m.sub || '' }), locked);
      if (locked) continue;
      if (st.modded && st.modded[m.id]) {
        // a strip of yellow tape, written on with a marker
        const tx = m.x + m.w / 2, ty = 132, rot = ((hash(m.id) % 9) - 4) * 1.2;
        s += `<g transform="translate(${tx} ${ty}) rotate(${rot})"><rect x="-38" y="-11" width="76" height="22" fill="#000" opacity=".35" filter="url(#rSoft)" transform="translate(2 3)"/>` +
          `<path d="M-38 -11 L36 -11 L38 -7 L36 -2 L38 3 L36 11 L-38 11 L-36 6 L-38 1 L-36 -4 Z" fill="#e8c547" opacity=".92"/>` +
          `<text x="0" y="5" font-family="'Comic Sans MS', 'Segoe Print', cursive" font-weight="700" font-size="13" fill="#1a1a1a" text-anchor="middle" transform="rotate(-2)">MODDED</text></g>`;
      }
      const ink = m.look === 'alu' ? '#1c1f23' : '#ece6d6';
      const knobs = m.slots ? (st.voiceKnobs[m.id] || []).map((k, i) => ({ id: m.id + '.' + k[0], x: m.slots[i][0], y: m.slots[i][1], r: 21, label: k[1], cap: m.knobCol[i], line: m.lines[i] })) : m.knobs;
      for (const k of knobs) {
        s += knob(k, st.knob(k.id), ink);
        if (st.mapped && st.mapped.includes(k.id)) s += `<g pointer-events="none"><circle cx="${k.x + k.r + 4}" cy="${k.y - k.r - 2}" r="4.5" fill="#f2a93b" stroke="#000" stroke-opacity=".5"/><circle cx="${k.x + k.r + 3}" cy="${k.y - k.r - 3}" r="1.4" fill="#fff" opacity=".6"/></g>`;
        if (st.learn) s += `<circle class="${st.learnKnob === k.id ? 'learnOn' : 'learnRing'}" cx="${k.x}" cy="${k.y}" r="${k.r + 13}" fill="none" stroke="#f2a93b" stroke-width="${st.learnKnob === k.id ? 3.5 : 1.6}" stroke-dasharray="${st.learnKnob === k.id ? '' : '5 4'}" pointer-events="none"/>`;
      }
      if (m.slots && st.voiceToggle[m.id]) {
        const tg = { id: m.id + '.' + st.voiceToggle[m.id][0], x: m.slots[3][0], y: m.slots[3][1], label: '' };
        s += toggle(tg, st.toggle(tg.id), ink) + txt(tg.x, tg.y + 43, st.voiceToggle[m.id][1], 12, ink);
      }
      for (const tg of m.toggles) s += toggle(tg, st.toggle(tg.id), ink);
      for (const l of m.leds) s += led(l, false);
      for (const j of m.jacks) s += jack(j, ink);
    }
    if (!st.locked.step) {
      const ink = '#1c1f23';
      s += `<text id="bpmText" x="70" y="252" font-family="'IBM Plex Mono', monospace" font-weight="700" font-size="16" fill="${ink}" text-anchor="middle">${st.ext ? 'EXT ' : ''}${Math.round(st.bpm)}</text>`;
      s += led({ id: 'step.midi', x: 52, y: 392 }, false) + txt(80, 397, 'MIDI', 12, ink);
      s += `<g class="runbtn" data-run="1" style="cursor:pointer"><rect x="40" y="300" width="60" height="42" rx="6" fill="#000" opacity=".35" transform="translate(2 3)"/><rect x="40" y="300" width="60" height="42" rx="6" fill="${st.run ? '#c7612a' : '#2a2d31'}"/><rect x="40" y="300" width="60" height="42" rx="6" fill="url(#rKnobTop)"/>` + txt(70, 326, st.run ? 'STOP' : 'RUN', 14, '#ece6d6') + '</g>';
      for (let j = 0; j < 4; j++) {
        const [x, y] = lanePos(j), on = st.lane === j;
        s += `<g class="lanebtn" data-lane="${j}" style="cursor:pointer"><rect x="${x - 17}" y="${y - 13}" width="34" height="26" rx="5" fill="${on ? '#1c1f23' : '#d8dcdf'}"/><rect x="${x - 17}" y="${y - 13}" width="34" height="26" rx="5" fill="url(#rKnobTop)"/>` + txt(x, y + 5, String(j + 1), 13, on ? '#f2a93b' : '#1c1f23') + '</g>';
      }
      s += txt(207, 158, 'LANE = TRIG OUT', 9, ink, 'fill-opacity=".6"');
      for (let i = 0; i < 16; i++) {
        const [x, y] = stepPos(i), on = st.lanes[st.lane][i];
        s += `<g class="stepbtn" data-step="${i}" style="cursor:pointer">` + led({ id: 'step.s' + i, x, y: y - 26 }, false) +
          `<rect x="${x - 9}" y="${y - 12}" width="18" height="28" rx="4" fill="#000" opacity=".35" transform="translate(1.5 2.5)"/>` +
          `<rect x="${x - 9}" y="${y - 12}" width="18" height="28" rx="4" fill="${on ? '#e8a43c' : '#d8dcdf'}"/><rect x="${x - 9}" y="${y - 12}" width="18" height="28" rx="4" fill="url(#rKnobTop)"/>` +
          txt(x, y + 32, String(i + 1), 9, ink) + '</g>';
      }
    }
    s += `<circle cx="1310" cy="310" r="50" fill="#141518"/>`;
    for (let yy = -44; yy <= 44; yy += 8) for (let xx = -44; xx <= 44; xx += 8) if (xx * xx + yy * yy < 42 * 42) s += `<circle cx="${1310 + xx + (yy / 8 % 2 ? 4 : 0)}" cy="${310 + yy}" r="2.2" fill="#050506"/>`;
    s += `<circle cx="1310" cy="310" r="50" fill="url(#rKnobTop)"/>`;
    const jacksAll = [].concat(...L.filter(m => !st.locked[m.id]).map(m => m.jacks));
    st.cables.forEach((c, i) => {
      const a = jacksAll.find(j => j.id === c.a), b = jacksAll.find(j => j.id === c.b);
      if (a && b) s += cable(a, b, CABLE_COLS[(c.col == null ? i : c.col) % CABLE_COLS.length]);
    });
    if (drag) s += cable(drag.from, drag.to, CABLE_COLS[((st.colN || 0) + 1) % CABLE_COLS.length], true);
    s += `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#rLamp)" pointer-events="none"/>`;
    return s;
  }

  const api = { W, H, VOICES, layout, scene, setLed, knobTransform, stepPos };
  root.D1Y = Object.assign(root.D1Y || {}, { rack: api });
})(typeof window !== 'undefined' ? window : globalThis);
