-- Hardens the shared timestamp trigger function against search_path changes.
alter function public.set_updated_at() set search_path = '';
