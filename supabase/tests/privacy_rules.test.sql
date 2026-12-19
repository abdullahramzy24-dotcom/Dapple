\set ON_ERROR_STOP 1
\set A '''aaaaaaaa-0000-0000-0000-000000000000'''
\set B '''bbbbbbbb-0000-0000-0000-000000000000'''
\set C '''cccccccc-0000-0000-0000-000000000000'''
insert into auth.users values (:A, '{"display_name":"Alice"}'), (:B, '{"display_name":"Bob"}'), (:C, '{}');
select display_name from profiles order by created_at, display_name;
update profiles set friend_code = 'BOBBOB' where id = :B;
update profiles set is_admin = true where id = :A;

set role authenticated;
set request.jwt.sub = 'cccccccc-0000-0000-0000-000000000000';
do $$ begin
  update profiles set is_admin = true where id = auth.uid();
  raise exception 'SHOULD HAVE FAILED: self-promote to admin';
exception when insufficient_privilege then raise notice 'ok: cannot make yourself admin';
end $$;
update profiles set display_name = 'Carol' where id = auth.uid();
do $$ begin perform * from test_stats(); raise exception 'SHOULD HAVE FAILED: stats';
exception when raise_exception then if sqlerrm like 'SHOULD%' then raise; end if; raise notice 'ok: non-admin cannot read stats';
end $$;

set request.jwt.sub = 'aaaaaaaa-0000-0000-0000-000000000000';
select add_friend('bobbob') as first_add, add_friend('BOBBOB') as second_add, add_friend('zzzzzz') as bad, add_friend((select friend_code from profiles where id = auth.uid())) as own;

set request.jwt.sub = 'bbbbbbbb-0000-0000-0000-000000000000';
select 'bob sees' as who, string_agg(display_name, ', ' order by display_name) as profiles from profiles;
insert into storage.objects (bucket_id, name) values ('photos', 'bbbbbbbb-0000-0000-0000-000000000000/2026-12-15-1.jpg');
select 'bob reads own photo before posting' as who, count(*) from storage.objects;
insert into posts (user_id, day, colour_id, photo_path, nature) values (:B, current_date, 'moss', 'bbbbbbbb-0000-0000-0000-000000000000/2026-12-15-1.jpg', true);

set request.jwt.sub = 'aaaaaaaa-0000-0000-0000-000000000000';
select 'alice before posting' as who, (select count(*) from posts) as posts, (select count(*) from storage.objects) as photos;
insert into storage.objects (bucket_id, name) values ('photos', 'aaaaaaaa-0000-0000-0000-000000000000/2026-12-15-1.jpg');
insert into posts (user_id, day, colour_id, photo_path) values (:A, current_date, 'moss', 'aaaaaaaa-0000-0000-0000-000000000000/2026-12-15-1.jpg');
select 'alice after posting' as who, (select count(*) from posts) as posts, (select count(*) from storage.objects) as photos;
insert into reactions (post_id, user_id, emoji) select id, auth.uid(), '💚' from posts where user_id = :B;
select display_name, posted_days, nature_days from test_stats() order by display_name;

set request.jwt.sub = 'cccccccc-0000-0000-0000-000000000000';
insert into posts (user_id, day, colour_id, photo_path) values (:C, current_date, 'moss', 'cccccccc-0000-0000-0000-000000000000/x.jpg');
select 'carol (stranger)' as who, (select count(*) from posts) as posts, (select count(*) from storage.objects) as photos, (select count(*) from profiles) as profiles;
do $$ begin
  insert into posts (user_id, day, colour_id, photo_path) values (auth.uid(), current_date - 1, 'moss', 'bbbbbbbb-0000-0000-0000-000000000000/2026-12-15-1.jpg');
  raise exception 'SHOULD HAVE FAILED: claim photo';
exception when insufficient_privilege then raise notice 'ok: cannot claim another person''s photo';
end $$;

set request.jwt.sub = 'bbbbbbbb-0000-0000-0000-000000000000';
select 'bob sees reactions' as who, string_agg(emoji, ' ') from reactions;
delete from friendships;
set request.jwt.sub = 'aaaaaaaa-0000-0000-0000-000000000000';
select 'alice after bob removes her' as who, (select count(*) from posts) as posts, (select count(*) from profiles) as profiles;
