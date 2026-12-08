-- Covering indexes for new and previously unindexed foreign keys.
create index if not exists communities_owner_id_idx on public.communities(owner_id);
create index if not exists community_members_user_id_idx on public.community_members(user_id);
create index if not exists community_posts_author_id_idx on public.community_posts(author_id);
create index if not exists community_posts_community_id_created_at_idx on public.community_posts(community_id, created_at desc);
create index if not exists community_posts_trip_id_idx on public.community_posts(trip_id);
create index if not exists notifications_actor_id_idx on public.notifications(actor_id);
create index if not exists notifications_trip_id_idx on public.notifications(trip_id);
create index if not exists post_comments_author_id_idx on public.post_comments(author_id);
create index if not exists post_comments_post_id_created_at_idx on public.post_comments(post_id, created_at);
create index if not exists saved_trips_trip_id_idx on public.saved_trips(trip_id);
create index if not exists trip_messages_sender_id_idx on public.trip_messages(sender_id);
create index if not exists user_blocks_blocked_id_idx on public.user_blocks(blocked_id);
create index if not exists user_follows_followed_id_idx on public.user_follows(followed_id);
create index if not exists user_reports_reporter_id_idx on public.user_reports(reporter_id);
create index if not exists user_reports_reported_user_id_idx on public.user_reports(reported_user_id);
create index if not exists user_reports_trip_id_idx on public.user_reports(trip_id);
create index if not exists user_reports_community_id_idx on public.user_reports(community_id);
create index if not exists user_reports_post_id_idx on public.user_reports(post_id);

