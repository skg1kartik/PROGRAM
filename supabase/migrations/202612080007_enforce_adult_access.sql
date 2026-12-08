-- Enforce age at the Auth boundary for all new account creation paths.
create or replace function private.require_adult_signup()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_birth_date date;
begin
  begin
    v_birth_date := (new.raw_user_meta_data ->> 'date_of_birth')::date;
  exception when others then
    raise exception 'PROGRAM is currently available only to people aged 18 or older. A valid date of birth is required.';
  end;
  if v_birth_date is null or v_birth_date > (current_date - interval '18 years')::date then
    raise exception 'PROGRAM is currently available only to people aged 18 or older.';
  end if;
  return new;
end;
$$;
revoke all on function private.require_adult_signup() from public, anon, authenticated;
drop trigger if exists program_require_adult_signup on auth.users;
create trigger program_require_adult_signup before insert on auth.users
for each row execute function private.require_adult_signup();

create or replace function private.store_adult_signup()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_birth_date date;
begin
  v_birth_date := (new.raw_user_meta_data ->> 'date_of_birth')::date;
  insert into private.age_attestations(user_id, birth_date) values (new.id, v_birth_date)
  on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke all on function private.store_adult_signup() from public, anon, authenticated;
drop trigger if exists program_store_adult_signup on auth.users;
create trigger program_store_adult_signup after insert on auth.users
for each row execute function private.store_adult_signup();

-- A restrictive policy ANDs the age gate with each table's existing ownership/RLS policy.
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','trips','trip_members','trip_messages','communities','community_members',
    'community_posts','post_comments','saved_trips','user_follows','notifications',
    'user_blocks','user_reports','direct_messages'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists program_adult_access_gate on public.%I', t);
      execute format(
        'create policy program_adult_access_gate on public.%I as restrictive for all to authenticated using (private.is_adult()) with check (private.is_adult())',
        t
      );
    end if;
  end loop;
end $$;

-- Public/anonymous access to trip/community rows is disabled for the 18+ launch.
revoke select on public.trips, public.communities from anon;
grant select on public.trips, public.communities to authenticated;


-- Enforce valid future trip dates at the database boundary as well as in the UI.
create or replace function private.validate_new_program_trip()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.starts_on is null or new.ends_on is null then
    raise exception 'A start date and end date are required for every published trip.';
  end if;
  if new.starts_on < current_date then
    raise exception 'Trip start date must be today or later.';
  end if;
  if new.ends_on < new.starts_on then
    raise exception 'Trip end date cannot be before its start date.';
  end if;
  if new.max_people < 2 or new.max_people > 30 then
    raise exception 'Trip group size must be between 2 and 30 people.';
  end if;
  if new.budget_inr is not null and new.budget_inr < 0 then
    raise exception 'Trip budget cannot be negative.';
  end if;
  return new;
end;
$$;
revoke all on function private.validate_new_program_trip() from public, anon, authenticated;
drop trigger if exists program_validate_new_trip on public.trips;
create trigger program_validate_new_trip
before insert on public.trips
for each row execute function private.validate_new_program_trip();
