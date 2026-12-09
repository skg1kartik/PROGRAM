const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

test('Expo web template mounts the React app instead of shipping a stale standalone prototype', () => {
  const html = fs.readFileSync(path.join(root, 'web/index.html'), 'utf8');
  assert.match(html, /<div id="root"><\/div>/);
  assert.doesNotMatch(html, /id="app"/);
  assert.doesNotMatch(html, /PROGRAM_SUPABASE_CONFIG/);
});

test('public PROGRAM wordmark uses readable dark text on the light app header', () => {
  const logo = fs.readFileSync(path.join(root, 'public/program-logo.svg'), 'utf8');
  assert.match(logo, /fill="#183C2C"/);
  assert.doesNotMatch(logo, /fill="#F4F8F5"/);
});
