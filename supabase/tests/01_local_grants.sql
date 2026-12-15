-- Supabase grants these by default; schema.sql then narrows profile updates.
grant select, insert, delete on all tables in schema public to authenticated;
grant update on public.friendships, public.posts, public.reactions, public.reports to authenticated;
grant select, insert, update, delete on storage.objects to authenticated;
