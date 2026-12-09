-- Keep connection request table access limited to signed-in participants.
revoke all privileges on table public.connection_requests from anon;
revoke update on table public.connection_requests from authenticated;
grant select, insert, delete on table public.connection_requests to authenticated;
grant update(status) on table public.connection_requests to authenticated;
