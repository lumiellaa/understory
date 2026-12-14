// One searchable list for adding tiles, opening links, applying looks and running actions.
import { S, state, applyLook, undo } from './store.js';
import { PRESETS } from './schema.js';
import { h, icon, safeUrl } from './util.js';
import { WIDGETS } from './widgets.js';
import { add, replace, go, zoom, rotate, close as closeTile } from './wm.js';
import { openUrl, search } from './commands.js';
import { toggle, roll } from './panel.js';

const el = () => document.getElementById('launcher'); let inp, list, rows = [], at = 0, mode = 'all', target = null, back = null;
export const launching = () => el().classList.contains('on');
export function initLauncher() {
  inp = h('input', { placeholder: 'Search', 'aria-label': 'Launcher', role: 'combobox', 'aria-controls': 'll', 'aria-expanded': 'true', spellcheck: 'false', oninput: () => { at = 0; draw(); }, onkeydown(e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % (rows.length || 1); mark(); }
    else if (e.key === 'Enter') { e.preventDefault(); run(rows[at]); } else if (e.key === 'Escape') { e.stopPropagation(); hide(); } else if (e.key === 'Tab') e.preventDefault();
  } }); list = h('div', { id: 'll', role: 'listbox' });
  el().append(h('div', { class: 'lbox', role: 'dialog', 'aria-label': 'Launcher' }, h('label', {}, icon('search'), inp), list)); el().addEventListener('pointerdown', e => e.target === el() && hide()); el().inert = true;
}
const items = () => {
  const w = Object.entries(WIDGETS).map(([k, x]) => ({ tag: mode === 'replace' ? 'widget' : 'add', name: x.label, desc: x.desc, run: () => mode === 'replace' ? replace(target, k) : add(k, target || undefined) })); if (mode !== 'all') return w;
  return [...state.links.map(l => ({ tag: 'link', name: l.name, desc: l.url.replace(/^https?:\/\/(www\.)?/, ''), run: () => { const u = safeUrl(l.url); u && openUrl(u); } })), ...w,
    ...[...PRESETS, ...state.presets].map(p => ({ tag: 'look', name: p.name, desc: 'Apply this look', run: () => applyLook(p.s) })),
    ...[['Settings', 'Open the panel', () => toggle(true)], ['Surprise me', 'Roll a new look', roll], ['Undo', 'Take back the last change', undo], ['Fill the screen', 'Focused tile', () => zoom()], ['Rotate split', 'Focused tile', () => rotate()], ['Close tile', 'Focused tile', () => closeTile()]].map(([name, desc, run]) => ({ tag: 'do', name, desc, run })),
    ...Array.from({ length: S.wsN }, (_, i) => ({ tag: 'go', name: `Workspace ${i + 1}`, desc: '', run: () => go(i) }))];
};
function draw() {
  const q = inp.value.trim().toLowerCase(); rows = items().map(x => { const n = x.name.toLowerCase(); return [x, !q ? 1 : n.startsWith(q) ? 3 : n.includes(q) ? 2 : (x.tag + ' ' + x.desc).toLowerCase().includes(q) ? 1 : 0]; }).filter(x => x[1]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  if (q && mode === 'all') rows.push({ tag: 'web', name: inp.value.trim(), desc: 'Search the web', run: () => search(q) });
  list.replaceChildren(...rows.map((x, i) => h('button', { type: 'button', role: 'option', tabindex: '-1', onclick: () => run(x), onpointermove: () => { if (at !== i) { at = i; mark(); } } }, h('i', {}, x.tag), h('b', {}, x.name), h('span', {}, x.desc)))); if (!rows.length) list.append(h('p', { class: 'note' }, 'No widget by that name.')); mark();
}
function mark() { [...list.children].forEach((b, i) => { b.setAttribute('aria-selected', String(i === at)); if (i === at) b.scrollIntoView({ block: 'nearest' }); }); }
function run(x) { if (!x) return; hide(); x.run(); }
export function launch(m = 'all', id = null) { mode = m; target = id; back = document.activeElement; inp.value = ''; at = 0; inp.placeholder = m === 'all' ? 'Search tiles, links, looks and actions' : m === 'replace' ? 'Change to which widget?' : 'Add which widget?'; draw(); list.scrollTop = 0; el().inert = false; el().classList.add('on'); inp.focus(); }
export function hide() { el().classList.remove('on'); el().inert = true; back?.focus?.(); back = null; }
