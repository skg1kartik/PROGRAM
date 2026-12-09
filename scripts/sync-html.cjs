// Regenerates every copy of the app HTML from the single source of truth:
//   assets/program.html  (+ assets/next_features.js embedded as its last <script>)
// Run after editing either file:  npm run sync:html
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const write = (f, s) => fs.writeFileSync(path.join(root, f), s);

let html = read('assets/program.html');
const features = read('assets/next_features.js');
const i = html.lastIndexOf('<script>') + '<script>'.length;
const j = html.lastIndexOf('</script>');
if (!html.slice(i, j).includes('PROGRAM production social features')) {
  throw new Error('Could not find the embedded feature script in assets/program.html');
}
html = html.slice(0, i) + '\n' + features.trim() + '\n' + html.slice(j);

write('assets/program.html', html);
write('src/programHtml.ts', `const PROGRAM_HTML = ${JSON.stringify(html)};\n\nexport default PROGRAM_HTML;\n`);
// Standalone copies (open directly in a browser): preview mode, no backend.
write('index.html', html);
write('web/index.html', html);
console.log('Synced src/programHtml.ts, index.html and web/index.html from assets/program.html');
