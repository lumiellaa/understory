// Keeps the browser theme applied and registers the optional website restyling.
const api = browser;
async function theme() { const { ffTheme } = await api.storage.local.get('ffTheme'); if (ffTheme?.theme) await api.theme.update(ffTheme.theme); else await api.theme.reset(); }
let queue = Promise.resolve();
const sites = fresh => queue = queue.then(async () => {
  const { site } = await api.storage.local.get('site'), ok = await api.permissions.contains({ origins: ['<all_urls>'] }), on = ok && !!site?.siteOn;
  const has = (await api.scripting.getRegisteredContentScripts({ ids: ['site'] })).length > 0;
  if (on && !has) {
    await api.scripting.registerContentScripts([{ id: 'site', js: ['site.js'], matches: ['<all_urls>'], runAt: 'document_start' }]);
    if (fresh) for (const t of await api.tabs.query({ url: ['http://*/*', 'https://*/*'] })) api.scripting.executeScript({ target: { tabId: t.id }, files: ['site.js'] }).catch(() => {}); // privileged pages refuse
  } else if (!on && has) await api.scripting.unregisterContentScripts({ ids: ['site'] });
}).catch(e => console.error(e));
const media = fresh => queue = queue.then(async () => {
  const { media: m } = await api.storage.local.get('media'); if (!m?.hosts) return;
  if (!await api.permissions.contains({ origins: m.hosts })) return;
  if (!(await api.scripting.getRegisteredContentScripts({ ids: ['media'] })).length) await api.scripting.registerContentScripts([{ id: 'media', js: ['media.js'], matches: m.hosts, runAt: 'document_start', world: 'MAIN' }]);
  if (fresh) for (const t of await api.tabs.query({ url: m.hosts })) api.scripting.executeScript({ target: { tabId: t.id }, files: ['media.js'], world: 'MAIN' }).catch(() => {}); // unloaded tabs refuse
}).catch(e => console.error(e));
api.storage.onChanged.addListener((c, area) => { if (area !== 'local') return; if (c.media) media(true); if (c.ffTheme) theme().catch(console.error); if (c.site && c.site.newValue?.siteOn !== c.site.oldValue?.siteOn) sites(true); });
api.permissions.onAdded.addListener(() => sites(true)); api.permissions.onRemoved.addListener(() => sites());
api.runtime.onStartup.addListener(() => {}); api.runtime.onInstalled.addListener(() => {});
theme().catch(console.error); sites(); media();
