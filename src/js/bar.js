import { S, state } from './store.js';
import { h, btn, safeUrl } from './util.js';
import { wm, go, leaves, leaf, onWm } from './wm.js';
import { WIDGETS } from './widgets.js';

export const MODS = { menu: 'Launcher', title: 'Focused tile', actions: 'Actions', spaces: 'Workspaces', clock: 'Clock', links: 'Links', edit: 'Settings' };
export const parseMods = str => {
  const seen = new Map(String(str).split(/\s+/).map(x => x.split(':')).filter(([m, p]) => MODS[m] && 'lcrx'.includes(p || '-')));
  for (const m in MODS) if (!seen.has(m)) seen.set(m, 'x');
  return [...seen];
};
const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'], KAN = [...'一二三四五六七八九十'];
const pad = n => String(n).padStart(2, '0');
let refs = {}, sig = '';

const make = {
  menu: a => btn('leaf', 'Launcher (Space)', a.launcher, 'ib'),
  title: () => refs.title = h('div', { class: 'two' }, h('span'), h('b')),
  actions: a => h('div', { class: 'grp' }, btn('plus', 'Add a tile (N)', a.add), btn('full', 'Fill the screen (F)', a.zoom), btn('undo', 'Undo (Ctrl+Z)', a.undo), btn('dice', 'Surprise me', a.roll)),
  spaces: () => refs.spaces = h('div', { class: 'spaces', role: 'tablist', 'aria-label': 'Workspaces' }),
  clock: () => refs.clock = h('div', { class: 'two' }, h('b'), h('span')),
  links: () => refs.links = h('div', { class: 'grp lk' }),
  edit: a => btn('gear', 'Settings (,)', a.panel, 'ib'),
};
export function renderBar(a) {
  const el = document.getElementById('bar'), key = [S.barOn, S.barMods].join();
  el.hidden = !S.barOn; el.className = `${S.barPos} ${S.barStyle}${S.barHide ? ' hide' : ''}`;
  if (key !== sig) {
    sig = key; refs = {}; const mods = parseMods(S.barMods);
    el.replaceChildren(...['l', 'c', 'r'].map(p => h('div', { class: 'side ' + p }, mods.filter(m => m[1] === p).map(([m]) => h('div', { class: 'mod m-' + m }, make[m](a))))));
    if (!el.onwheel) { let hold = 0; el.onwheel = e => { if (!S.wsScroll || Date.now() < hold || Math.abs(e.deltaY) < 4) return; hold = Date.now() + 180; go(wm.cur + Math.sign(e.deltaY)); }; }
  }
  if (refs.links) refs.links.replaceChildren(...state.links.slice(0, 5).map(l => { const u = safeUrl(l.url); return u ? h('a', { href: u, rel: 'noreferrer' }, l.name) : ''; }));
  tick(); status();
}
function status() {
  if (refs.title) { const n = wm.focus && leaf(wm.focus); refs.title.children[0].textContent = `workspace ${wm.cur + 1}`; refs.title.children[1].textContent = n ? WIDGETS[n.w].label : 'Empty'; }
  const box = refs.spaces; if (!box) return;
  if (box.children.length !== S.wsN) box.replaceChildren(...Array.from({ length: S.wsN }, (_, i) => h('button', { type: 'button', role: 'tab', 'data-ws': i, onclick: () => go(i) })));
  const own = S.wsGlyphs.split(/\s+/).filter(Boolean); box.dataset.style = S.wsStyle;
  [...box.children].forEach((b, i) => { const full = leaves(state.ws[i]).length; b.className = `${full ? 'full' : ''}${i === wm.cur ? ' on' : ''}`; b.setAttribute('aria-selected', String(i === wm.cur)); b.setAttribute('aria-label', `Workspace ${i + 1}, ${full} tiles`); b.textContent = { num: i + 1, dot: '', roman: ROM[i], kanji: KAN[i], custom: own[i] || i + 1 }[S.wsStyle]; });
}
onWm(status);
function tick() {
  if (!refs.clock) return; const d = new Date(), H = d.getHours(), dd = pad(d.getDate()), mm = pad(d.getMonth() + 1), wd = d.toLocaleDateString(undefined, { weekday: 'long' });
  const T = `${pad(S.bar24 ? H : H % 12 || 12)}:${pad(d.getMinutes())}${S.barSec ? ':' + pad(d.getSeconds()) : ''}${S.bar24 ? '' : H < 12 ? ' AM' : ' PM'}`, D = { dmy: `${wd}, ${dd}/${mm}`, mdy: `${wd}, ${mm}/${dd}`, iso: `${d.getFullYear()}-${mm}-${dd}`, long: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), none: '' }[S.barDate];
  if (refs.clock.children[0].textContent !== T) refs.clock.children[0].textContent = T; if (refs.clock.children[1].textContent !== D) refs.clock.children[1].textContent = D;
}
setInterval(tick, 1000);
