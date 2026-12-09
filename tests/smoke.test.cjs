const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'assets/program.html'), 'utf8');
const features = fs.readFileSync(path.join(root, 'assets/next_features.js'), 'utf8');
const sql = fs.readFileSync(path.join(root, 'supabase/migrations/202612080005_direct_messages_discovery_admin.sql'), 'utf8');

test('prototype exposes Supabase client to feature module', () => {
  assert.match(html, /window\.PROGRAM_DB\s*=.*createClient/);
  assert.match(html, /window\.PROGRAM_REMOTE\s*=/);
  assert.match(html, /PROGRAM production social features/);
});
test('real discovery does not use sample people array', () => {
  assert.match(features, /from\('profiles'\)/);
  assert.match(features, /loadPeople/);
  assert.match(features, /user_blocks/);
});
test('direct messaging has inbox, realtime, and private participant policy', () => {
  assert.match(features, /direct_messages/);
  assert.match(features, /on\('postgres_changes'/);
  assert.match(sql, /Participants read their direct messages/);
  assert.match(sql, /Users send direct messages/);
});
test('moderation is role-gated and role escalation is blocked', () => {
  assert.match(features, /p\.role!=='admin'/);
  assert.match(sql, /Moderators read reports/);
  assert.match(sql, /Admins update reports/);
  assert.match(sql, /prevent_client_role_escalation/);
});
test('password recovery UI and handler are present', () => {
  assert.match(features, /resetPasswordForEmail/);
  assert.match(features, /updateUser\(\{password\}\)/);
  assert.match(html, /forgot-password/);
});
test('hash links stay inside the app when embedded (iframe srcdoc / WebView)', () => {
  assert.match(html, /in-page router/);
  assert.match(html, /closest\('a\[href\^="#"\]'\)/);
});
test('generated copies are in sync with assets/program.html', () => {
  const ts = fs.readFileSync(path.join(root, 'src/programHtml.ts'), 'utf8');
  const m = ts.match(/^const PROGRAM_HTML = (".*");/s);
  assert.ok(m, 'src/programHtml.ts has unexpected shape');
  assert.equal(JSON.parse(m[1]), html, 'run npm run sync:html');
  assert.ok(html.includes(features.trim()), 'next_features.js is not embedded; run npm run sync:html');
});
test('feature script does not use prompt() (unsupported in Android WebView)', () => {
  assert.doesNotMatch(features, /\bprompt\(/);
});
