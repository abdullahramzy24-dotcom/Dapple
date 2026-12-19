# Dapple: notes for Claude

## The product
Dapple is a daily colour hunt that gets people outside. Everyone gets the same colour each day (from a seasonal UK nature palette), photographs it, and sees friends' finds only after posting their own. It is a low-pressure social app: four fixed emoji reactions, no comments, no counts, and the feed ends once you've seen everyone. The wellbeing and nature angle is what sets it apart from other colour-hunt apps.

Current stage: preparing a three-week friends test (15 to 20 people). The success measure is the share of people still posting 4 or more days a week in week three, shown in the in-app Test results screen (admins only).

## How the owner wants to work
- Make the changes he asks for, as he describes them. If something he asks for would break the friends test, the privacy rules or the colour check, say so in one or two sentences and then do it his way unless he changes his mind.
- He is not a developer. Explain what changed in plain words, not code.
- UK English. Never use em dashes, in code comments, copy or replies.

## How it is built
- `docs/`: plain HTML, CSS and JavaScript modules, no build step. Open `docs/index.html?demo` for a demo with sample friends.
  - `colour.js`: palette, daily colour (same for everyone by date; no family two days running; no repeat within 21 days), CIEDE2000 colour matching. Changing the palette or the picking rule changes everyone's colours from 1 January 2026 onwards.
  - `app.js`: all screens. `api.js`: Supabase calls. `mock.js`: the same calls with sample data. Keep `api.js` and `mock.js` in step.
  - `config.js`: Supabase URL and publishable key; empty means demo mode.
  - `sw.js`: offline shell. Bump `CACHE` when shipping changes so phones pick them up.
- `supabase/schema.sql`: tables, row level security, photo storage. Safe to re-run. Tested by `supabase/tests/privacy_rules.test.sql` against a local Postgres (load `00_local_stubs.sql`, then `schema.sql`; the schema grants its own table permissions).
- Scoring: only the target circle in the middle of the photo counts (`CIRCLE_R`, `CIRCLE_MIN` in `colour.js`). Photos are cropped to 4:5 so the circle sits in the same place everywhere. The in-app camera (`#s-camera`) falls back to the phone's camera.
- Daily alerts: `supabase/notifications.sql` (subscriptions table, `save_push`/`remove_push`), Edge Function `supabase/functions/daily-drop` (its drop time copy must match `dropTime` in `colour.js`), and a pg_cron timer every 2 minutes from 07:00 to 16:59 UTC. The VAPID public key is in `config.js`; the private key and timer secret live only in Supabase.
- Sign-in is Supabase anonymous auth with a display name. Friend codes add friends instantly, both ways.
- Hosting: GitHub Pages at https://getdapple.github.io (repository getdapple/getdapple.github.io). Settings > Pages > Deploy from a branch > main, /docs.

## Privacy rules that must hold
- A friend's post and photo are visible only if you are friends and have posted that same day.
- `photo_path` must sit in the poster's own folder.
- Users can change only their own display name, never `is_admin` or their friend code.
- Photos are re-encoded before upload, which strips location data.
- Flood limits (in `schema.sql`, keep them when editing): 10 wrong friend codes per person per hour and 200 across everyone; 20 photo uploads per person per hour and 400 stored; posts only for yesterday, today or tomorrow; 20 reports per person per day; 5 alert subscriptions per person.
- Only the publishable key goes in the app. The secret key, database password, VAPID private key and timer secret never go in this repository.

## Not built yet
Account deletion in the app, the native Expo app (an earlier version exists, called Rooted).
