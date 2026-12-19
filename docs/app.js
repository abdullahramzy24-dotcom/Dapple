import { FAM, FLAB, FSW, esc, keyOf, colourFor, colourById, match, textOn, mix, dropDate, dayNumber, matchScore, QUICK_MINUTES, FEMOJI, CIRCLE_MIN, circlePixels } from './colour.js';
import { SUPABASE_URL, SUPABASE_KEY, VAPID_PUBLIC_KEY } from './config.js';

const $ = (id) => document.getElementById(id);
const demo = new URLSearchParams(location.search).has('demo') || !SUPABASE_URL;
const api = demo
  ? (await import('./mock.js')).mockApi()
  : (await import('./api.js')).realApi({ url: SUPABASE_URL, key: SUPABASE_KEY });

const LEAF = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 4c-8 0-14 4-14 11 0 1.3.3 2.6.8 3.6L5 20.5 6.4 22l1.9-1.9c1 .5 2.2.9 3.7.9 7 0 9-7 9-17z"/></svg>';
const strip = (cs) => cs.map((c) => `<i style="background:${esc(c)}"></i>`).join('');
const safeColour = (c) => (/^#[0-9A-F]{6}$/i.test(c) ? c : '#888888');
const prettyDate = (k, opt) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', opt || { weekday: 'long', day: 'numeric', month: 'long' }); };
const timeOf = (iso) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

let deferredInstall = null;
let me = null, posts = [], today = keyOf(new Date()), colour = colourFor(today), feedDay = 'today', pending = null, misses = 0;

// ---------- small helpers ----------
// Ionic pieces: toasts, full-screen sheets (modals) and confirm dialogs.
function toast(msg) {
  const t = document.createElement('ion-toast');
  t.message = msg; t.duration = 2800; t.position = 'bottom'; t.color = 'dark';
  if (!$('app').hidden) t.positionAnchor = 'tabBar';
  document.body.appendChild(t); t.present(); t.addEventListener('didDismiss', () => t.remove());
}
function openSheet(id) { const m = $(id); if (m.dataset.open) return; m.dataset.open = '1'; m.addEventListener('didDismiss', () => delete m.dataset.open, { once: true }); m.present(); }
function closeSheet(id) { $(id).dismiss(); }
function ask(header, message, ok, danger = false) {
  return new Promise((resolve) => {
    const a = document.createElement('ion-alert');
    a.header = header; a.message = message;
    a.buttons = [{ text: 'Cancel', role: 'cancel' }, { text: ok, role: 'confirm', cssClass: danger ? 'alert-danger' : '' }];
    document.body.appendChild(a); a.present();
    a.addEventListener('didDismiss', (e) => { resolve(e.detail.role === 'confirm'); a.remove(); });
  });
}
const val = (id) => String($(id).value ?? '').trim();
const errText = (e) => (navigator.onLine === false ? 'You seem to be offline. Try again when you have signal.' : e?.message || 'Something went wrong. Try again.');


// ---------- colour around the wordmark ----------
function applyTheme() {
  const c = colourFor(keyOf(new Date()));
  // Soft "dappled light" around the wordmark: today's colour plus a few seasonal ones.
  const cols = [c.hex, '#8DBF45', '#F2C318', '#7FB2DE', '#D96A9B', '#E98A15', c.hex, '#A78BC9', '#9AAA86'];
  const spots = [[18, 40, 22], [80, 30, 18], [55, 75, 20], [8, 80, 12], [92, 72, 14], [40, 12, 11], [70, 92, 10], [30, 60, 9], [96, 15, 9]];
  for (const svg of document.querySelectorAll('svg.dapples')) {
    const n = +svg.dataset.n;
    svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none');
    svg.innerHTML = '<defs><filter id="soft' + n + '" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="' + (n > 5 ? 5 : 3) + '"/></filter></defs>'
      + spots.slice(0, n).map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${n > 5 ? r : r * 0.9}" fill="${cols[i]}" opacity=".55" filter="url(#soft${n})" style="--dx:${(i % 2 ? 3 : -3)}px;--dy:${(i % 3 ? -2 : 2)}px"/>`).join('');
  }
}

// ---------- boot ----------
async function boot() {
  applyTheme();
  // Invite links look like .../Dapple/?i=A1B2C3 (older ones used #add-A1B2C3).
  const q = new URLSearchParams(location.search).get('i') || (location.hash.match(/^#add-([A-Z0-9]{6})$/i) || [])[1];
  if (q && /^[A-Z0-9]{6}$/i.test(q)) {
    try { localStorage.setItem('dapple.pendingCode', q.toUpperCase()); } catch {}
    // On iPhone, "Add to Home Screen" saves the address the page is on, but only when there is no
    // app manifest. Dropping the manifest here means the home screen app opens with the invite still in it.
    if (isIOS() && !isStandalone()) document.querySelector('link[rel=manifest]')?.remove();
  }
  let signedIn = false;
  try { signedIn = await api.session(); } catch {}
  if (!signedIn) { showWelcome(); return; }
  await enterApp();
}

// The friend code from an invite link is remembered until the person joins.
function pendingCode() { try { return localStorage.getItem('dapple.pendingCode') || ''; } catch { return ''; } }
const isPhone = () => /android|iphone|ipad|ipod/i.test(navigator.userAgent);
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const IC = {
  share: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>',
  add: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>',
  dots: '<svg class="ic" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>',
  phone: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/></svg>',
};
function installSteps() {
  return isIOS()
    ? [[IC.share, 'Tap <b>Share</b> in Safari (the square with an arrow). On newer iPhones it may be inside the <b>⋯</b> menu.'],
       [IC.add, 'Scroll down, tap <b>Add to Home Screen</b>, then <b>Add</b>.'],
       [IC.phone, 'Open <b>Dapple</b> from your home screen and join there.']]
    : [[IC.dots, 'Tap the <b>three dots</b> at the top right of Chrome.'],
       [IC.add, 'Tap <b>Add to Home screen</b> or <b>Install app</b>.'],
       [IC.phone, 'Open <b>Dapple</b> from your home screen and join there.']];
}
function showWelcome() {
  $('welcomeWrap').hidden = false;
  const code = pendingCode();
  $('joinCode').value = code;
  $('invitedNote').hidden = !code;
  // Opened from the home screen without an invite: show the friend code box straight away.
  const showCode = !code && isStandalone();
  $('codeToggle').hidden = !!code || showCode; $('codeBox').hidden = !showCode;
  const gate = isPhone() && !isStandalone();
  $('installGate').hidden = !gate;
  $('joinForm').hidden = gate;
  if (gate) {
    $('installSteps').innerHTML = installSteps().map(([ic, t], i) => `<li><span class="stepnum">${i + 1}</span>${ic}<span>${t}</span></li>`).join('');
    $('gateInstall').hidden = !deferredInstall;
    $('inviteBit').hidden = !code;
    // On iPhone the home screen app keeps a separate account from Safari, so joining in Safari
    // leaves people with two accounts (friends on one, photos on the other). Only allow it on Android.
    $('gateSkip').hidden = isIOS();
  }
}
$('gateInstall').onclick = async () => { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; $('gateInstall').hidden = true; };
$('codeToggle').onclick = () => { $('codeToggle').hidden = true; $('codeBox').hidden = false; $('joinCode').setFocus?.(); };
$('gateSkip').onclick = () => { $('installGate').hidden = true; $('joinForm').hidden = false; $('joinName').setFocus?.(); };

// Inside the app, keep nudging browser users to add it to their home screen (dismissable for a week).
function renderHomeBanner() {
  let snoozed = 0; try { snoozed = +localStorage.getItem('dapple.bannerSnooze') || 0; } catch {}
  const show = isPhone() && !isStandalone() && Date.now() > snoozed;
  $('homeBanner').hidden = !show;
  if (!show) return;
  $('homeBannerBtn').hidden = !deferredInstall;
  $('homeBannerText').innerHTML = deferredInstall ? 'Add Dapple to your home screen so it\'s one tap away.'
    : isIOS() ? 'Add Dapple to your home screen: tap <b>Share</b>, then <b>Add to Home Screen</b>.'
      : 'Add Dapple to your home screen: tap the <b>three dots</b>, then <b>Add to Home screen</b>.';
}
$('homeBannerBtn').onclick = async () => { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; renderHomeBanner(); };
$('homeBannerClose').onclick = () => { try { localStorage.setItem('dapple.bannerSnooze', String(Date.now() + 7 * 864e5)); } catch {} $('homeBanner').hidden = true; };

$('joinForm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const name = val('joinName');
  if (!name) { toast('Type a name first.'); return; }
  const b = $('joinBtn'); b.disabled = true; b.textContent = 'Setting you up...';
  const code = val('joinCode').toUpperCase();
  if (code) { try { localStorage.setItem('dapple.pendingCode', code); } catch {} }
  try { await api.join(name); $('welcomeWrap').hidden = true; await enterApp(); }
  catch (e) { toast(errText(e)); b.disabled = false; b.textContent = 'Start dappling'; }
});

async function enterApp() {
  $('app').hidden = false;
  renderHomeBanner();
  renderToday();
  try { me = await api.me(); } catch (e) { toast(errText(e)); }
  await refreshPosts();
  const code = pendingCode();
  if (code) { try { localStorage.removeItem('dapple.pendingCode'); } catch {} await addFriend(code, true); }
  if (location.search.includes('i=') || location.hash.startsWith('#add-')) history.replaceState(null, '', location.pathname + (demo && location.search.includes('demo') ? '?demo' : ''));
  renderYou();
}

async function refreshPosts() {
  try { posts = await api.myPosts(); } catch (e) { toast(errText(e)); }
  renderToday(); renderJournal();
}

// ---------- today ----------
function streak() {
  const s = new Set(posts.map((p) => p.day)); const c = new Date();
  if (!s.has(keyOf(c))) c.setDate(c.getDate() - 1);
  let n = 0; while (s.has(keyOf(c))) { n++; c.setDate(c.getDate() - 1); }
  return n;
}
const isQuick = (day, iso) => { const t = new Date(iso) - dropDate(day); return t >= 0 && t <= QUICK_MINUTES * 60e3; };
function revealedToday() { try { return localStorage.getItem('dapple.revealed') === today; } catch { return true; } }
let dropTimer = null;
function renderToday() {
  today = keyOf(new Date()); colour = colourFor(today); applyTheme();
  const on = textOn(colour.hex), st = document.documentElement.style;
  st.setProperty('--c', colour.hex); st.setProperty('--on', on);
  const mine = posts.find((p) => p.day === today), n = streak();
  $('streak').hidden = !n; $('streak').innerHTML = `<b>${n}</b> ${n === 1 ? 'day' : 'days'} in a row`;

  // Before the drop: a mystery card. After it: tap to reveal (once a day), then the colour card.
  const dropped = new Date() >= dropDate(today);
  const showMystery = !mine && (!dropped || !revealedToday());
  $('mystery').hidden = !showMystery; $('chip').hidden = showMystery;
  $('mdate').textContent = prettyDate(today); $('mnum').textContent = 'Dapple #' + dayNumber(today);
  $('mtitle').textContent = dropped ? "Today's colour is here" : "Today's colour drops soon";
  $('mtext').textContent = dropped ? 'Everyone got it at the same moment. Ready?' : 'It drops at a surprise time between 9am and 3pm, the same moment for everyone.';
  $('revealBtn').hidden = !dropped;
  clearTimeout(dropTimer);
  if (!dropped) dropTimer = setTimeout(renderToday, Math.min(dropDate(today) - new Date() + 500, 2 ** 31 - 1));

  $('dnum').textContent = 'Dapple #' + dayNumber(today);
  $('date').textContent = prettyDate(today); $('cname').textContent = colour.name; $('chint').textContent = colour.hint;
  $('cfam').textContent = FLAB[colour.family]; $('chex').textContent = colour.hex;
  $('tints').innerHTML = strip([mix(colour.hex, '#FFFFFF', 0.55), mix(colour.hex, '#FFFFFF', 0.3), colour.hex, mix(colour.hex, '#000000', 0.25), mix(colour.hex, '#000000', 0.45)]);
  const quickLeft = dropped && new Date() - dropDate(today) <= QUICK_MINUTES * 60e3;
  $('todoNote').textContent = quickLeft ? 'Fill the circle with it. Find it within 30 minutes of the drop for a Quick find.' : 'Fill the circle with it. You have until midnight.';
  $('todo').hidden = showMystery || !!mine; $('done').hidden = !mine; $('chip').classList.toggle('small', !!mine);
  if (mine) {
    $('dphoto').src = mine.url; $('dstrip').innerHTML = strip([colour.hex, ...(mine.palette || []).map(safeColour)]);
    $('dtitle').textContent = 'Found at ' + timeOf(mine.created_at);
    $('dleaf').hidden = !mine.nature; $('dleaf').innerHTML = LEAF + 'In nature';
    $('dscore').textContent = 'Match ' + matchScore(mine.coverage);
    $('dquick').hidden = !isQuick(today, mine.created_at);
  }
}
$('shoot').onclick = () => openCamera();
$('retake').onclick = () => openCamera();
$('revealBtn').onclick = () => {
  try { localStorage.setItem('dapple.revealed', today); } catch {}
  const m = $('mystery'); m.classList.add('peel');
  setTimeout(() => { m.classList.remove('peel'); renderToday(); $('chip').classList.remove('pop'); void $('chip').offsetWidth; $('chip').classList.add('pop'); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650);
};

// A Wordle-style result: no photo, just the colour, score and the week's squares.
$('shareResult').onclick = async () => {
  const mine = posts.find((p) => p.day === today); if (!mine) return;
  const week = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); const k = keyOf(d); const p = posts.find((x) => x.day === k); return p ? FEMOJI[colourById(p.colour_id).family] : '▫️'; }).join('');
  const bits = ['Match ' + matchScore(mine.coverage)];
  if (isQuick(today, mine.created_at)) bits.push('Quick find');
  if (mine.nature) bits.push('found in nature');
  const text = `Dapple #${dayNumber(today)} ${FEMOJI[colour.family]} ${colour.name}\n${bits.join(' · ')}\n${week}\n${location.origin}${location.pathname}`;
  try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Result copied. Paste it anywhere.'); } }
  catch (e) { if (e?.name !== 'AbortError') toast('Could not share just now.'); }
};

// ---------- taking a photo ----------
function loadImg(file) { return new Promise((ok, no) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('That photo could not be opened. Try taking it again.')); im.src = u; }); }
function canvasOf(im, w) { const s = Math.min(1, w / im.naturalWidth), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c; }
const toBlob = (c, q) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Could not process the photo.'))), 'image/jpeg', q));

// Every photo is cropped to 4:5 (the shape shown everywhere in the app) so the target circle
// sits in exactly the same place on screen, in the photo and in the score.
function crop45(src, sw, sh, maxW) {
  const ratio = 4 / 5; let cw = sw, ch = sw / ratio;
  if (ch > sh) { ch = sh; cw = sh * ratio; }
  const c = document.createElement('canvas'), w = Math.min(maxW, Math.round(cw));
  c.width = w; c.height = Math.round(w / ratio);
  c.getContext('2d').drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, c.width, c.height);
  return c;
}
function analyse(src, sw, sh) {
  const small = crop45(src, sw, sh, 96), g = small.getContext('2d');
  const px = g.getImageData(0, 0, small.width, small.height).data;
  const whole = match(px, colour.hex);
  const inCircle = match(circlePixels(px, small.width, small.height), colour.hex, CIRCLE_MIN);
  return { coverage: inCircle.coverage, closest: inCircle.closest, matched: inCircle.matched, palette: whole.palette };
}
async function processImage(src, sw, sh) {
  openSheet('s-result');
  $('result').innerHTML = `<div class="busy"><div class="spin"></div>Looking for ${esc(colour.name.toLowerCase())}...</div>`;
  try {
    const res = analyse(src, sw, sh);
    const blob = await toBlob(crop45(src, sw, sh, 1080), 0.82); // re-encoding also strips location data
    if (pending?.url) URL.revokeObjectURL(pending.url);
    pending = { res, blob, url: URL.createObjectURL(blob) };
    if (!res.matched) misses++;
    showResult();
  } catch (e) {
    $('result').innerHTML = `<p class="muted">${esc(errText(e))}</p><ion-button id="rClose" expand="block">Close</ion-button>`;
    $('rClose').onclick = () => closeSheet('s-result');
  }
}
async function onFile(ev) {
  const file = ev.target.files?.[0]; ev.target.value = ''; if (!file) return;
  try { const im = await loadImg(file); await processImage(im, im.naturalWidth, im.naturalHeight); }
  catch (e) { toast(errText(e)); }
}

// ---------- in-app camera with the target circle ----------
let camStream = null, camTimer = null;
async function openCamera() {
  if (!navigator.mediaDevices?.getUserMedia) { $('file').click(); return; }
  $('camChip').textContent = colour.name;
  $('camHint').textContent = `Fill the circle with ${colour.name.toLowerCase()}`;
  openSheet('s-camera');
  try {
    camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1920 } }, audio: false });
    const v = $('camVideo'); v.srcObject = camStream; await v.play();
    // Live hint: check the circle a few times a second and light the ring up when it's a match.
    const probe = document.createElement('canvas');
    camTimer = setInterval(() => {
      if (!v.videoWidth) return;
      const r = analyse(v, v.videoWidth, v.videoHeight);
      $('camRing').classList.toggle('hit', r.matched);
      $('camHint').textContent = r.matched ? `That's ${colour.name.toLowerCase()}. Take it!` : `Fill the circle with ${colour.name.toLowerCase()}`;
    }, 350);
  } catch (e) {
    stopCamera(); closeSheet('s-camera');
    toast("Couldn't open the camera here, so using your phone's camera instead.");
    $('file').click();
  }
}
function stopCamera() {
  clearInterval(camTimer); camTimer = null;
  camStream?.getTracks().forEach((t) => t.stop()); camStream = null;
  $('camRing').classList.remove('hit');
}
$('s-camera').addEventListener('didDismiss', stopCamera);
$('camClose').onclick = () => closeSheet('s-camera');
$('camAlt').onclick = () => { closeSheet('s-camera'); $('file').click(); };
$('camShoot').onclick = async () => {
  const v = $('camVideo'); if (!v.videoWidth) return;
  const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
  c.getContext('2d').drawImage(v, 0, 0);
  closeSheet('s-camera');
  await processImage(c, c.width, c.height);
};
function showResult() {
  const { res, url } = pending, on = textOn(colour.hex);
  $('result').innerHTML = `<div class="shot pop"><img class="photo" src="${url}" alt="Your photo"><span class="target" style="border-color:${res.matched ? colour.hex : '#fff'}"></span></div>
  <div class="strip" style="height:16px">${strip(res.palette)}</div>
  ${res.matched ? `<h2>Found it. That's ${esc(colour.name)}.</h2>
    <p class="muted">Match score <b style="color:var(--ink)">${matchScore(res.coverage)}</b> out of 100${isQuick(today, new Date().toISOString()) ? ', and it counts as a Quick find' : ''}.</p>`
  : `<h2>Not quite ${esc(colour.name)} yet</h2>
    <div class="row muted" style="font-size:15px;flex-wrap:wrap"><span class="sw" style="background:${esc(res.closest)}"></span>closest we saw
    <span class="sw" style="background:${colour.hex}"></span>today's colour</div>
    <p class="muted">Get the colour to fill more of the circle, or find better light.</p>`}
  ${res.matched || misses >= 2 ? `<ion-item lines="none" style="--background:var(--card);border-radius:16px"><span class="leaf" style="color:var(--ink)">${LEAF}Found it in nature</span><ion-toggle slot="end" id="rNature" aria-label="Found it in nature"></ion-toggle></ion-item>` : ''}
  ${res.matched ? `<ion-button class="colour" id="rKeep" expand="block">Share with friends</ion-button>`
  : `<ion-button id="rRetry" expand="block">Try again</ion-button>
     ${misses >= 2 ? '<ion-button id="rKeep" expand="block" fill="clear" color="medium">The light\'s tricky. Keep it anyway.</ion-button>' : ''}`}
  <ion-button id="rClose" expand="block" fill="outline" color="medium">${res.matched ? 'Not now' : 'Cancel'}</ion-button>`;
  $('rClose').onclick = () => closeSheet('s-result');
  $('rRetry')?.addEventListener('click', () => { closeSheet('s-result'); openCamera(); });
  const k = $('rKeep');
  if (k) k.onclick = async () => {
    k.disabled = true; const label = k.textContent; k.textContent = 'Sharing...';
    try {
      await api.post({ day: today, colourId: colour.id, coverage: res.coverage, palette: res.palette, nature: !!$('rNature')?.checked, blob: pending.blob });
      misses = 0; closeSheet('s-result'); await refreshPosts(); show('today'); $('done').classList.add('pop');
      toast('Shared. Your friends\' finds are unlocked.');
    } catch (e) { k.disabled = false; k.textContent = label; toast(errText(e)); }
  };
}

// ---------- friends feed ----------
async function loadFeed() {
  const d = new Date(); if (feedDay === 'yesterday') d.setDate(d.getDate() - 1);
  const day = keyOf(d), box = $('feed');
  $('daySeg').value = feedDay;
  const postedThatDay = posts.some((p) => p.day === day);
  if (!postedThatDay) {
    const isToday = feedDay === 'today', on = textOn(colour.hex);
    box.innerHTML = `<div class="card"><div class="in"><h2 style="font-size:20px">${isToday ? 'Find yours first' : 'You skipped yesterday'}</h2>
      <p class="muted">${isToday ? `Your friends' ${esc(colour.name.toLowerCase())} finds unlock once you've found your own.` : 'You only see the days you joined in on.'}</p>
      ${isToday ? `<ion-button class="colour" id="gateGo" expand="block">Go to today's colour</ion-button>` : ''}</div></div>`;
    $('gateGo')?.addEventListener('click', () => show('today'));
    return;
  }
  box.innerHTML = '<div class="busy" style="min-height:30vh"><div class="spin"></div></div>';
  let list;
  try { list = await api.feed(day); } catch (e) { box.innerHTML = `<p class="muted">${esc(errText(e))}</p>`; return; }
  const others = list.filter((p) => !p.mine);
  box.innerHTML = list.map((p) => {
    const c = colourById(p.colourId);
    return `<article class="card post" data-id="${esc(p.id)}">
      <div class="head"><span class="dot" style="background:${c.hex}"></span><span class="name">${esc(p.name)}</span>
        ${isQuick(day, p.at) ? '<span class="badge">Quick find</span>' : ''}${p.nature ? `<span class="leaf" title="Found in nature">${LEAF}</span>` : ''}<span class="muted">${esc(timeOf(p.at))}</span>${p.mine ? '' : '<ion-button data-report fill="clear" size="small" color="medium" style="min-height:32px;font-size:13px">Report</ion-button>'}</div>
      ${p.url ? `<img class="photo" loading="lazy" alt="${esc(p.name)}'s ${esc(c.name.toLowerCase())} find" src="${esc(p.url)}">` : '<div class="photo nophoto">This photo could not load. Pull down to try again.</div>'}
      <div class="rx">${p.mine
        ? `<span class="muted">${p.received.length ? 'Friends sent ' + p.received.map(esc).join(' ') : 'Your find'}</span>`
        : ['🌿', '✨', '💚', '👀'].map((e) => `<button data-e="${e}" aria-pressed="${p.myReaction === e}" aria-label="React ${e}">${e}</button>`).join('')}
      </div></article>`;
  }).join('') + (others.length
    ? '<p class="note">That\'s everyone. Go and enjoy the rest of your day.</p>'
    : `<p class="note">None of your friends have posted ${feedDay === 'today' ? 'yet today' : 'for yesterday'}. Invite more from the You tab.</p>`);
}
$('feed').addEventListener('click', async (ev) => {
  const art = ev.target.closest('.post'); if (!art) return;
  const id = art.dataset.id, b = ev.target.closest('button, ion-button'); if (!b) return;
  if (b.hasAttribute('data-report')) {
    if (!(await ask('Report this photo?', 'It will be reviewed.', 'Report', true))) return;
    try { await api.report(id); toast('Thanks. It has been reported.'); } catch (e) { toast(errText(e)); }
    return;
  }
  const e = b.dataset.e; if (!e) return;
  const was = b.getAttribute('aria-pressed') === 'true';
  art.querySelectorAll('[data-e]').forEach((x) => x.setAttribute('aria-pressed', 'false'));
  if (!was) b.setAttribute('aria-pressed', 'true');
  try { await api.react(id, was ? null : e); } catch (err) { toast(errText(err)); }
});
$('daySeg').addEventListener('ionChange', (e) => { feedDay = e.detail.value; loadFeed(); });
$('feedRefresher').addEventListener('ionRefresh', async (e) => { await refreshPosts(); await loadFeed(); e.target.complete(); });

// ---------- journal ----------
function renderJournal() {
  const yr = String(new Date().getFullYear()), list = [...posts].sort((a, b) => (a.day < b.day ? -1 : 1));
  const month = today.slice(0, 7), outside = posts.filter((p) => p.nature && p.day.startsWith(month)).length;
  $('jcount').textContent = posts.length
    ? `${posts.length} ${posts.length === 1 ? 'find' : 'finds'} so far. ${outside} found in nature this month.`
    : 'Every colour you find lands here, sorted by shade.';
  $('year').innerHTML = list.filter((p) => p.day.startsWith(yr)).map((p) => `<i title="${esc(prettyDate(p.day))}" style="background:${colourById(p.colour_id).hex}"></i>`).join('');
  $('fams').innerHTML = FAM.map((f) => {
    const items = list.filter((p) => colourById(p.colour_id).family === f).reverse(), bg = FSW[f];
    return `<button class="fam" data-f="${f}" style="--fc:${bg};--fg:${textOn(bg)}"><div class="thumbs">${items.slice(0, 3).map((p) => `<img alt="" src="${esc(p.url)}">`).join('')}</div><h3>${FLAB[f]}</h3><span>${items.length || 'None yet'}</span></button>`;
  }).join('');
}
$('fams').onclick = (ev) => {
  const b = ev.target.closest('.fam'); if (!b) return; const f = b.dataset.f;
  const items = posts.filter((p) => colourById(p.colour_id).family === f);
  $('famTitle').textContent = FLAB[f]; $('famEmpty').hidden = !!items.length;
  $('famEmpty').textContent = `No ${FLAB[f].toLowerCase()} yet. They'll show up here as you find them.`;
  $('pics').innerHTML = items.map((p) => `<button data-d="${esc(p.day)}" aria-label="${esc(colourById(p.colour_id).name)}, ${esc(prettyDate(p.day))}"><img alt="" src="${esc(p.url)}"><i style="background:${colourById(p.colour_id).hex}"></i></button>`).join('');
  openSheet('s-fam');
};
$('pics').onclick = (ev) => {
  const b = ev.target.closest('button[data-d]'); if (!b) return;
  const p = posts.find((x) => x.day === b.dataset.d); if (!p) return; const c = colourById(p.colour_id);
  $('one').innerHTML = `<div class="bar"><h2>${esc(c.name)}</h2><ion-button id="oClose" size="small" fill="outline" color="medium">Close</ion-button></div>
    <img class="photo" style="border-radius:22px" alt="" src="${esc(p.url)}"><div class="strip" style="height:16px">${strip([c.hex, ...(p.palette || []).map(safeColour)])}</div>
    <p class="muted">${esc(prettyDate(p.day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}${p.nature ? ' · found in nature' : ''}</p>`;
  $('oClose').onclick = () => closeSheet('s-one');
  openSheet('s-one');
};
$('famClose').onclick = () => closeSheet('s-fam');

// ---------- you ----------
async function renderYou() {
  if (me) { $('nameInput').value = me.display_name; $('myCode').textContent = me.friend_code; $('statsBtn').hidden = !me.is_admin; }
  let fr = [];
  try { fr = await api.friends(); } catch (e) { toast(errText(e)); }
  $('friendList').innerHTML = fr.length
    ? fr.map((f) => `<ion-item><ion-label>${esc(f.name)}</ion-label><ion-button slot="end" fill="clear" size="small" color="medium" data-rm="${esc(f.id)}" data-n="${esc(f.name)}" style="min-height:32px">Remove</ion-button></ion-item>`).join('')
    : '<p class="muted" style="font-size:15px;padding:8px 0">No friends yet. Send your invite link to get started.</p>';
  renderInstall(); renderAlerts();
}
$('saveName').onclick = async () => {
  const n = val('nameInput'); if (!n || n === me?.display_name) return;
  try { await api.rename(n); me.display_name = n; toast('Name saved.'); } catch (e) { toast(errText(e)); }
};
$('shareCode').onclick = async () => {
  const link = `${location.origin}${location.pathname}?i=${me?.friend_code}`;
  const text = `Come and find today's colour with me on Dapple. One colour a day, found outside, and we see each other's finds.\n\n${link}`;
  try { if (navigator.share) await navigator.share({ title: 'Dapple', text }); else { await navigator.clipboard.writeText(text); toast('Invite link copied.'); } }
  catch (e) { if (e?.name !== 'AbortError') toast('Your code is ' + me?.friend_code); }
};
async function addFriend(code, fromLink) {
  try {
    const r = await api.addFriend(code);
    toast({ added: fromLink ? 'You are now friends with the person who invited you.' : 'You are now friends.', already: 'You are already friends.', not_found: 'No one has that code. Check it and try again.', self: "That's your own code." }[r] || 'Done.');
    if (r === 'added') renderYou();
  } catch (e) { toast(fromLink ? 'That invite did not work. Ask your friend for their code and add it on the You tab.' : errText(e)); }
}
$('addForm').addEventListener('submit', async (ev) => { ev.preventDefault(); const c = val('codeInput'); if (c.length < 6) { toast('Friend codes are 6 letters and numbers.'); return; } $('codeInput').value = ''; await addFriend(c); });
$('friendList').onclick = async (ev) => {
  const b = ev.target.closest('[data-rm]'); if (!b) return;
  if (!(await ask(`Remove ${b.dataset.n}?`, "You will stop seeing each other's finds.", 'Remove', true))) return;
  try { await api.removeFriend(b.dataset.rm); renderYou(); } catch (e) { toast(errText(e)); }
};

addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; renderInstall(); renderHomeBanner(); if (!$('installGate').hidden) $('gateInstall').hidden = false; });
function renderInstall() {
  const card = $('installCard');
  if (isStandalone()) { card.hidden = true; return; }
  card.hidden = false;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  $('installBtn').hidden = !deferredInstall;
  $('installHow').textContent = deferredInstall ? 'It opens full screen like any other app.'
    : ios ? 'In Safari, tap the Share button, then Add to Home Screen. Open Dapple from your home screen from then on.'
      : 'In Chrome, tap the three dots at the top right, then Add to Home screen or Install app.';
}
$('installBtn').onclick = async () => { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; renderInstall(); };

// ---------- daily drop alerts ----------
// Phones can only show web notifications from an installed app (on iPhone, iOS 16.4 or later
// and opened from the home screen), so the card explains that instead of offering the button.
const pushOK = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
function b64key(s) {
  const b = atob((s + '='.repeat((4 - (s.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
async function currentSub() {
  if (!pushOK()) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}
async function renderAlerts() {
  const card = $('alertsCard'), btn = $('alertsBtn'), how = $('alertsHow');
  card.hidden = false; btn.hidden = false;
  if (!pushOK()) {
    btn.hidden = true;
    how.textContent = isIOS() && !isStandalone()
      ? 'Add Dapple to your home screen first, then open it from there to turn on the daily alert.'
      : isIOS() ? 'Your iPhone needs iOS 16.4 or later for alerts. Check Settings > General > Software Update.'
        : "This browser can't show alerts. Try Chrome.";
    return;
  }
  if (Notification.permission === 'denied') {
    btn.hidden = true;
    how.textContent = 'Alerts are blocked for Dapple. Turn them on in your phone settings under Notifications, then come back here.';
    return;
  }
  const sub = await currentSub().catch(() => null);
  if (sub) { api.savePush(sub).catch(() => {}); } // keeps the alert tied to this account
  how.textContent = sub ? "Alerts are on. You'll hear when today's colour drops." : "Get a notification the moment today's colour drops, so you can go for a Quick find.";
  btn.textContent = sub ? 'Turn off alerts' : 'Turn on alerts';
  btn.fill = sub ? 'outline' : 'solid';
  btn.dataset.on = sub ? '1' : '';
}
$('alertsBtn').onclick = async () => {
  const btn = $('alertsBtn'); btn.disabled = true;
  try {
    if (btn.dataset.on) {
      const sub = await currentSub();
      if (sub) { await api.removePush(sub.endpoint).catch(() => {}); await sub.unsubscribe(); }
      toast('Alerts off.');
    } else {
      if (!VAPID_PUBLIC_KEY) { toast('Alerts are not set up yet.'); return; }
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { toast('No problem. You can turn alerts on here any time.'); return; }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64key(VAPID_PUBLIC_KEY) });
      await api.savePush(sub);
      toast("Alerts on. You'll hear when today's colour drops.");
    }
  } catch (e) { toast(errText(e)); }
  finally { btn.disabled = false; renderAlerts(); }
};

// ---------- test results (admins) ----------
$('statsBtn').onclick = async () => {
  openSheet('s-stats');
  $('stats').innerHTML = '<div class="busy"><div class="spin"></div>Loading results...</div>';
  let rows;
  try { rows = await api.stats(); } catch (e) { $('stats').innerHTML = `<p class="muted">${esc(errText(e))}</p><ion-button id="stClose" expand="block">Close</ion-button>`; $('stClose').onclick = () => closeSheet('s-stats'); return; }
  const days = [...Array(28)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 27 + i); return keyOf(d); });
  const last7 = days.slice(-7);
  const active7 = rows.filter((r) => r.posted_days.some((d) => last7.includes(d))).length;
  const habit = rows.filter((r) => r.posted_days.filter((d) => last7.includes(d)).length >= 4).length;
  const pct = rows.length ? Math.round((habit / rows.length) * 100) : 0;
  $('stats').innerHTML = `<div class="bar"><h2>Test results</h2><ion-button id="stClose" size="small" fill="outline" color="medium">Close</ion-button></div>
    <div class="kpis"><div class="kpi"><b>${rows.length}</b><span>joined</span></div><div class="kpi"><b>${active7}</b><span>posted in the last 7 days</span></div><div class="kpi"><b>${pct}%</b><span>posted 4 or more of the last 7 days</span></div></div>
    <p class="muted" style="font-size:14px">Last 28 days, oldest on the left. Dark squares are posts; green ones were found in nature.</p>
    <div class="sgrid">${rows.map((r) => `<div class="srow"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.display_name)}</span>
      <div class="days">${days.map((d) => `<i class="${r.nature_days.includes(d) ? 'nat' : r.posted_days.includes(d) ? 'on' : ''}"></i>`).join('')}</div>
      <span class="n">${r.posted_days.length}</span></div>`).join('')}</div>`;
  $('stClose').onclick = () => closeSheet('s-stats');
};

// ---------- navigation ----------
function show(v) { $('tabs').select(v); }
$('tabs').addEventListener('ionTabsDidChange', (e) => {
  const v = e.detail.tab;
  if (v === 'friends') loadFeed();
  if (v === 'you') renderYou();
});
$('toFriends').onclick = () => { feedDay = 'today'; show('friends'); };
$('file').addEventListener('change', onFile);
document.addEventListener('visibilitychange', () => { if (!document.hidden && keyOf(new Date()) !== today && !$('app').hidden) refreshPosts(); });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
// Tapping the daily alert while Dapple is already open: jump to Today, where the reveal is waiting.
navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data === 'dapple-drop' && !$('app').hidden) { renderToday(); show('today'); } });
boot();
