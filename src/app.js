// D1Y – the app: kits, modes BUILD / TEST / SCHOOL / RACK, audio, scope, interaction.
(function () {
  'use strict';
  const { circuit: C, synth: S, art: A, lessons: LS, school: SC, challenges: T, rack: R, i18n } = window.D1Y;
  const { t, tr } = i18n;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const L2 = (en, de) => i18n.getLang() === 'de' ? de : en;

  // ---------- persistence (browser storage can be blocked: never crash) ----------
  function load(k, def) { try { const v = localStorage.getItem('d1y.' + k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
  function save(k, v) { try { localStorage.setItem('d1y.' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  function validBoard(k, b) { return b && b.parts && b.pots && k.PARTS.every(p => b.parts[p.ref]); }

  const st = {
    mode: load('mode', 'build'),
    kit: load('kit', 'kick'),
    builds: load('builds', {}),
    school: load('school', null) || SC.newState(),
    scores: load('scores', {}),
    rack: load('rack2', null),
    tasks: {}, taskBoards: {}, hintShown: {},
    selected: null, trayPick: null, probe: 'jack', q: null, qAnswered: null, just: null,
  };
  // carry over a KICK built with 0.1.0
  const old = load('build', null);
  if (old && !st.builds.kick && old.board) { old.board.kit = 'kick'; st.builds.kick = old; }
  for (const key of Object.keys(st.scores)) if (!key.includes(':')) { st.scores['kick:' + key] = st.scores[key]; delete st.scores[key]; }
  for (const k of C.kits()) {
    const b = st.builds[k.id];
    if (!b || !validBoard(k, b.board)) st.builds[k.id] = { board: C.emptyBoard(k), step: 1, done: false };
    st.builds[k.id].board.kit = k.id;
    if (st.builds[k.id].board.seed == null) st.builds[k.id].board.seed = C.newSeed(); // your own parts, your own tolerances
    for (const r in k.POTS) if (st.builds[k.id].board.pots[r] == null) st.builds[k.id].board.pots[r] = k.POTS[r];
  }
  if (!C.kit(st.kit)) st.kit = 'kick';
  if (!['build', 'test', 'school', 'rack'].includes(st.mode)) st.mode = 'build';
  if (!st.rack || !Array.isArray(st.rack.lanes)) {
    const four = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], back = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], off = [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0], fm = [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0];
    st.rack = { bpm: 122, vol: 0.8, lane: 0, lanes: [four, back, off, fm].map(a => a.map(Boolean)), cables: [], colN: 0, borrowed: {}, boards: {} };
  }
  const K = () => C.kit(st.kit);
  const build = () => st.builds[st.kit];
  const saveBuilds = () => save('builds', st.builds);
  const saveRack = () => save('rack2', st.rack);
  function benchBoards() {
    window.D1Y.benchBoards = {};
    for (const id of ['kick', 'hats']) if (st.builds[id].done) window.D1Y.benchBoards[id] = st.builds[id].board;
  }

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

  const take = () => Math.floor(Math.random() * 1e9); // every hit is a new take

  // ---------- helpers ----------
  function toast(msg) { const el = $('toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toast.tm); toast.tm = setTimeout(() => el.classList.remove('show'), 2600); }
  function taskKey() { return st.kit + ':' + (st.tasks[st.kit] || ''); }
  function curBoard() { return st.mode === 'test' && st.tasks[st.kit] ? st.taskBoards[taskKey()] : build().board; }
  function curTask() { return T.find(st.kit, st.tasks[st.kit]); }
  const icons = {};
  function icon(kind, value) { const k = kind + '|' + value; return icons[k] || (icons[k] = A.icon(kind, value, { noDefs: true })); }
  function svgPoint(svg, e) { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); }
  function partsOfStep(n) { return K().PARTS.filter(p => p.step === n); }
  function lesson(k, i) { return k.LESSONS[i] || LS.POWER_TRIG; }
  const editable = () => build().done || st.mode === 'test';

  // ---------- header ----------
  function renderHeader() {
    document.documentElement.lang = i18n.getLang();
    $('tagline').textContent = t('tagline');
    document.querySelectorAll('#tabs button').forEach(b => { b.textContent = t(b.dataset.mode); b.classList.toggle('on', b.dataset.mode === st.mode); });
    const showKit = st.mode === 'build' || st.mode === 'test';
    $('kits').innerHTML = C.kits().map(k => `<button class="kit ${showKit && k.id === st.kit ? 'on' : ''}" data-kit="${k.id}">${k.name}${st.builds[k.id].done ? ' ✓' : ''}</button>`).join('');
    $('langBtn').textContent = i18n.getLang() === 'de' ? 'EN' : 'DE';
    $('trigHint').textContent = t('trigHint');
    $('foot').innerHTML = `D1Y v${esc(window.D1Y_VERSION || '')} · ${esc(t('footer'))} · <a href="https://swtdr34mz-afk.github.io/SWTD.audio/" target="_blank" rel="noopener">SWTD AUDIO</a> · <a href="https://discord.gg/38wPnGZb7" target="_blank" rel="noopener">Discord</a> · <a href="https://ko-fi.com/swtdr34mz" target="_blank" rel="noopener">Ko-fi</a>`;
  }

  function render() {
    renderHeader();
    benchBoards();
    const m = st.mode;
    const show = (id, on) => $(id).toggleAttribute('hidden', !on); // SVG elements have no .hidden property
    show('board', m === 'build' || m === 'test');
    show('rack', m === 'rack');
    show('schoolStage', m === 'school');
    show('bench', m !== 'school');
    document.querySelector('.layout').classList.toggle('wide', m === 'rack');
    $('trigBtn').querySelector('span').textContent = K().loop && (m === 'build' || m === 'test') ? '▶ LOOP' : 'TRIG';
    if (m === 'build') { renderBoard(); renderBuildSide(); }
    else if (m === 'test') { if (!st.tasks[st.kit]) selectTask(firstOpenTask(), true); renderBoard(); renderTestSide(); }
    else if (m === 'school') { renderSchool(); }
    else if (m === 'rack') { renderRack(); renderRackSide(); }
    updateProbeLabel();
  }

  // ---------- board ----------
  function boardOpts() {
    const b = curBoard(), k = K();
    const d = C.analyze(k, b);
    const hl = new Set();
    let clickable;
    if (st.mode === 'build' && !build().done) {
      for (const p of partsOfStep(build().step)) if (!b.parts[p.ref].placed) hl.add(p.ref);
      clickable = p => p.step === build().step && !b.parts[p.ref].placed;
    } else clickable = p => !b.parts[p.ref].placed && st.mode === 'test';
    const probe = st.mode === 'test' ? st.probe : (d.reach === 'jack' ? null : d.reach);
    return { d, highlight: hl, selected: st.selected || st.trayPick, clickable, probe, noDefs: true };
  }
  function renderBoard() {
    const svg = $('board');
    svg.innerHTML = A.scene(curBoard(), boardOpts());
    if (st.just) {
      const g = svg.querySelector(`[data-ref="${st.just}"]`);
      if (g) { g.classList.add('just'); smoke(svg, K().BY_REF[st.just]); }
      st.just = null;
    }
  }
  function redrawPart(ref) {
    const svg = $('board');
    const old = svg.querySelector(`[data-ref="${ref}"]`);
    if (!old) return renderBoard();
    const tmp = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    tmp.innerHTML = A.fpGroup(K().BY_REF[ref], curBoard(), boardOpts());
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

  function placePart(ref) {
    const b = curBoard(), k = K(), p = k.BY_REF[ref], B = build();
    if (st.mode === 'build' && !B.done) {
      if (b.parts[ref].placed) return;
      if (p.step !== B.step) { toast(`${t('notYet')} ${p.step}.`); return; }
      b.parts[ref].placed = true; b.parts[ref].flipped = false; b.parts[ref].value = p.value;
      st.just = ref; st.trayPick = null;
      const stepComplete = C.stepDone(k, b, B.step);
      if (stepComplete && B.step === k.STEPS) B.done = true;
      saveBuilds(); renderBoard(); renderBuildSide(); renderHeader(); updateProbeLabel();
      if (stepComplete) setTimeout(trigger, 450);
      return;
    }
    if (st.mode === 'test') { b.parts[ref].placed = true; st.just = ref; st.selected = ref; afterTestChange(); }
  }

  let potDrag = null;
  function boardDown(e) {
    const tp = e.target.closest('.tp');
    if (tp && st.mode === 'test') { st.probe = tp.dataset.tp; renderBoard(); updateProbeLabel(); trigger(); return; }
    const g = e.target.closest('.fp'); if (!g) { if (st.selected) { st.selected = null; render(); } return; }
    const ref = g.dataset.ref, p = K().BY_REF[ref], b = curBoard();
    if (p.kind === 'toggle' && b.parts[ref].placed) {
      b.pots[ref] = b.pots[ref] ? 0 : 1;
      redrawPart(ref);
      if (st.mode === 'build') { saveBuilds(); renderBuildSide(); } else afterTestChange(true);
      renderBoard(); trigger();
      return;
    }
    if (p.kind === 'pot' && b.parts[ref].placed && editable()) {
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
    const v = Math.max(0, Math.min(1, potDrag.v + (potDrag.y - e.clientY) / 180));
    if (Math.abs(potDrag.y - e.clientY) > 2) potDrag.moved = true;
    curBoard().pots[potDrag.ref] = v;
    redrawPart(potDrag.ref);
  }
  function boardUp() {
    if (!potDrag) return;
    const ref = potDrag.ref, moved = potDrag.moved; potDrag = null;
    if (!moved) { st.selected = st.selected === ref ? null : ref; renderBoard(); }
    if (st.mode === 'build') { saveBuilds(); renderBuildSide(); } else afterTestChange(true);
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
      const p = K().BY_REF[trayDrag.ref];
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
  let viewStep = null;
  function partLabel(p) { if (p.label && p.kind !== 'toggle') return p.label; const v = C.parseValue(p.value); return isFinite(v) && unitOf(p) ? C.fmtValue(v, unitOf(p)) : (p.value || p.label || ''); }
  function unitOf(p) { return p.kind === 'res' || p.kind === 'pot' ? 'Ω' : (p.kind === 'film' || p.kind === 'cer' || p.kind === 'elec') ? 'F' : ''; }
  function renderBuildSide() {
    const k = K(), B = build(), b = B.board, cur = B.step;
    const shown = viewStep || cur;
    const Ls = lesson(k, shown - 1);
    let h = `<h2>${t('build')} · ${k.name}</h2><div class="dots">`;
    for (let i = 1; i <= k.STEPS; i++) {
      const done = C.stepDone(k, b, i);
      h += `<button data-step="${i}" class="${done ? 'done' : ''} ${i === shown ? 'cur' : ''}" ${i > cur ? 'disabled' : ''}>${i}</button>`;
    }
    h += `</div><h3>${t('step')} ${shown} · ${esc(tr(Ls.title))}</h3><p>${esc(tr(Ls.intro))}</p>`;
    const complete = C.stepDone(k, b, shown);
    if (!complete) {
      h += `<h2>${t('partsToPlace')}</h2><div class="tray" id="tray">`;
      for (const p of partsOfStep(shown)) {
        const used = b.parts[p.ref].placed;
        h += `<div class="pt ${used ? 'used' : ''} ${st.trayPick === p.ref ? 'sel' : ''}" data-ref="${p.ref}">${icon(p.kind, p.value)}<b>${p.ref}</b><span>${esc(partLabel(p))}</span></div>`;
      }
      h += `</div><p style="font-size:13px;color:var(--muted)">${esc(t('placeHint'))}</p>`;
    } else {
      h += `<div class="note good"><b>${shown === k.STEPS && B.done ? t('allDone') : t('stepDone')}</b><br>${esc(tr(Ls.done))}</div>`;
      if (shown === cur && cur < k.STEPS) h += `<div class="row"><button class="btn primary" id="nextStep">${t('next')} →</button></div>`;
      if (viewStep && viewStep !== cur) h += `<div class="row"><button class="btn" id="backCur">${t('step')} ${cur} →</button></div>`;
    }
    h += `<div class="note"><b>${t('tip')}:</b> ${esc(tr(Ls.tip))}</div>`;
    if (B.done && !viewStep) {
      const next = C.kits().find(x => !st.builds[x.id].done);
      h += `<div class="row"><button class="btn primary" id="goRack">${t('toRack')} →</button>${next ? `<button class="btn" data-kit="${next.id}">${t('nextKit')}: ${next.name} →</button>` : ''}</div>`;
      h += `<h2 style="margin-top:14px">${t('experiment')}</h2>`;
      h += st.selected ? inspector(st.selected, true) : `<p style="font-size:14px;color:var(--muted)">${esc(t('clickPart'))}</p>`;
      h += `<div class="row"><button class="btn small" id="restart">${t('restart')}</button></div>`;
    } else if (st.selected) h += inspector(st.selected, false);
    $('side').innerHTML = h;
  }

  function inspector(ref, edit) {
    const b = curBoard(), k = K(), p = k.BY_REF[ref], ps = b.parts[ref];
    let h = `<div class="insp"><div class="ttl">${icon(p.kind, ps.value)}<div><b>${p.ref}</b><span>${esc(tr(LS.KINDS[p.kind]))}${p.label ? ' · ' + esc(p.label) : ''}</span></div></div>`;
    h += `<p style="margin:8px 0;font-size:14px">${esc(tr(LS.role(k, ref)))}</p>`;
    if (!ps.placed) h += `<p class="warn">${t('noPart')}</p>`;
    if (edit) {
      if (ps.placed && p.choices) h += `<div class="row"><label>${t('value')} <select id="valSel">${p.choices.map(c => `<option ${c === ps.value ? 'selected' : ''} value="${c}">${C.fmtValue(C.parseValue(c), unitOf(p))}</option>`).join('')}</select></label></div>`;
      if (ps.placed && p.pol) h += `<div class="row"><span class="${ps.flipped ? 'warn' : 'ok'}">${ps.flipped ? t('orientationBad') : t('orientationOk')}</span><button class="btn small" id="flipBtn">${t('flip')}</button></div>`;
      h += `<div class="row">${ps.placed ? `<button class="btn small" id="desolder">${t('remove')}</button>` : `<button class="btn small" id="solderIn">${t('place')}</button>`}</div>`;
    }
    return h + '</div>';
  }
  function inspectorEvents(e) {
    const ref = st.selected; if (!ref) return false;
    const ps = curBoard().parts[ref];
    if (e.target.id === 'flipBtn') ps.flipped = !ps.flipped;
    else if (e.target.id === 'desolder') ps.placed = false;
    else if (e.target.id === 'solderIn') { ps.placed = true; st.just = ref; }
    else return false;
    changed();
    return true;
  }
  function changed() {
    if (st.mode === 'test') afterTestChange();
    else { saveBuilds(); renderBoard(); renderBuildSide(); updateProbeLabel(); }
  }

  // ---------- TEST mode ----------
  function firstOpenTask() { const all = T.tasks(st.kit); const x = all.find(k => !(st.scores[st.kit + ':' + k.id] >= 100)); return (x || all[0]).id; }
  function selectTask(id, quiet) {
    st.tasks[st.kit] = id; st.selected = null;
    const key = taskKey();
    if (!st.taskBoards[key]) st.taskBoards[key] = T.startBoard(st.kit, curTask());
    st.probe = 'jack';
    if (!quiet) render();
  }
  function afterTestChange(noBoard) {
    const task = curTask();
    const ev = T.evaluate(st.kit, task, curBoard());
    const key = taskKey(), before = st.scores[key] || 0;
    if (ev.score > before) { st.scores[key] = ev.score; save('scores', st.scores); }
    if (ev.done && before < 100) toast('✓ ' + t('solved'));
    if (!noBoard) renderBoard();
    renderTestSide(); updateProbeLabel();
  }
  function renderTestSide() {
    const task = curTask(), k = K();
    const ev = T.evaluate(st.kit, task, curBoard());
    const list = kind => T.tasks(st.kit).filter(x => x.kind === kind).map(x => {
      const sc = st.scores[st.kit + ':' + x.id] || 0;
      return `<button class="task ${x.id === task.id ? 'on' : ''}" data-task="${x.id}"><span>${esc(tr(x.title))}</span><span class="sc ${sc >= 100 ? 'full' : ''}">${sc >= 100 ? '✓' : sc ? sc + '%' : '–'}</span></button>`;
    }).join('');
    let h = `<h2>${t('test')} · ${k.name}</h2><h2>${t('targets')}</h2><div class="tasks">${list('target')}</div><h2>${t('repairs')}</h2><div class="tasks">${list('repair')}</div>`;
    h += `<h3>${esc(tr(task.title))}</h3><p>${esc(tr(task.brief))}</p>`;
    if (task.kind === 'target') {
      h += `<div class="row"><button class="btn" id="playTarget">${t('playTarget')}</button><button class="btn" id="playMine">${t('playMine')}</button></div>`;
      h += `<div class="meter"><i style="width:${ev.score}%"></i></div><div style="font-family:var(--mono);font-size:13px;color:var(--muted)">${t('match')}: ${ev.score}%</div>`;
      h += `<div class="stats">${k.stats(ev.d).map(([v, l]) => `<div><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div>`;
    } else h += `<p style="font-size:14px;color:var(--muted)">${esc(t('repairHelp'))}</p>`;
    if (ev.done) h += `<div class="note good"><b>✓ ${t('solved')}</b></div>`;
    h += st.hintShown[taskKey()] ? `<div class="note"><b>${t('hint')}:</b> ${esc(tr(task.hint))}</div>` : `<div class="row"><button class="btn small" id="showHint">${t('hint')}</button><button class="btn small" id="resetTask">${t('reset')}</button></div>`;
    h += st.selected ? inspector(st.selected, true) : `<p style="font-size:14px;color:var(--muted)">${esc(t('clickPart'))}</p>`;
    $('side').innerHTML = h;
  }

  // ---------- trigger + scope ----------
  function probeNode(d) { return st.mode === 'test' ? st.probe : (d.reach === 'none' ? 'none' : d.reach); }
  function trigger() {
    if (st.mode === 'rack') { rackManual(); return; }
    if (st.mode === 'school') return;
    const k = K(), d = C.analyze(k, curBoard());
    const node = probeNode(d);
    const btn = $('trigBtn'); btn.classList.add('hit'); setTimeout(() => btn.classList.remove('hit'), 140);
    if (node === 'none') { drawScope(null); setMeasure(''); toast(t('probeNone')); return; }
    const wave = S.renderHit(k, d, node, { hitSeed: take() });
    play(wave);
    drawScope(wave, scopeSpan(k, d, node));
    setMeasure(measureText(k, d, node, wave));
  }
  function scopeSpan(k, d, node) {
    if (node === 'trig') return Math.min(0.06, Math.max(0.005, (d.pulseTau || 0.001) * 8));
    if (k.loop) return node === 'clock' || node === 'pattern' ? 1.2 : 1.6;
    if (['osc', 'filt', 'car', 'mod', 'noise'].includes(node)) return 0.02;
    return Math.min(1.2, Math.max(0.12, (d.tau || 0.2) * 3.5));
  }
  function measureText(k, d, node, wave) {
    if (S.peak(wave) < 1e-4) return '<b>0 V</b>';
    if (node === 'trig') return `<b>${(d.pulseTau * 1000).toFixed(d.pulseTau < 0.001 ? 2 : 1)} ms</b> spike`;
    if (['osc', 'filt', 'car', 'mod', 'noise'].includes(node)) return `<b>${esc(t('steady'))}</b>`;
    const r = k.readout(d);
    return k.loop ? `<b>${esc(r)}</b>` : `<b>${esc(r)}</b>${r ? ' · ' : ''}${S.decayTime(wave, 48000).toFixed(2)} s`;
  }
  function setMeasure(h) { $('measure').innerHTML = h; }
  function updateProbeLabel() {
    if (st.mode === 'rack' || st.mode === 'school') { $('probeLabel').innerHTML = `${t('scopeTitle')}`; return; }
    const k = K(), d = C.analyze(k, curBoard());
    const node = probeNode(d);
    const tp = k.TESTPOINTS.find(x => x.node === node);
    const name = node === 'none' ? t('probeNone') : node === 'jack' ? t('probeJack') : tp ? tp.label : node;
    $('probeLabel').innerHTML = node === 'none' ? `${t('probe')}: ${esc(name)}` : `${t('probeAt')} <b>${esc(name)}</b>`;
  }
  function drawScope(wave, seconds) {
    const cv = $('scope'), g = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    g.fillStyle = '#0a0d0b'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(120, 160, 130, .13)'; g.lineWidth = 1;
    for (let x = 0; x <= 10; x++) { g.beginPath(); g.moveTo(x * w / 10, 0); g.lineTo(x * w / 10, h); g.stroke(); }
    for (let y = 0; y <= 4; y++) { g.beginPath(); g.moveTo(0, y * h / 4); g.lineTo(w, y * h / 4); g.stroke(); }
    g.strokeStyle = 'rgba(120, 160, 130, .3)'; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    if (!wave) return;
    const n = Math.min(wave.length, Math.round(48000 * seconds));
    g.save(); g.shadowColor = 'rgba(242, 169, 59, .8)'; g.shadowBlur = 8;
    g.strokeStyle = '#f6b44c'; g.lineWidth = 2; g.beginPath();
    for (let x = 0; x < w; x++) {
      const i = Math.floor(x / w * n), i2 = Math.max(i + 1, Math.floor((x + 1) / w * n));
      let mn = 1, mx = -1;
      for (let q = i; q < i2 && q < wave.length; q++) { mn = Math.min(mn, wave[q]); mx = Math.max(mx, wave[q]); }
      if (mx < mn) { mn = mx = 0; }
      const y1 = h / 2 - mx * h * 0.45, y2 = h / 2 - mn * h * 0.45;
      if (x === 0) g.moveTo(x, y1); g.lineTo(x, y1); g.lineTo(x, y2);
    }
    g.stroke(); g.restore();
    g.fillStyle = 'rgba(200, 220, 205, .6)'; g.font = '600 18px IBM Plex Mono, monospace';
    const div = seconds * 100;
    g.fillText((div < 10 ? div.toFixed(1) : Math.round(div)) + ' ms / div', 10, h - 10);
  }

  // ---------- SCHOOL ----------
  function renderSchool() {
    const s = st.school;
    if (!st.q) { st.q = SC.pick(s); st.qAnswered = null; }
    const q = st.q, lv = SC.level(s);
    let h = `<div class="qcard"><div class="qtop"><span>${t('level')} ${lv} · ${esc(tr(SC.RANKS[lv - 1]))}${q.kit ? ' · ' + C.kit(q.kit).name : ''}</span><span class="lvlbar">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= lv ? 'on' : ''}"></i>`).join('')}</span></div>`;
    h += `<div class="qtext">${esc(tr(q.q))}</div>`;
    if (q.type === 'bands') h += `<div class="qpic">${A.icon('res', String(q.value), { noDefs: true })}</div>`;
    let answers = q.a;
    if (q.type === 'listen') {
      h += `<div class="listen"><button class="btn" data-listen="A">${t('listenA')}</button><button class="btn" data-listen="B">${t('listenB')}</button></div>`;
      answers = [{ en: 'A', de: 'A' }, { en: 'B', de: 'B' }];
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
  function answerQ(i) {
    if (st.qAnswered != null || !st.q) return;
    st.qAnswered = i;
    SC.answer(st.school, st.q, i === st.q.ok);
    save('school', st.school);
    renderSchool();
  }

  // ---------- RACK ----------
  const MODS = R.layout();
  const rk = { timer: null, next: 0, step: 0, curStep: -1, seqNext: 0, seqIdx: -1, bufs: {}, drag: null, knob: null };
  function modBoard(id) {
    if (st.builds[id] && st.builds[id].done) return st.builds[id].board;
    if (st.rack.borrowed[id]) {
      if (!st.rack.boards[id]) { st.rack.boards[id] = C.fullBoard(C.kit(id)); st.rack.boards[id].seed = C.newSeed(); }
      return st.rack.boards[id];
    }
    return null;
  }
  const seqBoard = () => modBoard('seq');
  function isLocked(mid) { const m = MODS.find(x => x.id === mid); return !!(m && m.kit && !modBoard(m.kit)); }
  function rackKnob(id) {
    const [m, p] = id.split('.');
    if (id === 'step.bpm') return (st.rack.bpm - 60) / 120;
    if (id === 'mon.vol') return st.rack.vol;
    const b = modBoard(m === 'mix' ? 'seq' : m);
    return b ? (b.pots[p] == null ? 0.5 : b.pots[p]) : 0.5;
  }
  function setRackKnob(id, v) {
    const [m, p] = id.split('.');
    if (id === 'step.bpm') st.rack.bpm = Math.round(60 + v * 120);
    else if (id === 'mon.vol') st.rack.vol = v;
    else { const b = modBoard(m === 'mix' ? 'seq' : m); if (b) b.pots[p] = v; }
  }
  function rackToggle(id) { const [m, p] = id.split('.'); const b = modBoard(m); return !!(b && b.pots[p]); }
  function rackState() {
    const locked = {}, titles = {}, subs = {}, voiceKnobs = {}, voiceToggle = {};
    for (const m of MODS) {
      locked[m.id] = isLocked(m.id);
      if (R.VOICES.includes(m.id)) {
        const k = C.kit(m.id);
        titles[m.id] = k.name; subs[m.id] = st.builds[m.id].done ? 'D1Y · YOUR BUILD' : 'D1Y · BORROWED';
        voiceKnobs[m.id] = k.rack.knobs; if (k.rack.toggle) voiceToggle[m.id] = k.rack.toggle;
      }
    }
    return { mods: MODS, locked, titles, subs, voiceKnobs, voiceToggle, knob: rackKnob, toggle: rackToggle, bpm: st.rack.bpm, run: !!rk.timer, lane: st.rack.lane, lanes: st.rack.lanes, cables: st.rack.cables, colN: st.rack.colN };
  }
  function renderRack() { $('rack').innerHTML = R.scene(rackState(), rk.drag); }
  // routing
  const cableAt = id => st.rack.cables.find(c => c.a === id || c.b === id);
  const connected = (a, b) => st.rack.cables.some(c => (c.a === a && c.b === b) || (c.a === b && c.b === a));
  function trigTargets(outId) { return R.VOICES.filter(v => !isLocked(v) && connected(outId, v + '.trig')); }
  function voiceGain(v) {
    if (isLocked(v)) return 0;
    if (connected(v + '.out', 'mon.in')) return 1;
    if (isLocked('mix') || !connected('mix.out', 'mon.in')) return 0;
    for (let i = 1; i <= 4; i++) if (connected(v + '.out', 'mix.in' + i)) {
      const d = C.analyze(C.kit('seq'), seqBoard());
      if (!d.mixer && !d.mixClip) return 0;
      return Math.min(1.6, d.levels[i - 1] * d.gain);
    }
    return 0;
  }
  // a few different takes per voice, picked at random on every hit – never the same twice in a row
  function voiceBuf(v) {
    const b = modBoard(v); const key = JSON.stringify(b);
    if (!rk.bufs[v] || rk.bufs[v].key !== key) rk.bufs[v] = { key, takes: [], last: -1 };
    const pool = rk.bufs[v];
    let i = Math.floor(Math.random() * 6);
    if (i === pool.last) i = (i + 1) % 6;
    pool.last = i;
    if (!pool.takes[i]) { const k = C.kit(v); const w = S.renderHit(k, C.analyze(k, b), 'jack', { hitSeed: take() }); pool.takes[i] = { wave: w, buf: toBuffer(w) }; }
    return pool.takes[i];
  }
  function hit(v, when) {
    const g = voiceGain(v) * st.rack.vol;
    const delay = Math.max(0, (when - ac.currentTime) * 1000);
    const vb = g > 0 ? voiceBuf(v) : null;
    setTimeout(() => {
      R.setLed(v + '.led', true); setTimeout(() => R.setLed(v + '.led', false), 90);
      if (vb) { drawScope(vb.wave, 0.5); setMeasure(`<b>${C.kit(v).name}</b>`); }
    }, delay);
    if (vb) play(vb.buf, when, g);
  }
  function rackManual() { if (!audio()) return; let any = false; for (const v of R.VOICES) if (voiceGain(v) > 0) { hit(v, ac.currentTime + 0.01); any = true; } if (!any) toast(t('rackNoRoute')); }
  function seqTick(when) {
    const sb = seqBoard(); if (!sb) return;
    const d = C.analyze(C.kit('seq'), sb); if (!d.clk && !connected('step.clk', 'seq.clk')) return;
    rk.seqIdx = (rk.seqIdx + 1) % 4;
    const i = rk.seqIdx;
    setTimeout(() => { for (let j = 0; j < 4; j++) R.setLed('seq.led' + j, j === i); }, Math.max(0, (when - ac.currentTime) * 1000));
    if (d.seq && d.pattern[i]) for (const v of trigTargets('seq.trig')) hit(v, when);
  }
  function rackTick() {
    const spb = 60 / st.rack.bpm / 4, ahead = ac.currentTime + 0.12;
    while (rk.next < ahead) {
      const i = rk.step, when = rk.next;
      for (let j = 0; j < 4; j++) if (st.rack.lanes[j][i]) for (const v of trigTargets('step.o' + (j + 1))) hit(v, when);
      if (connected('step.clk', 'seq.clk')) seqTick(when);
      setTimeout(() => { R.setLed('step.s' + rk.curStep, false); rk.curStep = i; R.setLed('step.s' + i, true); }, Math.max(0, (when - ac.currentTime) * 1000));
      rk.next += spb; rk.step = (i + 1) % 16;
    }
    // your SEQ runs on its own 555 clock when nothing is patched into CLK
    const sb = seqBoard();
    if (sb && !connected('step.clk', 'seq.clk')) {
      const d = C.analyze(C.kit('seq'), sb);
      if (d.clk) while (rk.seqNext < ahead) { seqTick(rk.seqNext); rk.seqNext += 1 / d.rate; }
    }
  }
  function rackRun(on) {
    if (on && !rk.timer) {
      if (!audio()) return;
      rk.next = rk.seqNext = ac.currentTime + 0.06; rk.step = 0; rk.seqIdx = -1;
      rk.timer = setInterval(rackTick, 25);
    } else if (!on && rk.timer) {
      clearInterval(rk.timer); rk.timer = null; rk.curStep = -1;
    }
    renderRack(); renderRackSide();
  }
  function renderRackSide() {
    const routes = R.VOICES.filter(v => !isLocked(v)).map(v => {
      const trig = ['step.o1', 'step.o2', 'step.o3', 'step.o4', 'seq.trig'].find(o => connected(o, v + '.trig'));
      const g = voiceGain(v) > 0;
      return `<div class="note ${trig && g ? 'good' : ''}">${trig && g ? '✓' : '○'} ${C.kit(v).name}: ${trig ? esc(trig.replace('step.o', 'STEP ').replace('seq.trig', 'SEQ')) : '—'} → ${g ? (connected(v + '.out', 'mon.in') ? 'MONITOR' : 'MIX → MONITOR') : '—'}</div>`;
    }).join('');
    const lockedVoices = R.VOICES.filter(v => isLocked(v)).length;
    let h = `<h2>${t('rack')}</h2><p>${esc(t('rackHint'))}</p>${routes || `<div class="note bad">${esc(t('rackLocked'))}</div>`}`;
    if (lockedVoices) h += `<p style="font-size:13px;color:var(--muted)">${esc(t('rackBorrow'))}</p>`;
    h += `<p style="font-size:13px;color:var(--muted)">${esc(t('cableHint'))}</p><div class="row"><button class="btn small" id="unplugAll">${t('unplug')}</button></div>`;
    $('side').innerHTML = h;
  }
  function jackAt(e) { const el = document.elementFromPoint(e.clientX, e.clientY); const j = el && el.closest && el.closest('#rack [data-jack], #rack [data-plug]'); return j ? (j.dataset.jack || j.dataset.plug) : null; }
  const allJacks = () => [].concat(...MODS.filter(m => !isLocked(m.id)).map(m => m.jacks));
  function rackDown(e) {
    const svg = $('rack');
    const bo = e.target.closest('[data-borrow]'); if (bo) { st.rack.borrowed[bo.dataset.borrow] = true; saveRack(); renderRack(); renderRackSide(); return; }
    const bu = e.target.closest('[data-build]'); if (bu) { st.kit = bu.dataset.build; save('kit', st.kit); setMode('build'); return; }
    const kn = e.target.closest('[data-knob]');
    if (kn) { rk.knob = { id: kn.dataset.knob, y: e.clientY, v: rackKnob(kn.dataset.knob), el: kn.querySelector('.krot'), x: +kn.dataset.x, ky: +kn.dataset.y }; svg.setPointerCapture(e.pointerId); return; }
    const tg = e.target.closest('[data-toggle]');
    if (tg) { const [m, p] = tg.dataset.toggle.split('.'); const b = modBoard(m); if (b) { b.pots[p] = b.pots[p] ? 0 : 1; persistBoards(); renderRack(); } return; }
    const sb = e.target.closest('[data-step]');
    if (sb) { const i = +sb.dataset.step; st.rack.lanes[st.rack.lane][i] = !st.rack.lanes[st.rack.lane][i]; saveRack(); renderRack(); return; }
    const lb = e.target.closest('[data-lane]'); if (lb) { st.rack.lane = +lb.dataset.lane; saveRack(); renderRack(); return; }
    if (e.target.closest('[data-run]')) { rackRun(!rk.timer); return; }
    const plug = e.target.closest('[data-plug]'), jk = e.target.closest('[data-jack]');
    const id = plug ? plug.dataset.plug : jk ? jk.dataset.jack : null;
    if (!id) return;
    let from = id;
    const c = cableAt(id);
    if (c) { st.rack.cables = st.rack.cables.filter(x => x !== c); from = c.a === id ? c.b : c.a; saveRack(); }
    const j = allJacks().find(x => x.id === from);
    if (!j) return;
    const p = svgPoint(svg, e);
    rk.drag = { from: { x: j.x, y: j.y, id: from }, to: { x: p.x, y: p.y } };
    svg.setPointerCapture(e.pointerId);
    renderRack(); renderRackSide();
  }
  function persistBoards() { saveBuilds(); saveRack(); }
  function rackMove(e) {
    if (rk.knob) {
      const v = Math.max(0, Math.min(1, rk.knob.v + (rk.knob.y - e.clientY) / 180));
      setRackKnob(rk.knob.id, v);
      if (rk.knob.el) rk.knob.el.setAttribute('transform', R.knobTransform({ x: rk.knob.x, y: rk.knob.ky }, v));
      if (rk.knob.id === 'step.bpm') { const tx = $('bpmText'); if (tx) tx.textContent = st.rack.bpm; }
      return;
    }
    if (!rk.drag) return;
    const p = svgPoint($('rack'), e);
    rk.drag.to = { x: p.x, y: p.y };
    renderRack();
  }
  function rackUp(e) {
    if (rk.knob) { rk.knob = null; persistBoards(); renderRack(); return; }
    if (!rk.drag) return;
    const dr = rk.drag; rk.drag = null;
    const target = jackAt(e);
    if (target && target !== dr.from.id) {
      const a = allJacks().find(j => j.id === dr.from.id), b = allJacks().find(j => j.id === target);
      if (a && b && a.dir !== b.dir) {
        const out = a.dir === 'out' ? a.id : b.id, inn = a.dir === 'in' ? a.id : b.id;
        st.rack.cables = st.rack.cables.filter(c => c.a !== inn && c.b !== inn && c.a !== out && c.b !== out);
        st.rack.colN = (st.rack.colN || 0) + 1;
        st.rack.cables.push({ a: out, b: inn, col: st.rack.colN });
      } else if (a && b) toast(t('outToIn'));
    }
    saveRack(); renderRack(); renderRackSide();
  }

  // ---------- events ----------
  function setMode(m) {
    st.mode = m; save('mode', m); st.selected = null; st.trayPick = null; viewStep = null;
    if (m !== 'rack' && rk.timer) rackRun(false);
    render();
    drawScope(null); setMeasure('');
  }
  function setKit(id) {
    if (!C.kit(id)) return;
    st.kit = id; save('kit', id); st.selected = null; st.trayPick = null; viewStep = null;
    if (st.mode !== 'build' && st.mode !== 'test') st.mode = 'build';
    render(); drawScope(null); setMeasure('');
  }
  document.addEventListener('click', e => {
    const el = e.target;
    if (el.closest('#tabs button')) { setMode(el.closest('#tabs button').dataset.mode); return; }
    const kb = el.closest('[data-kit]'); if (kb && !el.closest('#rack')) { setKit(kb.dataset.kit); return; }
    if (el.id === 'langBtn') { i18n.setLang(i18n.getLang() === 'de' ? 'en' : 'de'); render(); return; }
    if (el.id === 'helpBtn') { $('modalBody').innerHTML = `<h3>D1Y</h3><p>${esc(t('helpText'))}</p>`; $('modalClose').textContent = t('close'); $('modal').hidden = false; return; }
    if (el.id === 'modalClose' || el.id === 'modal') { $('modal').hidden = true; return; }
    if (el.closest('#trigBtn')) { trigger(); return; }
    const dot = el.closest('.dots button');
    if (dot) { const n = +dot.dataset.step, B = build(); viewStep = (n === B.step && !B.done) || (B.done && n === K().STEPS) ? null : n; renderBuildSide(); return; }
    if (el.id === 'nextStep') { build().step = Math.min(K().STEPS, build().step + 1); viewStep = null; saveBuilds(); renderBoard(); renderBuildSide(); updateProbeLabel(); return; }
    if (el.id === 'backCur') { viewStep = null; renderBuildSide(); return; }
    if (el.id === 'goRack') { setMode('rack'); return; }
    if (el.id === 'restart') { if (confirmRestart()) { st.builds[st.kit] = { board: Object.assign(C.emptyBoard(K()), { seed: C.newSeed() }), step: 1, done: false }; st.selected = null; saveBuilds(); render(); } return; }
    if (inspectorEvents(e)) return;
    const tk = el.closest('[data-task]'); if (tk) { selectTask(tk.dataset.task); drawScope(null); setMeasure(''); return; }
    if (el.id === 'showHint') { st.hintShown[taskKey()] = true; renderTestSide(); return; }
    if (el.id === 'resetTask') { st.taskBoards[taskKey()] = T.startBoard(st.kit, curTask()); st.selected = null; afterTestChange(); return; }
    if (el.id === 'playTarget' || el.id === 'playMine') {
      const k = K(), b = el.id === 'playTarget' ? T.targetBoard(st.kit, curTask()) : curBoard();
      const d = C.analyze(k, b); const w = S.renderHit(k, d, 'jack', { hitSeed: take() }); play(w); drawScope(w, scopeSpan(k, d, 'jack')); setMeasure(measureText(k, d, 'jack', w));
      return;
    }
    const ls = el.closest('[data-listen]');
    if (ls && st.q) { const k = C.kit(st.q.kit || 'kick'); const w = S.renderHit(k, C.analyze(k, C.modBoard(k, st.q[ls.dataset.listen])), 'jack', { hitSeed: take() }); play(w); drawScope(w, scopeSpan(k, C.analyze(k, C.modBoard(k, st.q[ls.dataset.listen])), 'jack')); return; }
    const an = el.closest('[data-ans]'); if (an && !an.disabled) { answerQ(+an.dataset.ans); return; }
    if (el.id === 'nextQ') { st.q = null; renderSchool(); return; }
    if (el.id === 'resetSchool') { st.school = SC.newState(); st.q = null; save('school', st.school); renderSchool(); return; }
    if (el.id === 'unplugAll') { st.rack.cables = []; saveRack(); renderRack(); renderRackSide(); return; }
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
  rack.setAttribute('viewBox', `0 0 ${R.W} ${R.H}`);
  rack.addEventListener('pointerdown', rackDown);
  rack.addEventListener('pointermove', rackMove);
  rack.addEventListener('pointerup', rackUp);
  rack.addEventListener('pointercancel', () => { rk.drag = null; rk.knob = null; renderRack(); });

  // ---------- start ----------
  $('gdefs').innerHTML = A.defs();
  render();
  drawScope(null);
  window.D1Y.app = { st, render, setMode, setKit, trigger, rk };
})();
