# D1Y – DIY Synth Workbench

**▶ Open in the browser: https://swtdr34mz-afk.github.io/D1Y/**

Build your own synth modules part by part – and understand why they sound the way they do.
Inspired by DIY learning kits like the Erica Synths EDU series, but in the browser and free.

Part of **SWTD AUDIO**.

## Kits

| Kit | Status |
| --- | --- |
| KICK – bridged-T kick drum | ✓ 0.1.0 |
| SNARE · HATS · FM DRUM · SEQ + MIX | coming |

## Modes

- **BUILD** – guided beginner mode: place every part on a photo-style PCB, step by step. After each step you hear what changed (virtual probe + scope). Mistakes are not possible here.
- **TEST** – sound targets ("build a deep 808 boom") and repair jobs (broken boards: find the fault with test points TP1–TP3, fix it).
- **SCHOOL** – questions that adapt to what you know (5 levels): listening tests, colour codes, RC maths, troubleshooting. Wrong answers come with an explanation.
- **RACK** – your finished modules on rails. No pre-wiring: patch the step sequencer, your KICK and the monitor yourself.

Part values you swap on your board are what you hear in the rack. Progress is saved in your browser. English and German.

## Develop

```
src/circuit.js     parts, nets, circuit analysis (pure logic, also runs in Node)
src/synth.js       sound engine: renders a hit from the analysed circuit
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

Unofficial and independent – not affiliated with Erica Synths. Made by SWTDR34MZ · [Discord](https://discord.gg/38wPnGZb7) · [Ko-fi](https://ko-fi.com/swtdr34mz)
