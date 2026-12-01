// Builds src/ into one self-contained index.html (GitHub Pages, easy to share).
// Usage: node build.js
const fs = require('fs');
const path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const version = fs.readFileSync(path.join(__dirname, 'VERSION'), 'utf8').trim();

let html = src('index.template.html');
html = html.replace('<!--STYLE-->', () => `<style>\n${src('style.css')}\n</style>`);
const files = ['i18n.js', 'circuit.js', 'synth.js', 'kits/kick.js', 'kits/snare.js', 'kits/hats.js', 'kits/fm.js', 'kits/seq.js', 'art.js', 'lessons.js', 'school.js', 'challenges.js', 'chaos.js', 'engage.js', 'midi.js', 'rack.js', 'app.js'];
const scripts = `<script>window.D1Y_VERSION = ${JSON.stringify(version)};</script>\n` + files.map(f => `<script>\n${src(f)}\n</script>`).join('\n');
html = html.replace('<!--SCRIPTS-->', () => scripts);
fs.writeFileSync(path.join(__dirname, 'index.html'), html);
console.log('index.html built:', (html.length / 1024).toFixed(0), 'KB, version', version);
