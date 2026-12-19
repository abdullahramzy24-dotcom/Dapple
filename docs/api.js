// Everything that talks to Supabase. The same functions exist in mock.js for previews.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/+esm';

export function realApi({ url, key }) {
  const sb = createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'dapple-auth' },
  });
  let uid = null;
  const must = ({ data, error }) => { if (error) throw error; return data; };

  async function urls(paths) {
    const list = [...new Set(paths.filter(Boolean))];
    if (!list.length) return {};
    const data = must(await sb.storage.from('photos').createSignedUrls(list, 60 * 60 * 6));
    return Object.fromEntries(data.filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]));
  }

  return {
    mode: 'live',
    async session() {
      const { data } = await sb.auth.getSession();
      uid = data.session?.user.id ?? null;
      return !!uid;
    },
    async join(name) {
      const data = must(await sb.auth.signInAnonymously({ options: { data: { display_name: name } } }));
      uid = data.user.id;
    },
    async me() {
      return must(await sb.from('profiles').select('id, display_name, friend_code, is_admin').eq('id', uid).single());
    },
    async rename(name) {
      must(await sb.from('profiles').update({ display_name: name }).eq('id', uid));
    },
    async myPosts() {
      const rows = must(await sb.from('posts').select('id, day, colour_id, photo_path, coverage, palette, nature, created_at').eq('user_id', uid).order('day', { ascending: false }));
      const u = await urls(rows.map((r) => r.photo_path));
      return rows.map((r) => ({ ...r, url: u[r.photo_path] || '' }));
    },
    async post({ day, colourId, coverage, palette, nature, blob }) {
      const path = `${uid}/${day}-${Date.now()}.jpg`;
      must(await sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg' }));
      const old = (await sb.from('posts').select('photo_path').eq('user_id', uid).eq('day', day).maybeSingle()).data;
      must(await sb.from('posts').upsert(
        { user_id: uid, day, colour_id: colourId, photo_path: path, coverage, palette, nature, created_at: new Date().toISOString() },
        { onConflict: 'user_id,day' },
      ));
      if (old?.photo_path) sb.storage.from('photos').remove([old.photo_path]).catch(() => {});
    },
    async feed(day) {
      const posts = must(await sb.from('posts').select('id, user_id, day, colour_id, photo_path, nature, created_at, profiles!posts_user_id_fkey(display_name)').eq('day', day).order('created_at'));
      if (!posts.length) return [];
      const rx = must(await sb.from('reactions').select('post_id, user_id, emoji').in('post_id', posts.map((p) => p.id)));
      const u = await urls(posts.map((p) => p.photo_path));
      return posts.map((p) => {
        const mine = p.user_id === uid, r = rx.filter((x) => x.post_id === p.id);
        return {
          id: p.id, mine, name: mine ? 'You' : p.profiles?.display_name || 'Friend', colourId: p.colour_id,
          nature: p.nature, at: p.created_at, url: u[p.photo_path] || '',
          myReaction: r.find((x) => x.user_id === uid)?.emoji || null,
          received: mine ? [...new Set(r.map((x) => x.emoji))] : [],
        };
      });
    },
    async react(postId, emoji) {
      if (!emoji) return must(await sb.from('reactions').delete().eq('post_id', postId).eq('user_id', uid));
      must(await sb.from('reactions').upsert({ post_id: postId, user_id: uid, emoji }, { onConflict: 'post_id,user_id' }));
    },
    async report(postId) {
      must(await sb.from('reports').insert({ post_id: postId, reporter: uid, reason: 'Reported in app' }));
    },
    async friends() {
      const rows = must(await sb.from('friendships').select('a, b'));
      const ids = rows.map((r) => (r.a === uid ? r.b : r.a));
      if (!ids.length) return [];
      const ps = must(await sb.from('profiles').select('id, display_name').in('id', ids));
      return ps.map((p) => ({ id: p.id, name: p.display_name })).sort((x, y) => x.name.localeCompare(y.name));
    },
    async addFriend(code) {
      return must(await sb.rpc('add_friend', { code }));
    },
    async removeFriend(id) {
      const [a, b] = [uid, id].sort();
      must(await sb.from('friendships').delete().eq('a', a).eq('b', b));
    },
    async savePush(sub) {
      const j = sub.toJSON();
      must(await sb.rpc('save_push', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth }));
    },
    async removePush(endpoint) {
      must(await sb.rpc('remove_push', { p_endpoint: endpoint }));
    },
    async stats() {
      return must(await sb.rpc('test_stats', { days: 28 }));
    },
  };
}
