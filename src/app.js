// D1Y – the app: kits, modes BUILD / TEST / SCHOOL / RACK, audio, scope, interaction.
(function () {
  'use strict';
  const { circuit: C, synth: S, art: A, lessons: LS, school: SC, challenges: T, rack: R, engage: E, midi: MI, chaos: CH, i18n } = window.D1Y;
  const { t, tr } = i18n;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const L2 = (en, de) => i18n.getLang() === 'de' ? de : en;

  // ---------- persistence (browser storage can be blocked: never crash) ----------
  function load(k, def) { try { const v = localStorage.getItem('d1y.' + k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
  function save(k, v) { try { localStorage.setItem('d1y.' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } if (k !== 'badges' && k !== 'mode' && k !== 'kit') queueBadges(); }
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
  if (!['build', 'test', 'school', 'rack', 'underground'].includes(st.mode)) st.mode = 'build';
  st.found = load('found', {});
  st.daily = load('daily', null) || E.newStreak();
  st.stats = load('stats', {});
  st.dailyOn = null;
  st.ugStress = {}; st.ugTool = 'wire'; st.ugHand = null; st.ugSel = null;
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
  function toast(msg, ms) { const el = $('toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toast.tm); toast.tm = setTimeout(() => el.classList.remove('show'), ms || 2600); }
  const dailyActive = () => st.dailyOn && st.mode === 'test' && st.kit === st.dailyOn.kit;
  function taskKey() { return dailyActive() ? 'daily:' + st.dailyOn.day : st.kit + ':' + (st.tasks[st.kit] || ''); }
  function curBoard() { return st.mode === 'test' && (dailyActive() || st.tasks[st.kit]) ? st.taskBoards[taskKey()] : build().board; }
  const UG = () => st.mode === 'underground';
  function curTask() { return dailyActive() ? T.find(st.kit, st.dailyOn.id) : T.find(st.kit, st.tasks[st.kit]); }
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
    const showKit = st.mode === 'build' || st.mode === 'test' || st.mode === 'underground';
    $('kits').innerHTML = C.kits().map(k => `<button class="kit ${showKit && k.id === st.kit ? 'on' : ''}" data-kit="${k.id}">${k.name}${st.builds[k.id].done ? ' ✓' : ''}</button>`).join('');
    $('langBtn').textContent = i18n.getLang() === 'de' ? 'EN' : 'DE';
    const today = E.dayKey(), ls = E.liveStreak(st.daily, today), doneToday = st.daily.last === today;
    $('dailyBtn').innerHTML = `${flameSvg(doneToday)}<span>${t('dailyShort')}</span><b>${ls}</b>`;
    $('dailyBtn').classList.toggle('done', doneToday);
    $('dailyBtn').title = doneToday ? t('dailyDoneTip') : t('dailyTip');
    const rk2 = E.rank(E.facts(factState())), nb = E.earned(E.facts(factState())).length;
    $('rankBtn').innerHTML = `${ironSvg(rk2.level)}<span class="rn">${esc(tr(rk2.name))}</span><span class="rb">${nb}/${E.BADGES.length}</span>`;
    $('rankBtn').title = t('rankTip');
    $('trigHint').textContent = t('trigHint');
    $('foot').innerHTML = `D1Y v${esc(window.D1Y_VERSION || '')} · ${esc(t('footer'))} · <a href="https://swtdr34mz-afk.github.io/SWTD.audio/" target="_blank" rel="noopener">SWTD AUDIO</a> · <a href="https://discord.gg/QEp8KqBcdG" target="_blank" rel="noopener">Discord</a> · <a href="https://ko-fi.com/swtdr34mz" target="_blank" rel="noopener">Ko-fi</a>`;
  }

  function render() {
    renderHeader();
    benchBoards();
    const m = st.mode;
    const show = (id, on) => $(id).toggleAttribute('hidden', !on); // SVG elements have no .hidden property
    show('board', m === 'build' || m === 'test' || m === 'underground');
    show('rack', m === 'rack');
    show('schoolStage', m === 'school');
    show('bench', m !== 'school');
    document.querySelector('.layout').classList.toggle('wide', m === 'rack');
    $('trigBtn').querySelector('span').textContent = K().loop && (m === 'build' || m === 'test') ? '▶ LOOP' : 'TRIG';
    if (m === 'build') { renderBoard(); renderBuildSide(); }
    else if (m === 'test') { if (!st.tasks[st.kit] && !dailyActive()) selectTask(firstOpenTask(), true); renderBoard(); renderTestSide(); }
    else if (m === 'school') { renderSchool(); }
    else if (m === 'underground') { renderBoard(); renderUndergroundSide(); }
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
    return { d, highlight: hl, selected: UG() ? st.ugSel : st.selected || st.trayPick, clickable, probe, noDefs: true, underground: UG() && build().done };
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

  let potDrag = null, bendDrag = null;
  function boardDown(e) {
    if (UG()) {
      if (!build().done) return;
      const mp = e.target.closest('.modpad');
      if (mp) { toggleMod(mp.dataset.mod); return; }
      const bw = e.target.closest('.bendwire');
      if (bw) { build().board.bends.splice(+bw.dataset.wire, 1); afterUgChange(); return; }
      const bp = e.target.closest('.bend');
      const fp = e.target.closest('.fp');
      if (fp && st.ugHand && !bp) { ugHeat(fp.dataset.ref); return; }
      if (fp && !bp) {
        const ref = fp.dataset.ref, p = K().BY_REF[ref], b = build().board;
        if (p.kind === 'pot' && b.parts[ref].placed && !(b.ug && b.ug.burnt && b.ug.burnt[ref])) {
          potDrag = { ref, y: e.clientY, v: b.pots[ref], moved: false }; $('board').setPointerCapture(e.pointerId); return;
        }
        if (p.kind === 'toggle' && b.parts[ref].placed) { b.pots[ref] = b.pots[ref] ? 0 : 1; saveBuilds(); renderBoard(); trigger(); return; }
        st.ugSel = st.ugSel === ref ? null : ref; renderBoard(); renderUndergroundSide(); return;
      }
      if (bp) {
        const sp = A.modSpots(K()).bends[+bp.dataset.bend];
        bendDrag = { from: +bp.dataset.bend, x: sp.x, y: sp.y };
        const ln = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        ln.setAttribute('fill', 'none'); ln.setAttribute('stroke', '#c48bff'); ln.setAttribute('stroke-width', '3'); ln.setAttribute('stroke-dasharray', '6 4');
        $('board').appendChild(ln); bendDrag.el = ln;
        $('board').setPointerCapture(e.pointerId);
        return;
      }
    }
    const tp = e.target.closest('.tp');
    if (tp && st.mode === 'test') { st.probe = tp.dataset.tp; renderBoard(); updateProbeLabel(); trigger(); return; }
    const g = e.target.closest('.fp'); if (!g) { if (st.selected) { st.selected = null; render(); } return; }
    const ref = g.dataset.ref, p = K().BY_REF[ref], b = curBoard();
    if (p.kind === 'toggle' && b.parts[ref].placed) {
      b.pots[ref] = b.pots[ref] ? 0 : 1;
      redrawPart(ref);
      if (st.mode === 'build' || UG()) { saveBuilds(); if (!UG()) renderBuildSide(); } else afterTestChange(true);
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
    if (bendDrag) { const p = svgPoint($('board'), e); bendDrag.el.setAttribute('d', `M${bendDrag.x} ${bendDrag.y} L${p.x} ${p.y}`); return; }
    if (!potDrag) return;
    const v = Math.max(0, Math.min(1, potDrag.v + (potDrag.y - e.clientY) / 180));
    if (Math.abs(potDrag.y - e.clientY) > 2) potDrag.moved = true;
    curBoard().pots[potDrag.ref] = v;
    redrawPart(potDrag.ref);
  }
  function boardUp(e) {
    if (bendDrag) {
      const bd = bendDrag; bendDrag = null; bd.el.remove();
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const g = under && under.closest && under.closest('#board .bend');
      if (g && +g.dataset.bend !== bd.from) {
        const a = bd.from, b = +g.dataset.bend, bends = build().board.bends || (build().board.bends = []);
        const i = bends.findIndex(p => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a));
        if (i >= 0) bends.splice(i, 1); else {
          const type = st.ugTool || 'wire';
          bends.push([a, b, type]);
          const fx = C.bendEffect(st.kit, a, b, type);
          const f = st.found[st.kit] || (st.found[st.kit] = {});
          const fk = fx.key + (type === 'wire' ? '' : '|' + type);
          const isNew = !f[fk]; f[fk] = fx.fx; save('found', st.found);
          chaosDid('bend:' + fx.fx + ':' + type);
          const head = `B${Math.min(a, b) + 1}–B${Math.max(a, b) + 1} · ${tr(TYPE_NAMES[type])}: `;
          if (fx.sense === 'ok') toast(head + tr(BEND_NAMES[fx.fx]) + (isNew ? ' ★' : ''));
          else toast((fx.sense === 'danger' ? '🔥 ' : '⚠ ') + head + tr(fx.why), 5200);
          if (fx.fx === 'dead') { const sp = A.modSpots(K()).bends; smoke($('board'), sp[a]); smoke($('board'), sp[b]); }
        }
        afterUgChange();
      }
      return;
    }
    if (!potDrag) return;
    const ref = potDrag.ref, moved = potDrag.moved; potDrag = null;
    if (!moved) { if (UG()) { st.ugSel = st.ugSel === ref ? null : ref; renderUndergroundSide(); } else st.selected = st.selected === ref ? null : ref; renderBoard(); }
    if (st.mode === 'build') { saveBuilds(); renderBuildSide(); } else if (UG()) { saveBuilds(); } else afterTestChange(true);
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

  // ---------- UNDERGROUND ----------
  const BEND_NAMES = {
    starve: { en: 'Power starve – the chip sputters', de: 'Power-Starve – der Chip stottert' },
    ring: { en: 'Ring mod – metal and robots', de: 'Ringmodulator – Metall und Roboter' },
    fold: { en: 'Wavefolder – the wave folds over itself', de: 'Wavefolder – die Welle faltet sich' },
    stutter: { en: 'Stutter – the trigger bounces', de: 'Stottern – der Trigger prellt' },
    scream: { en: 'Feedback scream – the output leaks back in', de: 'Feedback-Schrei – der Ausgang läuft zurück' },
    octdown: { en: 'Octave down – a flip-flop halves it', de: 'Oktave runter – ein Flipflop halbiert' },
    crush: { en: 'Bit crush – something counts in steps', de: 'Bitcrush – etwas zählt in Stufen' },
    short: { en: 'Dead short – just a pop. Pull it!', de: 'Kurzschluss – nur ein Plopp. Zieh ihn raus!' },
    warp: { en: 'Pitch warp – the timing gets drunk', de: 'Pitch-Warp – das Timing wird betrunken' },
    swell: { en: 'Reverse swell – it breathes in', de: 'Rückwärts – es atmet ein statt aus' },
    mute: { en: 'Choked – the signal goes to ground', de: 'Abgewürgt – das Signal geht auf Masse' },
    dull: { en: 'Darker and quieter – a load to ground', de: 'Dunkler und leiser – eine Last gegen Masse' },
    muffle: { en: 'Muffled – a cap to ground eats the top', de: 'Dumpf – ein Kondensator auf Masse frisst die Höhen' },
    rectify: { en: 'Rectified fuzz – half the wave is gone', de: 'Gleichgerichteter Fuzz – die halbe Welle ist weg' },
    slam: { en: 'Slammed into the rail – square and brutal', de: 'An die Versorgung geknallt – eckig und brutal' },
    bias: { en: 'Bias shift – lopsided overdrive', de: 'Arbeitspunkt verschoben – schiefe Verzerrung' },
    thump: { en: 'Thump – only the click comes through', de: 'Plopp – nur der Knacks kommt durch' },
    clipone: { en: 'One-sided clipping – the top gets flattened', de: 'Einseitiges Clipping – oben wird plattgedrückt' },
    sag: { en: 'Supply sag – it runs out of breath', de: 'Spannung sackt ab – ihm geht die Luft aus' },
    clean: { en: 'Decoupling – a cleaner supply, less hum', de: 'Abblocken – sauberere Versorgung, weniger Brummen' },
    dead: { en: 'Dead short – silence and smoke', de: 'Kurzschluss – Stille und Rauch' },
  };
  const TYPE_NAMES = {
    wire: { en: 'Wire', de: 'Draht' }, res: { en: '10k resistor', de: '10k-Widerstand' }, cap: { en: '100n capacitor', de: '100n-Kondensator' },
    diode: { en: 'Diode', de: 'Diode' }, ldr: { en: 'Photocell', de: 'Fotowiderstand' },
  };
  function toggleMod(id) {
    const b = build().board; b.mods = b.mods || {};
    if (b.mods[id] != null) delete b.mods[id]; else { b.mods[id] = 0.5; st.just = null; if (!st.stats.modded) { st.stats.modded = 1; save('stats', st.stats); } }
    afterUgChange();
  }
  function afterUgChange() { saveBuilds(); renderBoard(); renderUndergroundSide(); renderHeader(); trigger(); }
  function renderUndergroundSide() {
    const k = K(), B = build();
    let h = `<h2>${t('underground')} · ${k.name}</h2>`;
    if (!B.done) { $('side').innerHTML = h + `<div class="note bad">${esc(t('ugLocked'))}</div><div class="row"><button class="btn primary" data-go="build">${t('build')} →</button></div>`; return; }
    const b = B.board, mods = b.mods || {}, u = b.ug || {};
    const warn = CH.sanity(k, b);
    st.ugWarnKey = warn.map(w => w.key).join('|');
    // sanity check
    h += `<div class="sanity ${warn.some(w => w.level === 'danger') ? 'danger' : warn.length ? 'odd' : 'ok'}"><div class="sh"><b>${t('sanity')}</b><span>${warn.length ? warn.length + ' ' + t('issues') : '✓'}</span></div>`;
    h += warn.length ? warn.map(w => `<p class="w ${w.level}">${w.level === 'danger' ? '🔥' : '⚠'} ${esc(tr(w.text))}${w.burn ? ` <i>${t('hitsLeft').replace('{n}', Math.max(0, w.burn - (st.ugStress[w.key] || 0)))}</i>` : ''}</p>`).join('') : `<p class="w">${esc(t('allSane'))}</p>`;
    h += '</div>';
    // selected part
    if (st.ugSel) h += ugInspector(st.ugSel, warn);
    // tools
    h += `<h2>${t('ugTools')}</h2><p class="hint">${esc(t('ugToolsHelp'))}</p><div class="ugtools">${C.BEND_TYPES.map(ty => `<button class="ugt ${(st.ugTool || 'wire') === ty ? 'on' : ''}" data-ugtool="${ty}">${ugIcon(ty)}<span>${esc(tr(TYPE_NAMES[ty]))}</span></button>`).join('')}</div>`;
    h += `<div class="ugtools two"><button class="ugt ${st.ugHand === 'heat' ? 'on' : ''}" data-ughand="heat">${ugIcon('heat')}<span>${t('heatGun')}</span></button><button class="ugt ${st.ugHand === 'freeze' ? 'on' : ''}" data-ughand="freeze">${ugIcon('freeze')}<span>${t('freeze')}</span></button></div>`;
    if (st.ugHand) h += `<p class="hint amber">${esc(t(st.ugHand === 'heat' ? 'heatHelp' : 'freezeHelp'))}</p>`;
    const volt = u.volt == null ? 12 : u.volt;
    h += `<label class="slider volt">${t('supply')} <b id="voltVal" class="${volt >= 17 ? 'bad' : volt > 15 || volt < 6.5 ? 'odd' : ''}">${volt} V</b><input type="range" min="${CH.VOLT.min}" max="${CH.VOLT.max}" step="0.5" value="${volt}" data-ugvolt="1"></label>`;
    if ((b.bends || []).some(p => p[2] === 'ldr')) h += `<label class="slider">💡 ${t('lamp')} <input type="range" min="0" max="1" step="0.01" value="${u.lamp == null ? 0.5 : u.lamp}" data-uglamp="1"></label>`;
    h += `<div class="row"><button class="btn small primary" id="ugSurprise">🎲 ${t('surprise')}</button><button class="btn small" id="ugReset">${t('ugReset')}</button></div>`;
    // bends
    const f = st.found[k.id] || {};
    h += `<h2 style="margin-top:14px">${t('bends')} · ${Object.keys(f).length} ${t('found')}</h2><p style="font-size:14px;color:var(--muted)">${esc(t('bendHelp'))}</p>`;
    (b.bends || []).forEach((p, i) => {
      const fx = C.bendEffect(k.id, p[0], p[1], p[2]);
      h += `<div class="note ${fx.sense === 'danger' ? 'bad' : fx.sense === 'odd' ? 'oddn' : ''}"><b>B${Math.min(p[0], p[1]) + 1}–B${Math.max(p[0], p[1]) + 1}</b> <small>${esc(tr(TYPE_NAMES[fx.type]))}</small> ${esc(tr(BEND_NAMES[fx.fx]))} <button class="btn small" data-unbend="${i}" style="float:right">✕</button></div>`;
    });
    // mods
    h += `<h2 style="margin-top:14px">${t('mods')}</h2>`;
    for (const m of k.MODS) {
      const on = mods[m.id] != null;
      h += `<div class="insp ugmod ${on ? 'on' : ''}"><div class="row" style="justify-content:space-between;margin:0"><b style="font-size:16px">${esc(tr(m.title))}</b><button class="btn small ${on ? '' : 'primary'}" data-togglemod="${m.id}">${on ? t('uninstall') : t('install')}</button></div>`;
      h += `<p class="forum">${esc(tr(m.note))}</p>`;
      if (m.warn) h += `<p class="warn" style="font-size:13px;margin:0 0 8px">⚠ ${t('warning')}: ${esc(tr(m.warn))}</p>`;
      if (on && m.kind === 'trim') h += `<label class="slider">${t('amount')} <input type="range" min="0" max="1" step="0.01" value="${mods[m.id]}" data-modval="${m.id}"></label>`;
      h += '</div>';
    }
    h += `<p style="font-size:13px;color:var(--muted)">${esc(t('ugIntro'))}</p>`;
    const keep = $('side').scrollTop;
    $('side').innerHTML = h;
    $('side').scrollTop = keep;
  }
  function ugIcon(kind) {
    const I = {
      wire: '<path d="M3 16 C 8 2, 16 22, 21 8" stroke="#e8c547" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
      res: '<path d="M2 12h4M18 12h4" stroke="#aab" stroke-width="1.6"/><rect x="6" y="8.5" width="12" height="7" rx="3" fill="#d9c49a"/><rect x="8.5" y="8.5" width="1.4" height="7" fill="#7a3"/><rect x="11.5" y="8.5" width="1.4" height="7" fill="#222"/><rect x="14.5" y="8.5" width="1.4" height="7" fill="#c62"/>',
      cap: '<path d="M2 12h5M17 12h5" stroke="#aab" stroke-width="1.6"/><ellipse cx="12" cy="12" rx="6" ry="5.5" fill="#c9762f"/>',
      diode: '<path d="M2 12h4M18 12h4" stroke="#aab" stroke-width="1.6"/><rect x="6" y="9" width="12" height="6" rx="2" fill="#c55a3a" opacity=".85"/><rect x="14" y="9" width="2" height="6" fill="#111"/>',
      ldr: '<circle cx="12" cy="12" r="7" fill="#e6c58a"/><path d="M8 9h7v2h-7v2h7v2h-7" fill="none" stroke="#b3261e" stroke-width="1.2"/>',
      heat: '<path d="M4 15h9l3-3h5v5h-5l-3-2" fill="#c7612a"/><path d="M5 15v5h4v-5" fill="#333"/><path d="M21 9c1-2 0-3-1-4M18 8c1-2 0-3-1-4" stroke="#ff8a3d" stroke-width="1.4" fill="none"/>',
      freeze: '<rect x="8" y="7" width="8" height="14" rx="2" fill="#6fb6e8"/><rect x="10" y="3" width="4" height="4" fill="#ddd"/><path d="M18 5l3-2M18 7h4M18 9l3 2" stroke="#e8f6ff" stroke-width="1.2"/>',
    };
    return `<svg viewBox="0 0 24 24" width="24" height="24">${I[kind] || ''}</svg>`;
  }
  function ugInspector(ref, warn) {
    const k = K(), b = build().board, p = k.BY_REF[ref], ps = b.parts[ref], u = b.ug || {};
    const burnt = !!(u.burnt && u.burnt[ref]);
    let h = `<div class="insp ugsel"><div class="ttl">${icon(p.kind, ps.value)}<div><b>${p.ref}</b><span>${esc(tr(LS.KINDS[p.kind]))}${p.label ? ' · ' + esc(p.label) : ''}</span></div><button class="btn small" id="ugSelClose" style="margin-left:auto">✕</button></div>`;
    h += `<p style="margin:6px 0;font-size:13px;color:var(--muted)">${esc(tr(LS.role(k, ref)))}</p>`;
    if (burnt) h += `<p class="warn">🔥 ${t('isBurnt')}</p><div class="row"><button class="btn small primary" id="ugReplace">${t('replace')}</button></div>`;
    else if (ps.placed) {
      if (p.value != null && ['res', 'film', 'cer', 'elec', 'pot'].includes(p.kind)) {
        h += `<div class="row ugval"><input id="ugVal" value="${esc(ps.value)}" spellcheck="false"><button class="btn small" id="ugValSet">${t('set')}</button></div>`;
        h += `<div class="row ugmul">${[['0.01', '÷100'], ['0.1', '÷10'], ['10', '×10'], ['100', '×100']].map(([m, l]) => `<button class="btn small" data-ugmul="${m}">${l}</button>`).join('')}<button class="btn small" id="ugStock">${t('stock')} ${esc(p.value)}</button></div>`;
      }
      h += '<div class="row">';
      if (p.pol) h += `<button class="btn small" id="ugFlip">${ps.flipped ? t('flipBack') : t('flipIt')}</button>`;
      h += `<button class="btn small" id="ugPull">${t('pullOut')}</button></div>`;
    } else h += `<div class="row"><button class="btn small primary" id="ugSolder">${t('solderBack')}</button></div>`;
    const mine = warn.filter(w => w.ref === ref);
    if (mine.length) h += mine.map(w => `<p class="w ${w.level}">${w.level === 'danger' ? '🔥' : '⚠'} ${esc(tr(w.text))}</p>`).join('');
    return h + '</div>';
  }
  function ugBoard() { const b = build().board; b.ug = b.ug || {}; return b; }
  function chaosDid(key) {
    const set = st.stats.chaosSet || (st.stats.chaosSet = []);
    if (!set.includes(key)) { set.push(key); save('stats', st.stats); }
  }
  function ugHeat(ref) {
    const b = ugBoard(), p = K().BY_REF[ref];
    if (!b.parts[ref].placed) return;
    const heat = b.ug.heat || (b.ug.heat = {});
    const dir = st.ugHand === 'heat' ? 1 : -1;
    heat[ref] = Math.max(-1, Math.min(1, (heat[ref] || 0) + dir * 0.45));
    chaosDid(st.ugHand + ':' + p.kind);
    if (heat[ref] > 0.75 && p.kind === 'elec' && !(b.ug.dry && b.ug.dry[ref])) {
      (b.ug.dry || (b.ug.dry = {}))[ref] = true;
      toast('🔥 ' + t('driedOut').replace('{r}', ref), 4200); smoke($('board'), p);
    } else toast(`${st.ugHand === 'heat' ? '🔥' : '❄'} ${ref}: ${t(st.ugHand === 'heat' ? 'heated' : 'frozen')}`);
    coolStart();
    saveBuilds(); renderBoard(); renderUndergroundSide(); trigger();
  }
  let coolT = null;
  function coolStart() {
    if (coolT) return;
    coolT = setInterval(() => {
      let any = false;
      for (const id of Object.keys(st.builds)) {
        const u = st.builds[id].board.ug; if (!u || !u.heat) continue;
        for (const r of Object.keys(u.heat)) { u.heat[r] *= 0.88; if (Math.abs(u.heat[r]) < 0.05) delete u.heat[r]; else any = true; }
      }
      if (UG()) { renderBoard(); const w = CH.sanity(K(), build().board).map(x => x.key).join('|'); if (w !== st.ugWarnKey && !(document.activeElement && document.activeElement.id === 'ugVal')) renderUndergroundSide(); }
      if (!any) { clearInterval(coolT); coolT = null; saveBuilds(); }
    }, 900);
  }
  // dangerous states take their toll on every hit
  function ugStress() {
    const k = K(), b = ugBoard();
    const warn = CH.sanity(k, b);
    let burnt = null;
    for (const w of warn) {
      if (w.bend && w.level === 'danger') { const sp = A.modSpots(k).bends; for (const p of b.bends || []) { const i = C.bendEffect(k.id, p[0], p[1], p[2]); if (i.fx === 'dead') { smoke($('board'), sp[p[0]]); } } }
      if (!w.burn) continue;
      st.ugStress[w.key] = (st.ugStress[w.key] || 0) + 1;
      if (st.ugStress[w.key] >= w.burn) {
        const ref = w.ref || (k.PARTS.find(p => p.kind.startsWith('dip')) || {}).ref;
        if (!ref) continue;
        (b.ug.burnt || (b.ug.burnt = {}))[ref] = true;
        delete st.ugStress[w.key];
        burnt = ref;
        smoke($('board'), k.BY_REF[ref]); setTimeout(() => smoke($('board'), k.BY_REF[ref]), 350);
        st.stats.smoke = (st.stats.smoke || 0) + 1; save('stats', st.stats);
      }
    }
    if (burnt) { toast('💥 ' + t('burntNow').replace('{r}', burnt), 4200); saveBuilds(); renderBoard(); }
    if (burnt || warn.some(w => w.burn)) renderUndergroundSide();
  }

  // ---------- TEST mode ----------
  function firstOpenTask() { const all = T.tasks(st.kit); const x = all.find(k => !(st.scores[st.kit + ':' + k.id] >= 100)); return (x || all[0]).id; }
  function selectTask(id, quiet) {
    st.tasks[st.kit] = id; st.selected = null; st.dailyOn = null;
    const key = taskKey();
    if (!st.taskBoards[key]) st.taskBoards[key] = T.startBoard(st.kit, curTask());
    st.probe = 'jack';
    if (!quiet) render();
  }
  function afterTestChange(noBoard) {
    const task = curTask();
    const ev = T.evaluate(st.kit, task, curBoard());
    const key = taskKey(), before = st.scores[key] || 0;
    if (dailyActive()) {
      save('dailyBoard', { day: st.dailyOn.day, board: curBoard() });
      if (ev.done && E.markSolved(st.daily, st.dailyOn.day)) { save('daily', st.daily); toast('🔥 ' + t('dailyDone').replace('{n}', st.daily.streak)); renderHeader(); }
    } else {
      if (ev.score > before) { st.scores[key] = ev.score; save('scores', st.scores); }
      if (ev.done && before < 100) toast('✓ ' + t('solved'));
    }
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
    let h = '';
    if (dailyActive()) {
      const solved = st.daily.last === st.dailyOn.day;
      h += `<div class="dailyCard ${solved ? 'done' : ''}"><div class="dh">${flameSvg(solved)}<b>${t('dailyTitle')}</b><span>${esc(st.dailyOn.day)}</span></div><p>${esc(t('dailyHelp'))}</p><div class="stats"><div><b>${E.liveStreak(st.daily, E.dayKey())}</b><span>${t('streak').toUpperCase()}</span></div><div><b>${st.daily.best}</b><span>${t('best').toUpperCase()}</span></div><div><b>${st.daily.days}</b><span>${t('days').toUpperCase()}</span></div><div><b>${ev.score}%</b><span>${t('match').toUpperCase()}</span></div></div>${solved ? `<div class="note good"><b>✓ ${t('dailySolved')}</b></div>` : ''}</div>`;
    }
    h += `<h2>${t('test')} · ${k.name}</h2><h2>${t('targets')}</h2><div class="tasks">${list('target')}</div><h2>${t('repairs')}</h2><div class="tasks">${list('repair')}</div>`;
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
    if (UG() && build().done) setTimeout(ugStress, 60);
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
    const locked = {}, titles = {}, subs = {}, voiceKnobs = {}, voiceToggle = {}, modded = {};
    if (C.isModded(modBoard('seq'))) { modded.seq = true; modded.mix = true; }
    for (const m of MODS) {
      locked[m.id] = isLocked(m.id);
      if (R.VOICES.includes(m.id)) {
        const k = C.kit(m.id);
        titles[m.id] = k.name; subs[m.id] = st.builds[m.id].done ? 'D1Y · YOUR BUILD' : 'D1Y · BORROWED';
        if (C.isModded(modBoard(m.id))) modded[m.id] = true;
        voiceKnobs[m.id] = k.rack.knobs; if (k.rack.toggle) voiceToggle[m.id] = k.rack.toggle;
      }
    }
    return { modded, mods: MODS, locked, titles, subs, voiceKnobs, voiceToggle, knob: rackKnob, toggle: rackToggle, bpm: st.rack.bpm, run: !!rk.timer, ext: !!rk.ext || mc.sync === 'midi', learn: !!st.learnCC, learnKnob: rk.learnKnob, mapped: Object.values(mc.cc), lane: st.rack.lane, lanes: st.rack.lanes, cables: st.rack.cables, colN: st.rack.colN };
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
  function hit(v, when, vel) {
    const g = voiceGain(v) * st.rack.vol * (vel == null ? 1 : vel);
    const delay = Math.max(0, (when - ac.currentTime) * 1000);
    const vb = g > 0 ? voiceBuf(v) : null;
    setTimeout(() => {
      R.setLed(v + '.led', true); setTimeout(() => R.setLed(v + '.led', false), 90);
      if (vb) { drawScope(vb.wave, 0.5); setMeasure(`<b>${C.kit(v).name}</b>`); }
    }, delay);
    if (vb) play(vb.buf, when, g);
    if (vb && rec && when >= rec.t0) rec.events.push({ wave: vb.wave, at: when - rec.t0, gain: g * 0.85 });
  }
  function rackManual() { if (!audio()) return; let any = false; for (const v of R.VOICES) if (voiceGain(v) > 0) { hit(v, ac.currentTime + 0.01); any = true; } if (!any) toast(t('rackNoRoute')); }
  function seqTick(when) {
    const sb = seqBoard(); if (!sb) return;
    const d = C.analyze(C.kit('seq'), sb); if (!d.clk && !connected('step.clk', 'seq.clk')) return;
    rk.seqIdx = (rk.seqIdx + 1) % 4;
    const i = rk.seqIdx;
    setTimeout(() => { for (let j = 0; j < 4; j++) R.setLed('seq.led' + j, j === i); }, Math.max(0, (when - ac.currentTime) * 1000));
    if (d.skip && Math.random() < d.skip * 0.6) return; // noisy-clock mod
    const step = 60 / st.rack.bpm / 4, at = when + (d.swing && i % 2 === 1 ? step * d.swing * 0.5 : 0);
    if (d.seq && d.pattern[i]) {
      for (const v of trigTargets('seq.trig')) { hit(v, at); if (d.ratchet) { hit(v, at + step / 3); hit(v, at + 2 * step / 3); } }
      outTrig('seq', at); if (d.ratchet) { outTrig('seq', at + step / 3); outTrig('seq', at + 2 * step / 3); }
    }
  }
  // one 16th step of the STEP sequencer (internal clock or MIDI clock)
  function stepAt(i, when, spb) {
    for (let j = 0; j < 4; j++) if (st.rack.lanes[j][i]) {
      for (const v of trigTargets('step.o' + (j + 1))) hit(v, when);
      outTrig('o' + (j + 1), when);
    }
    if (connected('step.clk', 'seq.clk')) seqTick(when);
    cvPulse('clk', when);
    const po = outPort();
    if (po && mc.clockOut && !rk.ext) for (let k = 0; k < 6; k++) midiSend(po, [0xF8], when + k * spb / 6);
    setTimeout(() => { R.setLed('step.s' + rk.curStep, false); rk.curStep = i; R.setLed('step.s' + i, true); }, Math.max(0, (when - ac.currentTime) * 1000));
  }
  function rackTick() {
    const spb = 60 / st.rack.bpm / 4, ahead = ac.currentTime + 0.12;
    if (!rk.ext) while (rk.next < ahead) {
      stepAt(rk.step, rk.next, spb);
      rk.next += spb; rk.step = (rk.step + 1) % 16;
    }
    // your SEQ runs on its own 555 clock when nothing is patched into CLK
    const sb = seqBoard();
    if (sb && !connected('step.clk', 'seq.clk')) {
      const d = C.analyze(C.kit('seq'), sb);
      if (d.clk) while (rk.seqNext < ahead) { seqTick(rk.seqNext); rk.seqNext += 1 / d.rate; }
    }
  }
  function rackRun(on, ext) {
    if (on && !rk.timer) {
      if (!audio()) return;
      rk.ext = !!ext;
      rk.next = rk.seqNext = ac.currentTime + 0.06; rk.step = 0; rk.seqIdx = -1;
      rk.timer = setInterval(rackTick, 25);
      const po = outPort(); if (po && mc.clockOut && !rk.ext) midiSend(po, [0xFA], rk.next);
    } else if (!on && rk.timer) {
      clearInterval(rk.timer); rk.timer = null; R.setLed('step.s' + rk.curStep, false); rk.curStep = -1; rk.ext = false;
      const po = outPort(); if (po && mc.clockOut) midiSend(po, [0xFC]);
      if (rec) stopRec();
    }
    renderRack(); renderRackSide();
  }
  function runToggle() {
    if (rk.timer) { rackRun(false); return; }
    if (mc.sync === 'midi') { follower.cont(); rackRun(true, true); toast(t('waitClock')); return; }
    rackRun(true);
  }
  function renderRackSide() {
    const routes = R.VOICES.filter(v => !isLocked(v)).map(v => {
      const trig = ['step.o1', 'step.o2', 'step.o3', 'step.o4', 'seq.trig'].find(o => connected(o, v + '.trig'));
      const g = voiceGain(v) > 0;
      return `<div class="note ${trig && g ? 'good' : ''}">${trig && g ? '✓' : '○'} ${C.kit(v).name}: ${trig ? esc(trig.replace('step.o', 'STEP ').replace('seq.trig', 'SEQ')) : '—'} → ${g ? (connected(v + '.out', 'mon.in') ? 'MONITOR' : 'MIX → MONITOR') : '—'}</div>`;
    }).join('');
    const lockedVoices = R.VOICES.filter(v => isLocked(v)).length;
    let h = '';
    if (st.learnCC) h += `<div class="note learn"><b>MIDI LEARN</b> ${esc(rk.learnKnob ? t('learnMove').replace('{k}', knobName(rk.learnKnob)) : t('learnClick'))}<div class="row"><button class="btn small primary" id="learnDone">${t('done')}</button></div></div>`;
    h += `<h2>${t('rack')}</h2><div class="recRow"><button class="btn rec ${rec ? 'on' : ''}" id="recBtn">${recLabel()}</button><span>${esc(t('recHelp'))}</span></div><p>${esc(t('rackHint'))}</p>${routes || `<div class="note bad">${esc(t('rackLocked'))}</div>`}`;
    if (lockedVoices) h += `<p style="font-size:13px;color:var(--muted)">${esc(t('rackBorrow'))}</p>`;
    h += `<p style="font-size:13px;color:var(--muted)">${esc(t('cableHint'))}</p><div class="row"><button class="btn small" id="unplugAll">${t('unplug')}</button></div>`;
    h += `<h2 style="margin-top:16px">MIDI &amp; CV</h2><p style="font-size:13px;color:var(--muted)">${esc(midiStatus())}</p><div class="row"><button class="btn small primary" id="midiOpen">${t('midiSetup')}</button>${midiAcc ? `<button class="btn small" id="midiLearnBtn">MIDI Learn</button>` : ''}</div>`;
    const presets = load('presets', {});
    h += `<h2 style="margin-top:16px">${t('presets')}</h2><p style="font-size:13px;color:var(--muted)">${esc(t('presetHelp'))}</p>`;
    h += `<div class="row"><input id="presetName" class="pname" maxlength="40" placeholder="${t('presetName')}"><button class="btn small primary" id="presetSave">${t('save')}</button></div>`;
    h += Object.keys(presets).sort((a, b) => presets[b].at - presets[a].at).map(n => `<div class="preset"><span>${esc(n)}</span><span><button class="btn small" data-pload="${esc(n)}">${t('load')}</button> <button class="btn small" data-pdel="${esc(n)}">✕</button></span></div>`).join('');
    h += `<div class="row"><button class="btn small" id="presetShare">${t('share')}</button><button class="btn small" id="presetExport">${t('exportP')}</button><button class="btn small" id="presetImport">${t('importP')}</button></div>`;
    $('side').innerHTML = h;
  }
  function jackAt(e) { const el = document.elementFromPoint(e.clientX, e.clientY); const j = el && el.closest && el.closest('#rack [data-jack], #rack [data-plug]'); return j ? (j.dataset.jack || j.dataset.plug) : null; }
  const allJacks = () => [].concat(...MODS.filter(m => !isLocked(m.id)).map(m => m.jacks));
  function rackDown(e) {
    const svg = $('rack');
    const bo = e.target.closest('[data-borrow]'); if (bo) { st.rack.borrowed[bo.dataset.borrow] = true; saveRack(); renderRack(); renderRackSide(); return; }
    const bu = e.target.closest('[data-build]'); if (bu) { st.kit = bu.dataset.build; save('kit', st.kit); setMode('build'); return; }
    const kn = e.target.closest('[data-knob]');
    if (kn && st.learnCC) { rk.learnKnob = kn.dataset.knob; renderRack(); renderRackSide(); return; }
    if (kn) { rk.knob = { id: kn.dataset.knob, y: e.clientY, v: rackKnob(kn.dataset.knob), el: kn.querySelector('.krot'), x: +kn.dataset.x, ky: +kn.dataset.y }; svg.setPointerCapture(e.pointerId); return; }
    const tg = e.target.closest('[data-toggle]');
    if (tg) { const [m, p] = tg.dataset.toggle.split('.'); const b = modBoard(m); if (b) { b.pots[p] = b.pots[p] ? 0 : 1; persistBoards(); renderRack(); } return; }
    const sb = e.target.closest('[data-step]');
    if (sb) { const i = +sb.dataset.step; st.rack.lanes[st.rack.lane][i] = !st.rack.lanes[st.rack.lane][i]; saveRack(); renderRack(); return; }
    const lb = e.target.closest('[data-lane]'); if (lb) { st.rack.lane = +lb.dataset.lane; saveRack(); renderRack(); return; }
    if (e.target.closest('[data-run]')) { runToggle(); return; }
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

  // ---------- presets & sharing ----------
  // A patch is compact: per kit only what differs from the factory board, plus the rack.
  function boardDiff(k, b) {
    if (!b) return null;
    const f = C.fullBoard(k), o = { s: b.seed, p: b.pots };
    const v = {}, fl = [], x = [];
    for (const p of k.PARTS) { const a = b.parts[p.ref], z = f.parts[p.ref]; if (a.value !== z.value) v[p.ref] = a.value; if (a.flipped) fl.push(p.ref); if (!a.placed) x.push(p.ref); }
    if (Object.keys(v).length) o.v = v; if (fl.length) o.f = fl; if (x.length) o.x = x;
    if (b.mods && Object.keys(b.mods).length) o.m = b.mods; if (b.bends && b.bends.length) o.b = b.bends;
    return o;
  }
  function boardFromDiff(k, o) {
    const b = C.fullBoard(k); b.seed = o.s != null ? o.s : C.newSeed(); Object.assign(b.pots, o.p || {});
    for (const r in o.v || {}) if (b.parts[r]) b.parts[r].value = o.v[r];
    for (const r of o.f || []) if (b.parts[r]) b.parts[r].flipped = true;
    for (const r of o.x || []) if (b.parts[r]) b.parts[r].placed = false;
    if (o.m) b.mods = o.m; if (o.b) b.bends = o.b;
    return b;
  }
  function currentPatch() {
    const kits = {};
    for (const k of C.kits()) { const b = modBoard(k.id); if (b) kits[k.id] = boardDiff(k, b); }
    const r = st.rack;
    return { app: 'D1Y', v: 1, kits, rack: { bpm: r.bpm, vol: r.vol, lanes: r.lanes.map(l => l.map(x => x ? 1 : 0).join('')), cables: r.cables.map(c => [c.a, c.b]) } };
  }
  function applyPatch(p) {
    for (const id in p.kits || {}) {
      const k = C.kit(id); if (!k || !p.kits[id]) continue;
      const b = boardFromDiff(k, p.kits[id]);
      if (st.builds[id].done) { b.kit = id; st.builds[id].board = b; } else { st.rack.borrowed[id] = true; st.rack.boards[id] = b; }
    }
    if (p.rack) {
      st.rack.bpm = p.rack.bpm || st.rack.bpm; st.rack.vol = p.rack.vol != null ? p.rack.vol : st.rack.vol;
      if (p.rack.lanes) st.rack.lanes = p.rack.lanes.map(s => s.split('').map(c => c === '1'));
      if (p.rack.cables) st.rack.cables = p.rack.cables.map((c, i) => ({ a: c[0], b: c[1], col: i }));
    }
    rk.bufs = {}; saveBuilds(); saveRack();
    toast(t('loaded'));
    if (st.mode !== 'rack') setMode('rack'); else { renderRack(); renderRackSide(); }
  }
  function savePreset() {
    const name = ($('presetName').value || '').trim() || ('Patch ' + new Date().toLocaleString());
    const all = load('presets', {}); all[name] = { at: Date.now(), data: currentPatch() }; save('presets', all);
    st.stats.presets = (st.stats.presets || 0) + 1; save('stats', st.stats);
    toast(t('saved')); renderRackSide();
  }
  function exportPreset() {
    const blob = new Blob([JSON.stringify(currentPatch(), null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'd1y-patch.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async function packPatch(p) {
    const raw = new TextEncoder().encode(JSON.stringify(p));
    let bytes = raw, tag = 'j';
    try { if (window.CompressionStream) { const cs = new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw')); bytes = new Uint8Array(await new Response(cs).arrayBuffer()); tag = 'z'; } } catch (e) { /* plain */ }
    let s = ''; for (const c of bytes) s += String.fromCharCode(c);
    return tag + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  async function unpackPatch(str) {
    const tag = str[0], b64 = str.slice(1).replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '==='.slice((b64.length + 3) % 4)); const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    let out = bytes;
    if (tag === 'z') { const ds = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')); out = new Uint8Array(await new Response(ds).arrayBuffer()); }
    return JSON.parse(new TextDecoder().decode(out));
  }
  async function sharePreset() {
    const url = location.href.split('#')[0] + '#p=' + await packPatch(currentPatch());
    try { await navigator.clipboard.writeText(url); toast(t('copied')); } catch (e) { prompt('Link', url); }
  }
  async function checkSharedLink() {
    const m = /#p=([A-Za-z0-9_-]+)/.exec(location.hash); if (!m) return;
    try {
      const p = await unpackPatch(m[1]);
      if (!p || p.app !== 'D1Y') throw 0;
      history.replaceState(null, '', location.href.split('#')[0]);
      if (window.confirm(t('loadShared'))) applyPatch(p);
    } catch (e) { toast(t('badPreset')); }
  }

  // ---------- daily challenge, badges, rank ----------
  function factState() { return { builds: st.builds, scores: st.scores, school: st.school, found: st.found, stats: st.stats, daily: st.daily }; }
  function startDaily() {
    const dc = E.daily(E.dayKey());
    setMode('test');
    st.kit = dc.kit; save('kit', dc.kit); st.dailyOn = dc; st.selected = null;
    const key = 'daily:' + dc.day;
    if (!st.taskBoards[key]) {
      const saved = load('dailyBoard', null);
      st.taskBoards[key] = saved && saved.day === dc.day && validBoard(C.kit(dc.kit), saved.board) ? saved.board : E.dailyBoard(dc);
    }
    st.probe = 'jack';
    render(); drawScope(null); setMeasure('');
  }
  let badgeTimer = null;
  function queueBadges() { if (!badgeTimer) badgeTimer = setTimeout(() => { badgeTimer = null; checkBadges(); }, 30); }
  function checkBadges() {
    if (!st || !st.daily) return;
    const now = E.earned(E.facts(factState())), had = load('badges', null);
    if (had) {
      const fresh = now.filter(id => !had.includes(id));
      if (fresh.length) {
        const b = E.BADGES.find(x => x.id === fresh[0]);
        setTimeout(() => toast('🏅 ' + t('badgeNew') + ': ' + tr(b.name) + (fresh.length > 1 ? ' +' + (fresh.length - 1) : '')), 900);
      }
    }
    if (!had || now.length !== had.length || now.some(id => !had.includes(id))) save('badges', now);
    renderHeader();
  }
  function showRank() {
    const f = E.facts(factState()), r = E.rank(f), got = E.earned(f);
    const pct = r.next ? Math.round((r.points - r.from) / (r.next - r.from) * 100) : 100;
    let h = `<div class="rankHead">${ironSvg(r.level, 64)}<div><small>${t('rankTitle')} ${r.level}/${r.of}</small><h3>${esc(tr(r.name))}</h3><div class="meter"><i style="width:${pct}%"></i></div><small>${r.points} ${t('points')}${r.next ? ' · ' + t('nextRank').replace('{n}', r.next - r.points) + ' ' + esc(tr(E.RANKS[r.level].name)) : ''}</small></div></div>`;
    h += `<h4>${t('badgesTitle')} · ${got.length}/${E.BADGES.length}</h4><div class="badges">${E.BADGES.map(b => `<div class="badge ${got.includes(b.id) ? 'got' : ''}">${badgeSvg(b.icon, got.includes(b.id))}<b>${esc(tr(b.name))}</b><span>${esc(tr(b.desc))}</span></div>`).join('')}</div>`;
    $('modalBody').innerHTML = h; $('modalClose').textContent = t('close'); $('modal').hidden = false;
  }
  function flameSvg(lit) {
    return `<svg class="flame" viewBox="0 0 20 24" width="16" height="19"><defs><radialGradient id="fl${lit ? 1 : 0}" cx=".5" cy=".75" r=".7"><stop offset="0" stop-color="${lit ? '#fff3c4' : '#8b8f96'}"/><stop offset=".45" stop-color="${lit ? '#f2a93b' : '#5c6168'}"/><stop offset="1" stop-color="${lit ? '#c4261d' : '#33373c'}"/></radialGradient></defs><path d="M10 1c1 4 6 7 6 13a6 6 0 0 1-12 0c0-3 1.6-4.6 2.8-6 .2 2 1 3 2.2 3.4C8.6 8 9.4 4.6 10 1z" fill="url(#fl${lit ? 1 : 0})"/></svg>`;
  }
  // soldering iron, its tip glows hotter with the rank
  function ironSvg(level, size) {
    const s = size || 22, heat = ['#5b5f66', '#8a5a3a', '#c4642a', '#e0812c', '#f2a93b', '#ffe08a'][Math.max(0, Math.min(5, level - 1))];
    return `<svg class="iron" viewBox="0 0 40 40" width="${s}" height="${s}"><defs><linearGradient id="ih" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#3a3f46"/><stop offset=".5" stop-color="#1b1e22"/><stop offset="1" stop-color="#0c0e10"/></linearGradient><linearGradient id="is" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#e8ebee"/><stop offset=".5" stop-color="#9aa1a8"/><stop offset="1" stop-color="#5d636a"/></linearGradient></defs><g transform="rotate(-40 20 20)"><rect x="3" y="16" width="17" height="8" rx="3.5" fill="url(#ih)"/><rect x="6" y="16.5" width="1.4" height="7" fill="#2c3036"/><rect x="9" y="16.5" width="1.4" height="7" fill="#2c3036"/><rect x="12" y="16.5" width="1.4" height="7" fill="#2c3036"/><rect x="19" y="17.6" width="9" height="4.8" rx="1" fill="url(#is)"/><path d="M28 18.4 L36 19.6 L36 20.4 L28 21.6Z" fill="${heat}"/>${level >= 3 ? `<circle cx="36" cy="20" r="${1 + level * 0.6}" fill="${heat}" opacity=".35"/>` : ''}</g></svg>`;
  }
  const GLYPH = {
    iron: 'M5 19 L13 11 M12 8 L16 12 M14 6 l4 4 -2 2 -4 -4z M16 4 l4 4', rack: 'M4 6h16v12H4z M4 10h16 M4 14h16 M8 6v12 M16 6v12',
    probe: 'M4 20 L12 12 M11 9 l4 4 M14 6 l4 4 -3 3 -4 -4z M17 3 l4 4', cross: 'M12 4v16 M4 12h16 M8 4h8 M8 20h8',
    ear: 'M8 9a5 5 0 1 1 9 3c-1.5 2-3 2.5-3 5a3 3 0 0 1-5 1 M11 10a2 2 0 1 1 3 1.5', wave: 'M2 12c2-6 4-6 6 0s4 6 6 0 4-6 6 0 2 3 2 3',
    book: 'M4 5h7a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4z M20 5h-7 M20 5v13h-7', hat: 'M3 18h18 M6 18 L12 3 L18 18 M9 11h6',
    trim: 'M12 4a8 8 0 1 0 .1 0z M8 12h8 M12 4v3', bolt: 'M13 2 L5 13h6l-2 9 9-12h-6z',
    skull: 'M12 3a7 7 0 0 0-7 7c0 3 2 4 2 6v3h10v-3c0-2 2-3 2-6a7 7 0 0 0-7-7z M9 11h.1 M15 11h.1 M10 19v-2 M14 19v-2',
    disk: 'M5 4h12l3 3v13H5z M8 4v5h8V4 M8 20v-6h9v6', tape: 'M3 6h18v12H3z M8 12a2 2 0 1 0 .1 0 M16 12a2 2 0 1 0 .1 0 M8 10h8 M6 18l2-3h8l2 3',
    sun: 'M12 8a4 4 0 1 0 .1 0z M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2',
    flame: 'M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 3-6 .3 2 1 2.6 2 3 .3-3 0-5 0-8z',
    smoke: 'M7 20c-3-2-2-6 1-6-1-3 3-6 6-4 2-3 7-1 6 3 3 1 2 6-1 7z M10 9c0-2 1-3 0-5 M14 8c1-2 0-3 1-5',
    flask: 'M9 3h6 M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3 M7 15h10',
    flame2: 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-7 .3 2 1 3 2 3.4.3-3.4 0-5.4 1-8.4z M12 14c.5 1.5 2 2 2 3.5a2 2 0 0 1-4 0c0-1 1-2 2-3.5z',
  };
  function badgeSvg(icon, got) {
    const id = 'bg' + (got ? 'g' : 'l');
    return `<svg viewBox="0 0 48 48" width="48" height="48"><defs><radialGradient id="${id}" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="${got ? '#ffe7a6' : '#565b62'}"/><stop offset=".55" stop-color="${got ? '#c9932f' : '#363a40'}"/><stop offset="1" stop-color="${got ? '#6b4614' : '#1d2024'}"/></radialGradient></defs><circle cx="24" cy="24" r="21" fill="url(#${id})"/><circle cx="24" cy="24" r="17" fill="${got ? '#2a1d10' : '#16181b'}" stroke="${got ? '#f5d27a' : '#41464c'}" stroke-width="1"/><g transform="translate(12 12)" fill="none" stroke="${got ? '#f5d27a' : '#5d636a'}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${GLYPH[icon] || GLYPH.iron}"/></g><ellipse cx="18" cy="12" rx="8" ry="3.5" fill="#fff" opacity="${got ? .18 : .05}" transform="rotate(-25 18 12)"/></svg>`;
  }

  // ---------- pattern recorder: 30 s of your rack as a WAV ----------
  let rec = null;
  const REC_MAX = 30;
  function recLabel() {
    if (!rec || !ac) return '● ' + t('rec');
    const s = Math.min(REC_MAX, ac.currentTime - rec.t0);
    return `■ ${t('recStop')} 0:${String(Math.floor(s)).padStart(2, '0')} / 0:${REC_MAX}`;
  }
  function startRec() {
    if (!audio()) return;
    if (!rk.timer) rackRun(true);
    rec = { t0: ac.currentTime + 0.05, events: [] };
    rec.ui = setInterval(() => {
      const b = $('recBtn'); if (b) { b.textContent = recLabel(); b.classList.add('on'); }
      if (ac.currentTime - rec.t0 >= REC_MAX) stopRec();
    }, 200);
    toast(t('recStart'));
  }
  function stopRec() {
    if (!rec) return;
    const r = rec; rec = null; clearInterval(r.ui);
    const len = Math.max(0.5, Math.min(REC_MAX, ac.currentTime - r.t0));
    const ev = r.events.filter(e => e.at < len);
    if (!ev.length) { toast(t('recEmpty')); if (st.mode === 'rack') renderRackSide(); return; }
    const data = E.mixdown(ev, len + 1.2, 48000);
    const blob = new Blob([E.wav(data, 48000)], { type: 'audio/wav' });
    const a = document.createElement('a'), d = new Date();
    a.href = URL.createObjectURL(blob);
    a.download = `D1Y-rack-${d.toISOString().slice(0, 10)}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}.wav`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    st.stats.recs = (st.stats.recs || 0) + 1; save('stats', st.stats);
    window.D1Y.lastRec = { seconds: len, hits: ev.length, bytes: blob.size };
    toast('● ' + t('recSaved'));
    if (st.mode === 'rack') renderRackSide();
  }

  function ugSetValue(txt) {
    const ref = st.ugSel; if (!ref) return;
    const raw = String(txt).trim().replace(/[ΩFf]$/, '').replace(',', '.');
    const v = C.parseValue(raw);
    if (!(v > 0) || !isFinite(v)) { toast(t('badValue')); return; }
    const p = K().BY_REF[ref];
    const lim = p.kind === 'res' || p.kind === 'pot' ? [0.1, 1e9] : [1e-13, 10];
    if (v < lim[0] || v > lim[1]) { toast(t('outOfWorld')); return; }
    ugBoard().parts[ref].value = raw;
    chaosDid('value:' + p.kind + (v > C.parseValue(p.value) ? '+' : '-'));
    afterUgChange();
  }

  // ---------- MIDI + CV ----------
  const mc = MI.merge(load('midi', null));
  const saveMidi = () => save('midi', mc);
  let midiAcc = null, midiErr = '';
  const follower = MI.clockFollower();
  function midiStatus() {
    if (!navigator.requestMIDIAccess) return t('midiNoSupport');
    if (!midiAcc) return midiErr || t('midiOff');
    const ins = [...midiAcc.inputs.values()].length, outs = [...midiAcc.outputs.values()].length;
    let s = t('midiOn').replace('{i}', ins).replace('{o}', outs);
    if (mc.sync === 'midi') s += ' · ' + t('syncExt');
    if (mc.cv.on) s += ' · CV';
    return s;
  }
  function midiEnable(quiet) {
    if (!navigator.requestMIDIAccess) { if (!quiet) toast(t('midiNoSupport')); return; }
    navigator.requestMIDIAccess({ sysex: false }).then(acc => {
      midiAcc = acc; midiErr = '';
      acc.onstatechange = () => { bindInputs(); if (!$('modal').hidden && $('modalBody').querySelector('.midiBox')) showMidi(); if (st.mode === 'rack') renderRackSide(); };
      bindInputs(); mc.enabled = true; saveMidi();
      if (!quiet) { toast(t('midiReady')); if (!$('modal').hidden) showMidi(); }
      if (st.mode === 'rack') renderRackSide();
    }).catch(() => { midiErr = t('midiBlocked'); if (!quiet) toast(midiErr); if (!$('modal').hidden) showMidi(); });
  }
  function bindInputs() { if (midiAcc) for (const inp of midiAcc.inputs.values()) inp.onmidimessage = onMidi; }
  function outPort() { return midiAcc && mc.outId ? midiAcc.outputs.get(mc.outId) || null : null; }
  function midiSend(port, data, when) {
    try {
      if (when == null || !ac) port.send(data);
      else port.send(data, performance.now() + Math.max(0, (when - ac.currentTime) * 1000));
    } catch (e) { /* port went away */ }
  }
  function outTrig(src, when) {
    cvPulse(src, when);
    const po = outPort(); if (!po) return;
    const n = mc.notesOut[src]; if (!(n >= 0)) return;
    midiSend(po, MI.noteOn(mc.outCh, n, 110), when);
    midiSend(po, MI.noteOff(mc.outCh, n), when + 0.04);
  }
  let midiLedT = null;
  function midiBlink() { R.setLed('step.midi', true); clearTimeout(midiLedT); midiLedT = setTimeout(() => R.setLed('step.midi', false), 70); }
  let knobRaf = 0;
  function knobRender() { if (!knobRaf) knobRaf = requestAnimationFrame(() => { knobRaf = 0; if (st.mode === 'rack') renderRack(); }); }
  let knobSave = null;
  function onMidi(ev) {
    if (mc.inId !== 'all' && ev.target && ev.target.id !== mc.inId) return;
    const m = MI.parse(ev.data);
    if (m.type === 'other') return;
    if (m.ch && mc.inCh && m.ch !== mc.inCh) return;
    if (m.type === 'clock') {
      const go = follower.tick(performance.now());
      if (go && rk.timer && rk.ext && ac) {
        const b = follower.bpm(); if (b && Math.abs(b - st.rack.bpm) >= 1) { st.rack.bpm = Math.round(b); const tx = $('bpmText'); if (tx) tx.textContent = 'EXT ' + st.rack.bpm; }
        stepAt(rk.step, ac.currentTime + 0.01, 60 / st.rack.bpm / 4); rk.step = (rk.step + 1) % 16;
      }
      return;
    }
    midiBlink();
    if (m.type === 'start' || m.type === 'continue') {
      if (mc.sync !== 'midi' || st.mode !== 'rack') return;
      if (m.type === 'start') follower.start(); else follower.cont();
      if (rk.timer && !rk.ext) rackRun(false);
      if (!rk.timer) rackRun(true, true);
      if (m.type === 'start') rk.step = 0;
      return;
    }
    if (m.type === 'stop') { follower.stop(); if (rk.timer && rk.ext) rackRun(false); return; }
    if (m.type === 'on') {
      if (st.noteLearn) {
        MI.learnNote(mc, st.noteLearn, m.note); saveMidi();
        toast(`${C.kit(st.noteLearn).name} ← ${MI.noteName(m.note)} (${m.note})`); st.noteLearn = null;
        if (!$('modal').hidden) showMidi();
        return;
      }
      const v = MI.voiceForNote(mc, m.note);
      if (st.mode === 'rack') {
        if (v && !isLocked(v) && audio()) {
          if (voiceGain(v) <= 0 && !onMidi.warned) { onMidi.warned = true; toast(t('midiPatchOut')); }
          hit(v, ac.currentTime + 0.005, 0.35 + 0.65 * m.vel / 127);
        }
      } else if (st.mode !== 'school') trigger();
      return;
    }
    if (m.type === 'cc') {
      const key = MI.ccKey(m.ch, m.cc);
      if (st.learnCC && rk.learnKnob) {
        for (const k in mc.cc) if (mc.cc[k] === rk.learnKnob) delete mc.cc[k];
        mc.cc[key] = rk.learnKnob; saveMidi();
        toast(`CC ${m.cc} → ${knobName(rk.learnKnob)}`); rk.learnKnob = null; renderRack(); renderRackSide();
        return;
      }
      const id = mc.cc[key];
      if (id && st.mode === 'rack') {
        const [mod] = id.split('.');
        if (isLocked(mod === 'mix' ? 'mix' : mod)) return;
        setRackKnob(id, m.val / 127); knobRender();
        clearTimeout(knobSave); knobSave = setTimeout(persistBoards, 400);
      }
    }
  }
  function knobName(id) {
    if (id === 'step.bpm') return 'STEP BPM';
    if (id === 'mon.vol') return 'MONITOR VOL';
    const [m, p] = id.split('.');
    if (m === 'mix') return 'MIX ' + (+p.slice(2) - 1);
    const k = C.kit(m), part = k && k.PARTS.find(x => x.ref === p);
    return (k ? k.name : m.toUpperCase()) + ' ' + (part && part.label ? part.label : p);
  }

  // CV: trigger + clock pulses on extra outputs of a (DC-coupled) audio interface
  let cvNodes = null;
  function cvChannels() { return ac ? Math.max(2, Math.min(32, ac.destination.maxChannelCount || 2)) : 2; }
  async function cvSetup() {
    if (!audio()) return;
    if (cvNodes) { for (const k in cvNodes.src) { try { cvNodes.src[k].stop(); cvNodes.src[k].disconnect(); } catch (e) { /* gone */ } } try { cvNodes.mg.disconnect(); } catch (e) { /* gone */ } cvNodes = null; }
    try { master.disconnect(); } catch (e) { /* first run */ }
    const cfg = mc.cv;
    if (cfg.sink !== undefined && ac.setSinkId && (ac.sinkId || '') !== (cfg.on ? cfg.sink : '')) {
      try { await ac.setSinkId(cfg.on ? cfg.sink : ''); } catch (e) { toast(t('cvSinkFail')); }
    }
    if (!cfg.on) { master.connect(ac.destination); return; }
    const N = cvChannels();
    try { ac.destination.channelCount = N; ac.destination.channelCountMode = 'explicit'; ac.destination.channelInterpretation = 'discrete'; } catch (e) { /* stays stereo */ }
    const mg = ac.createChannelMerger(N);
    const used = new Set(Object.values(cfg.ch).filter(c => c >= 0 && c < N));
    for (const c of [0, 1]) if (!used.has(c)) master.connect(mg, 0, c);
    const src = {};
    for (const sig in cfg.ch) {
      const c = cfg.ch[sig]; if (!(c >= 0 && c < N)) continue;
      const cs = ac.createConstantSource(); cs.offset.value = 0; cs.connect(mg, 0, c); cs.start(); src[sig] = cs;
    }
    mg.connect(ac.destination);
    cvNodes = { mg, src, N };
  }
  function cvPulse(sig, when) {
    const n = cvNodes && cvNodes.src[sig]; if (!n || !ac) return;
    const t0 = Math.max(when, ac.currentTime), o = n.offset;
    o.setValueAtTime(mc.cv.level, t0); o.setValueAtTime(0, t0 + mc.cv.ms / 1000);
  }
  function cvTest() {
    if (!audio()) return;
    if (!cvNodes) { toast(t('cvOffNow')); return; }
    for (let i = 0; i < 4; i++) for (const sig in cvNodes.src) cvPulse(sig, ac.currentTime + 0.05 + i * 0.25);
    toast(t('cvTesting'));
  }

  let sinks = null;
  function loadSinks() {
    if (sinks || !navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    sinks = [];
    navigator.mediaDevices.enumerateDevices().then(list => { sinks = list.filter(d => d.kind === 'audiooutput' && d.deviceId && d.deviceId !== 'default'); if (!$('modal').hidden && $('modalBody').querySelector('.midiBox')) showMidi(); }).catch(() => { /* no list */ });
  }
  function showMidi() {
    audio(); loadSinks();
    const sel = (path, opts, cur, num) => `<select data-mset="${path}"${num ? ' data-num="1"' : ''}>${opts.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    let h = `<div class="midiBox"><h3>MIDI &amp; CV</h3><p class="mstat">${esc(midiStatus())}</p>`;
    if (!midiAcc) h += `<div class="row"><button class="btn primary" id="midiEnable">${t('midiEnable')}</button></div><p class="mhelp">${esc(t('midiHelp'))}</p>`;
    else {
      const ins = [...midiAcc.inputs.values()], outs = [...midiAcc.outputs.values()];
      const chs = [[0, 'Omni']].concat(Array.from({ length: 16 }, (_, i) => [i + 1, 'Ch ' + (i + 1)]));
      h += `<h4>MIDI IN</h4><div class="mgrid"><label>${t('midiInput')}</label>${sel('inId', [['all', t('allInputs')]].concat(ins.map(p => [p.id, p.name])), mc.inId)}`;
      h += `<label>${t('channel')}</label>${sel('inCh', chs, mc.inCh, true)}`;
      h += `<label>${t('syncLbl')}</label>${sel('sync', [['int', t('syncInt')], ['midi', t('syncMidi')]], mc.sync)}</div>`;
      h += `<div class="mnotes">${MI.VOICES.map(v => `<div><b>${C.kit(v).name}</b><span>${(mc.notesIn[v] || []).map(n => MI.noteName(n) + ' ' + n).join(', ') || '—'}</span><button class="btn small ${st.noteLearn === v ? 'primary' : ''}" data-nlearn="${v}">${st.noteLearn === v ? t('hitKey') : t('learn')}</button></div>`).join('')}</div>`;
      h += `<h4>MIDI OUT</h4><div class="mgrid"><label>${t('midiOutput')}</label>${sel('outId', [['', t('none')]].concat(outs.map(p => [p.id, p.name])), mc.outId)}`;
      h += `<label>${t('channel')}</label>${sel('outCh', Array.from({ length: 16 }, (_, i) => [i + 1, 'Ch ' + (i + 1)]), mc.outCh, true)}`;
      h += `<label>${t('clockOut')}</label>${sel('clockOut', [['0', t('off')], ['1', t('on')]], mc.clockOut ? '1' : '0')}</div>`;
      h += `<div class="mnotes">${MI.SOURCES.map(s => `<div><b>${s === 'seq' ? 'SEQ' : 'STEP ' + s.slice(1)}</b><input type="number" min="0" max="127" value="${mc.notesOut[s]}" data-mset="notesOut.${s}" data-num="1"><span>${MI.noteName(mc.notesOut[s])}</span></div>`).join('')}</div>`;
      const cc = Object.keys(mc.cc);
      h += `<h4>${t('ccMap')}</h4>${cc.length ? `<div class="mnotes">${cc.map(k => `<div><b>CC ${k.split(':')[1]}</b><span>${esc(knobName(mc.cc[k]))} · Ch ${k.split(':')[0]}</span><button class="btn small" data-ccdel="${k}">✕</button></div>`).join('')}</div>` : `<p class="mhelp">${esc(t('ccNone'))}</p>`}<div class="row"><button class="btn small" id="midiLearnBtn">MIDI Learn</button></div>`;
    }
    const N = cvChannels(), cv = mc.cv;
    const chOpts = [[-1, t('off')]].concat(Array.from({ length: N }, (_, i) => [i, 'Out ' + (i + 1) + (i < 2 ? ' (' + t('mainOut') + ')' : '')]));
    h += `<h4>CV OUT</h4><p class="mhelp">${esc(t('cvHelp'))}</p><div class="mgrid"><label>CV</label>${sel('cv.on', [['0', t('off')], ['1', t('on')]], cv.on ? '1' : '0')}`;
    if (ac && ac.setSinkId) h += `<label>${t('cvDevice')}</label>${sel('cv.sink', [['', t('defaultOut')]].concat((sinks || []).map(d => [d.deviceId, d.label || ('Output ' + d.deviceId.slice(0, 6))])), cv.sink)}`;
    h += `<label>${t('level')}</label><input type="range" min="0.1" max="1" step="0.05" value="${cv.level}" data-mset="cv.level" data-num="1">`;
    h += `<label>${t('pulse')}</label>${sel('cv.ms', [[2, '2 ms'], [5, '5 ms'], [10, '10 ms'], [20, '20 ms'], [40, '40 ms']], cv.ms, true)}</div>`;
    h += `<div class="mnotes">${MI.CV_SIGNALS.map(s => `<div><b>${s === 'clk' ? 'CLOCK' : s === 'seq' ? 'SEQ' : 'STEP ' + s.slice(1)}</b>${sel('cv.ch.' + s, chOpts, cv.ch[s], true)}</div>`).join('')}</div>`;
    h += `<p class="mhelp">${esc(t('cvChannels').replace('{n}', N))}</p><div class="row"><button class="btn small" id="cvTest">${t('cvTest')}</button></div></div>`;
    $('modalBody').innerHTML = h; $('modalClose').textContent = t('close'); $('modal').hidden = false;
  }
  function setMidiOpt(el) {
    const path = el.dataset.mset.split('.');
    let v = el.value;
    if (el.dataset.num) v = +v;
    if (path[0] === 'clockOut' || (path[0] === 'cv' && path[1] === 'on')) v = v === '1';
    if (path[0] === 'notesOut') v = Math.max(0, Math.min(127, Math.round(v) || 0));
    let o = mc; for (let i = 0; i < path.length - 1; i++) o = o[path[i]];
    o[path[path.length - 1]] = v;
    saveMidi();
    if (path[0] === 'cv') cvSetup().then(() => { if (path[1] !== 'level') showMidi(); });
    else if (path[0] === 'notesOut' || path[0] === 'sync') showMidi();
    if (path[0] === 'sync') { if (rk.timer) rackRun(false); else if (st.mode === 'rack') renderRack(); }
    if (st.mode === 'rack') renderRackSide();
  }

  // ---------- events ----------
  function setMode(m) {
    st.mode = m; save('mode', m); st.selected = null; st.trayPick = null; viewStep = null; st.dailyOn = null; st.ugSel = null; st.ugHand = null; $('board').classList.remove('tool');
    if (m !== 'rack' && rk.timer) rackRun(false);
    if (m !== 'rack') { st.learnCC = false; rk.learnKnob = null; }
    render();
    drawScope(null); setMeasure('');
  }
  function setKit(id) {
    if (!C.kit(id)) return;
    st.kit = id; save('kit', id); st.selected = null; st.trayPick = null; viewStep = null; st.dailyOn = null; st.ugSel = null; st.ugStress = {};
    if (!['build', 'test', 'underground'].includes(st.mode)) st.mode = 'build';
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
    const tm = el.closest('[data-togglemod]'); if (tm) { toggleMod(tm.dataset.togglemod); return; }
    const ugt = el.closest('[data-ugtool]'); if (ugt) { st.ugTool = ugt.dataset.ugtool; st.ugHand = null; renderUndergroundSide(); return; }
    const ugh = el.closest('[data-ughand]'); if (ugh) { st.ugHand = st.ugHand === ugh.dataset.ughand ? null : ugh.dataset.ughand; renderUndergroundSide(); $('board').classList.toggle('tool', !!st.ugHand); return; }
    if (el.id === 'ugSelClose') { st.ugSel = null; renderBoard(); renderUndergroundSide(); return; }
    if (el.id === 'ugSurprise') {
      const b = ugBoard(), sb = CH.surprise(K(), b);
      b.bends = sb.bends; b.ug.volt = sb.ug.volt; b.ug.heat = sb.ug.heat; chaosDid('surprise'); coolStart();
      toast('🎲 ' + t('surprised')); afterUgChange(); return;
    }
    if (el.id === 'ugReset') { const b = ugBoard(); b.bends = []; b.ug = { burnt: b.ug.burnt, dry: b.ug.dry }; st.ugStress = {}; afterUgChange(); return; }
    if (el.id === 'ugReplace' || el.id === 'ugSolder') {
      const b = ugBoard(), r = st.ugSel; if (b.ug.burnt) delete b.ug.burnt[r]; if (b.ug.dry) delete b.ug.dry[r];
      b.parts[r].placed = true; if (el.id === 'ugReplace') b.parts[r].flipped = false;
      for (const key of Object.keys(st.ugStress)) if (key.endsWith(':' + r)) delete st.ugStress[key];
      toast('🔧 ' + t(el.id === 'ugReplace' ? 'replaced' : 'solderedBack').replace('{r}', r)); afterUgChange(); return;
    }
    if (el.id === 'ugFlip') { const ps = ugBoard().parts[st.ugSel]; ps.flipped = !ps.flipped; if (ps.flipped) chaosDid('flip'); afterUgChange(); return; }
    if (el.id === 'ugPull') { ugBoard().parts[st.ugSel].placed = false; chaosDid('pull'); afterUgChange(); return; }
    if (el.id === 'ugStock') { ugBoard().parts[st.ugSel].value = K().BY_REF[st.ugSel].value; afterUgChange(); return; }
    if (el.id === 'ugValSet') { ugSetValue($('ugVal').value); return; }
    const um = el.closest('[data-ugmul]'); if (um) { const ps = ugBoard().parts[st.ugSel]; const v = C.parseValue(ps.value) * +um.dataset.ugmul; ugSetValue(C.fmtValue(v, '').trim()); return; }
    const ub = el.closest('[data-unbend]'); if (ub) { build().board.bends.splice(+ub.dataset.unbend, 1); afterUgChange(); return; }
    if (el.closest('#dailyBtn')) { startDaily(); return; }
    if (el.closest('#rankBtn')) { showRank(); return; }
    if (el.closest('#recBtn')) { if (rec) stopRec(); else startRec(); return; }
    if (el.id === 'midiOpen') { showMidi(); return; }
    if (el.id === 'midiEnable') { midiEnable(); return; }
    if (el.id === 'midiLearnBtn') { $('modal').hidden = true; st.learnCC = true; rk.learnKnob = null; if (st.mode !== 'rack') setMode('rack'); else { renderRack(); renderRackSide(); } const lb = document.querySelector('.note.learn'); if (lb) lb.scrollIntoView({ block: 'start' }); return; }
    if (el.id === 'learnDone') { st.learnCC = false; rk.learnKnob = null; renderRack(); renderRackSide(); return; }
    const nl = el.closest('[data-nlearn]'); if (nl) { st.noteLearn = nl.dataset.nlearn; showMidi(); return; }
    const cd = el.closest('[data-ccdel]'); if (cd) { delete mc.cc[cd.dataset.ccdel]; saveMidi(); showMidi(); return; }
    if (el.id === 'cvTest') { cvTest(); return; }
    if (el.id === 'presetSave') { savePreset(); return; }
    const pl = el.closest('[data-pload]'); if (pl) { const p = load('presets', {})[pl.dataset.pload]; if (p) applyPatch(p.data); return; }
    const pd = el.closest('[data-pdel]'); if (pd) { const all = load('presets', {}); delete all[pd.dataset.pdel]; save('presets', all); renderRackSide(); return; }
    if (el.id === 'presetExport') { exportPreset(); return; }
    if (el.id === 'presetImport') { $('presetFile').click(); return; }
    if (el.id === 'presetShare') { sharePreset(); return; }
    if (el.id === 'unplugAll') { st.rack.cables = []; saveRack(); renderRack(); renderRackSide(); return; }
  });
  function confirmRestart() { try { return window.confirm(t('restartQ')); } catch (e) { return true; } }
  document.addEventListener('input', e => {
    if (e.target.dataset && e.target.dataset.modval) { build().board.mods[e.target.dataset.modval] = +e.target.value; renderBoard(); }
    if (e.target.dataset && e.target.dataset.ugvolt) { const v = +e.target.value; ugBoard().ug.volt = v; const o = $('voltVal'); if (o) { o.textContent = v + ' V'; o.className = v >= 17 ? 'bad' : v > 15 || v < 6.5 ? 'odd' : ''; } }
    if (e.target.dataset && e.target.dataset.uglamp) ugBoard().ug.lamp = +e.target.value;
  });
  $('presetFile').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    f.text().then(txt => { try { const j = JSON.parse(txt); if (!j || j.app !== 'D1Y') throw 0; applyPatch(j); } catch (err) { toast(t('badPreset')); } });
    e.target.value = '';
  });
  document.addEventListener('change', e => {
    if (e.target.dataset && e.target.dataset.mset) { setMidiOpt(e.target); return; }
    if (e.target.dataset && e.target.dataset.modval) { saveBuilds(); trigger(); return; }
    if (e.target.dataset && (e.target.dataset.ugvolt || e.target.dataset.uglamp)) { const v = ugBoard().ug.volt; if (v < 9) chaosDid('volt-low'); if (v > 15) chaosDid('volt-high'); saveBuilds(); renderUndergroundSide(); trigger(); return; }
    if (e.target.id === 'valSel' && st.selected) { curBoard().parts[st.selected].value = e.target.value; changed(); trigger(); }
  });
  document.addEventListener('keydown', e => {
    if (e.target.id === 'ugVal' && e.key === 'Enter') { ugSetValue(e.target.value); return; }
    if (e.target.matches && e.target.matches('input, select, textarea')) return;
    if (e.code === 'Space') { e.preventDefault(); if (st.mode === 'rack') runToggle(); else trigger(); }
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
  checkSharedLink();
  checkBadges();
  if (mc.enabled) midiEnable(true);
  if (mc.cv.on) document.addEventListener('pointerdown', function once() { document.removeEventListener('pointerdown', once); cvSetup(); });
  window.D1Y.app = { st, render, setMode, setKit, trigger, rk, currentPatch, applyPatch, packPatch, unpackPatch, startDaily, startRec, stopRec, showRank, testChanged: afterTestChange, mc, onMidi, cvSetup, showMidi, get cvNodes() { return cvNodes; } };
})();
