const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'assets/program.html'), 'utf8');
const embedded = fs.readFileSync(path.join(root, 'src/programHtml.ts'), 'utf8');
const prerequisites = fs.readFileSync(path.join(root, 'supabase/migrations/202612080006_age_attestation_prerequisites.sql'), 'utf8');
const enforcement = fs.readFileSync(path.join(root, 'supabase/migrations/202612080007_enforce_adult_access.sql'), 'utf8');

test('18+ signup collects DOB and sends it as Supabase auth metadata', () => {
  assert.match(html, /id="ldob" type="date"/);
  assert.match(html, /data:\{date_of_birth:dob\}/);
  assert.match(html, /PROGRAM is currently for adults aged 18 and above/);
});

test('existing accounts have an age confirmation route backed by RPC', () => {
  assert.match(html, /ageCheckPage\(/);
  assert.match(html, /confirm_adult/);
  assert.match(html, /has_adult_attestation/);
});

test('database migration rejects underage signups and gates authenticated tables', () => {
  assert.match(prerequisites, /private\.age_attestations/i);
  assert.match(prerequisites, /confirm_adult/i);
  assert.match(enforcement, /before insert on auth\.users/i);
  assert.match(enforcement, /18 years/i);
  assert.match(enforcement, /as restrictive for all to authenticated/i);
  assert.match(enforcement, /revoke select on public\.trips, public\.communities from anon/i);
  assert.match(enforcement, /program_validate_new_trip/i);
  assert.match(enforcement, /Trip start date must be today or later/i);
});

test('production home uses live trips and communities instead of prototype sample cards', () => {
  assert.match(html, /if\(PROGRAM_DB\)\{const trips=PROGRAM_REMOTE\.trips/);
  assert.match(html, /communities=PROGRAM_REMOTE\.communities/);
});

test('embedded HTML is regenerated from the source HTML', () => {
  const expected = JSON.stringify(html);
  assert.ok(embedded.includes(expected), 'src/programHtml.ts must contain the exact current assets/program.html');
});

test('live follow and connection actions are backed by database operations, not placeholder toasts', () => {
  assert.match(html, /from\('user_follows'\)/);
  assert.match(html, /from\('connection_requests'\)/);
  assert.doesNotMatch(html, /Connection requests are being moved to the live member system/);
  assert.doesNotMatch(html, /Use Find people to follow verified live PROGRAM members/);
});

test('plan creation collects real database dates and validates the date range', () => {
  assert.match(html, /id="pdstart" type="date"/);
  assert.match(html, /id="pdend" type="date"/);
  assert.match(html, /Choose a start date and end date/);
  assert.match(html, /Choose today or a future date/);
});

test('connection requests migration applies RLS and adult-only access', () => {
  const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261209002445_connection_requests.sql'), 'utf8');
  assert.match(migration, /create table if not exists public\.connection_requests/i);
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /private\.is_adult\(\)/i);
  assert.match(migration, /Recipients decide pending requests/i);
});

test('modal actions are not immediately erased by the delegated click rerender', () => {
  assert.match(html, /const managed=\[[^\]]*'newcommunity'[^\]]*'createcommunity'[^\]]*'pubpost'[^\]]*'openReport'[^\]]*'submitreport'[^\]]*\]/);
  assert.match(html, /if\(!managed\.includes\(a\)\)\{save\(\);render\(\)\}/);
});
