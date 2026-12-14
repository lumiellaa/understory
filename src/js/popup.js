import { S, state, load, set, applyLook, flush, FONTS } from './store.js';
import { PRESETS } from './schema.js';
import { h } from './util.js';
const api = globalThis.browser; await load();
let host = null; try { const [t] = await api.tabs.query({ active: true, currentWindow: true }); const u = new URL(t.url); if (/^https?:$/.test(u.protocol)) host = u.hostname.replace(/^www\./, ''); } catch { /* no readable page in front */ }
const sites = () => S.siteSkip.split(/[\s,]+/).filter(Boolean), skipped = () => sites().some(d => host === d || host?.endsWith('.' + d));
const tog = (label, on, fn, off) => h('button', { type: 'button', class: 'r', role: 'switch', 'aria-checked': String(!!on), 'aria-disabled': String(!!off), onclick: fn }, h('span', {}, label), h('u'));
const done = () => { flush(); draw(); };
function draw() {
  for (const [k, v] of Object.entries({ '--tint': S.tint, '--fg': S.fg, '--accent': S.accent, '--font': FONTS[S.font] || 'Menlo,monospace' })) document.documentElement.style.setProperty(k, v);
  document.body.replaceChildren(...[h('div', { class: 'looks' }, [...PRESETS, ...state.presets].map(p => h('button', { type: 'button', onclick() { applyLook(p.s); done(); } }, h('i', { style: { background: p.s.tint || '#2b2b2e', 'border-color': p.s.rimC || '#c4c4c4' } }), h('span', {}, p.name)))),
    tog('Theme the browser', S.ffOn, () => { set('ffOn', !S.ffOn); if (!S.ffOn) api.storage.local.remove('ffTheme'); done(); }),
    tog('Restyle websites', S.siteOn, () => { if (S.siteOn) { set('siteOn', false); done(); } else api.permissions.request({ origins: ['<all_urls>'] }).then(ok => { if (ok) { set('siteOn', true); done(); } }); }),
    host && tog(`Restyle ${host}`, !skipped(), () => { set('siteSkip', (skipped() ? sites().filter(d => !(host === d || host.endsWith('.' + d))) : [...sites(), host]).join(' ')); done(); }, !S.siteOn),
    h('button', { type: 'button', class: 'go', onclick() { flush(); api.tabs.create({ url: api.runtime.getURL('newtab.html#settings') }); window.close(); } }, 'All settings')].filter(Boolean));
}
draw();
