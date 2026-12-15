-- Dapple: database setup for Supabase.
-- Paste this whole file into Supabase > SQL Editor > New query and press Run. Safe to run again.
--
-- Rules enforced by the database itself:
--   * You only see a friend's photo for a day once you have posted your own that day.
--   * Adding someone's friend code makes you friends straight away (like swapping numbers).
--   * Reactions are four fixed emojis. No comments, no public counts.
--   * Photos are private and readable only by people allowed to see the post.
--   * Only accounts you mark as admin can see the test statistics.

create extension if not exists pgcrypto;

-- PROFILES ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'New dappler' check (char_length(display_name) between 1 and 40),
  friend_code text not null unique default upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 6)),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), 'New dappler'))
  on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- FRIENDSHIPS (one row per pair, always accepted) ---------------------------------
create table if not exists public.friendships (
  a uuid not null references public.profiles (id) on delete cascade,
  b uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a < b)
);

create or replace function public.are_friends(x uuid, y uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from friendships where a = least(x, y) and b = greatest(x, y));
$$;

grant execute on function public.are_friends(uuid, uuid) to authenticated;

-- POSTS -------------------------------------------------------------------------------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  colour_id text not null check (char_length(colour_id) <= 40),
  photo_path text not null,
  coverage real not null default 0,
  palette text[] not null default '{}',
  nature boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, day)
);
create index if not exists posts_day_idx on public.posts (day);

create or replace function public.has_posted(u uuid, d date)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from posts where user_id = u and day = d);
$$;

grant execute on function public.has_posted(uuid, date) to authenticated;

-- REACTIONS ------------------------------------------------------------------------------
create table if not exists public.reactions (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  emoji text not null check (emoji in ('🌿', '✨', '💚', '👀')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- REPORTS (needed for any app with shared photos) ---------------------------------------------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references public.posts (id) on delete set null,
  reporter uuid not null references public.profiles (id) on delete cascade,
  reason text,
  created_at timestamptz not null default now()
);

-- ROW LEVEL SECURITY ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.posts enable row level security;
alter table public.reactions enable row level security;
alter table public.reports enable row level security;

-- What signed-in people may do at all (row level security below narrows it to their own rows).
-- Newer Supabase projects no longer grant this automatically, so it is spelled out here.
grant usage on schema public to anon, authenticated;
revoke all on public.profiles, public.friendships, public.posts, public.reactions, public.reports from anon, authenticated;
grant select on public.profiles to authenticated;
grant select, delete on public.friendships to authenticated;
grant select, insert, update, delete on public.posts to authenticated;
grant select, insert, update, delete on public.reactions to authenticated;
grant insert on public.reports to authenticated;
-- People can change only their own display name, never is_admin or their friend code.
grant update (display_name) on public.profiles to authenticated;

drop policy if exists "profiles: read self and friends" on public.profiles;
create policy "profiles: read self and friends" on public.profiles
  for select to authenticated using (id = auth.uid() or public.are_friends(auth.uid(), id));

drop policy if exists "profiles: update self" on public.profiles;
create policy "profiles: update self" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "friendships: see own" on public.friendships;
create policy "friendships: see own" on public.friendships
  for select to authenticated using (auth.uid() in (a, b));

drop policy if exists "friendships: either side removes" on public.friendships;
create policy "friendships: either side removes" on public.friendships
  for delete to authenticated using (auth.uid() in (a, b));

drop policy if exists "posts: own, or friends' once you've posted that day" on public.posts;
create policy "posts: own, or friends' once you've posted that day" on public.posts
  for select to authenticated using (
    user_id = auth.uid()
    or (public.are_friends(auth.uid(), user_id) and public.has_posted(auth.uid(), day))
  );

-- photo_path must be in your own folder, so nobody can point a post at someone else's photo.
drop policy if exists "posts: insert own" on public.posts;
create policy "posts: insert own" on public.posts
  for insert to authenticated with check (user_id = auth.uid() and photo_path like auth.uid()::text || '/%');

drop policy if exists "posts: update own" on public.posts;
create policy "posts: update own" on public.posts
  for update to authenticated using (user_id = auth.uid())
  with check (user_id = auth.uid() and photo_path like auth.uid()::text || '/%');

drop policy if exists "posts: delete own" on public.posts;
create policy "posts: delete own" on public.posts
  for delete to authenticated using (user_id = auth.uid());

drop policy if exists "reactions: reactor or post owner" on public.reactions;
create policy "reactions: reactor or post owner" on public.reactions
  for select to authenticated using (
    user_id = auth.uid() or exists (select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid())
  );

drop policy if exists "reactions: react to visible posts" on public.reactions;
create policy "reactions: react to visible posts" on public.reactions
  for insert to authenticated with check (user_id = auth.uid() and exists (select 1 from public.posts p where p.id = post_id));

drop policy if exists "reactions: change own" on public.reactions;
create policy "reactions: change own" on public.reactions
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "reactions: remove own" on public.reactions;
create policy "reactions: remove own" on public.reactions
  for delete to authenticated using (user_id = auth.uid());

drop policy if exists "reports: file own" on public.reports;
create policy "reports: file own" on public.reports
  for insert to authenticated with check (reporter = auth.uid());

-- ADD A FRIEND BY CODE (instant, both ways) ----------------------------------------------------------
create or replace function public.add_friend(code text)
returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  them uuid;
begin
  if me is null then raise exception 'Not signed in'; end if;
  select id into them from profiles where friend_code = upper(trim(code));
  if them is null then return 'not_found'; end if;
  if them = me then return 'self'; end if;
  insert into friendships (a, b) values (least(me, them), greatest(me, them)) on conflict do nothing;
  if not found then return 'already'; end if;
  return 'added';
end $$;

revoke execute on function public.add_friend(text) from public, anon;
grant execute on function public.add_friend(text) to authenticated;

-- TEST STATISTICS (admins only) -------------------------------------------------------------------
-- Make yourself admin once: Table Editor > profiles > your row > set is_admin to true.
create or replace function public.test_stats(days int default 28)
returns table (user_id uuid, display_name text, joined date, posted_days date[], nature_days date[])
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and is_admin) then
    raise exception 'Admins only';
  end if;
  return query
    select p.id, p.display_name, p.created_at::date,
      coalesce(array_agg(po.day order by po.day) filter (where po.day is not null), '{}'),
      coalesce(array_agg(po.day order by po.day) filter (where po.nature), '{}')
    from profiles p
    left join posts po on po.user_id = p.id and po.day > current_date - days
    group by p.id
    order by p.created_at;
end $$;

revoke execute on function public.test_stats(int) from public, anon;
grant execute on function public.test_stats(int) to authenticated;

-- STORAGE: private photo bucket -------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "photos: upload to own folder" on storage.objects;
create policy "photos: upload to own folder" on storage.objects
  for insert to authenticated with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "photos: delete own" on storage.objects;
create policy "photos: delete own" on storage.objects
  for delete to authenticated using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- A photo is readable exactly when its post is readable, or by its owner (before the post row exists).
drop policy if exists "photos: read if post visible" on storage.objects;
create policy "photos: read if post visible" on storage.objects
  for select to authenticated using (
    bucket_id = 'photos' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (select 1 from public.posts p where p.photo_path = storage.objects.name)
    )
  );
