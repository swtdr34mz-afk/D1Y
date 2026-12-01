// D1Y – the app: modes BUILD / TEST / SCHOOL / RACK, audio, scope, interaction.
(function () {
  'use strict';
  const { circuit: C, synth: S, art: A, lessons: LS, school: SC, challenges: T, rack: R, i18n } = window.D1Y;
  const { t, tr } = i18n;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------- persistence (browser storage can be blocked: never crash) ----------
  function load(k, def) { try { const v = localStorage.getItem('d1y.' + k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
  function save(k, v) { try { localStorage.setItem('d1y.' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  function validBoard(b) { return b && b.parts && b.pots && C.PARTS.every(p => b.parts[p.ref]); }

  const st = {
    mode: load('mode', 'build'),
    build: load('build', null),
    school: load('school', null) || SC.newState(),
    scores: load('scores', {}),
    rack: load('rack', null),
    task: null, taskBoards: {}, hintShown: {},
    selected: null, trayPick: null,
    probe: 'jack',
    q: null, qAnswered: null,
    just: null,
  };
  if (!st.build || !validBoard(st.build.board)) st.build = { board: C.emptyBoard(), step: 1, done: false };
  if (!st.rack || !Array.isArray(st.rack.cables)) st.rack = { bpm: 122, vol: 0.8, steps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0].map(Boolean), cables: [], borrowed: false, pots: { RV1: 0.5, RV2: 0.45, RV3: 0.55, RV4: 0.25 } };
  if (!['build', 'test', 'school', 'rack'].includes(st.mode)) st.mode = 'build';
  const saveBuild = () => save('build', st.build);
  const saveRack = () => save('rack', st.rack);

  // ---------- audio ----------
  let ac = null, master = null;
  function audio() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC(); master = ac.createGain(); master.gain.value = 0.85; master.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function toBuffer(arr) { const b = ac.createBuffer(1, arr.length, 48000); b.copyToChannel(arr, 0); return b; }
  function play(arr, when, gain) {
    if (!audio()) return;
    const src = ac.createBufferSource(); src.buffer = arr instanceof AudioBuffer ? arr : toBuffer(arr);
    const g = ac.createGain(); g.gain.value = gain == null ? 1 : gain;
    src.connect(g); g.connect(master); src.start(when || 0);
  }

  // ---------- helpers ----------
  function toast(msg) { const el = $('toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toast.tm); toast.tm = setTimeout(() => el.classList.remove('show'), 2600); }
  function curBoard() { return st.mode === 'test' && st.task ? st.taskBoards[st.task] : st.build.board; }
  const icons = {};
  function icon(kind, value) { const k = kind + '|' + value; return icons[k] || (icons[k] = A.icon(kind, value, { noDefs: true })); }
  function svgPoint(svg, e) { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); }
  function partsOfStep(n) { return C.PARTS.filter(p => p.step === n); }

  // ---------- header ----------
  function renderHeader() {
    document.documentElement.lang = i18n.getLang();
    $('tagline').textContent = t('tagline');
    document.querySelectorAll('#tabs button').forEach(b => { b.textContent = t(b.dataset.mode); b.classList.toggle('on', b.dataset.mode === st.mode); });
    $('kits').innerHTML = `<span class="kit on">KICK${st.build.done ? ' ✓' : ''}</span>` + ['SNARE', 'HATS', 'FM', 'SEQ+MIX'].map(k => `<span class="kit locked">${k}<small>${t('soon')}</small></span>`).join('');
    $('langBtn').textContent = i18n.getLang() === 'de' ? 'EN' : 'DE';
    $('trigHint').textContent = t('trigHint');
    $('foot').innerHTML = `D1Y v${esc(window.D1Y_VERSION || '')} · ${esc(t('footer'))} · <a href="https://swtdr34mz-afk.github.io/SWTD.audio/" target="_blank" rel="noopener">SWTD AUDIO</a> · <a href="https://discord.gg/38wPnGZb7" target="_blank" rel="noopener">Discord</a> · <a href="https://ko-fi.com/swtdr34mz" target="_blank" rel="noopener">Ko-fi</a>`;
  }

  function render() {
    renderHeader();
    const m = st.mode;
    const show = (id, on) => $(id).toggleAttribute('hidden', !on); // SVG elements have no .hidden property
    show('board', m === 'build' || m === 'test');
    show('rack', m === 'rack');
    show('schoolStage', m === 'school');
    show('bench', m !== 'school');
    if (m === 'build') { renderBoard(); renderBuildSide(); }
    else if (m === 'test') { if (!st.task) selectTask(firstOpenTask(), true); renderBoard(); renderTestSide(); }
    else if (m === 'school') { renderSchool(); }
    else if (m === 'rack') { renderRack(); renderRackSide(); }
    updateProbeLabel();
  }

  // ---------- board ----------
  function boardOpts() {
    const b = curBoard();
    const d = C.analyze(b);
    const hl = new Set();
    let clickable;
    if (st.mode === 'build' && !st.build.done) {
      for (const p of partsOfStep(st.build.step)) if (!b.parts[p.ref].placed) hl.add(p.ref);
      clickable = p => p.step === st.build.step && !b.parts[p.ref].placed;
    } else clickable = p => !b.parts[p.ref].placed && (st.mode === 'test');
    const probe = st.mode === 'test' ? st.probe : (d.reach === 'jack' ? null : d.reach);
    return { d, highlight: hl, selected: st.selected || st.trayPick, clickable, probe, noDefs: true };
  }
  function renderBoard() {
    const svg = $('board');
    svg.innerHTML = A.scene(curBoard(), boardOpts());
    if (st.just) {
      const g = svg.querySelector(`[data-ref="${st.just}"]`);
      if (g) { g.classList.add('just'); smoke(svg, C.BY_REF[st.just]); }
      st.just = null;
    }
  }
  function redrawPart(ref) {
    const svg = $('board');
    const old = svg.querySelector(`[data-ref="${ref}"]`);
    if (!old) return renderBoard();
    const tmp = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    tmp.innerHTML = A.fpGroup(C.BY_REF[ref], curBoard(), boardOpts());
    old.replaceWith(tmp.firstChild);
  }
  function smoke(svg, p) {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('pointer-events', 'none');
    let s = '';
    for (let i = 0; i < 3; i++) s += `<circle class="smoke" cx="${p.x + (i - 1) * 10}" cy="${p.y - 6}" r="${7 + i * 2}" fill="#d9dde2" opacity="0" style="animation-delay:${i * 90}ms; transform-box: fill-box; transform-origin: center"/>`;
    g.innerHTML = s; svg.appendChild(g);
    setTimeout(() => g.remove(), 1500);
  }

  function placePart(ref, how) {
    const b = curBoard(), p = C.BY_REF[ref];
    if (st.mode === 'build' && !st.build.done) {
      if (b.parts[ref].placed) return;
      if (p.step !== st.build.step) { toast(`${t('notYet')} ${p.step}.`); return; }
      b.parts[ref].placed = true; b.parts[ref].flipped = false; b.parts[ref].value = p.value;
      st.just = ref; st.trayPick = null;
      const stepComplete = C.stepDone(b, st.build.step);
      if (stepComplete && st.build.step === C.STEPS) st.build.done = true;
      saveBuild(); renderBoard(); renderBuildSide(); renderHeader(); updateProbeLabel();
      if (stepComplete) setTimeout(trigger, 450);
      return;
    }
    if (st.mode === 'test') {
      b.parts[ref].placed = true; st.just = ref; st.selected = ref;
      afterTestChange();
    }
  }

  // board pointer handling: clicks on footprints, dragging pot shafts, test points
  let potDrag = null;
  function boardDown(e) {
    const tp = e.target.closest('.tp');
    if (tp && st.mode === 'test') { st.probe = tp.dataset.tp; renderBoard(); updateProbeLabel(); trigger(); return; }
    const g = e.target.closest('.fp'); if (!g) { if (st.selected) { st.selected = null; render(); } return; }
    const ref = g.dataset.ref, p = C.BY_REF[ref], b = curBoard();
    if (p.kind === 'pot' && b.parts[ref].placed && (st.build.done || st.mode === 'test')) {
      potDrag = { ref, y: e.clientY, v: b.pots[ref], moved: false };
      $('board').setPointerCapture(e.pointerId);
      return;
    }
    if (!b.parts[ref].placed) {
      if (st.mode === 'build' && st.trayPick && st.trayPick !== ref) { toast(t('wrongSpot')); return; }
      placePart(ref);
      return;
    }
    st.selected = st.selected === ref ? null : ref;
    renderBoard();
    if (st.mode === 'build') renderBuildSide(); else renderTestSide();
  }
  function boardMove(e) {
    if (!potDrag) return;
    const b = curBoard();
    const v = Math.max(0, Math.min(1, potDrag.v + (potDrag.y - e.clientY) / 180));
    if (Math.abs(potDrag.y - e.clientY) > 2) potDrag.moved = true;
    b.pots[potDrag.ref] = v;
    redrawPart(potDrag.ref);
  }
  function boardUp() {
    if (!potDrag) return;
    const ref = potDrag.ref, moved = potDrag.moved; potDrag = null;
    if (!moved) { st.selected = st.selected === ref ? null : ref; renderBoard(); }
    if (st.mode === 'build') { saveBuild(); renderBuildSide(); } else afterTestChange(true);
    if (moved) trigger();
  }

  // tray: click to pick, or drag a part onto the board
  let trayDrag = null;
  function trayDown(e) {
    const el = e.target.closest('.pt'); if (!el || el.classList.contains('used')) return;
    trayDrag = { ref: el.dataset.ref, x: e.clientX, y: e.clientY, ghost: null };
    el.setPointerCapture(e.pointerId);
  }
  function trayMove(e) {
    if (!trayDrag) return;
    if (!trayDrag.ghost && Math.hypot(e.clientX - trayDrag.x, e.clientY - trayDrag.y) > 6) {
      const p = C.BY_REF[trayDrag.ref];
      const gh = document.createElement('div'); gh.className = 'dragGhost'; gh.innerHTML = icon(p.kind, p.value);
      document.body.appendChild(gh); trayDrag.ghost = gh;
    }
    if (trayDrag.ghost) {
      trayDrag.ghost.style.left = e.clientX + 'px'; trayDrag.ghost.style.top = e.clientY + 'px';
      document.querySelectorAll('#board .fp.drop').forEach(x => x.classList.remove('drop'));
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const g = under && under.closest && under.closest('#board .fp');
      if (g) g.classList.add('drop');
    }
  }
  function trayUp(e) {
    if (!trayDrag) return;
    const d = trayDrag; trayDrag = null;
    if (!d.ghost) { st.trayPick = st.trayPick === d.ref ? null : d.ref; renderBoard(); renderBuildSide(); return; }
    d.ghost.remove();
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const g = under && under.closest && under.closest('#board .fp');
    document.querySelectorAll('#board .fp.drop').forEach(x => x.classList.remove('drop'));
    if (!g) return;
    if (g.dataset.ref !== d.ref) { toast(t('wrongSpot')); return; }
    placePart(d.ref);
  }

  // ---------- BUILD side panel ----------
  let viewStep = null; // a finished step whose text is shown again
  function renderBuildSide() {
    const b = st.build.board, cur = st.build.step;
    const shown = viewStep || cur;
    const L = LS.STEPS[shown - 1];
    let h = `<h2>${t('build')} · KICK</h2><div class="dots">`;
    for (let i = 1; i <= C.STEPS; i++) {
      const done = C.stepDone(b, i);
      h += `<button data-step="${i}" class="${done ? 'done' : ''} ${i === shown ? 'cur' : ''}" ${i > cur ? 'disabled' : ''}>${i}</button>`;
    }
    h += `</div><h3>${t('step')} ${shown} · ${esc(tr(L.title))}</h3><p>${esc(tr(L.intro))}</p>`;
    const complete = C.stepDone(b, shown);
    if (!complete) {
      h += `<h2>${t('partsToPlace')}</h2><div class="tray" id="tray">`;
      for (const p of partsOfStep(shown)) {
        const used = b.parts[p.ref].placed;
        h += `<div class="pt ${used ? 'used' : ''} ${st.trayPick === p.ref ? 'sel' : ''}" data-ref="${p.ref}">${icon(p.kind, p.value)}<b>${p.ref}</b><span>${esc(partLabel(p))}</span></div>`;
      }
      h += `</div><p class="hintline" style="font-size:13px;color:var(--muted)">${esc(t('placeHint'))}</p>`;
    } else {
      h += `<div class="note good"><b>${shown === C.STEPS && st.build.done ? t('allDone') : t('stepDone')}</b><br>${esc(tr(L.done))}</div>`;
      if (shown === cur && cur < C.STEPS) h += `<div class="row"><button class="btn primary" id="nextStep">${t('next')} →</button></div>`;
      if (viewStep && viewStep !== cur) h += `<div class="row"><button class="btn" id="backCur">${t('step')} ${cur} →</button></div>`;
    }
    h += `<div class="note"><b>${t('tip')}:</b> ${esc(tr(L.tip))}</div>`;
    if (st.build.done && !viewStep) {
      h += `<div class="row"><button class="btn primary" id="goRack">${t('toRack')} →</button></div>`;
      h += `<h2 style="margin-top:14px">${t('experiment')}</h2>`;
      h += st.selected ? inspector(st.selected, true) : `<p style="font-size:14px;color:var(--muted)">${esc(t('clickPart'))}</p>`;
      h += `<div class="row"><button class="btn small" id="restart">${t('restart')}</button></div>`;
    } else if (st.selected) h += inspector(st.selected, false);
    $('side').innerHTML = h;
  }
  function partLabel(p) { if (p.label) return p.label; const v = C.parseValue(p.value); return isFinite(v) && unitOf(p) ? C.fmtValue(v, unitOf(p)) : p.value; }
  function unitOf(p) { return p.kind === 'res' || p.kind === 'pot' ? 'Ω' : (p.kind === 'film' || p.kind === 'cer' || p.kind === 'elec') ? 'F' : ''; }

  // part inspector (edit: value / orientation / solder)
  function inspector(ref, edit) {
    const b = curBoard(), p = C.BY_REF[ref], ps = b.parts[ref];
    let h = `<div class="insp"><div class="ttl">${icon(p.kind, ps.value)}<div><b>${p.ref}</b><span>${esc(tr(LS.KINDS[p.kind]))}${p.label ? ' · ' + p.label : ''}</span></div></div>`;
    h += `<p style="margin:8px 0;font-size:14px">${esc(tr(LS.ROLES[ref]))}</p>`;
    if (!ps.placed) h += `<p class="warn">${t('noPart')}</p>`;
    if (edit) {
      if (ps.placed && p.choices) {
        h += `<div class="row"><label>${t('value')} <select id="valSel">${p.choices.map(c => `<option ${c === ps.value ? 'selected' : ''} value="${c}">${C.fmtValue(C.parseValue(c), unitOf(p))}</option>`).join('')}</select></label></div>`;
      }
      if (ps.placed && p.pol) h += `<div class="row"><span class="${ps.flipped ? 'warn' : 'ok'}">${ps.flipped ? t('orientationBad') : t('orientationOk')}</span><button class="btn small" id="flipBtn">${t('flip')}</button></div>`;
      h += `<div class="row">${ps.placed ? `<button class="btn small" id="desolder">${t('remove')}</button>` : `<button class="btn small" id="solderIn">${t('place')}</button>`}</div>`;
    }
    return h + '</div>';
  }
  function inspectorEvents(e) {
    const ref = st.selected; if (!ref) return;
    const b = curBoard(); const ps = b.parts[ref];
    if (e.target.id === 'flipBtn') ps.flipped = !ps.flipped;
    else if (e.target.id === 'desolder') ps.placed = false;
    else if (e.target.id === 'solderIn') { ps.placed = true; st.just = ref; }
    else return false;
    changed();
    return true;
  }
  function changed() {
    if (st.mode === 'test') afterTestChange();
    else { saveBuild(); renderBoard(); renderBuildSide(); updateProbeLabel(); }
  }

  // ---------- TEST mode ----------
  function firstOpenTask() { const x = T.TASKS.find(k => !(st.scores[k.id] >= 100)); return (x || T.TASKS[0]).id; }
  function selectTask(id, quiet) {
    st.task = id; st.selected = null;
    if (!st.taskBoards[id]) st.taskBoards[id] = T.startBoard(T.TASKS.find(k => k.id === id));
    const task = T.TASKS.find(k => k.id === id);
    st.probe = 'jack';
    if (!quiet) render();
    return task;
  }
  function afterTestChange(noBoard) {
    const task = T.TASKS.find(k => k.id === st.task);
    const ev = T.evaluate(task, curBoard());
    const before = st.scores[task.id] || 0;
    if (ev.score > before) { st.scores[task.id] = ev.score; save('scores', st.scores); }
    if (ev.done && before < 100) toast('✓ ' + t('solved'));
    if (!noBoard) renderBoard();
    renderTestSide(); updateProbeLabel();
  }
  function renderTestSide() {
    const task = T.TASKS.find(k => k.id === st.task);
    const ev = T.evaluate(task, curBoard());
    const list = kind => T.TASKS.filter(k => k.kind === kind).map(k => {
      const sc = st.scores[k.id] || 0;
      return `<button class="task ${k.id === st.task ? 'on' : ''}" data-task="${k.id}"><span>${esc(tr(k.title))}</span><span class="sc ${sc >= 100 ? 'full' : ''}">${sc >= 100 ? '✓' : sc ? sc + '%' : '–'}</span></button>`;
    }).join('');
    let h = `<h2>${t('targets')}</h2><div class="tasks">${list('target')}</div><h2>${t('repairs')}</h2><div class="tasks">${list('repair')}</div>`;
    h += `<h3>${esc(tr(task.title))}</h3><p>${esc(tr(task.brief))}</p>`;
    if (task.kind === 'target') {
      h += `<div class="row"><button class="btn" id="playTarget">${t('playTarget')}</button><button class="btn" id="playMine">${t('playMine')}</button></div>`;
      h += `<div class="meter"><i style="width:${ev.score}%"></i></div><div style="font-family:var(--mono);font-size:13px;color:var(--muted)">${t('match')}: ${ev.score}%</div>`;
      const d = ev.d;
      h += `<div class="stats"><div><b>${d.res ? Math.round(d.f0) : '–'}</b><span>HZ</span></div><div><b>${d.res ? d.tau.toFixed(2) : '–'}</b><span>${t('decay').toUpperCase()} S</span></div><div><b>${d.punchOn ? d.punch.toFixed(1) : '0'}</b><span>PUNCH</span></div><div><b>${d.drvStage ? d.drive.toFixed(1) : '–'}×</b><span>DRIVE</span></div></div>`;
    } else {
      h += `<p style="font-size:14px;color:var(--muted)">${esc(t('repairHelp'))}</p>`;
    }
    if (ev.done) h += `<div class="note good"><b>✓ ${t('solved')}</b></div>`;
    h += st.hintShown[task.id] ? `<div class="note"><b>${t('hint')}:</b> ${esc(tr(task.hint))}</div>` : `<div class="row"><button class="btn small" id="showHint">${t('hint')}</button><button class="btn small" id="resetTask">${t('reset')}</button></div>`;
    h += st.selected ? inspector(st.selected, true) : `<p style="font-size:14px;color:var(--muted)">${esc(t('clickPart'))}</p>`;
    $('side').innerHTML = h;
  }

  // ---------- trigger + scope ----------
  function probeNode(d) {
    if (st.mode === 'test') return st.probe;
    return d.reach === 'none' ? 'none' : d.reach;
  }
  function trigger() {
    if (st.mode === 'rack') { rackHit(audio() ? ac.currentTime + 0.01 : 0, true); return; }
    if (st.mode === 'school') return;
    const d = C.analyze(curBoard());
    const node = probeNode(d);
    const btn = $('trigBtn'); btn.classList.add('hit'); setTimeout(() => btn.classList.remove('hit'), 140);
    if (node === 'none') { drawScope(null); setMeasure(''); toast(t('probeNone')); return; }
    const wave = S.renderHit(d, node);
    play(wave);
    drawScope(wave, scopeSpan(d, node));
    setMeasure(measureText(d, node, wave));
  }
  function scopeSpan(d, node) { return node === 'trig' ? Math.min(0.06, Math.max(0.005, d.pulseTau * 8)) : Math.min(1.2, Math.max(0.15, d.tau * 3.5)); }
  function measureText(d, node, wave) {
    if (S.peak(wave) < 1e-4) return '<b>0 V</b>';
    if (node === 'trig') return `<b>${(d.pulseTau * 1000).toFixed(d.pulseTau < 0.001 ? 2 : 1)} ms</b> spike`;
    return `<b>${Math.round(d.f0)} Hz</b> · ${S.decayTime(wave, 48000).toFixed(2)} s`;
  }
  function setMeasure(h) { $('measure').innerHTML = h; }
  function updateProbeLabel() {
    if (st.mode === 'rack' || st.mode === 'school') { $('probeLabel').innerHTML = `${t('scopeTitle')}`; return; }
    const d = C.analyze(curBoard());
    const node = probeNode(d);
    const name = node === 'none' ? t('probeNone') : node === 'jack' ? t('probeJack') : node === 'trig' ? 'TP1' : node === 'res' ? 'TP2' : 'TP3';
    $('probeLabel').innerHTML = node === 'none' ? `${t('probe')}: ${esc(name)}` : `${t('probeAt')} <b>${esc(name)}</b>`;
  }
  function drawScope(wave, seconds) {
    const cv = $('scope'), g = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#0a0d0b'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(120, 160, 130, .13)'; g.lineWidth = 1;
    for (let x = 0; x <= 10; x++) { g.beginPath(); g.moveTo(x * w / 10, 0); g.lineTo(x * w / 10, h); g.stroke(); }
    for (let y = 0; y <= 4; y++) { g.beginPath(); g.moveTo(0, y * h / 4); g.lineTo(w, y * h / 4); g.stroke(); }
    g.strokeStyle = 'rgba(120, 160, 130, .3)'; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    if (!wave) return;
    const n = Math.min(wave.length, Math.round(48000 * seconds));
    g.save();
    g.shadowColor = 'rgba(242, 169, 59, .8)'; g.shadowBlur = 8;
    g.strokeStyle = '#f6b44c'; g.lineWidth = 2; g.beginPath();
    for (let x = 0; x < w; x++) {
      const i = Math.floor(x / w * n);
      let mn = 1, mx = -1;
      const i2 = Math.max(i + 1, Math.floor((x + 1) / w * n));
      for (let k = i; k < i2; k++) { mn = Math.min(mn, wave[k]); mx = Math.max(mx, wave[k]); }
      const y1 = h / 2 - mx * h * 0.45, y2 = h / 2 - mn * h * 0.45;
      if (x === 0) g.moveTo(x, y1); g.lineTo(x, y1); g.lineTo(x, y2);
    }
    g.stroke(); g.restore();
    g.fillStyle = 'rgba(200, 220, 205, .6)'; g.font = '600 18px IBM Plex Mono, monospace';
    g.fillText((seconds * 100 < 10 ? (seconds * 100).toFixed(1) + ' ms' : Math.round(seconds * 100) + ' ms') + ' / div', 10, h - 10);
  }

  // ---------- SCHOOL ----------
  function renderSchool() {
    const s = st.school;
    if (!st.q) { st.q = SC.pick(s); st.qAnswered = null; }
    const q = st.q, lv = SC.level(s);
    let h = `<div class="qcard"><div class="qtop"><span>${t('level')} ${lv} · ${esc(tr(SC.RANKS[lv - 1]))}</span><span class="lvlbar">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= lv ? 'on' : ''}"></i>`).join('')}</span></div>`;
    h += `<div class="qtext">${esc(tr(q.q))}</div>`;
    if (q.type === 'bands') h += `<div class="qpic">${A.icon('res', String(q.value), { noDefs: true })}</div>`;
    let answers = q.a;
    if (q.type === 'listen') {
      h += `<div class="listen"><button class="btn" data-listen="A">${t('listenA')}</button><button class="btn" data-listen="B">${t('listenB')}</button></div>`;
      answers = [{ en: 'Kick A', de: 'Kick A' }, { en: 'Kick B', de: 'Kick B' }];
    }
    h += `<div class="answers">${answers.map((a, i) => {
      let cls = '';
      if (st.qAnswered != null) { if (i === q.ok) cls = 'right'; else if (i === st.qAnswered) cls = 'wrongpick'; }
      return `<button data-ans="${i}" class="${cls}" ${st.qAnswered != null ? 'disabled' : ''}><span style="font-family:var(--mono);color:var(--muted);margin-right:8px">${i + 1}</span>${esc(tr(a))}</button>`;
    }).join('')}</div>`;
    if (st.qAnswered != null) {
      const right = st.qAnswered === q.ok;
      h += `<div class="note ${right ? 'good' : 'bad'} why"><b>${right ? t('correct') : t('wrong')}</b> ${esc(tr(q.why))}</div><div class="row"><button class="btn primary" id="nextQ">${t('nextQ')} →</button></div>`;
    }
    $('schoolStage').innerHTML = h + '</div>';
    const pct = s.answered ? Math.round(s.correct / s.answered * 100) : 0;
    $('side').innerHTML = `<h2>${t('school')}</h2><h3>${esc(tr(SC.RANKS[lv - 1]))}</h3><div class="stats"><div><b>${lv}</b><span>${t('level').toUpperCase()}</span></div><div><b>${s.streak}</b><span>${t('streak').toUpperCase()}</span></div><div><b>${s.answered}</b><span>${t('answered').toUpperCase()}</span></div><div><b>${pct}%</b><span>${t('right').toUpperCase()}</span></div></div><p>${esc(t('schoolIntro'))}</p><div class="row"><button class="btn small" id="resetSchool">${t('resetSchool')}</button></div>`;
  }
  function listenBoard(m) { const b = C.fullBoard(); for (const r in m.parts || {}) b.parts[r].value = m.parts[r]; Object.assign(b.pots, m.pots || {}); return b; }
  function answerQ(i) {
    if (st.qAnswered != null || !st.q) return;
    st.qAnswered = i;
    SC.answer(st.school, st.q, i === st.q.ok);
    save('school', st.school);
    renderSchool();
  }

  // ---------- RACK ----------
  const rk = { cur: -1, next: 0, timer: null, nextStep: 0, buf: null, bufKey: '', drag: null, knob: null };
  function rackPots() { return st.build.done ? st.build.board.pots : st.rack.pots; }
  function rackBoard() {
    if (st.build.done) return st.build.board;
    const b = C.fullBoard(); b.pots = st.rack.pots; return b;
  }
  const kickLocked = () => !st.build.done && !st.rack.borrowed;
  function patched(a, b) { return st.rack.cables.some(c => (c.a === a && c.b === b) || (c.a === b && c.b === a)); }
  function rackState(dragInfo) {
    return { pots: rackPots(), bpm: st.rack.bpm, vol: st.rack.vol, steps: st.rack.steps, cur: rk.cur, run: !!rk.timer, cables: st.rack.cables, locked: kickLocked(), kickLed: false };
  }
  function renderRack() { $('rack').innerHTML = R.scene(rackState(), rk.drag); }
  function renderRackSide() {
    const ok1 = patched('step.trig', 'kick.trig'), ok2 = patched('kick.out', 'mon.in');
    let h = `<h2>${t('rack')}</h2><h3>KICK · ${st.build.done ? 'D1Y' : st.rack.borrowed ? 'factory' : '—'}</h3><p>${esc(t('rackHint'))}</p>`;
    h += `<div class="note ${ok1 ? 'good' : ''}">${ok1 ? '✓' : '○'} STEP TRIG OUT → KICK TRIG</div><div class="note ${ok2 ? 'good' : ''}">${ok2 ? '✓' : '○'} KICK OUT → MONITOR IN</div>`;
    if (ok1 && ok2 && !rk.timer) h += `<p class="ok">${esc(t('patched'))}</p>`;
    if (kickLocked()) h += `<div class="note bad">${esc(t('rackLocked'))}</div><div class="row"><button class="btn" id="borrow">${t('borrow')}</button><button class="btn primary" data-go="build">${t('build')} →</button></div>`;
    h += `<p style="font-size:13px;color:var(--muted)">${esc(t('cableHint'))}</p>`;
    $('side').innerHTML = h;
  }
  function kickBuffer() {
    const b = rackBoard();
    const key = JSON.stringify(b);
    if (key !== rk.bufKey || !rk.buf) { rk.bufKey = key; rk.wave = S.renderHit(C.analyze(b), 'jack'); rk.buf = toBuffer(rk.wave); }
    return rk.buf;
  }
  function rackHit(when, manual) {
    if (kickLocked() || !audio()) return;
    const trigOk = manual || patched('step.trig', 'kick.trig');
    if (!trigOk) return;
    const delay = Math.max(0, (when - ac.currentTime) * 1000);
    setTimeout(() => {
      const el = document.getElementById('kickLed'); R.setLed(el, true); setTimeout(() => R.setLed(el, false), 90);
      if (patched('kick.out', 'mon.in')) { drawScope(rk.wave, scopeSpan(C.analyze(rackBoard()), 'jack')); setMeasure(`<b>${Math.round(C.analyze(rackBoard()).f0)} Hz</b>`); }
    }, delay);
    if (patched('kick.out', 'mon.in')) play(kickBuffer(), when, st.rack.vol);
  }
  function rackRun(on) {
    if (on && !rk.timer) {
      if (!audio()) return;
      rk.next = ac.currentTime + 0.06; rk.nextStep = 0;
      rk.timer = setInterval(rackTick, 25);
    } else if (!on && rk.timer) {
      clearInterval(rk.timer); rk.timer = null;
      for (let i = 0; i < 16; i++) R.setLed(document.getElementById('sled' + i), false);
      rk.cur = -1;
    }
    renderRack(); renderRackSide();
  }
  function rackTick() {
    const spb = 60 / st.rack.bpm / 4;
    while (rk.next < ac.currentTime + 0.12) {
      const i = rk.nextStep, when = rk.next;
      if (st.rack.steps[i]) rackHit(when, false);
      setTimeout(() => {
        R.setLed(document.getElementById('sled' + rk.cur), false);
        rk.cur = i; R.setLed(document.getElementById('sled' + i), true);
      }, Math.max(0, (when - ac.currentTime) * 1000));
      rk.next += spb; rk.nextStep = (i + 1) % 16;
    }
  }
  function jackAt(e) { const el = document.elementFromPoint(e.clientX, e.clientY); const j = el && el.closest && el.closest('#rack [data-jack], #rack [data-plug]'); return j ? (j.dataset.jack || j.dataset.plug) : null; }
  function rackDown(e) {
    const svg = $('rack');
    const kn = e.target.closest('[data-knob]');
    if (kn) {
      const id = kn.dataset.knob;
      if ((id.startsWith('RV')) && kickLocked()) return;
      rk.knob = { id, y: e.clientY, v: knobVal(id), el: kn.querySelector('.krot') };
      svg.setPointerCapture(e.pointerId); return;
    }
    const sb = e.target.closest('[data-step]');
    if (sb) { const i = +sb.dataset.step; st.rack.steps[i] = !st.rack.steps[i]; saveRack(); renderRack(); return; }
    if (e.target.closest('[data-run]')) { rackRun(!rk.timer); return; }
    const plug = e.target.closest('[data-plug]'), jk = e.target.closest('[data-jack]');
    const id = plug ? plug.dataset.plug : jk ? jk.dataset.jack : null;
    if (!id) return;
    if (kickLocked() && id.startsWith('kick')) return;
    let from = id;
    const existing = st.rack.cables.findIndex(c => c.a === id || c.b === id);
    if (existing >= 0) { const c = st.rack.cables.splice(existing, 1)[0]; from = c.a === id ? c.b : c.a; saveRack(); }
    const j = R.JACKS.find(x => x.id === from);
    const p = svgPoint(svg, e);
    rk.drag = { from: { x: j.x, y: j.y, id: from }, to: { x: p.x, y: p.y }, start: id, moved: false, removed: existing >= 0 };
    svg.setPointerCapture(e.pointerId);
    renderRack(); renderRackSide();
  }
  function knobVal(id) { return id === 'bpm' ? (st.rack.bpm - 60) / 120 : id === 'vol' ? st.rack.vol : rackPots()[id]; }
  function setKnob(id, v) {
    if (id === 'bpm') st.rack.bpm = Math.round(60 + v * 120);
    else if (id === 'vol') st.rack.vol = v;
    else rackPots()[id] = v;
  }
  function rackMove(e) {
    if (rk.knob) {
      const v = Math.max(0, Math.min(1, rk.knob.v + (rk.knob.y - e.clientY) / 180));
      setKnob(rk.knob.id, v);
      const k = R.KNOBS.find(x => x.id === rk.knob.id);
      if (rk.knob.el) rk.knob.el.setAttribute('transform', R.knobTransform(k, v));
      if (rk.knob.id === 'bpm') { const tx = $('rack').querySelector('text[x="72"][y="256"]'); if (tx) tx.textContent = st.rack.bpm; }
      return;
    }
    if (!rk.drag) return;
    const p = svgPoint($('rack'), e);
    rk.drag.to = { x: p.x, y: p.y }; rk.drag.moved = true;
    renderRack();
  }
  function rackUp(e) {
    if (rk.knob) { rk.knob = null; saveRack(); if (st.build.done) saveBuild(); renderRack(); return; }
    if (!rk.drag) return;
    const dr = rk.drag; rk.drag = null;
    const target = jackAt(e);
    if (target && target !== dr.from.id && !(kickLocked() && target.startsWith('kick'))) {
      const a = R.JACKS.find(j => j.id === dr.from.id), b = R.JACKS.find(j => j.id === target);
      if (a && b && a.dir !== b.dir) {
        const out = a.dir === 'out' ? a.id : b.id, inn = a.dir === 'in' ? a.id : b.id;
        st.rack.cables = st.rack.cables.filter(c => c.a !== inn && c.b !== inn && c.a !== out && c.b !== out);
        st.rack.cables.push({ a: out, b: inn, col: (st.rack.colN = ((st.rack.colN || 0) + 1)) });
      } else toast(i18n.getLang() === 'de' ? 'Ausgang mit Eingang verbinden.' : 'Connect an output to an input.');
    }
    saveRack(); renderRack(); renderRackSide();
  }

  // ---------- events ----------
  function setMode(m) {
    st.mode = m; save('mode', m); st.selected = null; st.trayPick = null; viewStep = null;
    if (m !== 'rack' && rk.timer) rackRun(false);
    render();
    if (m === 'build' || m === 'test') drawScope(null);
  }
  document.addEventListener('click', e => {
    const el = e.target;
    if (el.closest('#tabs button')) { setMode(el.closest('#tabs button').dataset.mode); return; }
    const go = el.closest('[data-go]'); if (go) { setMode(go.dataset.go); return; }
    if (el.id === 'langBtn') { i18n.setLang(i18n.getLang() === 'de' ? 'en' : 'de'); render(); return; }
    if (el.id === 'helpBtn') { $('modalBody').innerHTML = `<h3>D1Y</h3><p>${esc(t('helpText'))}</p>`; $('modalClose').textContent = t('close'); $('modal').hidden = false; return; }
    if (el.id === 'modalClose' || el.id === 'modal') { $('modal').hidden = true; return; }
    if (el.closest('#trigBtn')) { trigger(); return; }
    // build
    const dot = el.closest('.dots button');
    if (dot) { const n = +dot.dataset.step; viewStep = n === st.build.step && !st.build.done ? null : n; if (st.build.done && n === C.STEPS) viewStep = null; renderBuildSide(); return; }
    if (el.id === 'nextStep') { st.build.step = Math.min(C.STEPS, st.build.step + 1); viewStep = null; saveBuild(); renderBoard(); renderBuildSide(); updateProbeLabel(); return; }
    if (el.id === 'backCur') { viewStep = null; renderBuildSide(); return; }
    if (el.id === 'goRack') { setMode('rack'); return; }
    if (el.id === 'restart') { if (confirmRestart()) { st.build = { board: C.emptyBoard(), step: 1, done: false }; st.selected = null; saveBuild(); render(); } return; }
    if (inspectorEvents(e)) return;
    // test
    const tk = el.closest('[data-task]'); if (tk) { selectTask(tk.dataset.task); drawScope(null); setMeasure(''); return; }
    if (el.id === 'showHint') { st.hintShown[st.task] = true; renderTestSide(); return; }
    if (el.id === 'resetTask') { st.taskBoards[st.task] = T.startBoard(T.TASKS.find(k => k.id === st.task)); st.selected = null; afterTestChange(); return; }
    if (el.id === 'playTarget' || el.id === 'playMine') {
      const task = T.TASKS.find(k => k.id === st.task);
      const b = el.id === 'playTarget' ? T.targetBoard(task) : curBoard();
      const d = C.analyze(b); const w = S.renderHit(d, 'jack'); play(w); drawScope(w, scopeSpan(d, 'jack')); setMeasure(measureText(d, 'jack', w));
      return;
    }
    // school
    const ls = el.closest('[data-listen]');
    if (ls && st.q) { const d = C.analyze(listenBoard(st.q[ls.dataset.listen])); play(S.renderHit(d, 'jack')); return; }
    const an = el.closest('[data-ans]'); if (an && !an.disabled) { answerQ(+an.dataset.ans); return; }
    if (el.id === 'nextQ') { st.q = null; renderSchool(); return; }
    if (el.id === 'resetSchool') { st.school = SC.newState(); st.q = null; save('school', st.school); renderSchool(); return; }
    // rack
    if (el.id === 'borrow') { st.rack.borrowed = true; saveRack(); renderRack(); renderRackSide(); return; }
  });
  function confirmRestart() { try { return window.confirm(t('restartQ')); } catch (e) { return true; } }
  document.addEventListener('change', e => {
    if (e.target.id === 'valSel' && st.selected) { curBoard().parts[st.selected].value = e.target.value; changed(); trigger(); }
  });
  document.addEventListener('keydown', e => {
    if (e.target.matches && e.target.matches('input, select, textarea')) return;
    if (e.code === 'Space') { e.preventDefault(); if (st.mode === 'rack') rackRun(!rk.timer); else trigger(); }
    if (st.mode === 'school' && /^[1-4]$/.test(e.key)) answerQ(+e.key - 1);
    if (st.mode === 'school' && e.key === 'Enter' && st.qAnswered != null) { st.q = null; renderSchool(); }
    if (e.key === 'Escape') { $('modal').hidden = true; if (st.selected) { st.selected = null; render(); } }
  });
  const board = $('board');
  board.addEventListener('pointerdown', boardDown);
  board.addEventListener('pointermove', boardMove);
  board.addEventListener('pointerup', boardUp);
  board.addEventListener('pointercancel', () => { potDrag = null; });
  $('side').addEventListener('pointerdown', trayDown);
  $('side').addEventListener('pointermove', trayMove);
  $('side').addEventListener('pointerup', trayUp);
  const rack = $('rack');
  rack.addEventListener('pointerdown', rackDown);
  rack.addEventListener('pointermove', rackMove);
  rack.addEventListener('pointerup', rackUp);
  rack.addEventListener('pointercancel', () => { rk.drag = null; rk.knob = null; renderRack(); });

  // ---------- start ----------
  $('gdefs').innerHTML = A.defs();
  render();
  drawScope(null);
  window.D1Y.app = { st, render, setMode, trigger }; // handy for testing
})();
