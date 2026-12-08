# PROGRAM — Public launch readiness review

Review basis: uploaded `PROGRAM_Web_and_Mobile_App_Complete` source archive. This is a static source review, not a live penetration test or end-to-end acceptance sign-off.

## Status: NOT CLEARED FOR GENERAL PUBLIC LAUNCH

The codebase has meaningful Supabase integration, but the uploaded source still contains prototype/demo behaviour and launch dependencies. Do not market this build as a fully production-ready social network until the blockers below are closed.

## Confirmed release blockers from source

1. **Demo interactions remain in the original app**: localStorage-backed follows/connections, auto-accept connection simulation, demo trip requests/approvals and demo notifications are still present. The app mixes local prototype state with Supabase-backed data.
2. **Sample content remains**: sample people, trips and communities are embedded in the original HTML. Ensure public production screens never present seed/demo people or trips as real users/plans.
3. **Trip date model/UI mismatch**: the UI accepts free-form date text, while the backend stores `starts_on` and `ends_on` as dates; source README already acknowledges date parsing limitations. Replace with validated date-range/time inputs and timezone policy.
4. **Legal/trust surfaces are missing**: no complete privacy notice, terms, community rules, safety guidance, report/appeal process, account deletion flow, or support contact are supplied in the archive. These must be written for the actual operator/data practices before launch.
5. **Operational readiness is unverified**: production SMTP, phone/SMS provider, auth redirect allowlist, storage limits/policies, backups, monitoring, abuse response and data deletion procedures require owner configuration and testing.
6. **Mobile release is unverified**: the app is an Expo shell around a WebView/iframe-hosted HTML app. Test supported Android/iOS versions, deep links, keyboard behaviour, safe areas, file upload, back navigation and auth callback handling on physical devices.
7. **Moderation needs live multi-account verification**: verify report submission, moderator read-only access, admin status changes, blocking, DM restrictions, and storage policies with ordinary, moderator and admin accounts.

## Changes made in this release-prep package

- Added PROGRAM vector wordmark and square app/favicon mark in `public/`.
- Added page title, description, theme colour and Open Graph metadata.
- Replaced the placeholder nav mark with the new PROGRAM wordmark.
- Changed the Expo bootstrap to read both Supabase URL and public key from build-time environment variables; the app will not create a client from an incomplete config.
- Regenerated `src/programHtml.ts` from `assets/program.html` so the iframe source stays in sync.
- Removed `.env`, `node_modules`, `.expo`, and `dist` from the distributable archive.

## Required sign-off before launch

- [ ] Confirm only a Supabase publishable/anon key is exposed; never use service-role/secret keys in `EXPO_PUBLIC_` variables.
- [ ] Review every RLS policy and Storage policy against the intended product privacy model.
- [ ] Replace or gate every demo/local-only action in production mode.
- [ ] Remove sample accounts/trips from public production data.
- [ ] Complete privacy policy, terms, community guidelines, safety policy and account deletion.
- [ ] Configure production SMTP and test OTP/recovery; configure SMS only if phone login is advertised.
- [ ] Test two ordinary accounts plus moderator/admin accounts on separate browsers/devices.
- [ ] Verify all public/private routes, authorization failures, spam/rate limiting and upload restrictions.
- [ ] Test responsive web and physical iOS/Android builds.
- [ ] Configure production domain, Supabase redirect URLs, analytics/monitoring, backups and incident contact.
- [ ] Run a final production build and browser/device acceptance suite against the exact commit to be released.

## Secret handling

The uploaded archive included a local `.env` file. This release-prep ZIP intentionally excludes it. Keep `.env` out of Git. If the uploaded `.env` or any earlier commit contained a Supabase service-role/secret key, rotate that key immediately in Supabase. A publishable/legacy anon key is designed for browser use but still relies on correct RLS.

## 18+ India-first hardening update

The selected launch audience is adults aged 18+, with India as the initial launch market and all major features intended for release. The current hardening package adds:

- DOB collection at OTP signup and a one-time age confirmation route for existing accounts.
- A Supabase migration that stores DOB in a restricted private table, rejects new under-18 signups, gates authenticated application tables with a restrictive RLS policy, and revokes anonymous trip/community reads.
- A production home route that shows only backend trips and communities rather than the prototype's sample homepage cards.
- Real database persistence for saved trips and follower/following counts in the profile.
- A date-range picker and future-date validation for trip creation.
- A pinned Supabase CDN client version, comprehensive `.env*` ignore rule, and launch policy/documentation drafts.

**Age assurance limitation:** the new gate is self-attestation. It does not verify identity or independently establish age. The operator must obtain legal advice on the appropriate assurance level before launch.

**Not yet cleared:** the migration has not been applied to the live Supabase project; the production build and browser/device tests have not been run in this environment; account deletion/storage cleanup, full live connection requests, moderation operations, email/SMS deliverability, support/grievance operations, privacy/terms completion and physical mobile testing remain release blockers. Do not describe this package as production-certified.
