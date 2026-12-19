// Dapple: daily drop notification (Supabase Edge Function "daily-drop").
// A timer in the database calls this every couple of minutes during the day. The first call
// after today's drop time sends "Today's colour is here" to every phone that turned alerts on,
// then records the day so it is never sent twice.
//
// Secrets it needs (Supabase > Edge Functions > Secrets): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, CRON_SECRET.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.119.2";

// ---- same drop time as the app (docs/colour.js): keep these three functions identical ----
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mixh(h: number): number {
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}
function dropTime(key: string): { h: number; m: number } {
  const n = mixh(hash("dapple:drop:" + key)) % (6 * 60);
  return { h: 9 + Math.floor(n / 60), m: n % 60 };
}

// Today's date and time in the UK, whatever time zone the server runs in.
function londonNow(now = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(now).map((x) => [x.type, x.value]),
  );
  return { key: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.headers.get("x-cron-secret") !== Deno.env.get("CRON_SECRET")) return json({ error: "not allowed" }, 401);

  const { key, minutes } = londonNow();
  const drop = dropTime(key);
  const dropAt = drop.h * 60 + drop.m;
  if (minutes < dropAt) return json({ day: key, waiting_until: `${drop.h}:${String(drop.m).padStart(2, "0")}` });

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  // Claim today. If the row already exists, today's notification has gone out.
  const claim = await sb.from("push_log").insert({ day: key });
  if (claim.error) return json({ day: key, already_sent: true });

  webpush.setVapidDetails(
    "https://getdapple.github.io",
    Deno.env.get("VAPID_PUBLIC_KEY")!,
    Deno.env.get("VAPID_PRIVATE_KEY")!,
  );

  const { data: subs, error } = await sb.from("push_subscriptions").select("endpoint, p256dh, auth");
  if (error) return json({ error: error.message }, 500);

  const payload = JSON.stringify({
    title: "Today's colour is here",
    body: "Tap to reveal it. Find it within 30 minutes for a Quick find.",
    day: key,
  });

  let sent = 0, failed = 0;
  const gone: string[] = [];
  await Promise.all((subs ?? []).map(async (s) => {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        payload,
        { TTL: 60 * 60 * 6, urgency: "high" },
      );
      sent++;
    } catch (e) {
      failed++;
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) gone.push(s.endpoint); // the phone turned alerts off or uninstalled
    }
  }));
  if (gone.length) await sb.from("push_subscriptions").delete().in("endpoint", gone);
  await sb.from("push_log").update({ sent, failed }).eq("day", key);
  return json({ day: key, sent, failed, removed: gone.length });
});
