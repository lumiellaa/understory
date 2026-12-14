// Widgets that talk to the outside: quick access icons, media control, Discord.
import { S, ext } from './store.js';
import { range as r, select as s, toggle as b, text as tx } from './schema.js';
import { h, btn, icon, safeUrl, rgb, mix, luma, clamp } from './util.js';
import { wm } from './wm.js';

// --- theme duotone ---------------------------------------------------------
// Maps a picture's dark-to-light range onto the theme's own two ends, so any
// icon, avatar or cover takes on the current look.
const NS = 'http://www.w3.org/2000/svg';
let serial = 0;
const ends = ctx => {
  const tint = ctx.tint, hi = ctx.accent, dark = luma(tint) < luma(hi);
  return dark ? [mix(tint, '#000000', 0.3), hi] : [hi, mix(tint, '#ffffff', 0.3)];
};
function duotone(ctx) {
  const id = 'duo' + ++serial, make = (n, a, ...kids) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); e.append(...kids); return e; };
  const L = '.299 .587 .114 0 0 ', fn = ['R', 'G', 'B'].map(c => make('feFunc' + c, { type: 'table' }));
  const svg = make('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute' }, make('filter', { id, 'color-interpolation-filters': 'sRGB' }, make('feColorMatrix', { type: 'matrix', values: L + L + L + '0 0 0 1 0' }), make('feComponentTransfer', {}, ...fn)));
  const update = look => {
    const [lo, hi] = ends(ctx).map(rgb); fn.forEach((f, i) => f.setAttribute('tableValues', `${(lo[i] / 255).toFixed(3)} ${(hi[i] / 255).toFixed(3)}`));
    ctx.el.style.setProperty('--pic', { duo: `url(#${id})`, grey: 'grayscale(1)', full: 'none' }[look]); ctx.el.style.setProperty('--plate', look === 'full' ? '#f4f4f4' : mix(...ends(ctx), 0.9));
  };
  return { svg, update };
}
const LOOKS = (label, k = 'look') => s(k, label, 'duo', [['duo', 'Match the theme'], ['grey', 'Greyscale'], ['full', 'Original colours']]);

// --- quick access ----------------------------------------------------------
const ICONS = 'icons2';
const seen = (() => { try { return JSON.parse(localStorage.getItem(ICONS)) || {}; } catch { return {}; } })();
const remember = (host, v) => { seen[host] = { v, t: Date.now() }; localStorage.setItem(ICONS, JSON.stringify(seen)); };
// Try the site's own icons first. Remember what worked so later tabs load one file.
function siteIcon(url, lookup, onFit) {
  const u = new URL(url), host = u.host, hit = seen[host], img = h('img', { alt: '', referrerpolicy: 'no-referrer', draggable: 'false' });
  const all = [`${u.origin}/apple-touch-icon.png`, `${u.origin}/apple-touch-icon-precomposed.png`, `${u.origin}/favicon.svg`, `${u.origin}/favicon.ico`, ...(lookup ? [`https://icons.duckduckgo.com/ip3/${u.hostname}.ico`] : [])];
  let list = hit?.v && (lookup || !hit.v.includes('duckduckgo')) ? [hit.v, ...all.filter(x => x !== hit.v)] : all; if (hit && !hit.v && Date.now() - hit.t < 864e5 && hit.n === list.length) list = [];
  let small = null, done = false; // a tiny icon is kept only if nothing sharper turns up
  const next = () => { const c = list.shift(); if (c) img.src = c; else if (small) { done = true; img.src = small; } else { img.remove(); remember(host, null); seen[host].n = all.length; } };
  img.onerror = next; img.onload = () => { if (img.naturalWidth < 8) return next(); if (img.naturalWidth < 32 && !done && hit?.v !== img.src) { small ??= img.src; return next(); } if (seen[host]?.v !== img.src) remember(host, img.src); onFit(img.src.includes('apple-touch') || img.naturalWidth >= 96); };
  next(); return img;
}
const list = o => (Array.isArray(o.items) ? o.items : []).filter(x => x && typeof x.url === 'string');
const nice = x => x.name || (() => { try { return new URL(safeUrl(x.url)).hostname.replace(/^www\./, ''); } catch { return x.url; } })();
export const quick = { label: 'Quick access', desc: 'Your sites as icons that follow the theme', schema: [
  { t: 'sites', k: 'items', label: 'Sites', d: [{ name: 'YouTube', url: 'https://www.youtube.com' }, { name: 'Discord', url: 'https://discord.com/app' }, { name: 'Spotify', url: 'https://open.spotify.com' }, { name: 'Reddit', url: 'https://www.reddit.com' }, { name: 'GitHub', url: 'https://github.com' }, { name: 'Twitch', url: 'https://www.twitch.tv' }] },
  LOOKS('Icon colours'), b('hover', 'Original colours on hover', false, { when: o => o.look !== 'full' }), r('size', 'Icon size', 52, 20, 160, 1, 'px'), r('gap', 'Spacing', 16, 0, 60, 1, 'px'), r('round', 'Roundness', 26, 0, 50, 1, '%'),
  b('names', 'Show names', true), b('all', 'Show an "open all" button', true), b('blank', 'Open in a new tab', false), b('lookup', 'Look up missing icons', true, { hint: "Asks DuckDuckGo when a site has no clear icon of its own. It sees that site's address." }),
], mount(ctx) {
  const duo = duotone(ctx); let key = '';
  const draw = () => {
    const o = ctx.o, k = JSON.stringify(o); duo.update(o.look); if (k === key) return; key = k; const sites = list(o).map(x => [x, safeUrl(x.url)]).filter(x => x[1]);
    const cell = ([x, u]) => { const pl = h('span', { class: 'plate' }, h('b', {}, nice(x).slice(0, 1).toUpperCase())), fit = big => { pl.classList.add('got'); pl.classList.toggle('big', big); }; pl.append(x.icon?.startsWith('data:image/') ? h('img', { src: x.icon, alt: '', onload: () => fit(true) }) : siteIcon(u, o.lookup, fit)); return h('a', { href: u, title: nice(x), draggable: 'false', target: o.blank ? '_blank' : null, rel: 'noreferrer' }, pl, o.names && h('em', {}, nice(x))); };
    const openAll = () => sites.forEach(([, u]) => ext?.tabs ? ext.tabs.create({ url: u, active: false }) : window.open(u, '_blank', 'noreferrer'));
    ctx.el.replaceChildren(duo.svg, h('nav', { class: `quick${o.hover ? ' hov' : ''}`, 'aria-label': 'Quick access', style: { '--s': o.size + 'px', '--g': o.gap + 'px', '--q': o.round + '%' } }, sites.map(cell),
      sites.length > 1 && o.all && h('button', { type: 'button', title: `Open all ${sites.length} sites`, onclick: openAll }, h('span', { class: 'plate line' }, icon('globe', 18)), o.names && h('em', {}, 'Open all')),
      !sites.length && h('button', { type: 'button', class: 'more', title: 'Add sites', onclick: () => wm.openTile(ctx.id) }, h('span', { class: 'plate line' }, icon('plus', 18)), h('em', {}, 'Add sites'))));
  };
  draw(); return { update: draw, theme: draw };
} };

// --- media -----------------------------------------------------------------
const SERVICES = [['Spotify', 'open.spotify.com'], ['Apple Music', 'music.apple.com'], ['YouTube Music', 'music.youtube.com'], ['YouTube', 'www.youtube.com'], ['SoundCloud', 'soundcloud.com'], ['Tidal', 'listen.tidal.com'], ['Tidal', 'tidal.com'], ['Deezer', 'www.deezer.com'], ['Amazon Music', 'music.amazon.com'], ['Bandcamp', '*.bandcamp.com'], ['Pandora', 'www.pandora.com'], ['Twitch', 'www.twitch.tv']];
export const MEDIA_HOSTS = SERVICES.map(x => `https://${x[1]}/*`);
const service = url => { const n = new URL(url).hostname; return (SERVICES.find(([, d]) => d[0] === '*' ? n.endsWith(d.slice(1)) : n === d) || [n])[0]; };

// Runs inside the music site's tab. Reads the same details your keyboard's media keys use.
function remote(cmd, arg) {
  const st = window[Symbol.for('understory')] || { h: {}, m: [] }, ms = navigator.mediaSession, q = x => document.querySelector(x);
  const els = [...new Set([...document.querySelectorAll('video,audio'), ...st.m])].filter(e => e.readyState > 0 || !e.paused).sort((a, b) => a.paused - b.paused || (b.duration || 0) - (a.duration || 0)), el = els[0];
  const kit = (() => { try { return window.MusicKit?.getInstance?.(); } catch { return null; } })();
  const playing = () => el ? !el.paused : kit ? !!kit.isPlaying : ms?.playbackState === 'playing';
  const B = {
    next: '[data-testid="control-button-skip-forward"],ytmusic-player-bar .next-button,.ytp-next-button,.playControls__next,[data-test="next"],[data-testid="next_track_button"],.nextbutton',
    prev: '[data-testid="control-button-skip-back"],ytmusic-player-bar .previous-button,.ytp-prev-button,.playControls__prev,[data-test="previous"],[data-testid="previous_track_button"],.prevbutton',
    toggle: '[data-testid="control-button-playpause"],ytmusic-player-bar #play-pause-button,.playControls__play,[data-test="play"],[data-test="pause"],[data-testid="play_button_play"],[data-testid="play_button_pause"],.playbutton',
  };
  const press = k => { const n = q(B[k]); if (!n) return false; n.click(); return true; }, hook = a => { const f = st.h[a]; if (typeof f !== 'function') return false; f({ action: a }); return true; };
  if (cmd === 'toggle') { if (!(playing() ? hook('pause') : hook('play')) && !press('toggle')) { if (kit) playing() ? kit.pause() : kit.play(); else if (el) el.paused ? el.play() : el.pause(); } }
  else if (cmd === 'next') hook('nexttrack') || (kit ? kit.skipToNextItem() : press('next'));
  else if (cmd === 'prev') hook('previoustrack') || (kit ? kit.skipToPreviousItem() : press('prev'));
  else if (cmd === 'seek' && el && Number.isFinite(el.duration)) { if (typeof st.h.seekto === 'function') st.h.seekto({ action: 'seekto', seekTime: arg * el.duration }); else el.currentTime = arg * el.duration; }
  const m = ms?.metadata; if (!m?.title && !(el && playing())) return null;
  const art = m?.artwork?.length ? m.artwork[m.artwork.length - 1].src : '';
  return { title: String(m?.title || document.title), artist: String(m?.artist || ''), album: String(m?.album || ''), art: /^https:/.test(art) ? art : '', playing: playing(), pos: el ? el.currentTime : null, len: el && Number.isFinite(el.duration) ? el.duration : null };
}
const clockOf = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

// The Spotify and Music apps, reached through the optional Mac helper. One connection is
// shared by every player tile, and it closes as soon as nothing on screen needs it.
const desk = {
  port: null, state: 'idle', retry: 0, n: 0, wait: null, idle: 0, art: {}, have: {}, last: [], since: 0,
  open() {
    if (this.port || Date.now() < this.retry || !ext?.runtime?.connectNative) return this.port;
    const p = this.port = ext.runtime.connectNative('understory');
    p.onMessage.addListener(m => { this.state = 'on'; const w = this.wait; if (w && w.id === m.id) { this.wait = null; w.ok(m); } });
    p.onDisconnect.addListener(q => { if (this.port !== p) return; this.port = null; this.state = /no such native/i.test(q.error?.message || '') ? 'missing' : 'lost'; this.retry = Date.now() + 4000; this.last = []; const w = this.wait; this.wait = null; w?.ok(null); });
    return p;
  },
  close() { const p = this.port, w = this.wait; this.port = null; this.wait = null; w?.ok(null); p?.disconnect(); },
  send(m) { const p = this.open(); if (p) p.postMessage({ ...m, id: ++this.n }); },
  async players() {
    if (!await ext.permissions.contains({ permissions: ['nativeMessaging'] })) { this.state = 'off'; return []; }
    if (document.hidden) return []; clearTimeout(this.idle); this.idle = setTimeout(() => this.close(), 5000);
    if (this.wait) return this.last; const p = this.open(); if (!p) return []; // an unanswered question usually means macOS is asking for permission
    const id = ++this.n, got = new Promise(ok => { this.wait = { id, ok }; this.since = Date.now(); }); p.postMessage({ id, cmd: 'list', have: this.have });
    const keep = got.then(m => { if (m?.players) this.last = m.players.map(x => { if (x.art != null) { this.art[x.app] = x.art; this.have[x.app] = x.key; } return { ...x, id: 'app:' + x.app, from: x.app === 'Music' ? 'Music app' : x.app + ' app', art: this.art[x.app] || '', len: x.len || null }; }); return this.last; });
    return Promise.race([keep, new Promise(ok => setTimeout(() => ok(this.last), 900))]);
  },
};
document.addEventListener('visibilitychange', () => document.hidden && desk.close());
// Both must be called straight from a click so Firefox will show its question.
const origins = { origins: MEDIA_HOSTS };
const linkTabs = () => { ext?.permissions?.request(origins).then(y => y && ext.storage.local.set({ media: { hosts: MEDIA_HOSTS } }), console.error); };
const linkApps = () => { desk.retry = 0; ext?.permissions?.request({ permissions: ['nativeMessaging'] }).catch(console.error); };

export const media = { label: 'Media player', desc: 'See and control the music you have playing', schema: [
  b('art', 'Show cover', true), LOOKS('Cover colours'), r('wash', 'Cover behind the tile', 22, 0, 100, 1, '%', { when: o => o.art }), b('prog', 'Show progress', true), r('size', 'Text size', 15, 9, 40, 1, 'px'), s('align', 'Layout', 'auto', [['auto', 'Fit the tile'], ['row', 'Side by side'], ['col', 'Stacked']]),
  { t: 'action', label: 'Music in tabs', hint: 'Spotify, Apple Music, YouTube and others in Firefox.', text: 'Connect', run: linkTabs }, { t: 'action', label: 'Desktop apps', hint: 'Spotify and Music on this Mac. Needs the helper.', text: 'Connect', run: linkApps },
], mount(ctx) {
  const duo = duotone(ctx); let cur = null, all = [], pinned = null, busy = false, view = '', ok = null, refs = null, at = 0, denied = '', slow = false;
  const call = async (id, cmd = '', arg = 0) => { const [x] = await ext.scripting.executeScript({ target: { tabId: id }, world: 'MAIN', func: remote, args: [cmd, arg] }); return x?.result ?? null; };
  const send = async (cmd, arg) => { if (!cur) return; try { if (cur.app) desk.send({ cmd, app: cur.app, arg: cmd === 'seek' ? arg * cur.len : undefined }); else await call(cur.id, cmd, arg); } catch (e) { console.error(e); } setTimeout(poll, 300); };
  async function inTabs() {
    ok = await ext.permissions.contains(origins); if (!ok) return [];
    const tabs = (await ext.tabs.query({ url: MEDIA_HOSTS })).filter(t => !t.discarded);
    return (await Promise.all(tabs.map(async t => { try { const x = await call(t.id); return x && { ...x, id: t.id, win: t.windowId, from: service(t.url) }; } catch { return null; } }))).filter(Boolean); // a tab can close mid-request
  }
  async function poll() {
    if (busy || !ext?.tabs) return paint(); busy = true;
    try {
      const [tabs, apps] = await Promise.all([inTabs(), desk.players().catch(e => { console.error(e); return []; })]); denied = apps.find(x => x.denied)?.app || ''; slow = !!desk.wait && Date.now() - desk.since > 2500;
      all = [...tabs, ...apps.filter(x => !x.denied)]; cur = all.find(x => x.id === pinned) || all.find(x => x.playing) || all.find(x => x.id === cur?.id) || all[0] || null; at = performance.now();
    } catch (e) { console.error(e); } finally { busy = false; paint(); }
  }
  const go = () => { if (cur.app) return desk.send({ cmd: 'show', app: cur.app }); ext.tabs.update(cur.id, { active: true }); ext.windows?.update(cur.win, { focused: true }); };
  const tb = (text, f) => h('button', { type: 'button', class: 'tb', onclick: f }, text);
  const trouble = () => desk.state === 'missing' ? 'The helper is not installed yet. Open "Install Understory Helper" in the Firefox Extension folder, then come back here.' : desk.state === 'lost' ? 'The helper stopped. Trying again.' : denied ? `macOS is blocking this. Allow it under System Settings, Privacy & Security, Automation, then ${denied}.` : slow ? 'Waiting for macOS. If it asks to control your music app, choose Allow.' : '';
  function build(o) {
    if (!ext) return [h('div', { class: 'ask' }, h('p', {}, 'Works once the extension is installed.'))];
    if (ok === null) return [];
    const note = trouble();
    if (!cur && !ok && desk.state === 'off') return [h('div', { class: 'ask' }, h('p', {}, 'Control your music from here.'), h('div', { class: 'svc' }, tb('Connect music sites', linkTabs), tb('Connect desktop apps', linkApps)), h('small', {}, 'Firefox will ask for permission. Desktop apps also need the helper.'))];
    if (!cur) return [h('div', { class: 'ask' }, h('p', {}, note || 'Nothing is playing'), h('div', { class: 'svc' }, !note && SERVICES.slice(0, 4).map(([n, d]) => h('a', { class: 'tb', href: `https://${d}`, target: '_blank', rel: 'noreferrer' }, n)), !ok && tb('Connect music sites', linkTabs), desk.state === 'off' && tb('Connect desktop apps', linkApps)))];
    const big = (n, l, f) => h('button', { type: 'button', class: 'mb', title: l, 'aria-label': l, onclick: f }, icon(n, 18)); refs = {};
    refs.toggle = h('button', { type: 'button', class: 'mb main', onclick: () => send('toggle') }); refs.bar = h('i'); refs.time = h('span');
    return [o.art && cur.art && o.wash ? h('img', { class: 'wash', src: cur.art, alt: '', style: { opacity: o.wash / 100 } }) : null, h('div', { class: `media ${o.align}`, style: { 'font-size': o.size + 'px' } }, o.art && h('div', { class: 'cover' }, cur.art ? h('img', { src: cur.art, alt: '', referrerpolicy: 'no-referrer' }) : icon('wave', 30)),
      h('div', { class: 'info' }, h('button', { type: 'button', class: 'ttl', title: cur.app ? 'Show the app' : 'Go to this tab', onclick: go }, cur.title), h('p', {}, cur.artist || cur.from), h('small', {}, cur.artist ? cur.from : '', all.length > 1 && h('button', { type: 'button', onclick() { pinned = all[(all.findIndex(x => x.id === cur.id) + 1) % all.length].id; poll(); } }, `${all.length} players, switch`)),
        h('div', { class: 'ctl' }, big('prev', 'Previous', () => send('prev')), refs.toggle, big('next', 'Next', () => send('next'))),
        o.prog && cur.len && h('div', { class: 'prog' }, h('button', { type: 'button', 'aria-label': 'Seek', onclick(e) { const R = e.currentTarget.getBoundingClientRect(); if (e.detail) send('seek', clamp((e.clientX - R.x) / R.width, 0, 1)); } }, refs.bar), refs.time)))];
  }
  function paint() {
    const o = ctx.o; duo.update(o.look); const k = JSON.stringify([o, ok, desk.state === 'off', cur ? [cur.id, cur.title, cur.artist, cur.art.slice(-60), !!cur.len] : trouble(), all.length]);
    if (k !== view) { const fade = view && S.anim; view = k; refs = null; ctx.el.replaceChildren(duo.svg, ...build(o).filter(Boolean)); if (fade) ctx.el.animate({ opacity: [0.2, 1] }, { duration: 320, easing: 'ease-out' }); }
    if (!refs || !cur) return; if (refs.was !== cur.playing) { refs.was = cur.playing; refs.toggle.replaceChildren(icon(cur.playing ? 'pause' : 'play', 20)); refs.toggle.title = cur.playing ? 'Pause' : 'Play'; refs.toggle.setAttribute('aria-label', refs.toggle.title); }
    if (cur.len) { const p = clamp(cur.pos + (cur.playing ? (performance.now() - at) / 1000 : 0), 0, cur.len); refs.bar.style.transform = `scaleX(${p / cur.len})`; refs.time.textContent = `${clockOf(p)} / ${clockOf(cur.len)}`; }
  }
  paint(); poll();
  return { real: true, fps: 1, frame: poll, update: paint, theme: paint };
} };

// --- Discord ---------------------------------------------------------------
const idsIn = t => [...new Set(String(t || '').match(/\d{17,20}/g) || [])];
const KIND = ['Playing', 'Streaming', 'Listening to', 'Watching', '', 'Competing in'];
const cached = async (url, ttl) => {
  const k = 'dc:' + url; let c = null; try { c = JSON.parse(localStorage.getItem(k)); } catch { /* unreadable cache entry: fetch again */ }
  if (c && Date.now() - c.t < ttl) return c.v;
  try { const q = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' }), j = await q.json().catch(() => null); if (q.status === 429 || q.status >= 500) throw new Error('busy'); const v = { status: q.status, j }; localStorage.setItem(k, JSON.stringify({ t: Date.now(), v })); return v; }
  catch (e) { if (c) return { ...c.v, old: true }; return { status: 0, j: null }; }
};
const RANK = { online: 0, dnd: 1, idle: 2, offline: 3 };
const link = m => ext?.runtime?.sendMessage(m)?.catch(console.error);
const ago = t => { const m = Math.floor((Date.now() - t) / 60000); return m < 1 ? 'now' : m < 60 ? `${m}m` : `${Math.floor(m / 60)}h`; };
export const discord = { label: 'Discord', desc: "A summary of what's going on", schema: [
  { t: 'action', label: 'Messages and voice', hint: "For this app's owner and invited testers. Needs the Discord app and the Mac helper.", text: 'Connect', run: () => ext?.permissions.request({ permissions: ['nativeMessaging'] }).then(y => y && link({ dc: 'connect' }), console.error) },
  { t: 'action', label: 'Discord', hint: 'Forgets the sign-in and stops the connection.', text: 'Disconnect', run: () => link({ dc: 'leave' }) },
  b('msgs', 'New messages', true), b('preview', 'Show message text', true, { when: o => o.msgs }), b('voice', 'Who is in voice', true), b('play', 'What people are playing', true), tx('skip', 'Hide these servers', '', { placeholder: 'Names, separated by commas' }),
  b('avatars', 'Show avatars', true), LOOKS('Avatar colours'), r('size', 'Text size', 13, 9, 28, 1, 'px'),
  b('hand', 'Also look people up by ID', false, { hint: 'For friends who are not in a server that shares games.' }),
  tx('server', 'Server', '', { placeholder: 'Server ID or channel link', when: o => o.hand }), tx('only', 'Only show these people', '', { placeholder: 'Names, separated by commas', when: o => o.hand && !!o.server }),
  tx('friends', 'Friends by user ID', '', { area: true, when: o => o.hand, hint: 'Uses lanyard.rest, a free outside service. Each friend has to join its Discord server first.' }),
], mount(ctx) {
  const duo = duotone(ctx); let data = null, next = 0, busy = false, ask = '', view = '', sum = null, id = '', typed = '', looked = 0;
  const manual = () => { const o = ctx.o; return (o.hand || o.server || o.friends) && (o.server.trim() || o.friends.trim()); };
  async function pull() {
    if (busy) return; busy = true; const o = ctx.o, sid = idsIn(o.server)[0], friends = idsIn(o.friends).slice(0, 25), only = o.only.toLowerCase().split(',').map(x => x.trim()).filter(Boolean), out = { people: [], voice: [], note: '', name: '', invite: '', old: false }; ask = [o.server, o.only, o.friends].join('|'); const mine = ask;
    if (sid) {
      const { status, j, old } = await cached(`https://discord.com/api/guilds/${sid}/widget.json`, 55000); out.old ||= !!old;
      if (status === 200 && j) {
        out.name = String(j.name || ''); out.invite = /^https:\/\/(www\.)?discord\.(com|gg)\//.test(j.instant_invite || '') ? j.instant_invite : ''; out.online = j.presence_count;
        const mem = (j.members || []).filter(m => !only.length || only.some(n => String(m.username).toLowerCase().includes(n)));
        for (const m of mem) out.people.push({ name: String(m.username), st: m.status, act: m.game?.name ? `Playing ${m.game.name}` : '', pic: m.avatar_url, vc: m.channel_id });
        for (const c of (j.channels || []).sort((a, b) => a.position - b.position)) { const who = mem.filter(m => m.channel_id === c.id).map(m => String(m.username)); if (who.length) out.voice.push([String(c.name), who]); }
      } else out.note = status === 403 ? "That server's widget is off. Someone who manages it can turn it on under Server Settings, Engagement." : status === 0 ? "Couldn't reach Discord. Trying again soon." : "Discord doesn't know that server ID.";
    }
    for (const [i, { status, j, old }] of (await Promise.all(friends.map(id => cached(`https://api.lanyard.rest/v1/users/${id}`, 28000)))).entries()) {
      out.old ||= !!old; const d = j?.data; if (status !== 200 || !d?.discord_user) { out.people.push({ name: friends[i], st: 'offline', act: status === 404 ? 'Not on Lanyard yet' : "Couldn't load", miss: true }); continue; }
      const u = d.discord_user, a = (d.activities || []).filter(x => x.type !== 4), own = (d.activities || []).find(x => x.type === 4), top = a.find(x => x.type !== 2) || a[0];
      const act = top ? (top.type === 2 && d.spotify ? `Listening to ${d.spotify.song} by ${d.spotify.artist}` : `${KIND[top.type] ?? 'Playing'} ${top.name}${top.details ? ', ' + top.details : ''}`) : own?.state || '';
      out.people.push({ name: String(u.global_name || u.display_name || u.username), st: d.discord_status, act, real: !!top, pic: u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=64` : '' });
    }
    busy = false; if (mine !== [ctx.o.server, ctx.o.only, ctx.o.friends].join('|')) return pull(); data = out; next = Date.now() + 30000; draw();
  }

  const heard = (ch, area) => { if (area === 'session' && ch.dc) { sum = ch.dc.newValue; draw(); } if (area === 'local' && ch.discord) { id = ch.discord.newValue?.id || ''; draw(); } };
  if (ext) { ext.storage.onChanged.addListener(heard); Promise.all([ext.storage.session.get('dc'), ext.storage.local.get('discord')]).then(([a, b]) => { sum ??= a.dc || { state: 'off' }; id = b.discord?.id || ''; draw(); }, console.error); }
  let own = false; const mac = /mac/i.test(navigator.platform);
  const join = o => link({ dc: 'connect', ...o });
  const full = (o = {}) => ext?.permissions.request({ permissions: ['nativeMessaging'] }).then(y => y && join(o), console.error);
  const mine = () => { const v = ctx.el.querySelector('.dc-id')?.value.trim() || ''; if (!/\d{15,22}/.test(v)) { sum = { ...sum, state: 'badid' }; return draw(); } own = false; full({ id: v }); };
  const go = (text, f) => h('button', { type: 'button', class: 'tb', onclick: f }, text), again = () => sum?.web ? join({ same: true }) : full({ same: true });
  const ownLink = () => h('button', { type: 'button', class: 'dc-own', onclick() { own = true; view = ''; draw(); } }, 'Use my own Discord app');
  function setup(st) {
    const idBox = h('input', { class: 'dc-id', placeholder: 'Application ID', 'aria-label': 'Discord application ID', spellcheck: 'false', inputmode: 'numeric', value: typed || id, oninput() { typed = this.value; }, onkeydown(e) { if (e.key === 'Enter') mine(); } });
    if (own || st === 'badid') return [h('p', {}, st === 'badid' ? "Discord doesn't recognise that Application ID. Check it and try again." : 'Use your own app to get messages and voice without an invite.'),
      h('ol', {}, h('li', {}, h('a', { href: 'https://discord.com/developers/applications', target: '_blank', rel: 'noreferrer' }, 'Open your Discord apps'), ' and press New Application.'), h('li', {}, 'Under OAuth2, add the redirect ', h('code', {}, 'http://localhost'), ' and save.'), h('li', {}, 'Copy the Application ID from General Information.')),
      h('div', { class: 'svc' }, idBox, go('Connect', mine), go('Back', () => { own = false; typed = ''; if (sum?.state === 'badid') sum = { ...sum, state: 'off' }; view = ''; draw(); }))];
    const basic = text => go(text, () => join({ web: true }));
    const say = { off: () => ["See what's going on in your Discord servers.", h('div', { class: 'svc' }, basic('Connect'), mac && go('Connect with messages and voice', () => full())), mac && h('small', {}, "Messages and voice work for this app's owner and invited testers, and need the Discord app and the Mac helper."), mac && ownLink()],
      signin: () => ['Finish signing in to Discord in the window that opened.'], approve: () => ['Discord is asking you to approve this. Switch to Discord and choose Authorize.'],
      denied: () => ["Discord didn't allow messages and voice. They only work for this app's owner and invited testers.", h('div', { class: 'svc' }, basic('Connect without them'), go('Try again', again)), sum?.note && h('small', {}, `Discord said: ${sum.note}`), ownLink()],
      nohelper: () => ['Messages and voice need the Mac helper. Open "Install Understory Helper" in the Understory folder, then try again.', h('div', { class: 'svc' }, go('Try again', again), basic('Connect without them'))], closed: () => ["Discord isn't open. This fills in when you start it.", h('div', { class: 'svc' }, go('Try again', again), basic('Connect without it'))],
      offline: () => ["Couldn't reach Discord. Trying again soon.", go('Try now', again)], again: () => ['Discord wants you to sign in again.', go('Reconnect', again)], error: () => [sum?.note || 'Something went wrong.', h('div', { class: 'svc' }, go('Try again', again))] }[st]?.() || ['Connecting to Discord'];
    return [h('p', {}, say[0]), ...say.slice(1).filter(Boolean)];
  }
  const face = (n, pic) => ctx.o.avatars && h('span', { class: 'av' }, h('b', {}, (n || '?').slice(0, 1).toUpperCase()), pic && h('img', { src: pic, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onerror() { this.remove(); } }));
  const names = (l, n = 6) => l.slice(0, n).join(', ') + (l.length > n ? ` and ${l.length - n} more` : '');
  function draw() {
    const o = ctx.o; duo.update(o.look); if (!sum && ext) return; const st = sum?.state || 'off', hand = manual() ? data : null, k = JSON.stringify([o, sum, hand, id, own, st === 'on' && Math.floor(Date.now() / 60000)]); if (k === view) return; view = k;
    const box = ctx.el.querySelector('.dc-l'), top = box?.scrollTop || 0, typing = document.activeElement?.classList.contains('dc-id') && ctx.el.contains(document.activeElement);
    if (st !== 'on' && st !== 'web' && !hand || own) { ctx.el.replaceChildren(duo.svg, h('div', { class: 'ask dc-s' }, ...setup(st))); if (typing) ctx.el.querySelector('.dc-id')?.focus(); return; }
    const skip = o.skip.toLowerCase().split(',').map(x => x.trim()).filter(Boolean), show = g => !skip.some(x => (g || '').toLowerCase().includes(x));
    const on = st === 'on' || st === 'web', groups = new Map(); if (on && o.msgs) for (const m of sum.msgs || []) if (show(m.g)) { const g = groups.get(m.id) || { ...m, count: 0, whos: new Set() }; g.count++; g.whos.add(m.who); groups.set(m.id, g); }
    const voice = on && o.voice ? (sum.voice || []).filter(v => show(v.g) && v.id !== sum.mine?.id) : [], me = on && o.voice ? sum.mine : null, games = new Map(); if (o.play) { if (on) for (const p of sum.play || []) { const w = p.who.filter(x => show(x[1])).map(x => x[0]); if (w.length) games.set(p.n, w); } }
    const doing = []; for (const p of hand?.people || []) if (p.act && !p.miss) { const n = /^Playing ([^,]+)/.exec(p.act)?.[1]; if (n && o.play) games.set(n, [...new Set([...(games.get(n) || []), p.name])]); else if (!n) doing.push(p); }
    const nm = [...groups.values()].reduce((n, g) => n + g.count, 0), nv = voice.reduce((n, v) => n + v.who.length, 0) + (me?.who.length || 0), np = new Set([...games.values()].flat()).size;
    const sec = (title, kids, act) => kids.length ? h('section', {}, h('h4', {}, title, act), kids) : null;
    const head = [nm && `${nm} new message${nm > 1 ? 's' : ''}`, nv && `${nv} in voice`, np && `${np} playing`].filter(Boolean);
    ctx.el.replaceChildren(duo.svg, h('div', { class: 'dc', style: { 'font-size': o.size + 'px' } }, h('header', {}, h('b', {}, head.length ? head.join(', ') : 'All quiet')),
      h('div', { class: 'dc-l' }, sum?.note && on && h('p', { class: 'dc-n' }, sum.note), !on && h('p', { class: 'dc-n' }, setup(st)[0]?.textContent, ' ', !['connecting', 'signin', 'approve'].includes(st) && go('Connect', () => join({ web: true }))), hand?.note && h('p', { class: 'dc-n' }, hand.note),
        me && sec('Your call', [h('div', { class: 'pr' }, h('div', {}, h('b', {}, me.g ? `${me.n}, ${me.g}` : me.n || 'Private call'), h('span', {}, names(me.who.map(w => w.q ? w.n + ' (muted)' : w.n), 10))))]),
        sec('Messages', [...groups.values()].slice(0, 12).map(m => h('button', { type: 'button', class: 'pr', title: 'Open in Discord', onclick() { link({ dc: 'open', id: m.id }); link({ dc: 'clear', id: m.id }); } }, face(m.who, m.pic), h('div', {}, h('b', {}, names([...m.whos], 3), h('small', {}, [m.dm || !m.ch ? '' : `#${m.ch}${m.g ? ', ' + m.g : ''}`, ago(m.t)].filter(Boolean).join(', '))), h('span', {}, o.preview && m.body ? m.body : m.count > 1 ? `${m.count} messages` : 'New message')), m.count > 1 && h('em', {}, m.count))), h('button', { type: 'button', onclick: () => link({ dc: 'clear' }) }, 'Clear')),
        sec('In voice', voice.slice(0, 12).map(v => h('div', { class: 'pr' }, h('div', {}, h('b', {}, v.n, h('small', {}, v.g)), h('span', {}, names(v.who.map(w => w.n)))), h('em', {}, v.who.length)))),
        sec('Playing', [...games].sort((a, b) => b[1].length - a[1].length).slice(0, 14).map(([n, w]) => h('div', { class: 'pr' }, h('div', {}, h('b', {}, n), h('span', {}, names(w))), h('em', {}, w.length)))),
        sec('Friends', doing.map(p => h('div', { class: 'pr' }, face(p.name, p.pic), h('div', {}, h('b', {}, p.name), h('span', {}, p.act))))),
        on && !head.length && !doing.length && h('p', { class: 'dc-n' }, !sum.t ? 'Having a look around your servers.' : st === 'web' ? 'Nobody in your servers is sharing a game right now. Only servers with Enable Server Widget turned on can show this.' : 'No new messages, and nobody is in voice. New things show up here as they happen.'))));
    ctx.el.querySelector('.dc-l').scrollTop = top;
  }
  draw(); if (manual()) pull();
  return { real: true, fps: 1, update() { if (ask !== [ctx.o.server, ctx.o.only, ctx.o.friends].join('|')) next = Date.now() + 700; draw(); }, theme: draw, destroy() { ext?.storage.onChanged.removeListener(heard); },
    frame() { if (Date.now() - looked > 30000) { looked = Date.now(); link({ dc: 'look' }); } draw(); if (manual() && Date.now() > next && !busy) { next = Date.now() + 30000; pull(); } } };
} };
