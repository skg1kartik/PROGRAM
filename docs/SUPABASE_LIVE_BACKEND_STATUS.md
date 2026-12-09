# PROGRAM Supabase live backend status

Project: `PROGRAM` (`aaxzxzfwobwwdeuogeib`)

The following database migrations were applied to the connected Supabase project during this repair:

- `20261209002445_connection_requests` — creates `public.connection_requests`, participant-only RLS policies, and the 18+ access gate.
- `20261209002633_connection_request_column_privileges` — removes table privileges from `anon` and grants only the required operations to `authenticated`.

Verified after application: the table exists, RLS is enabled, both migration records are present, and the Supabase critical-issue check returned no critical findings.

## Required action for the existing account

The existing account has not yet created an age-attestation record. The app must not bypass this requirement or invent a date of birth. Sign in, open `#/age-check`, enter the account holder's actual date of birth, and submit **Confirm I'm 18 or older**. The database's `confirm_adult(date)` RPC validates the age and records the attestation. Once completed, the existing restrictive RLS policies allow the eligible account to use social features.

Do not manually insert a row into `private.age_attestations`.
