import { DEFAULTS, ITEMS, LOOK, coerce } from './schema.js';
import { uid } from './util.js';

const api = globalThis.browser ?? null;
export const ext = api?.storage?.local ? api : null;
const ME = uid();

const T = (w, opts = {}) => ({ id: uid(), w, opts });
const H = (a, b, r = 0.5) => ({ dir: 'h', r, a, b });
const V = (a, b, r = 0.5) => ({ dir: 'v', r, a, b });
export const starter = () => [
  H(T('figure'), V(H(T('clock'), T('matrix')), T('bonsai'))),
  H(V(T('terminal'), T('quick'), 0.55), V(H(T('calendar'), T('todo')), T('media'), 0.6), 0.52),
  H(V(T('donut'), T('life')), V(T('fetch'), H(T('pipes'), T('notes')), 0.45), 0.4),
];

export const state = { s: {}, ws: starter(), data: {}, presets: [], links: [
  { name: 'reddit', url: 'https://www.reddit.com/r/unixporn' }, { name: 'github', url: 'https://github.com' },
  { name: 'youtube', url: 'https://www.youtube.com' }, { name: 'wikipedia', url: 'https://www.wikipedia.org' },
  { name: 'mail', url: 'https://mail.google.com' }, { name: 'hacker news', url: 'https://news.ycombinator.com' },
] };
export const S = { ...DEFAULTS };

const subs = new Set();
export const onChange = fn => { subs.add(fn); return () => subs.delete(fn); };
const emit = (kind, keys) => { for (const fn of subs) fn(kind, keys); };
function merge() { for (const k in DEFAULTS) S[k] = k in state.s ? state.s[k] : DEFAULTS[k]; }

// --- persistence -----------------------------------------------------------
let timer = 0;
const pack = () => ({ v: 1, writer: ME, s: state.s, ws: state.ws, data: state.data, presets: state.presets, links: state.links });
export function siteConfig() {
  const o = {}; for (const k in S) if (k.startsWith('site')) o[k] = S[k];
  return { ...o, fg: S.fg, tint: S.tint, accent: S.accent, font: FONTS[S.font] || (S.font === 'custom' && S.fontName ? `"${S.fontName.replace(/["\;{}]/g, '')}", monospace` : 'monospace') };
}
export async function flush() {
  if (!timer) return;
  clearTimeout(timer); timer = 0;
  const p = pack();
  if (ext) await ext.storage.local.set({ state: p, site: siteConfig() });
  else localStorage.setItem('state', JSON.stringify(p));
}
export function save() { clearTimeout(timer); timer = setTimeout(flush, 220); }
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => document.hidden && flush());

// Accepts anything; keeps only what is valid. Used for both stored and imported data.
export function adopt(p, known) {
  if (!p || typeof p !== 'object') return false;
  if (p.s && typeof p.s === 'object') { state.s = cleanSettings(p.s); }
  if (Array.isArray(p.ws)) state.ws = p.ws.slice(0, 10).map(n => cleanTree(n, known));
  if (p.data && typeof p.data === 'object') state.data = p.data;
  if (Array.isArray(p.presets)) state.presets = p.presets.filter(x => x && typeof x.name === 'string').map(x => ({ name: x.name.slice(0, 40), s: cleanSettings(x.s || {}) }));
  if (Array.isArray(p.links)) state.links = p.links.filter(x => x && typeof x.url === 'string').map(x => ({ name: String(x.name || x.url).slice(0, 60), url: x.url }));
  merge();
  return true;
}
function cleanSettings(o) {
  const out = {};
  for (const k in o) if (ITEMS[k]) { const v = coerce(ITEMS[k], o[k]); if (v !== undefined) out[k] = v; }
  return out;
}
function cleanTree(n, known, depth = 0) {
  if (!n || typeof n !== 'object' || depth > 12) return null;
  if (n.w) return !known || known.has(n.w) ? { id: typeof n.id === 'string' ? n.id : uid(), w: n.w, opts: n.opts && typeof n.opts === 'object' ? n.opts : {} } : null;
  const a = cleanTree(n.a, known, depth + 1), b = cleanTree(n.b, known, depth + 1);
  if (!a || !b) return a || b;
  return { dir: n.dir === 'v' ? 'v' : 'h', r: Math.min(0.95, Math.max(0.05, +n.r || 0.5)), a, b };
}

export async function load(known) {
  let p = null;
  try { p = ext ? (await ext.storage.local.get('state')).state : JSON.parse(localStorage.getItem('state')); } catch (e) { console.error('Could not read saved settings', e); }
  adopt(p, known); merge(); last = snap();
  ext?.storage.onChanged.addListener((ch, area) => {
    const v = ch.state?.newValue;
    if (area !== 'local' || !v || v.writer === ME) return;
    adopt(v, known); last = snap(); emit('all');
  });
}

// --- changes and undo ------------------------------------------------------
const snap = () => JSON.stringify({ s: state.s, ws: state.ws });
let last = '', past = [], tag = null, tagAt = 0;
export function commit(label = null) {
  const now = snap();
  if (now === last) return;
  const t = performance.now();
  if (!label || label !== tag || t - tagAt > 900) { past.push(last); if (past.length > 100) past.shift(); }
  tag = label; tagAt = t; last = now;
  save();
}
export const canUndo = () => past.length > 0;
export function undo() {
  const p = past.pop(); if (!p) return false;
  const o = JSON.parse(p); state.s = o.s; state.ws = o.ws; last = p; tag = null;
  merge(); save(); emit('all'); return true;
}
export function set(k, v) {
  if (!ITEMS[k]) return false;
  v = coerce(ITEMS[k], v); if (v === undefined) return false;
  if (v === DEFAULTS[k]) delete state.s[k]; else state.s[k] = v;
  S[k] = v; commit('set:' + k); emit('set', [k]); return true;
}
export function applyLook(look) {
  for (const k of LOOK) delete state.s[k];
  for (const [k, v] of Object.entries(look)) if (LOOK.has(k)) state.s[k] = v;
  merge(); commit(); emit('all');
}
export const currentLook = () => Object.fromEntries(Object.entries(state.s).filter(([k]) => LOOK.has(k)));
export function resetAll() { state.s = {}; state.ws = starter(); merge(); commit(); emit('all'); }
export function replaceAll(p, known) { const ok = adopt(p, known); if (ok) { commit(); save(); emit('all'); } return ok; }
export const touched = () => emit('all');

// --- uploaded files (IndexedDB) --------------------------------------------
let dbp;
const db = () => dbp ??= new Promise((ok, no) => {
  const q = indexedDB.open('understory', 1);
  q.onupgradeneeded = () => q.result.createObjectStore('f');
  q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error);
});
const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const q = fn(d.transaction('f', mode).objectStore('f')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); };
export const files = {
  get: k => tx('readonly', o => o.get(k)).catch(() => null),
  put: (k, v) => tx('readwrite', o => o.put(v, k)),
  del: k => tx('readwrite', o => o.delete(k)).catch(() => {}),
};

export const FONTS = {
  jet: '"JetBrains Mono","JetBrainsMono Nerd Font","Iosevka","Cascadia Code",Menlo,Consolas,"DejaVu Sans Mono",monospace',
  menlo: 'Menlo,Consolas,monospace', monaco: 'Monaco,Consolas,monospace', sf: '"SF Mono",SFMono-Regular,Menlo,monospace', courier: '"Courier New",monospace',
  andale: '"Andale Mono",monospace', system: 'system-ui,sans-serif', serif: 'Charter,Georgia,serif',
};
