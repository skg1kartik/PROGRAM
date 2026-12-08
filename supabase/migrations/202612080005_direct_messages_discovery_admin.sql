-- Direct conversations, real member discovery and moderation access.
alter table public.profiles add column if not exists role text not null default 'user' check (role in ('user','moderator','admin'));
create index if not exists profiles_discovery_idx on public.profiles (city, display_name);
create index if not exists user_reports_status_created_idx on public.user_reports(status, created_at desc);

create table if not exists public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  constraint direct_messages_no_self check (sender_id <> recipient_id)
);
create index if not exists direct_messages_inbox_idx on public.direct_messages(recipient_id, created_at desc);
create index if not exists direct_messages_outbox_idx on public.direct_messages(sender_id, created_at desc);
alter table public.direct_messages enable row level security;
create policy "Participants read their direct messages" on public.direct_messages
for select to authenticated using (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()));

grant select, insert on public.direct_messages to authenticated;
create or replace function private.is_user_blocked(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_blocks b where (b.blocker_id=p_a and b.blocked_id=p_b) or (b.blocker_id=p_b and b.blocked_id=p_a));
$$;
revoke all on function private.is_user_blocked(uuid,uuid) from public, anon, authenticated;
grant usage on schema private to authenticated;
create or replace function private.is_blocked_peer(p_peer uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = (select auth.uid()) and b.blocked_id = p_peer)
       or (b.blocker_id = p_peer and b.blocked_id = (select auth.uid()))
  );
$$;
revoke all on function private.is_blocked_peer(uuid) from public, anon;
grant execute on function private.is_blocked_peer(uuid) to authenticated;
create policy "Users send direct messages" on public.direct_messages
for insert to authenticated with check (sender_id=(select auth.uid()) and not private.is_blocked_peer(recipient_id));

create or replace function private.notify_direct_message()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications(user_id,actor_id,kind,message) values(new.recipient_id,new.sender_id,'direct_message','You received a new message.');
  return new;
end;
$$;
revoke all on function private.notify_direct_message() from public, anon, authenticated;
create trigger notify_direct_message after insert on public.direct_messages for each row execute function private.notify_direct_message();

create policy "Moderators read reports" on public.user_reports for select to authenticated
using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role in ('admin','moderator')));
create policy "Admins update reports" on public.user_reports for update to authenticated
using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'))
with check (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'));

create or replace function private.prevent_client_role_escalation()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.role is distinct from old.role and coalesce(auth.role(),'') <> 'service_role' and auth.uid() is not null then
    raise exception 'Profile roles can only be changed by a trusted administrator.';
  end if;
  return new;
end;
$$;
revoke all on function private.prevent_client_role_escalation() from public, anon, authenticated;
drop trigger if exists prevent_client_role_escalation on public.profiles;
create trigger prevent_client_role_escalation before update of role on public.profiles for each row execute function private.prevent_client_role_escalation();

alter publication supabase_realtime add table public.direct_messages;
