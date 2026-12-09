const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'assets/program.html'), 'utf8');
const output = `const PROGRAM_HTML = ${JSON.stringify(html)};\nexport default PROGRAM_HTML;\n`;
fs.writeFileSync(path.join(root, 'src/programHtml.ts'), output);
process.stdout.write('Synced assets/program.html -> src/programHtml.ts\n');
