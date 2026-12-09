-- Real member-to-member connection requests for PROGRAM.
create table if not exists public.connection_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint connection_requests_not_self check (sender_id <> recipient_id)
);

-- Prevent duplicate or reciprocal rows for the same pair.
create unique index if not exists connection_requests_pair_unique
  on public.connection_requests (least(sender_id, recipient_id), greatest(sender_id, recipient_id));
create index if not exists connection_requests_recipient_status_idx
  on public.connection_requests (recipient_id, status, created_at desc);
create index if not exists connection_requests_sender_status_idx
  on public.connection_requests (sender_id, status, created_at desc);

alter table public.connection_requests enable row level security;
drop policy if exists "Participants read connection requests" on public.connection_requests;
create policy "Participants read connection requests"
  on public.connection_requests for select to authenticated
  using (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()));
drop policy if exists "Users send connection requests" on public.connection_requests;
create policy "Users send connection requests"
  on public.connection_requests for insert to authenticated
  with check (sender_id = (select auth.uid()) and status = 'pending');
drop policy if exists "Recipients decide pending requests" on public.connection_requests;
create policy "Recipients decide pending requests"
  on public.connection_requests for update to authenticated
  using (recipient_id = (select auth.uid()) and status = 'pending')
  with check (recipient_id = (select auth.uid()) and status in ('accepted','declined'));
drop policy if exists "Senders cancel pending requests" on public.connection_requests;
create policy "Senders cancel pending requests"
  on public.connection_requests for delete to authenticated
  using (sender_id = (select auth.uid()) and status = 'pending');

drop policy if exists "Senders retry declined requests" on public.connection_requests;
create policy "Senders retry declined requests"
  on public.connection_requests for update to authenticated
  using (sender_id = (select auth.uid()) and status = 'declined')
  with check (sender_id = (select auth.uid()) and status = 'pending');

grant select, insert, delete on public.connection_requests to authenticated;
grant update(status) on public.connection_requests to authenticated;

-- Apply the same adult-only database gate as the other social tables.
drop policy if exists program_adult_access_gate on public.connection_requests;
create policy program_adult_access_gate on public.connection_requests
  as restrictive for all to authenticated
  using (private.is_adult()) with check (private.is_adult());
