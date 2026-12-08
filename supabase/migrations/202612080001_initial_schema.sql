-- PROGRAM social travel platform: initial PostgreSQL schema for Supabase
-- Apply in Supabase SQL Editor or with `supabase db push`.
create extension if not exists pgcrypto;

create type public.trip_status as enum ('published','full','cancelled','completed');
create type public.member_status as enum ('requested','approved','declined','withdrawn');
create type public.community_role as enum ('member','moderator','owner');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'PROGRAM member',
  username text unique,
  bio text not null default '',
  city text not null default 'Delhi NCR',
  college text,
  avatar_url text,
  interests text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint username_format check (username is null or username ~ '^[a-zA-Z0-9_]{3,24}$')
);

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  organiser_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  destination text not null,
  origin text not null default 'Delhi NCR',
  description text not null default '',
  starts_on date,
  ends_on date,
  budget_inr integer check (budget_inr is null or budget_inr >= 0),
  max_people smallint not null default 6 check (max_people between 2 and 30),
  interests text[] not null default '{}',
  cover_image_url text,
  status public.trip_status not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trip_dates_valid check (ends_on is null or starts_on is null or ends_on >= starts_on)
);
create index trips_destination_idx on public.trips (lower(destination));
create index trips_starts_on_idx on public.trips (starts_on);
create index trips_organiser_idx on public.trips (organiser_id);

create table public.trip_members (
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status public.member_status not null default 'requested',
  intro text not null default '',
  requested_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);
create index trip_members_user_idx on public.trip_members (user_id, status);

create table public.trip_messages (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index trip_messages_timeline_idx on public.trip_messages (trip_id, created_at);

create table public.communities (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  slug text not null unique,
  description text not null default '',
  city text not null default 'Delhi NCR',
  interests text[] not null default '{}',
  cover_image_url text,
  created_at timestamptz not null default now()
);

create table public.community_members (
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.community_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (community_id, user_id)
);

create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table public.saved_trips (
  user_id uuid not null references public.profiles(id) on delete cascade,
  trip_id uuid not null references public.trips(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, trip_id)
);

create table public.user_follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  followed_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  constraint cannot_follow_self check (follower_id <> followed_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  kind text not null check (kind in ('trip_request','trip_approved','trip_declined','new_message','new_follower','community_post')),
  trip_id uuid references public.trips(id) on delete cascade,
  message text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_inbox_idx on public.notifications (user_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end; $$;
create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger trips_updated_at before update on public.trips for each row execute function public.set_updated_at();
create trigger trip_members_updated_at before update on public.trip_members for each row execute function public.set_updated_at();
create trigger community_posts_updated_at before update on public.community_posts for each row execute function public.set_updated_at();

-- The creator is automatically the first community owner-member.
create or replace function public.add_community_owner_as_member()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.community_members (community_id, user_id, role) values (new.id, new.owner_id, 'owner');
  return new;
end;
$$;
revoke all on function public.add_community_owner_as_member() from public, anon, authenticated;
create trigger community_owner_membership after insert on public.communities for each row execute function public.add_community_owner_as_member();

-- Create a profile row automatically when a user signs up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(coalesce(new.phone, new.email, 'PROGRAM member'), '@', 1)));
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

-- Membership helpers live outside exposed schemas to avoid publishing SECURITY DEFINER endpoints.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to anon, authenticated;
create or replace function private.is_trip_member(p_trip_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.trip_members tm where tm.trip_id = p_trip_id and tm.user_id = auth.uid() and tm.status = 'approved');
$$;
create or replace function private.is_community_member(p_community_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.community_members cm where cm.community_id = p_community_id and cm.user_id = auth.uid());
$$;
revoke all on function private.is_trip_member(uuid) from public, anon;
revoke all on function private.is_community_member(uuid) from public, anon;
grant execute on function private.is_trip_member(uuid) to anon, authenticated;
grant execute on function private.is_community_member(uuid) to anon, authenticated;

alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.trip_messages enable row level security;
alter table public.communities enable row level security;
alter table public.community_members enable row level security;
alter table public.community_posts enable row level security;
alter table public.post_comments enable row level security;
alter table public.saved_trips enable row level security;
alter table public.user_follows enable row level security;
alter table public.notifications enable row level security;

create policy "Profiles are visible to signed-in users" on public.profiles for select to authenticated using (true);
create policy "Users update their own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "Published trips are visible to everyone" on public.trips for select using (status = 'published' or organiser_id = auth.uid() or private.is_trip_member(id));
create policy "Signed-in users create their own trips" on public.trips for insert to authenticated with check (organiser_id = auth.uid());
create policy "Organisers update their trips" on public.trips for update to authenticated using (organiser_id = auth.uid()) with check (organiser_id = auth.uid());
create policy "Organisers delete their trips" on public.trips for delete to authenticated using (organiser_id = auth.uid());

create policy "Trip requests visible to applicant and organiser" on public.trip_members for select to authenticated using (user_id = auth.uid() or exists (select 1 from public.trips t where t.id = trip_id and t.organiser_id = auth.uid()));
create policy "Users request to join as themselves" on public.trip_members for insert to authenticated with check (user_id = auth.uid() and status = 'requested' and exists (select 1 from public.trips t where t.id = trip_id and t.organiser_id <> auth.uid() and t.status = 'published'));
create policy "Applicants can withdraw their own requests" on public.trip_members for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and status = 'withdrawn');
create policy "Organisers can approve or decline requests" on public.trip_members for update to authenticated using (exists (select 1 from public.trips t where t.id = trip_id and t.organiser_id = auth.uid())) with check (exists (select 1 from public.trips t where t.id = trip_id and t.organiser_id = auth.uid()) and status in ('approved','declined'));
create policy "Organiser removes trip membership" on public.trip_members for delete to authenticated using (exists (select 1 from public.trips t where t.id = trip_id and t.organiser_id = auth.uid()) or user_id = auth.uid());

create policy "Trip chat visible to organiser and approved members" on public.trip_messages for select to authenticated using (exists (select 1 from public.trips t where t.id = trip_id and t.organiser_id = auth.uid()) or private.is_trip_member(trip_id));
create policy "Approved members and organiser send trip messages" on public.trip_messages for insert to authenticated with check (sender_id = auth.uid() and (exists (select 1 from public.trips t where t.id = trip_id and t.organiser_id = auth.uid()) or private.is_trip_member(trip_id)));

create policy "Communities are public to read" on public.communities for select using (true);
create policy "Signed-in users create communities" on public.communities for insert to authenticated with check (owner_id = auth.uid());
create policy "Owners update communities" on public.communities for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Community members visible to signed-in users" on public.community_members for select to authenticated using (true);
create policy "Users join as themselves" on public.community_members for insert to authenticated with check (user_id = auth.uid() and role = 'member');
create policy "Members leave or owners manage membership" on public.community_members for delete to authenticated using (user_id = auth.uid() or exists (select 1 from public.communities c where c.id = community_id and c.owner_id = auth.uid()));
create policy "Community posts readable by members" on public.community_posts for select to authenticated using (private.is_community_member(community_id) or exists (select 1 from public.communities c where c.id = community_id and c.owner_id = auth.uid()));
create policy "Members create community posts" on public.community_posts for insert to authenticated with check (author_id = auth.uid() and private.is_community_member(community_id));
create policy "Authors update posts" on public.community_posts for update to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "Authors delete posts" on public.community_posts for delete to authenticated using (author_id = auth.uid());
create policy "Comments readable when post is readable" on public.post_comments for select to authenticated using (exists (select 1 from public.community_posts p where p.id = post_id and (private.is_community_member(p.community_id) or exists (select 1 from public.communities c where c.id = p.community_id and c.owner_id = auth.uid()))));
create policy "Members comment on community posts" on public.post_comments for insert to authenticated with check (author_id = auth.uid() and exists (select 1 from public.community_posts p where p.id = post_id and private.is_community_member(p.community_id)));

create policy "Users manage their saved trips" on public.saved_trips for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Follows visible to signed-in users" on public.user_follows for select to authenticated using (true);
create policy "Users follow as themselves" on public.user_follows for insert to authenticated with check (follower_id = auth.uid());
create policy "Users unfollow as themselves" on public.user_follows for delete to authenticated using (follower_id = auth.uid());
create policy "Users read their notifications" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "Users mark their notifications read" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());


-- Explicit Data API grants. RLS policies above remain the row-level security boundary.
grant select on public.trips, public.communities to anon;
grant select, insert, update, delete on
  public.profiles, public.trips, public.trip_members, public.trip_messages,
  public.communities, public.community_members, public.community_posts,
  public.post_comments, public.saved_trips, public.user_follows, public.notifications
  to authenticated;

-- Enable realtime for trip chat and notification inbox.
alter publication supabase_realtime add table public.trip_messages;
alter publication supabase_realtime add table public.notifications;

-- Public image buckets. Restrict uploads to a user's own folder; keep file paths
-- under `<auth.uid()>/...` so policies can enforce ownership.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('program-avatars', 'program-avatars', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('program-trip-covers', 'program-trip-covers', true, 10485760, array['image/jpeg','image/png','image/webp']),
  ('program-community-covers', 'program-community-covers', true, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy "Public can view PROGRAM images" on storage.objects for select using (bucket_id in ('program-avatars','program-trip-covers','program-community-covers'));
create policy "Users upload PROGRAM images to their own folder" on storage.objects for insert to authenticated with check (bucket_id in ('program-avatars','program-trip-covers','program-community-covers') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users update their own PROGRAM images" on storage.objects for update to authenticated using (bucket_id in ('program-avatars','program-trip-covers','program-community-covers') and (storage.foldername(name))[1] = auth.uid()::text) with check (bucket_id in ('program-avatars','program-trip-covers','program-community-covers') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users delete their own PROGRAM images" on storage.objects for delete to authenticated using (bucket_id in ('program-avatars','program-trip-covers','program-community-covers') and (storage.foldername(name))[1] = auth.uid()::text);
