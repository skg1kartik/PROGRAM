-- PROGRAM social features: richer community posts, reporting, blocking, and notifications.
alter table public.community_posts
  add column if not exists image_url text,
  add column if not exists location text,
  add column if not exists trip_id uuid references public.trips(id) on delete set null;

create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_no_self check (blocker_id <> blocked_id)
);
alter table public.user_blocks enable row level security;
create policy "Users manage their own blocks" on public.user_blocks
  for all to authenticated
  using (blocker_id = (select auth.uid()))
  with check (blocker_id = (select auth.uid()));
grant select, insert, delete on public.user_blocks to authenticated;

create table if not exists public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reported_user_id uuid references public.profiles(id) on delete cascade,
  trip_id uuid references public.trips(id) on delete cascade,
  community_id uuid references public.communities(id) on delete cascade,
  post_id uuid references public.community_posts(id) on delete cascade,
  reason text not null check (reason in ('harassment','spam','fake_profile','unsafe_plan','inappropriate_content','other')),
  details text not null default '' check (char_length(details) <= 2000),
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now(),
  constraint report_has_target check (num_nonnulls(reported_user_id, trip_id, community_id, post_id) = 1)
);
alter table public.user_reports enable row level security;
create policy "Users submit reports" on public.user_reports
  for insert to authenticated
  with check (reporter_id = (select auth.uid()));
create policy "Users view their submitted reports" on public.user_reports
  for select to authenticated
  using (reporter_id = (select auth.uid()));
grant select, insert on public.user_reports to authenticated;

create or replace function private.notify_trip_request()
returns trigger language plpgsql security definer set search_path = '' as $$
declare organiser uuid;
begin
  select t.organiser_id into organiser from public.trips t where t.id = new.trip_id;
  if organiser is not null and organiser <> new.user_id then
    insert into public.notifications(user_id, actor_id, kind, trip_id, message)
    values (organiser, new.user_id, 'trip_request', new.trip_id, 'Someone requested to join your trip.');
  end if;
  return new;
end;
$$;
revoke all on function private.notify_trip_request() from public, anon, authenticated;
create trigger notify_trip_request after insert on public.trip_members
for each row when (new.status = 'requested') execute function private.notify_trip_request();

create or replace function private.notify_trip_membership_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.status is distinct from new.status and new.status in ('approved','declined') then
    insert into public.notifications(user_id, actor_id, kind, trip_id, message)
    values (new.user_id, (select t.organiser_id from public.trips t where t.id = new.trip_id),
      case when new.status = 'approved' then 'trip_approved' else 'trip_declined' end,
      new.trip_id,
      case when new.status = 'approved' then 'Your request to join a trip was approved.' else 'Your trip request was declined.' end);
  end if;
  return new;
end;
$$;
revoke all on function private.notify_trip_membership_change() from public, anon, authenticated;
create trigger notify_trip_membership_change after update on public.trip_members
for each row execute function private.notify_trip_membership_change();

create or replace function private.notify_trip_chat()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications(user_id, actor_id, kind, trip_id, message)
  select tm.user_id, new.sender_id, 'new_message', new.trip_id, 'New message in a trip chat.'
  from public.trip_members tm
  where tm.trip_id = new.trip_id and tm.status = 'approved' and tm.user_id <> new.sender_id
  union
  select t.organiser_id, new.sender_id, 'new_message', new.trip_id, 'New message in a trip chat.'
  from public.trips t where t.id = new.trip_id and t.organiser_id <> new.sender_id;
  return new;
end;
$$;
revoke all on function private.notify_trip_chat() from public, anon, authenticated;
create trigger notify_trip_chat after insert on public.trip_messages
for each row execute function private.notify_trip_chat();

create or replace function private.notify_community_post()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications(user_id, actor_id, kind, message)
  select cm.user_id, new.author_id, 'community_post', 'A member shared a new community post.'
  from public.community_members cm
  where cm.community_id = new.community_id and cm.user_id <> new.author_id;
  return new;
end;
$$;
revoke all on function private.notify_community_post() from public, anon, authenticated;
create trigger notify_community_post after insert on public.community_posts
for each row execute function private.notify_community_post();

alter publication supabase_realtime add table public.community_posts;
alter publication supabase_realtime add table public.post_comments;
