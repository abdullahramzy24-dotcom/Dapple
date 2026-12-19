// A pretend backend with sample friends, used for previews (?demo) and before Supabase is connected.
// Nothing here leaves the phone. Sample people and photos are invented.
import { colourFor, keyOf, mix } from './colour.js';

function swatchPhoto(hex, seed) {
  const c = document.createElement('canvas');
  c.width = 400; c.height = 500;
  const g = c.getContext('2d');
  g.fillStyle = '#4E6B3A'; g.fillRect(0, 0, 400, 500);
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = ['#3F5A30', '#5E7B45', '#6F8D52', '#34492A'][i % 4];
    g.beginPath(); g.ellipse(rnd() * 400, rnd() * 500, 20 + rnd() * 40, 12 + rnd() * 24, rnd() * 3, 0, 7); g.fill();
  }
  g.fillStyle = hex; g.beginPath(); g.ellipse(150 + rnd() * 100, 180 + rnd() * 120, 70, 90, rnd(), 0, 7); g.fill();
  g.fillStyle = mix(hex, '#FFFFFF', 0.25); g.beginPath(); g.ellipse(170 + rnd() * 60, 200 + rnd() * 60, 22, 30, 0, 0, 7); g.fill();
  return c.toDataURL('image/jpeg', 0.8);
}

export function mockApi() {
  const today = keyOf(new Date());
  const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return keyOf(d); };
  const me = { id: 'me', display_name: '', friend_code: 'DAP123', is_admin: true };
  const people = [
    { id: 'p1', display_name: 'Sam', friend_code: 'SAM111' },
    { id: 'p2', display_name: 'Priya', friend_code: 'PRI222' },
    { id: 'p3', display_name: 'Leo', friend_code: 'LEO333' },
  ];
  let friends = ['p1', 'p2', 'p3'];
  const posts = [];
  let joined = false;
  const reactions = [];
  // Sample history: friends have posted today and on some earlier days; you have a few past finds.
  [['p1', 0, true], ['p2', 0, true], ['p3', 0, false], ['p1', 1, true], ['p2', 2, false], ['me', 1, true], ['me', 2, true], ['me', 3, false], ['me', 5, true]]
    .forEach(([u, n, nature], i) => {
      const day = ago(n), c = colourFor(day);
      posts.push({ id: 'x' + i, user_id: u, day, colour_id: c.id, url: swatchPhoto(c.hex, i + 7), coverage: 0.62, palette: [c.hex, '#4E6B3A', '#3F5A30'], nature, created_at: new Date(Date.now() - (n * 24 + 3 + i) * 3600e3).toISOString() });
    });
  const nameOf = (id) => (id === 'me' ? me.display_name : people.find((p) => p.id === id)?.display_name || 'Friend');
  const wait = (v) => new Promise((r) => setTimeout(() => r(v), 120));

  return {
    mode: 'demo',
    async session() { return wait(joined); },
    async join(name) { me.display_name = name; joined = true; return wait(); },
    async me() { return wait({ ...me }); },
    async rename(n) { me.display_name = n; return wait(); },
    async myPosts() { return wait(posts.filter((p) => p.user_id === 'me').sort((a, b) => (a.day < b.day ? 1 : -1))); },
    async post({ day, colourId, coverage, palette, nature, blob }) {
      const url = await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
      const i = posts.findIndex((p) => p.user_id === 'me' && p.day === day);
      const row = { id: 'm' + Date.now(), user_id: 'me', day, colour_id: colourId, url, coverage, palette, nature, created_at: new Date().toISOString() };
      if (i >= 0) posts[i] = row; else posts.push(row);
    },
    async feed(day) {
      const mineToday = posts.some((p) => p.user_id === 'me' && p.day === day);
      return wait(posts.filter((p) => p.day === day && (p.user_id === 'me' || (mineToday && friends.includes(p.user_id))))
        .sort((a, b) => (a.created_at < b.created_at ? -1 : 1))
        .map((p) => ({
          id: p.id, mine: p.user_id === 'me', name: p.user_id === 'me' ? 'You' : nameOf(p.user_id), colourId: p.colour_id,
          nature: p.nature, at: p.created_at, url: p.url,
          myReaction: reactions.find((r) => r.post_id === p.id && r.user_id === 'me')?.emoji || null,
          received: p.user_id === 'me' ? ['💚', '🌿'] : [],
        })));
    },
    async react(postId, emoji) {
      const i = reactions.findIndex((r) => r.post_id === postId);
      if (i >= 0) reactions.splice(i, 1);
      if (emoji) reactions.push({ post_id: postId, user_id: 'me', emoji });
      return wait();
    },
    async report() { return wait(); },
    async friends() { return wait(friends.map((id) => ({ id, name: nameOf(id) }))); },
    async addFriend(code) {
      const p = people.find((x) => x.friend_code === code.trim().toUpperCase());
      if (!p) return wait(code.trim().toUpperCase() === me.friend_code ? 'self' : 'not_found');
      if (friends.includes(p.id)) return wait('already');
      friends.push(p.id); return wait('added');
    },
    async removeFriend(id) { friends = friends.filter((f) => f !== id); return wait(); },
    async savePush() {},
    async removePush() {},
    async stats() {
      const all = [{ id: 'me', display_name: me.display_name || 'You' }, ...people];
      return wait(all.map((p) => ({
        user_id: p.id, display_name: p.display_name, joined: ago(6),
        posted_days: posts.filter((x) => x.user_id === p.id).map((x) => x.day).sort(),
        nature_days: posts.filter((x) => x.user_id === p.id && x.nature).map((x) => x.day).sort(),
      })));
    },
  };
}
