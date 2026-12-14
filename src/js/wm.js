// Tiling window manager: a binary split tree per workspace, like Hyprland's dwindle layout.
import { S, state, commit } from './store.js';
import { h, btn, uid, clamp } from './util.js';
import { WIDGETS, defaultsOf } from './widgets.js';

const desk = () => document.getElementById('desk');
const tiles = new Map();          // leaf id -> tile record
const spaces = [];                // workspace index -> container element
const subs = new Set();
export const wm = { cur: clamp(+localStorage.getItem('ws') || 0, 0, 9), focus: null, zoom: null, busy: false, panelOpen: () => false, openTile: () => {}, pick: () => {} };
export const onWm = fn => subs.add(fn);
const emit = () => { for (const f of subs) f(); };

export const reduced = () => S.reduce && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const moving = () => S.anim && !reduced();
export const dur = () => moving() ? S.animMs : 0;
const EASE = { smooth: 'cubic-bezier(.22,1,.36,1)', snappy: 'cubic-bezier(.1,.95,.1,1)', soft: 'cubic-bezier(.45,0,.2,1)', over: 'cubic-bezier(.34,1.45,.5,1)', linear: 'linear',
  spring: 'linear(0,.009,.035 2.1%,.141,.281 6.7%,.723 12.900%,.938 16.700%,1.017,1.077,1.121,1.149 24.300%,1.159,1.163,1.161,1.154 29.900%,1.129 32.800%,1.051 39.600%,1.017 43.100%,.991,.977 51%,.974 53.800%,.975 57.100%,.997 69.800%,1.003 76.900%,1.004 83.800%,1)' };
export const ease = () => S.ease === 'custom' ? `cubic-bezier(${S.bx1},${S.by1},${S.bx2},${S.by2})` : EASE[S.ease];

// --- tree ------------------------------------------------------------------
export const leaves = (n, out = []) => { if (n) n.w ? out.push(n) : (leaves(n.a, out), leaves(n.b, out)); return out; };
const tree = () => state.ws[wm.cur] ?? null;
function locate(id) {
  for (let i = 0; i < state.ws.length; i++) {
    const go = (n, par, side) => !n ? null : n.w ? (n.id === id ? { ws: i, n, par, side } : null) : go(n.a, n, 'a') || go(n.b, n, 'b');
    const r = go(state.ws[i], null, null); if (r) return r;
  }
  return null;
}
function put(at, node) { if (at.par) at.par[at.side] = node; else state.ws[at.ws] = node; }
function cut(id) {
  const at = locate(id); if (!at) return null;
  if (!at.par) state.ws[at.ws] = null;
  else { const sib = at.par[at.side === 'a' ? 'b' : 'a']; for (const k in at.par) delete at.par[k]; Object.assign(at.par, sib); }
  return at.n;
}
function graft(targetId, node, zone) {
  const at = locate(targetId), first = zone === 'l' || zone === 't';
  put(at, { dir: zone === 'l' || zone === 'r' ? 'h' : 'v', r: 0.5, a: first ? node : at.n, b: first ? at.n : node });
}
export const leaf = id => locate(id)?.n;

// --- geometry --------------------------------------------------------------
export function area() {
  const m = S.margin, b = S.barOn && !S.barHide ? S.barH : 0, gapTop = b ? Math.min(m, 8) : m;
  const top = S.barPos === 'top' ? b + gapTop : m, bottom = S.barPos === 'bottom' ? b + gapTop : m;
  return { x: m, y: top, w: innerWidth - m * 2, h: innerHeight - top - bottom };
}
function measure(n, r, rects, splits) {
  if (!n) return;
  if (n.w) { rects.set(n.id, r); return; }
  const g = S.gap;
  if (n.dir === 'h') { const w = Math.max(0, r.w - g), a = Math.round(w * n.r); measure(n.a, { ...r, w: a }, rects, splits); measure(n.b, { ...r, x: r.x + a + g, w: w - a }, rects, splits); splits.push({ n, r, x: r.x + a, y: r.y, w: g, h: r.h }); }
  else { const t = Math.max(0, r.h - g), a = Math.round(t * n.r); measure(n.a, { ...r, h: a }, rects, splits); measure(n.b, { ...r, y: r.y + a + g, h: t - a }, rects, splits); splits.push({ n, r, x: r.x, y: r.y + a, w: r.w, h: g }); }
}
let rects = new Map();

// --- rendering -------------------------------------------------------------
function space(i) {
  while (spaces.length <= i) { const el = h('div', { class: 'ws' }); el.hidden = true; desk().append(el); spaces.push(el); }
  return spaces[i];
}
function makeTile(n) {
  const body = h('div', { class: 'body' }), el = h('section', { class: 'tile', 'data-id': n.id, 'aria-label': WIDGETS[n.w].label },
    h('div', { class: 'glass' }), body, h('div', { class: 'rim' }),
    h('div', { class: 'tools' },
      btn('grip', 'Drag to move', null, 'ib grab'), btn('swap', 'Change widget', () => wm.pick('replace', n.id)), btn('split', 'Split and add a widget', () => wm.pick('add', n.id)),
      btn('full', 'Fill the screen', () => zoom(n.id)), btn('gear', 'Tile settings', () => { focus(n.id); wm.openTile(n.id); }), btn('close', 'Close tile', () => close(n.id))));
  const t = { id: n.id, el, body, w: null, inst: null, last: 0, dirty: true, key: '' };
  t.ro = new ResizeObserver(() => { t.W = body.clientWidth; t.H = body.clientHeight; t.dirty = true; t.inst?.resize?.(t.W, t.H); }); t.ro.observe(body);
  el.addEventListener('pointerenter', () => !wm.panelOpen() && !wm.busy && focus(n.id));
  el.addEventListener('pointerdown', e => { focus(n.id); if (e.button === 0 && (e.altKey || e.target.closest('.grab'))) drag(e, n.id); }, true);
  tiles.set(n.id, t); return t;
}
function mount(t, n) {
  const key = JSON.stringify(n.opts);
  if (t.w === n.w) { if (t.key !== key) { t.key = key; skin(t, n); t.inst.update?.(); t.dirty = true; } return; }
  t.inst?.destroy?.(); t.body.replaceChildren(); t.body.className = 'body w-' + n.w; t.w = n.w; t.key = key; skin(t, n);
  t.W = t.body.clientWidth; t.H = t.body.clientHeight;
  const ctx = {
    el: t.body, id: n.id, size: () => [t.W, t.H],
    get o() { const l = leaf(n.id); return { ...defaultsOf(n.w), ...(l?.opts || {}) }; },
    set: (k, v) => setOpt(n.id, k, v),
    get data() { return state.data[n.id]; }, set data(v) { state.data[n.id] = v; dataDirty(); },
    get fg() { return leaf(n.id)?.opts._fg || S.fg; }, get accent() { return leaf(n.id)?.opts._accent || S.accent; }, get dim() { return S.dim; }, get tint() { return leaf(n.id)?.opts._tint || S.tint; },
    redraw() { t.dirty = true; },
  };
  t.inst = WIDGETS[n.w].mount(ctx) || {}; t.dirty = true;
  t.el.setAttribute('aria-label', WIDGETS[n.w].label);
}
let dataDirty = () => {};
export const onData = fn => { dataDirty = fn; };
function skin(t, n) {
  const o = n.opts, st = t.el.style, v = (p, x) => x == null ? st.removeProperty(p) : st.setProperty(p, x);
  v('--fg', o._fg); v('--accent', o._accent); v('--tint', o._tint); v('--rim', o._rim); v('--rimf', o._rim);
  v('--tint-a', o._tintA == null ? null : o._tintA + '%'); v('--pad', o._pad == null ? null : o._pad + 'px'); v('--r', o._radius == null ? null : o._radius + 'px');
  t.body.style.opacity = o._alpha == null ? '' : o._alpha / 100;
  t.el.classList.toggle('bare', !!o._bare);
}
export function setOpt(id, k, v) {
  const n = leaf(id); if (!n) return;
  if (v === undefined || v === null || v === defaultsOf(n.w)[k]) delete n.opts[k]; else n.opts[k] = v;
  commit('opt:' + id + k); const t = tiles.get(id); if (t) mount(t, n); emit();
}

function place(t, r) {
  const s = t.el.style, zoomed = wm.zoom === t.id; if (zoomed) r = area();
  s.left = r.x + 'px'; s.top = r.y + 'px'; s.width = r.w + 'px'; s.height = r.h + 'px';
  s.setProperty('--gx', -r.x + 'px'); s.setProperty('--gy', -r.y + 'px');
  t.el.classList.toggle('zoomed', zoomed); t.el.classList.toggle('tiny', r.w < 190);
}
const OPEN = { pop: { transform: ['scale(.86)', 'none'], opacity: [0, 1] }, fade: { opacity: [0, 1] }, rise: { transform: ['translateY(46px)', 'none'], opacity: [0, 1] }, unfold: { clipPath: ['inset(0 50% round 14px)', 'inset(0 0% round 14px)'], opacity: [0, 1] } };

// Bring the DOM in line with the tree. Every change (drag, undo, other tabs) ends here.
export function sync({ still = false, boot = false } = {}) {
  wm.cur = clamp(wm.cur, 0, S.wsN - 1);
  while (state.ws.length < S.wsN) state.ws.push(null);
  const box = space(wm.cur), t0 = tree(), list = leaves(t0);
  spaces.forEach((s, i) => { if (i !== wm.cur && !s.leaving) s.hidden = true; }); box.hidden = false;
  if (wm.zoom && !list.some(n => n.id === wm.zoom)) wm.zoom = null;
  desk().classList.toggle('has-zoom', !!wm.zoom);
  rects = new Map(); const splits = []; measure(t0, area(), rects, splits);
  desk().classList.toggle('still', still || boot || !moving());
  list.forEach((n, i) => {
    let t = tiles.get(n.id); const fresh = !t;
    if (fresh) t = makeTile(n);
    const r = rects.get(n.id);
    if (fresh) { t.el.classList.add('noanim'); place(t, r); box.append(t.el); mount(t, n); void t.el.offsetWidth; t.el.classList.remove('noanim'); if (moving()) t.el.animate(OPEN[S.openFx], { duration: dur(), easing: ease(), delay: boot ? i * S.stagger : 0, fill: 'backwards' }); }
    else { if (t.el.parentNode !== box) box.append(t.el); mount(t, n); place(t, r); }
  });
  const alive = new Set(state.ws.flatMap(n => leaves(n).map(l => l.id)));
  for (const [id, t] of tiles) if (!alive.has(id)) {
    tiles.delete(id); t.ro.disconnect(); t.inst?.destroy?.();
    if (moving() && t.el.parentNode === box) { t.el.style.pointerEvents = 'none'; t.el.animate({ transform: ['none', 'scale(.88)'], opacity: [1, 0] }, { duration: dur() * 0.5, easing: 'ease-out', fill: 'forwards' }).finished.finally(() => t.el.remove()); } else t.el.remove();
  }
  handles(box, splits);
  box.querySelector('.empty')?.remove();
  if (!list.length) box.append(h('button', { class: 'empty', type: 'button', onclick: () => wm.pick('add') }, 'Empty workspace', h('small', {}, 'Click or press N to add a tile')));
  if (!list.some(n => n.id === wm.focus)) wm.focus = list[0]?.id ?? null;
  mark(); emit();
}
function handles(box, splits) {
  box.querySelectorAll('.split').forEach(e => e.remove());
  if (wm.zoom) return;
  for (const sp of splits) {
    const hz = sp.n.dir === 'h', fat = Math.max(10, S.gap), e = h('div', { class: 'split ' + sp.n.dir, title: 'Drag to resize, double-click to even out' });
    Object.assign(e.style, { left: (hz ? sp.x + sp.w / 2 - fat / 2 : sp.x) + 'px', top: (hz ? sp.y : sp.y + sp.h / 2 - fat / 2) + 'px', width: (hz ? fat : sp.w) + 'px', height: (hz ? sp.h : fat) + 'px' });
    e.addEventListener('dblclick', () => { sp.n.r = 0.5; commit(); sync(); });
    e.addEventListener('pointerdown', ev => {
      ev.preventDefault(); wm.busy = true; e.classList.add('on'); document.body.classList.add(hz ? 'rs-h' : 'rs-v');
      const mv = m => {
        let r = hz ? (m.clientX - sp.r.x - S.gap / 2) / (sp.r.w - S.gap) : (m.clientY - sp.r.y - S.gap / 2) / (sp.r.h - S.gap);
        if (Math.abs(r - 0.5) < 0.012) r = 0.5;
        sp.n.r = clamp(r, 0.08, 0.92); desk().classList.add('still');
        const rs = new Map(), s2 = []; measure(tree(), area(), rs, s2); rects = rs;
        for (const [id, rr] of rs) { const t = tiles.get(id); if (t) place(t, rr); }
        const me = s2.find(q => q.n === sp.n); if (hz) e.style.left = me.x + me.w / 2 - fat / 2 + 'px'; else e.style.top = me.y + me.h / 2 - fat / 2 + 'px';
      };
      track(mv, () => { wm.busy = false; document.body.classList.remove('rs-h', 'rs-v'); commit(); sync({ still: true }); });
    });
    box.append(e);
  }
}
function track(mv, up) {
  const end = e => { removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); up(e); };
  addEventListener('pointermove', mv); addEventListener('pointerup', end); addEventListener('pointercancel', end);
}

// Drag a tile: drop on the middle of another to swap, on an edge to dock, on a bar marker to send it there.
function drag(e, id) {
  if (wm.zoom) return;
  e.preventDefault(); e.stopPropagation();
  const t = tiles.get(id), sx = e.clientX, sy = e.clientY; let ghost = null, target = null, live = false;
  const mv = m => {
    const dx = m.clientX - sx, dy = m.clientY - sy;
    if (!live) { if (Math.hypot(dx, dy) < 5) return; live = true; wm.busy = true; t.el.classList.add('drag'); ghost = h('div', { class: 'ghost' }); desk().append(ghost); document.body.classList.add('dragging'); }
    t.el.style.translate = `${dx}px ${dy}px`;
    const pill = document.elementsFromPoint(m.clientX, m.clientY).find(x => x.dataset?.ws);
    document.querySelectorAll('[data-ws].over').forEach(x => x !== pill && x.classList.remove('over'));
    target = null;
    if (pill) { pill.classList.add('over'); target = { ws: +pill.dataset.ws }; }
    else for (const [oid, r] of rects) {
      if (oid === id || m.clientX < r.x || m.clientX > r.x + r.w || m.clientY < r.y || m.clientY > r.y + r.h) continue;
      const u = (m.clientX - r.x) / r.w, v = (m.clientY - r.y) / r.h, d = { l: u, r: 1 - u, t: v, b: 1 - v }, z = Object.keys(d).sort((a, b) => d[a] - d[b])[0];
      const zone = d[z] < 0.27 ? z : 'mid'; target = { id: oid, zone };
      const q = { ...r }; if (zone === 'l' || zone === 'r') { q.w /= 2; if (zone === 'r') q.x += q.w; } if (zone === 't' || zone === 'b') { q.h /= 2; if (zone === 'b') q.y += q.h; }
      Object.assign(ghost.style, { left: q.x + 'px', top: q.y + 'px', width: q.w + 'px', height: q.h + 'px' });
    }
    ghost.classList.toggle('on', !!target?.id);
  };
  track(mv, up => {
    if (!live) return;
    wm.busy = false; ghost.remove(); document.body.classList.remove('dragging'); document.querySelectorAll('[data-ws].over').forEach(x => x.classList.remove('over'));
    const r = rects.get(id); t.el.classList.add('noanim'); t.el.style.left = r.x + up.clientX - sx + 'px'; t.el.style.top = r.y + up.clientY - sy + 'px'; t.el.style.translate = ''; void t.el.offsetWidth; t.el.classList.remove('noanim', 'drag');
    if (up.type === 'pointercancel') target = null;
    if (target?.ws != null) return send(id, target.ws);
    if (target?.zone === 'mid') swap(id, target.id); else if (target) { const n = cut(id); graft(target.id, n, target.zone); commit(); }
    sync();
  });
}

// --- actions ---------------------------------------------------------------
function mark() { for (const [id, t] of tiles) t.el.classList.toggle('focus', id === wm.focus); }
export function focus(id) { if (wm.focus === id) return; wm.focus = id; mark(); emit(); }
export function swap(a, b) { const A = locate(a), B = locate(b); if (!A || !B || a === b) return; const x = A.n, y = B.n; put(A, y); put(B, x); commit(); }
export function add(w, nextTo = wm.focus, opts = {}) {
  const n = { id: uid(), w, opts }, at = nextTo && locate(nextTo);
  if (at && at.ws === wm.cur) { const r = rects.get(nextTo); graft(nextTo, n, r && r.w < r.h ? 'b' : 'r'); }
  else { const l = leaves(tree()); if (l.length) graft(l[l.length - 1].id, n, 'r'); else state.ws[wm.cur] = n; }
  wm.focus = n.id; wm.zoom = null; commit(); sync(); return n.id;
}
export function replace(id, w) { const n = leaf(id); if (!n) return; const keep = Object.fromEntries(Object.entries(n.opts).filter(([k]) => k[0] === '_')); n.w = w; n.opts = keep; commit(); sync(); }
export function close(id = wm.focus) { if (!id) return; cut(id); commit(); sync(); }
export function zoom(id = wm.focus) { wm.zoom = wm.zoom === id ? null : id; sync(); }
export function rotate(id = wm.focus) { const at = id && locate(id); if (at?.par) { at.par.dir = at.par.dir === 'h' ? 'v' : 'h'; commit(); sync(); } }
export function send(id, ws) {
  const at = locate(id); if (!at || at.ws === ws || ws >= S.wsN) return sync();
  const n = cut(id), l = leaves(state.ws[ws]); if (l.length) graft(l[l.length - 1].id, n, 'r'); else state.ws[ws] = n;
  if (wm.zoom === id) wm.zoom = null;
  const t = tiles.get(id); if (t) { t.ro.disconnect(); t.inst?.destroy?.(); t.el.remove(); tiles.delete(id); } commit(); sync();
}
export function step(dir, move) {
  const r = rects.get(wm.focus); if (!r) return;
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2, [vx, vy] = { l: [-1, 0], r: [1, 0], u: [0, -1], d: [0, 1] }[dir]; let best = null, bd = 1e9;
  for (const [id, q] of rects) { if (id === wm.focus) continue; const dx = q.x + q.w / 2 - cx, dy = q.y + q.h / 2 - cy, f = dx * vx + dy * vy; if (f < 10) continue; const d = f + Math.abs(dx * vy + dy * vx) * 2; if (d < bd) { bd = d; best = id; } }
  if (!best) return; if (move) { swap(wm.focus, best); sync(); } else focus(best);
}
const WS = { slide: ['translateX(', '%)'], slidev: ['translateY(', '%)'] };
export function go(i) {
  i = clamp(i, 0, S.wsN - 1); if (i === wm.cur) return;
  const from = space(wm.cur), sgn = i > wm.cur ? 1 : -1; wm.cur = i; wm.zoom = null; localStorage.setItem('ws', i); const to = space(i);
  for (const s of [from, to]) s.getAnimations().forEach(a => a.cancel());
  from.leaving = moving(); to.leaving = false; sync({ still: true });
  if (!moving()) { from.hidden = true; return; }
  const o = { duration: dur(), easing: ease() }, k = WS[S.wsFx];
  const out = k ? { transform: ['none', `${k[0]}${-sgn * 100}${k[1]}`] } : S.wsFx === 'zoom' ? { transform: ['none', `scale(${sgn > 0 ? 1.12 : 0.88})`], opacity: [1, 0] } : { opacity: [1, 0] };
  const inn = k ? { transform: [`${k[0]}${sgn * 100}${k[1]}`, 'none'] } : S.wsFx === 'zoom' ? { transform: [`scale(${sgn > 0 ? 0.88 : 1.12})`, 'none'], opacity: [0, 1] } : { opacity: [0, 1] };
  to.animate(inn, o); from.animate(out, o).finished.then(() => { from.leaving = false; if (wm.cur !== spaces.indexOf(from)) from.hidden = true; }, () => { from.leaving = false; });
}

// --- one animation loop for every widget -----------------------------------
let vt = 0, prev = 0;
export function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(100, now - prev); prev = now;
  const run = S.wAnim && !reduced(); if (run) vt += dt * S.wSpeed / 100;
  for (const t of tiles.values()) {
    const f = t.inst?.frame; if (!f || t.el.parentNode !== spaces[wm.cur] || !t.W || !t.H) continue;
    const fps = t.inst.real ? t.inst.fps : Math.min(S.fps, t.inst.fps || 30);
    if (!t.dirty && !((run || t.inst.real) && now - t.last >= 1000 / fps - 3)) continue;
    const el = t.vt == null ? 0 : vt - t.vt; t.vt = vt; t.last = now; t.dirty = false;
    try { f(vt / 1000, Math.min(0.2, el / 1000)); } catch (e) { console.error(t.w, e); t.inst = {}; }
  }
}
export const redrawAll = () => { for (const t of tiles.values()) { t.dirty = true; t.inst?.theme?.(); } };
