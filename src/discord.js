// Discord service. Keeps one connection to the Discord app through the Mac helper, collects
// what arrives, and shares a summary with the widget. Message previews live in memory only
// (storage.session) and are gone when Firefox closes.
(() => {
  const TOKEN_URL = 'https://discord.com/api/oauth2/token', SCOPES = ['rpc', 'identify', 'rpc.notifications.read'], DAY = 864e5;
  const B = browser, text = (v, n = 200) => String(v ?? '').slice(0, n);
  let port = null, waits = new Map(), serial = 0, conf = null, ready = false, again = 0, looking = false, lastLook = 0, guilds = [], chans = new Map(), names = new Map(), probing = false;
  let sum = { state: 'off', note: '', me: '', msgs: [], voice: [], mine: null, play: [], t: 0 };

  let pubT = 0; const publish = o => { Object.assign(sum, o); clearTimeout(pubT); pubT = setTimeout(() => B.storage.session.set({ dc: sum }).catch(console.error), 60); };
  const load = async () => conf = (await B.storage.local.get('discord')).discord || {};
  const store = o => { Object.assign(conf, o); return B.storage.local.set({ discord: conf }); };

  // --- requests ---
  const rpc = (cmd, args = {}, evt, wait = 8000) => new Promise((ok, no) => {
    if (!port) return no(new Error('not connected')); const nonce = 'u' + ++serial, t = setTimeout(() => { waits.delete(nonce); no(new Error(cmd + ' timed out')); }, wait);
    waits.set(nonce, { ok: v => { clearTimeout(t); ok(v); }, no: e => { clearTimeout(t); no(e); } }); port.postMessage({ send: { cmd, args, nonce, ...(evt ? { evt } : {}) } });
  });
  function closeAll(why) { ready = false; for (const w of waits.values()) w.no(new Error(why)); waits.clear(); }
  function retry(ms) { clearTimeout(again); again = setTimeout(() => connect(), ms); }
  function stop() { clearTimeout(again); const p = port; port = null; closeAll('stopped'); p?.disconnect(); }

  async function connect(asked = false) {
    await load(); if (!conf.id || (!conf.on && !asked)) return publish({ state: 'off' });
    if (!await B.permissions.contains({ permissions: ['nativeMessaging'] }) || !B.runtime.connectNative) return publish({ state: 'off' });
    stop(); publish({ state: 'connecting', note: '' }); const p = port = B.runtime.connectNative('understory_discord');
    p.onMessage.addListener(m => {
      if (port !== p) return;
      if (m.nodiscord) { publish({ state: 'closed' }); return retry(20000); }
      if (m.gone) { closeAll('Discord closed'); if (sum.state !== 'badid') publish({ state: 'closed' }); return sum.state === 'badid' ? undefined : retry(8000); }
      if (m.closed) { publish(m.closed.code === 4000 ? { state: 'badid' } : { state: 'error', note: text(m.closed.message) }); return; }
      const f = m.frame; if (!f) return;
      if (f.nonce && waits.has(f.nonce)) { const w = waits.get(f.nonce); waits.delete(f.nonce); return f.evt === 'ERROR' ? w.no(Object.assign(new Error(text(f.data?.message)), { code: f.data?.code })) : w.ok(f.data); }
      if (f.evt === 'READY') signIn(asked).catch(e => { console.error(e); publish({ state: 'error', note: text(e.message) }); });
      else if (f.evt === 'NOTIFICATION_CREATE') note(f.data).catch(console.error); else if (f.evt === 'VOICE_CHANNEL_SELECT') mine().catch(console.error);
    });
    p.onDisconnect.addListener(q => { if (port !== p) return; port = null; closeAll('helper stopped'); const miss = /no such native/i.test(q.error?.message || ''); publish({ state: miss ? 'nohelper' : 'closed' }); if (!miss) retry(15000); });
    p.postMessage({ open: conf.id });
  }

  // --- sign in: Discord shows its own approval window; the result is a token for this app only ---
  const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function approve(quiet) {
    const verifier = b64(crypto.getRandomValues(new Uint8Array(48))), challenge = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    const { code } = await rpc('AUTHORIZE', { client_id: conf.id, scopes: SCOPES, code_challenge: challenge, code_challenge_method: 'S256', ...(quiet ? { prompt: 'none' } : {}) }, null, quiet ? 15000 : 180000);
    const swap = extra => fetch(TOKEN_URL, { method: 'POST', credentials: 'omit', body: new URLSearchParams({ grant_type: 'authorization_code', client_id: conf.id, code, code_verifier: verifier, ...extra }) }).then(r => r.json());
    const j = await swap({ redirect_uri: 'http://localhost' }); if (!j.access_token) throw new Error(`Discord refused the sign-in (${text(j.error_description || j.error || 'no reason given', 120)})`);
    await store({ token: j.access_token });
  }
  async function signIn(asked) {
    let me = null; if (conf.token) try { me = await rpc('AUTHENTICATE', { access_token: conf.token }); } catch { await store({ token: null }); } // tokens last about a week
    if (!me) {
      if (asked) publish({ state: 'approve' });
      try { await approve(!asked); } catch (e) { if (asked) throw e; return publish({ state: 'again' }); }
      me = await rpc('AUTHENTICATE', { access_token: conf.token });
    }
    ready = true; await store({ on: true }); publish({ state: 'on', note: '', me: text(me.user?.global_name || me.user?.username, 40) });
    await rpc('SUBSCRIBE', {}, 'NOTIFICATION_CREATE').catch(e => publish({ note: 'Messages are unavailable: ' + text(e.message, 120) })); await rpc('SUBSCRIBE', {}, 'VOICE_CHANNEL_SELECT').catch(console.error);
    look();
  }

  // --- what's going on ---
  async function note(d) {
    const m = d.message || {}, a = m.author || {}, id = text(d.channel_id, 24); let ch = names.get(id);
    if (!ch) { ch = { n: '', g: '' }; try { const c = await rpc('GET_CHANNEL', { channel_id: id }); ch = { n: text(c.name, 60), g: text(guilds.find(x => x.id === c.guild_id)?.name, 60), dm: !c.guild_id }; } catch { /* channel details are optional */ } names.set(id, ch); }
    const item = { id, who: text(m.nick || a.global_name || a.username || d.title, 60), body: text(m.content || d.body, 240), ch: ch.n, g: ch.g, dm: !!ch.dm, t: Date.now(), pic: a.id && a.avatar ? `https://cdn.discordapp.com/avatars/${text(a.id, 24)}/${text(a.avatar, 60)}.png?size=64` : '' };
    publish({ msgs: [item, ...sum.msgs].filter(x => Date.now() - x.t < DAY).slice(0, 60) });
  }
  const people = c => (c?.voice_states || []).filter(v => !v.user?.bot).map(v => ({ n: text(v.nick || v.user?.global_name || v.user?.username, 40), q: !!(v.voice_state?.self_mute || v.voice_state?.mute) }));
  async function mine() { const c = await rpc('GET_SELECTED_VOICE_CHANNEL'); publish({ mine: c?.id ? { id: c.id, n: text(c.name, 60), g: text(guilds.find(x => x.id === c.guild_id)?.name, 60), who: people(c) } : null }); }
  async function look() {
    if (!ready || looking || Date.now() - lastLook < 12000) return; looking = true; lastLook = Date.now();
    try {
      guilds = ((await rpc('GET_GUILDS')).guilds || []).slice(0, 200).map(g => ({ id: g.id, name: text(g.name, 60) })); await mine();
      const voice = []; let left = 240;
      for (const g of guilds) {
        let c = chans.get(g.id); if (!c || Date.now() - c.t > 18e5) { try { c = { t: Date.now(), v: ((await rpc('GET_CHANNELS', { guild_id: g.id })).channels || []).filter(x => x.type === 2 || x.type === 13).map(x => x.id) }; chans.set(g.id, c); } catch { continue; } }
        for (const id of c.v) { if (left-- <= 0) break; try { const x = await rpc('GET_CHANNEL', { channel_id: id }), who = people(x); if (who.length) voice.push({ id, n: text(x.name, 60), g: g.name, who: who.slice(0, 30) }); } catch { /* a channel we may not see */ } }
      }
      publish({ voice: voice.sort((a, b) => b.who.length - a.who.length).slice(0, 40), t: Date.now() }); games();
    } catch (e) { console.error(e); } finally { looking = false; }
  }
  // Servers with their public widget switched on also share which games people are in.
  async function games() {
    if (probing) return; probing = true;
    try {
      const { dcw = {} } = await B.storage.local.get('dcw'), known = {}, play = new Map(); let polled = 0;
      for (const g of guilds) {
        let w = dcw[g.id]; if (w && !w.on && Date.now() - w.t < DAY) { known[g.id] = w; continue; } if (w?.on && ++polled > 10) { known[g.id] = w; continue; }
        const r = await fetch(`https://discord.com/api/guilds/${g.id}/widget.json`, { credentials: 'omit' }).catch(() => null); if (!r || r.status === 429) { if (w) known[g.id] = w; break; }
        known[g.id] = { on: r.ok, t: Date.now() }; if (r.ok) for (const m of (await r.json()).members || []) if (m.game?.name) { const k = text(m.game.name, 60); if (!play.has(k)) play.set(k, new Map()); play.get(k).set(text(m.username, 40), g.name); }
        if (!w) await new Promise(ok => setTimeout(ok, 700)); // first visit to each server: go gently
      }
      await B.storage.local.set({ dcw: { ...dcw, ...known } }); publish({ play: [...play].map(([n, who]) => ({ n, who: [...who].slice(0, 30) })).sort((a, b) => b.who.length - a.who.length).slice(0, 30) });
    } catch (e) { console.error(e); } finally { probing = false; }
  }

  B.runtime.onMessage.addListener((m, from) => {
    if (from.id !== B.runtime.id || !m || typeof m.dc !== 'string') return;
    if (m.dc === 'connect') return load().then(() => { const id = String(m.id || conf.id || '').match(/\d{15,22}/)?.[0]; if (!id) return publish({ state: 'badid' }); if (id !== conf.id) conf.token = null; return store({ id }).then(() => connect(true)); });
    if (m.dc === 'look') { if (ready) look(); else if (!port && sum.state === 'off') return connect(); }
    if (m.dc === 'clear') publish({ msgs: m.id ? sum.msgs.filter(x => x.id !== m.id) : [] });
    if (m.dc === 'open' && ready && /^\d+$/.test(m.id)) rpc('SELECT_TEXT_CHANNEL', { channel_id: m.id }).catch(console.error);
    if (m.dc === 'leave') return load().then(() => { stop(); const id = conf.id; conf = { id }; chans.clear(); names.clear(); guilds = []; lastLook = 0; publish({ state: 'off', note: '', me: '', msgs: [], voice: [], mine: null, play: [] }); return Promise.all([B.storage.local.set({ discord: { id } }), B.storage.local.remove('dcw')]).then(() => {}); });
  });
  B.storage.session.get('dc').then(r => { if (r.dc) sum.msgs = r.dc.msgs || []; return connect(); }).catch(console.error);
})();
