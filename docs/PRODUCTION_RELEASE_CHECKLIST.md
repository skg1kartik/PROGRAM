# PROGRAM Production Release Checklist — India, 18+

## Product decisions
- Audience: adults aged 18+.
- Initial geography: India.
- Intended launch features: trips, communities, profiles, discovery, messaging and moderation.

## Database and access control
- [ ] Apply phase 1 migration `202612080006_age_attestation_prerequisites.sql`.
- [ ] Deploy and verify the new DOB/age-attestation UI.
- [ ] Only then apply phase 2 migration `202612080007_enforce_adult_access.sql`.
- [ ] Verify new signup is rejected when DOB is missing or under 18.
- [ ] Verify existing accounts are routed to the one-time age attestation screen.
- [ ] Verify under-18 users cannot read/write authenticated application tables.
- [ ] Verify anon cannot read trip/community rows after migration.
- [ ] Review all RLS and Storage policies using anon, ordinary user, blocked user, moderator and admin accounts.
- [ ] Confirm no service-role/secret key is in client variables, Git history, source maps or build output.

## Functional acceptance
- [ ] Test email OTP and recovery with production SMTP and correct redirect allowlist.
- [ ] Test phone OTP only if an SMS provider is configured and the feature is advertised.
- [ ] Test two or more ordinary accounts on separate browsers/devices.
- [ ] Test create/edit/cancel trip, date range, budget, capacity and join request lifecycle.
- [ ] Test community creation, join/leave, posts, comments and image upload.
- [ ] Test follow/unfollow, direct messages, trip messages, notifications and realtime reconnect.
- [ ] Test report, block, moderator read-only access, admin status updates and appeals/contact route.
- [ ] Test account deletion and verify cascade/storage cleanup and documented retention exceptions.

## Legal and operations
- [ ] Complete and legally review Terms, Privacy Notice, Community Guidelines and Safety Policy.
- [ ] Add operator identity, Indian grievance contact and monitored safety/support address.
- [ ] Publish actual data retention, deletion, subprocessors and incident-response details.
- [ ] Configure backup/restore and incident monitoring; test restoration.
- [ ] Set moderation staffing, response commitments and escalation procedures.

## Deployment and devices
- [ ] Add only public Supabase URL and publishable/anon key as `EXPO_PUBLIC_` variables in Vercel.
- [ ] Configure Supabase Site URL and exact production redirect URLs.
- [ ] Test production web build, custom domain, mobile viewport and accessibility.
- [ ] Test Android and iOS on physical devices; verify WebView auth, keyboard, back navigation, upload and deep links.
- [ ] Run dependency audit and resolve or document each finding.
- [ ] Release only the exact commit that passed acceptance testing.
