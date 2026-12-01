// D1Y – UI texts (English default, German switch).
(function (root) {
  'use strict';
  const T = {
    tagline: ['DIY SYNTH WORKBENCH', 'DIY-SYNTH-WERKBANK'],
    underground: ['UNDERGROUND', 'UNDERGROUND'],
    ugIntro: ['No manual, no warranty. These are mods the DIY scene really does to circuits like this – plus five bend points nobody labelled. Solder in, wire up, break things. You can always pull it out again.', 'Kein Handbuch, keine Garantie. Das sind Mods, die die DIY-Szene wirklich an solchen Schaltungen macht – plus fünf Bend-Punkte, die niemand beschriftet hat. Einlöten, verdrahten, Sachen kaputt machen. Rauslöten geht immer.'],
    ugLocked: ['Finish building this kit first – then the underground opens.', 'Bau dieses Kit erst fertig – dann öffnet sich der Underground.'],
    mods: ['Mods', 'Mods'], install: ['Solder in', 'Einlöten'], uninstall: ['Pull out', 'Rauslöten'], amount: ['Trimmer', 'Trimmer'],
    bends: ['Bend points', 'Bend-Punkte'],
    bendHelp: ['Drag a wire from one B point to another on the board. Click a wire to pull it. Every kit hides ten different effects.', 'Zieh auf der Platine einen Draht von einem B-Punkt zum anderen. Klick auf einen Draht, um ihn zu ziehen. Jedes Kit versteckt zehn verschiedene Effekte.'],
    found: ['found', 'gefunden'], warning: ['Careful', 'Vorsicht'],
    modded: ['MODDED', 'GEMODDET'],
    presets: ['Presets', 'Presets'], presetName: ['Name', 'Name'], save: ['Save', 'Speichern'], load: ['Load', 'Laden'], del: ['Delete', 'Löschen'],
    exportP: ['Export file', 'Als Datei'], importP: ['Import file', 'Datei laden'], share: ['Copy share link', 'Link zum Teilen kopieren'],
    presetHelp: ['A preset keeps everything: cables, patterns, tempo, every knob, every mod and bend wire.', 'Ein Preset merkt sich alles: Kabel, Pattern, Tempo, jeden Regler, jeden Mod und jeden Bend-Draht.'],
    saved: ['Saved.', 'Gespeichert.'], copied: ['Link copied – paste it anywhere.', 'Link kopiert – überall einfügen.'],
    loadShared: ['Load this shared patch? It replaces your rack and the settings of your modules.', 'Diesen geteilten Patch laden? Er ersetzt dein Rack und die Einstellungen deiner Module.'],
    loaded: ['Patch loaded.', 'Patch geladen.'], badPreset: ['That file is not a D1Y preset.', 'Das ist kein D1Y-Preset.'],

    build: ['BUILD', 'BAUEN'], test: ['TEST', 'TEST'], school: ['SCHOOL', 'SCHULE'], rack: ['RACK', 'RACK'],
    kits: ['Kits', 'Kits'], soon: ['soon', 'bald'],
    step: ['Step', 'Schritt'], of: ['of', 'von'],
    partsToPlace: ['Parts for this step', 'Bauteile für diesen Schritt'],
    placeHint: ['Click a glowing footprint on the board – or drag a part onto it.', 'Klick auf einen leuchtenden Platz auf der Platine – oder zieh ein Bauteil darauf.'],
    next: ['Next step', 'Nächster Schritt'], back: ['Back', 'Zurück'],
    stepDone: ['Step done', 'Schritt geschafft'],
    allDone: ['Module finished!', 'Modul fertig!'],
    toRack: ['Open the RACK', 'Ab ins RACK'],
    restart: ['Start over', 'Neu anfangen'],
    restartQ: ['Desolder everything and start the KICK again?', 'Alles auslöten und die KICK neu anfangen?'],
    trig: ['TRIG', 'TRIG'], trigHint: ['Space bar', 'Leertaste'],
    probe: ['Probe', 'Tastkopf'], probeAt: ['Probe at', 'Tastkopf an'],
    probeNone: ['nothing to hear yet', 'noch nichts zu hören'],
    probeJack: ['OUT jack', 'OUT-Buchse'],
    scopeTitle: ['Scope', 'Oszilloskop'],
    notYet: ['Not yet – that part belongs to step', 'Noch nicht – das Bauteil gehört zu Schritt'],
    wrongSpot: ['That part does not fit here.', 'Das Bauteil passt hier nicht hin.'],
    tip: ['Tip', 'Tipp'],
    value: ['Value', 'Wert'], flip: ['Turn round', 'Umdrehen'], remove: ['Desolder', 'Auslöten'], place: ['Solder in', 'Einlöten'],
    orientationOk: ['Orientation: correct', 'Richtung: richtig'], orientationBad: ['Orientation: reversed!', 'Richtung: falsch herum!'],
    noPart: ['Empty footprint', 'Leerer Platz'],
    clickPart: ['Click a part on the board to look at it, swap its value or turn it round.', 'Klick auf ein Bauteil, um es anzusehen, den Wert zu tauschen oder es umzudrehen.'],
    experiment: ['Experiment', 'Experimentieren'],
    // test mode
    tasks: ['Tasks', 'Aufgaben'], targets: ['Sound targets', 'Klangziele'], repairs: ['Repair jobs', 'Reparaturen'],
    playTarget: ['▶ Target', '▶ Ziel'], playMine: ['▶ Yours', '▶ Deins'],
    match: ['Match', 'Treffer'], solved: ['Solved!', 'Gelöst!'], hint: ['Hint', 'Tipp'], reset: ['Reset task', 'Aufgabe zurücksetzen'],
    repairHelp: ['Click the test points TP1–TP3 to move the probe, then TRIG. Fix the faulty part with the inspector.', 'Klick auf die Testpunkte TP1–TP3, um den Tastkopf umzusetzen, dann TRIG. Reparier das kaputte Bauteil im Inspektor.'],
    pickTask: ['Pick a task.', 'Wähl eine Aufgabe.'],
    pitch: ['Pitch', 'Tonhöhe'], decay: ['Decay', 'Ausklang'], punch: ['Punch', 'Punch'], drive: ['Drive', 'Drive'],
    // school
    level: ['Level', 'Stufe'], streak: ['Streak', 'Serie'], answered: ['Answered', 'Beantwortet'], right: ['Right', 'Richtig'],
    correct: ['Correct!', 'Richtig!'], wrong: ['Not quite.', 'Nicht ganz.'], nextQ: ['Next question', 'Nächste Frage'],
    listenA: ['▶ Kick A', '▶ Kick A'], listenB: ['▶ Kick B', '▶ Kick B'],
    schoolIntro: ['Questions adapt to you: right answers make them trickier, wrong ones come with an explanation and an easier one next.', 'Die Fragen passen sich an: Richtige Antworten machen sie kniffliger, falsche bekommen eine Erklärung und danach eine leichtere.'],
    resetSchool: ['Reset level', 'Stufe zurücksetzen'],
    // rack
    rackHint: ['Nothing is pre-wired. Patch a trigger (STEP lane 1–4 or your SEQ) into a drum\'s TRIG, the drum\'s OUT into the MIX or straight into the MONITOR – then RUN.', 'Nichts ist vorverkabelt. Patch einen Trigger (STEP-Spur 1–4 oder deinen SEQ) in TRIG einer Trommel, deren OUT in den MIX oder direkt in den MONITOR – dann RUN.'],
    rackLocked: ['No module built yet – build one in BUILD, or borrow one in the rack.', 'Noch kein Modul gebaut – bau eins unter BAUEN oder leih dir eins im Rack.'],
    rackBorrow: ['Modules you have not built yet can be borrowed (BORROW) – or built (BUILD).', 'Module, die du noch nicht gebaut hast, kannst du ausleihen (BORROW) – oder bauen (BUILD).'],
    rackNoRoute: ['No drum is patched to the monitor yet.', 'Noch ist keine Trommel mit dem Monitor verbunden.'],
    unplug: ['Pull all cables', 'Alle Kabel ziehen'],
    outToIn: ['Connect an output to an input.', 'Verbinde einen Ausgang mit einem Eingang.'],
    nextKit: ['Next kit', 'Nächstes Kit'],
    steady: ['steady tone – runs all the time', 'Dauerton – läuft ständig'],
    run: ['RUN', 'RUN'], stop: ['STOP', 'STOP'], bpm: ['BPM', 'BPM'],
    cableHint: ['Drag from jack to jack. Click a plug to pull it.', 'Von Buchse zu Buchse ziehen. Klick auf einen Stecker zieht ihn raus.'],
    help: ['Help', 'Hilfe'],
    helpText: ['D1Y teaches you how synth circuits work by building them. BUILD walks you through every part. TEST gives you sound targets and broken boards to repair. SCHOOL asks questions that adapt to what you know. RACK is where your finished modules get patched and played. Your progress is saved in this browser.',
      'D1Y bringt dir bei, wie Synth-Schaltungen funktionieren – indem du sie baust. BAUEN führt dich durch jedes Bauteil. TEST gibt dir Klangziele und kaputte Platinen zum Reparieren. SCHULE stellt Fragen, die sich deinem Wissen anpassen. Im RACK werden deine fertigen Module verkabelt und gespielt. Dein Fortschritt wird in diesem Browser gespeichert.'],
    close: ['Close', 'Schließen'],
    footer: ['Part of SWTD AUDIO · Inspired by DIY learning kits like the Erica Synths EDU series. Not affiliated.', 'Teil von SWTD AUDIO · Inspiriert von DIY-Lernkits wie der Erica Synths EDU-Reihe. Keine Verbindung zum Hersteller.'],
  };
  let lang = 'en';
  try { const s = localStorage.getItem('d1y.lang'); if (s === 'de' || s === 'en') lang = s; else if ((navigator.language || '').startsWith('de')) lang = 'de'; } catch (e) { /* storage blocked */ }
  function t(k) { const v = T[k]; return v ? v[lang === 'de' ? 1 : 0] : k; }
  function tr(o) { return o ? (o[lang] || o.en) : ''; }
  function setLang(l) { lang = l; try { localStorage.setItem('d1y.lang', l); } catch (e) { /* ignore */ } }
  function getLang() { return lang; }
  root.D1Y = Object.assign(root.D1Y || {}, { i18n: { t, tr, setLang, getLang } });
})(typeof window !== 'undefined' ? window : globalThis);
