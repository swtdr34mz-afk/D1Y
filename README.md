# D1Y – DIY Synth Workbench

**▶ Open in the browser: https://swtdr34mz-afk.github.io/D1Y/**

Build your own synth modules part by part – and understand why they sound the way they do.
Inspired by DIY learning kits like the Erica Synths EDU series, but in the browser and free.

Part of **SWTD AUDIO**.

## Kits

| Kit | Status |
| --- | --- |
| KICK – bridged-T kick drum | ✓ 0.1.0 |
| SNARE – two resonators + transistor noise | ✓ 0.2.0 |
| HATS – six square oscillators, band-pass, open/closed | ✓ 0.2.0 |
| FM DRUM – two oscillators, OTA VCA | ✓ 0.2.0 |
| SEQ+MIX – 555 clock, 4-step shift register, 4-channel mixer | ✓ 0.2.0 |

## Modes

- **BUILD** – guided beginner mode: place every part on a photo-style PCB, step by step. After each step you hear what changed (virtual probe + scope). Mistakes are not possible here.
- **TEST** – sound targets ("build a deep 808 boom") and repair jobs (broken boards: find the fault with test points TP1–TP3, fix it).
- **SCHOOL** – questions that adapt to what you know (5 levels): listening tests, colour codes, RC maths, troubleshooting. Wrong answers come with an explanation.
- **UNDERGROUND** – mods from the DIY scene (infinite decay, liquid hats, feedback FM, ratchets …), seven hidden bend points per kit (wire, resistor, cap, diode or photocell), heat gun, freeze spray, a 5–18 V bench supply and any part value you like. A sanity check warns you when something makes no sense – or is about to burn.
- **RACK** – your finished modules on rails: STEP sequencer, your SEQ, KICK, SNARE, HATS, FM DRUM, MIX, MONITOR. No pre-wiring – patch triggers, clock and audio yourself. Not built yet? Borrow a module.

- **DAILY** – one challenge a day, the same for everyone. Keep your streak, collect badges and climb the soldering-station rank.

**MIDI & CV:** play the rack from a keyboard or pads, sync it to your DAW's MIDI clock, send the patterns to hardware, map knobs with MIDI Learn and fire triggers into a Eurorack through a DC-coupled audio interface (Chrome, Edge, Firefox).

Part values you swap on your board are what you hear in the rack. Record 30 seconds of your rack as a WAV. Save presets, or share your whole patch as a link. Progress is saved in your browser. English and German.

## Develop

```
src/circuit.js     kit registry, board helpers (pure logic, also runs in Node)
src/kits/*.js      one file per kit: parts, nets, analysis, sound, lessons, tasks, questions
src/synth.js       shared DSP building blocks + measurements
src/art.js         photo-style PCB and parts (SVG)
src/lessons.js     BUILD texts
src/school.js      question bank + adaptive levels
src/challenges.js  TEST tasks
src/rack.js        rack drawing
src/app.js         UI
build.js           builds everything into one index.html
```

```
node test/core.test.js   # tests
node build.js            # rebuild index.html
```

Bump `VERSION` and add a `## <version>` block to `CHANGES.md` – after the merge the site updates and a release is created automatically.

---

Unofficial and independent – not affiliated with Erica Synths. Made by SWTDR34MZ · [Discord](https://discord.gg/QEp8KqBcdG) · [Ko-fi](https://ko-fi.com/swtdr34mz)
