-- Dapple: daily drop notifications, part 1 of 2.
-- Paste into Supabase > SQL Editor > New query and press Run. Safe to run again.

-- Which phones want the daily notification. One row per phone (its push "endpoint").
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;

-- Save or move a phone's subscription to the signed-in person (a phone can switch accounts).
create or replace function public.save_push(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if p_endpoint !~ '^https://' or length(p_endpoint) > 1000 then raise exception 'Bad endpoint'; end if;
  insert into push_subscriptions (endpoint, user_id, p256dh, auth)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = auth.uid(), p256dh = excluded.p256dh, auth = excluded.auth;
  -- Keep at most 5 phones per person, so nobody can flood the list.
  delete from push_subscriptions where user_id = auth.uid() and endpoint not in (
    select endpoint from push_subscriptions where user_id = auth.uid() order by created_at desc limit 5);
end $$;

create or replace function public.remove_push(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;

revoke execute on function public.save_push(text, text, text) from public, anon;
revoke execute on function public.remove_push(text) from public, anon;
grant execute on function public.save_push(text, text, text) to authenticated;
grant execute on function public.remove_push(text) to authenticated;

-- One row per day once the notification has gone out, so it is never sent twice.
create table if not exists public.push_log (
  day date primary key,
  sent_at timestamptz not null default now(),
  sent int not null default 0,
  failed int not null default 0
);
alter table public.push_log enable row level security;
revoke all on public.push_log from anon, authenticated;
