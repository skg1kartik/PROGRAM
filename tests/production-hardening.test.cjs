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
