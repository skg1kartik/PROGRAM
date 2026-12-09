-- Let a traveller submit a fresh request after a previous request was declined or withdrawn.
drop policy if exists "Applicants can re-request after decline or withdrawal" on public.trip_members;
create policy "Applicants can re-request after decline or withdrawal" on public.trip_members
for update to authenticated
using (user_id = (select auth.uid()) and status in ('declined','withdrawn'))
with check (user_id = (select auth.uid()) and status = 'requested');
