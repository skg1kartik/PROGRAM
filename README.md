# PROGRAM — Good plans. Better people.

PROGRAM is a social discovery platform for trips and local outings. The Expo app renders the responsive PROGRAM experience on web and mobile.

## Connected features

- Supabase email OTP authentication and persistent sessions.
- Profile data and profile photo uploads.
- Published trip discovery, trip publishing, optional trip-cover uploads, and join requests.
- Organiser review of pending join requests (approve/decline); approved members and organisers can use trip group chat.
- Trip group messages stored in Postgres and updated in real time.
- Create communities, join/leave communities, community discussions, comments, community cover images, and post images.
- Realtime notifications for trip requests, approvals/declines, trip messages, community posts, and direct messages.
- Community reporting, bidirectional block-aware messaging, and a role-gated moderation dashboard.
- Supabase RLS policies protect private chat, membership, user reports, and uploads.

## Still in development / not launch-ready

- Phone OTP requires an SMS provider in Supabase Auth.
- Native and web end-to-end testing with multiple real accounts, role combinations, and devices is still required.
- Trip dates are parsed from the date text only when it contains an ISO `YYYY-MM-DD` date; full date-range support needs a dedicated date picker.
- The existing personal-profile feed is not a complete general-purpose social feed; posts are published within a selected community.
- End-to-end testing with multiple real accounts, role combinations, and native devices is still required.

## Setup

1. Install Node.js LTS.
2. Copy `.env.example` to `.env`.
3. Set `EXPO_PUBLIC_SUPABASE_URL` to the PROGRAM Supabase project URL.
4. Set `EXPO_PUBLIC_SUPABASE_ANON_KEY` to the Supabase **publishable** key. A legacy `anon` key also works. Never use a service-role or secret key in a client app.
5. Install and start:

```bash
npm install
npm run web
```

## Supabase Auth

Enable the email provider. To send a numeric OTP rather than a magic link, configure the Auth email template to include `{{ .Token }}`. Phone OTP additionally requires an SMS provider and phone authentication enabled.

Database migrations and RLS policies are in `supabase/migrations/`. The PROGRAM Supabase project already has migrations applied through the social features and index migrations.

## Editing the app HTML

The whole UI lives in `assets/program.html` (with `assets/next_features.js` embedded as its last script). After editing either file run:

```bash
npm run sync:html
```

This regenerates `src/programHtml.ts` (what the Expo app actually loads), `index.html` and `web/index.html`. `npm start`, `npm run web` and `npm run build:web` run it automatically.

## Web build / Vercel

```bash
npm run build:web
npm run serve:web
```

Vercel is configured to run `npm run build:web` and publish `dist`. Set the same `EXPO_PUBLIC_...` variables in Vercel Project Settings before deploying. Environment variables must be present at build time because Expo embeds public variables in the client bundle.

## Security

Only the Supabase publishable/anon key belongs in the frontend. RLS is enabled on exposed tables, and the security advisor returned no findings at the last check. This does not replace a security review or testing with separate user accounts. Public image buckets contain public assets; do not upload sensitive images.

## Social features added (December 2026)

- Real member discovery from `profiles`, with city/name/college search and block-aware filtering.
- Follow/unfollow using `user_follows`.
- One-to-one direct messages using `direct_messages`, participant-only RLS, block checks, inbox listing, and realtime delivery.
- Moderator/admin report queue at `#/admin`; moderators can read reports, admins can update status.
- Email password recovery using Supabase Auth. Email OTP and phone OTP sign-in remain supported.
- Role escalation is blocked by a database trigger. **Never assign admin roles from the client.**

### One-time owner setup

1. In Supabase Dashboard → Authentication → URL Configuration, set the production Site URL and add the local/Vercel callback URLs to Redirect URLs.
2. Configure a production SMTP provider for email OTP and password recovery.
3. Configure an SMS provider (for example Twilio or Vonage) under Authentication → Providers → Phone. Enter credentials in the Supabase dashboard; never put provider secrets in `.env` or frontend code. Phone OTP cannot send until this is completed.
4. Create your own account, then promote that account from the Supabase SQL Editor using your actual login email:

```sql
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'YOUR-LOGIN-EMAIL');
```

Run this as the project owner in the SQL Editor. Do not expose service-role keys. The profile role trigger prevents normal client sessions from promoting themselves.

### Local verification

```bash
npm install
npm run test:smoke
npm run typecheck
npm run web
```

Build verification:

```bash
npm run build:web
```

### Multi-account manual acceptance test

Use two separate test accounts and two browser profiles/devices:

- Account A discovers Account B, follows/unfollows, starts a direct message; B receives it without refreshing and replies.
- Confirm a third account cannot query either participant's direct-message rows.
- Block B from A; verify new direct-message inserts are rejected in both directions and blocked accounts disappear from A's discovery results.
- Submit reports as a normal user; verify normal users cannot list the moderation queue or update report status.
- Promote a designated owner/moderator via SQL; verify moderator read-only access and admin status changes.
- Request password recovery, open the email link on the same device, and set a new password.
- Test phone OTP only after configuring the SMS provider and allow-listing production URLs.

A passing static smoke test is not a substitute for this live two-account acceptance test or a successful production export.
