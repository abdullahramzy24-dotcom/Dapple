# Dapple (friends test version)

One colour a day. Find it outside. Share it with friends.

An installable web app: friends open a link, add it to their home screen, type their name and they're in. No email, no password, no app store.

## What's in it

- **Today:** the shared daily colour (seasonal UK nature palette, no colour repeats within three weeks), camera, colour check, and a "found it in nature" switch.
- **Friends:** you see friends' finds once you've posted your own that day. Four emoji reactions, no comments, no counts. Report button on every photo.
- **Journal:** your finds sorted into ten colour families, a year-in-colour strip, and how many were found in nature this month.
- **You:** your name, your friend code and invite link (anyone who opens it becomes your friend), your friends list, and install instructions.
- **Test results** (admins only): who joined, who posted on which days over the last 28 days, and the share of people posting 4 or more days a week.

## Folders

```
web/                 the app (plain HTML, CSS and JavaScript; no build step)
  config.js          the two Supabase values go here; empty = demo mode with sample friends
supabase/schema.sql  database, privacy rules and photo storage (run once in Supabase)
supabase/tests/      privacy rule tests (run against a local Postgres)
```

Add `?demo` to the address to see the demo with sample friends at any time.

## Setup

1. **Supabase:** create a project (London region), run `supabase/schema.sql` in the SQL Editor, and turn on *Allow anonymous sign-ins* under Authentication.
2. Put the Project URL and publishable (anon) key into `web/config.js`. Never put the secret / service role key here.
3. **Hosting:** publish the `web` folder with GitHub Pages (Settings > Pages > deploy from branch).
4. Open the site, join, then in Supabase > Table Editor > profiles set `is_admin` to true on your own row to see Test results.

## Known limits of this test version

- Accounts live on the phone they were created on. If someone clears their browser data or deletes the app, they start again with a new account.
- No daily push notifications yet (the next thing to add).
- Deleting an account is done by the admin in Supabase (Authentication > Users).
