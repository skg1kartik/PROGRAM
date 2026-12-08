-- PROGRAM India-first launch: server-enforced 18+ self-attestation.
-- This is an age self-declaration, not identity/document verification.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table if not exists private.age_attestations (
  user_id uuid primary key references auth.users(id) on delete cascade,
  birth_date date not null,
  attested_at timestamptz not null default now(),
  constraint age_attestation_adult check (birth_date <= (current_date - interval '18 years')::date)
);
alter table private.age_attestations enable row level security;
revoke all on private.age_attestations from public, anon, authenticated;

create or replace function private.is_adult()
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.age_attestations a
    where a.user_id = (select auth.uid())
      and a.birth_date <= (current_date - interval '18 years')::date
  );
$$;
revoke all on function private.is_adult() from public, anon;
grant execute on function private.is_adult() to authenticated;

create or replace function public.has_adult_attestation()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_adult();
$$;
revoke all on function public.has_adult_attestation() from public, anon;
grant execute on function public.has_adult_attestation() to authenticated;

-- Existing accounts must complete the same age self-attestation once.
create or replace function public.confirm_adult(p_birth_date date)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Sign in before confirming your age.'; end if;
  if p_birth_date is null or p_birth_date > (current_date - interval '18 years')::date then
    raise exception 'PROGRAM is currently available only to people aged 18 or older.';
  end if;
  insert into private.age_attestations(user_id, birth_date)
  values (v_uid, p_birth_date)
  on conflict (user_id) do nothing;
  return private.is_adult();
end;
$$;
revoke all on function public.confirm_adult(date) from public, anon;
grant execute on function public.confirm_adult(date) to authenticated;

