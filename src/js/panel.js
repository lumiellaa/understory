// Settings panel. Rows are built from the schema, so every setting gets the same controls.
import { S, state, set, applyLook, currentLook, undo, canUndo, resetAll, replaceAll, files, ext, save, touched } from './store.js';
import { SECTIONS, DEFAULTS, ITEMS, PRESETS, LOOK } from './schema.js';
import { h, btn, icon, isHex, clamp, uid, mix, rgba, safeUrl } from './util.js';
import { wm, leaf, setOpt, onWm } from './wm.js';
import { WIDGETS, TILE_STYLE, KNOWN, defaultsOf } from './widgets.js';
import { MODS, parseMods } from './bar.js';

const root = () => document.getElementById('panel');
let tab = 'presets', open = false, live = [], tileId = null, body, head, search, rail, toastT;
export const isOpen = () => open;
export function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); }

// --- controls --------------------------------------------------------------
// src: { get, set, def, ctx } abstracts over global settings and one tile's options.
function row(it, src) {
  if (it.t === 'group') return h('h3', {}, it.label);
  if (it.t === 'note') return h('p', { class: 'note' }, it.label);
  if (it.t === 'modules') return modules(src);
  if (it.t === 'sites') return siteList(it, src);
  if (it.t === 'action') return h('div', { class: 'row t-action' }, h('label', {}, it.label, h('small', {}, it.hint)), h('span'), h('button', { type: 'button', class: 'tb', onclick: it.run }, it.text));
  const id = 'c' + uid(), val = () => src.get(it.k), inherit = () => it.from ? S[it.from] : it.base, reset = btn('reset', `Reset ${it.label.toLowerCase()}`, () => { src.reset(it.k); paint(); }, 'ib rst');
  let ctl, upd; const wide = it.area || it.t === 'range' || it.t === 'file';
  if (it.t === 'range') {
    const num = h('input', { class: 'num', 'aria-label': it.label + ' value', inputmode: 'decimal', onchange() { const v = parseFloat(num.value); if (Number.isFinite(v)) src.set(it.k, clamp(v, it.min, it.max)); paint(); }, onkeydown(e) { if (e.key === 'Enter') num.blur(); } });
    const rg = h('input', { type: 'range', id, min: String(it.min), max: String(it.max), step: String(it.step), oninput() { src.set(it.k, +rg.value); paint(); } });
    ctl = h('div', { class: 'rg' }, rg, h('span', { class: 'numw' }, num, h('i', {}, it.unit || ''))); upd = () => { const v = val() ?? inherit(); rg.value = v; if (document.activeElement !== num) num.value = +(+v).toFixed(2); };
  } else if (it.t === 'color') {
    const hex = h('input', { class: 'hex', 'aria-label': it.label + ' hex', spellcheck: 'false', maxlength: '7', onchange() { let v = hex.value.trim(); if (v[0] !== '#') v = '#' + v; if (/^#[0-9a-f]{3}$/i.test(v)) v = '#' + [...v.slice(1)].map(x => x + x).join(''); if (isHex(v)) src.set(it.k, v.toLowerCase()); paint(); } });
    const pick = h('input', { type: 'color', id, oninput() { src.set(it.k, pick.value); paint(); } }); ctl = h('div', { class: 'col' }, hex, pick); upd = () => { const v = val() ?? inherit(); pick.value = v; if (document.activeElement !== hex) hex.value = v; };
  } else if (it.t === 'toggle' || it.t === 'siteToggle') {
    ctl = h('button', { class: 'tog', id, type: 'button', role: 'switch', onclick() { it.t === 'siteToggle' ? siteToggle() : src.set(it.k, !val()); paint(); } }, h('i')); upd = () => ctl.setAttribute('aria-checked', String(!!val()));
  } else if (it.t === 'select') { ctl = h('select', { id, onchange() { src.set(it.k, ctl.value); paint(); } }, it.o.map(([v, l]) => h('option', { value: v }, l))); upd = () => { ctl.value = val(); };
  } else if (it.t === 'seed') {
    const num = h('input', { class: 'num seed', id, inputmode: 'numeric', onchange() { const v = parseInt(num.value, 10); if (Number.isFinite(v)) src.set(it.k, clamp(v, it.min, it.max)); paint(); } });
    ctl = h('div', { class: 'col' }, num, btn('dice', 'New seed', () => { src.set(it.k, 1 + Math.floor(Math.random() * 99998)); paint(); })); upd = () => { if (document.activeElement !== num) num.value = val(); };
  } else if (it.t === 'file') {
    const inp = h('input', { type: 'file', id, accept: it.accept, class: 'vh', async onchange() { const f = inp.files[0]; inp.value = ''; if (!f) return; try { await files.put(src.file(it.k), f); src.set(it.k, `${Date.now()}|${f.name}`); paint(); } catch (e) { console.error(e); toast('Firefox could not store that file. It may be too large.'); } } });
    const name = h('span'); ctl = h('div', { class: 'filew' }, h('label', { class: 'tb', for: id }, 'Choose file'), inp, name); upd = () => { name.textContent = (val() || '').split('|').slice(1).join('|') || 'Nothing chosen'; };
  } else { ctl = h(it.area ? 'textarea' : 'input', { id, class: it.code ? 'code' : '', placeholder: it.placeholder || '', spellcheck: 'false', oninput() { src.set(it.k, ctl.value); paint(); } }); upd = () => { if (document.activeElement !== ctl) ctl.value = val() ?? ''; }; }
  const el = h('div', { class: `row t-${it.t}${wide ? ' wide' : ''}` }, h('label', { for: id }, it.label, it.hint && h('small', {}, it.hint)), reset, ctl);
  live.push(() => { upd(); el.hidden = it.when ? !it.when(src.all()) : false; const v = val(); el.classList.toggle('mod', it.t !== 'siteToggle' && v !== src.def(it.k) && v != null); });
  return el;
}
const GLOBAL = { get: k => S[k], set, all: () => S, def: k => DEFAULTS[k], reset: k => set(k, DEFAULTS[k]), file: k => k };
const tileSrc = id => ({ get: k => { const n = leaf(id); return n ? n.opts[k] ?? defaultsOf(n.w)[k] : undefined; }, set: (k, v) => setOpt(id, k, v), all: () => { const n = leaf(id); return n ? { ...defaultsOf(n.w), ...n.opts } : {}; }, def: k => { const n = leaf(id); return n ? defaultsOf(n.w)[k] : undefined; }, reset: k => setOpt(id, k, null), file: () => 'tile:' + id });
function paint() { for (const f of live) f(); undoB.disabled = !canUndo(); }

// Editable list of sites for the quick access widget.
const shrink = f => new Promise((ok, no) => { const im = new Image(), u = URL.createObjectURL(f); im.onerror = () => { URL.revokeObjectURL(u); no(new Error('unreadable')); }; im.onload = () => { const c = document.createElement('canvas'), k = Math.min(160 / im.naturalWidth, 160 / im.naturalHeight); c.width = c.height = 160; const w = im.naturalWidth * k, t = im.naturalHeight * k; c.getContext('2d').drawImage(im, (160 - w) / 2, (160 - t) / 2, w, t); URL.revokeObjectURL(u); ok(c.toDataURL('image/png')); }; im.src = u; });
function siteList(it, src) {
  const box = h('div', { class: 'linked' }), all = () => (src.get(it.k) || []).map(x => ({ ...x })), put = (a, again = true) => { src.set(it.k, a); if (again) draw(); undoB.disabled = !canUndo(); };
  const edit = (i, o) => { const a = all(); Object.assign(a[i], o); put(a, 'icon' in o); };
  const draw = () => box.replaceChildren(...all().map((x, i, a) => { const id = 'i' + uid(); return h('div', { class: 'lr st' }, h('input', { value: x.name || '', placeholder: 'Name', 'aria-label': 'Site name', onchange() { edit(i, { name: this.value.trim() }); } }), h('input', { value: x.url, placeholder: 'Address', 'aria-label': 'Site address', onchange() { edit(i, { url: this.value.trim() }); } }),
    h('label', { class: 'ib', for: id, title: x.icon ? 'Replace the picture' : 'Use my own picture' }, icon('image')), h('input', { type: 'file', class: 'vh', id, accept: 'image/*', async onchange() { const f = this.files[0]; if (!f) return; try { edit(i, { icon: await shrink(f) }); } catch { toast('Firefox could not read that picture.'); } } }),
    x.icon ? btn('reset', "Go back to the site's icon", () => edit(i, { icon: undefined })) : btn('up', 'Move earlier', () => { if (i) { const n = all(); n.splice(i - 1, 0, n.splice(i, 1)[0]); put(n); } }), btn('close', `Remove ${x.name || x.url}`, () => put(a.filter((_, j) => j !== i)))); }));
  draw(); let seen = JSON.stringify(src.get(it.k)); live.push(() => { const now = JSON.stringify(src.get(it.k)); if (now !== seen) { seen = now; if (!box.contains(document.activeElement)) draw(); } });
  const url = h('input', { placeholder: 'Paste an address', 'aria-label': 'New site address', onkeydown(e) { if (e.key === 'Enter') plus(); } }), plus = () => { const u = safeUrl(url.value); if (!u || !url.value.trim()) return toast('That is not a web address.'); const d = new URL(u).hostname.replace(/^www\./, '').split('.'); const n = d.length > 2 ? d[d.length - 2] : d[0]; put([...all(), { name: n[0].toUpperCase() + n.slice(1), url: u }]); url.value = ''; url.focus(); };
  return h('div', {}, h('h3', {}, it.label), box, h('div', { class: 'acts' }, url, h('button', { type: 'button', class: 'tb', onclick: plus }, 'Add')));
}
function modules(src) {
  const box = h('div', { class: 'mods' }), draw = () => {
    const m = parseMods(S.barMods), put = () => { src.set('barMods', m.map(x => x.join(':')).join(' ')); draw(); };
    box.replaceChildren(...m.map(([k, p], i) => h('div', { class: 'modr' }, h('span', {}, MODS[k]), btn('up', `Move ${MODS[k]} earlier`, () => { if (i) { [m[i - 1], m[i]] = [m[i], m[i - 1]]; put(); } }), btn('down', `Move ${MODS[k]} later`, () => { if (i < m.length - 1) { [m[i + 1], m[i]] = [m[i], m[i + 1]]; put(); } }),
      h('div', { class: 'seg', role: 'radiogroup', 'aria-label': MODS[k] }, [['l', 'Left'], ['c', 'Centre'], ['r', 'Right'], ['x', 'Off']].map(([v, l]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(p === v), onclick() { m[i][1] = v; put(); } }, l))))));
  }; draw(); let seen = S.barMods; live.push(() => { if (seen !== S.barMods) { seen = S.barMods; draw(); } }); return h('div', {}, h('h3', {}, 'Modules'), box);
}

// Must start the permission request straight from the click.
export function siteToggle() {
  if (S.siteOn) return set('siteOn', false);
  if (!ext?.permissions) return toast('Available once the extension is installed.');
  ext.permissions.request({ origins: ['<all_urls>'] }).then(ok => { if (ok) { set('siteOn', true); paint(); } else toast('Websites stay as they are without that access.'); }, e => toast(String(e.message || e)));
}

// --- custom sections -------------------------------------------------------
function thumb(p) {
  const v = { ...Object.fromEntries([...LOOK].map(k => [k, DEFAULTS[k]])), ...p.s }, lum = clamp(v.wallBright / 130, 0.15, 1), g = x => mix(mix('#000000', '#ffffff', clamp(x * lum, 0, 1)), v.wallTint, v.wallTintA / 130);
  const t = h('div', { class: 'thumb', style: { background: `radial-gradient(circle at 70% 20%, ${g(0.9)}, transparent 60%), linear-gradient(150deg, ${g(0.12)}, ${g(0.62)} 45%, ${g(0.2)})` } });
  for (const [c, kid] of [['a', 'fig'], ['b', 'clk'], ['c', 'dots'], ['d', 'tre']]) t.append(h('i', { class: c, style: { background: rgba(v.tint, 0.35 + v.glassTintA / 180), border: `1px solid ${rgba(v.rimC, v.rim === 'none' ? 0 : v.rimA / 100)}`, 'border-radius': v.radius / 4 + 'px', color: v.fg } }, h('b', { class: kid })));
  return t;
}
const same = look => JSON.stringify(Object.entries(look).sort()) === JSON.stringify(Object.entries(currentLook()).sort());
function presets() {
  const grid = (list, own) => h('div', { class: 'presets' }, list.map((p, i) => { const b = h('button', { type: 'button', class: 'preset', onclick() { applyLook(p.s); paint(); } }, thumb(p), h('span', {}, p.name)); live.push(() => b.setAttribute('aria-pressed', String(same(p.s)))); return h('div', { class: 'pw' }, b, own && btn('close', `Delete ${p.name}`, () => { state.presets.splice(i, 1); save(); show(); })); }));
  const name = h('input', { placeholder: 'Name this look', 'aria-label': 'Preset name', onkeydown(e) { if (e.key === 'Enter') keep(); } }), keep = () => { const n = name.value.trim(); if (!n) return name.focus(); const at = state.presets.findIndex(x => x.name === n), p = { name: n, s: currentLook() }; at < 0 ? state.presets.push(p) : state.presets.splice(at, 1, p); save(); show(); toast(`Saved ${n}`); };
  return [grid(PRESETS), h('div', { class: 'acts' }, h('button', { type: 'button', class: 'tb', onclick() { roll(); } }, icon('dice'), 'Surprise me')), h('h3', {}, 'Yours'), state.presets.length ? grid(state.presets, true) : h('p', { class: 'note' }, 'Adjust anything, then save the look here.'), h('div', { class: 'acts' }, name, h('button', { type: 'button', class: 'tb', onclick: keep }, 'Save'))];
}
const hsl = (H, s, l) => { const f = n => { const k = (n + H / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
export function roll() {
  const R = Math.random, pick = a => a[Math.floor(R() * a.length)], H = R() * 360, mono = R() < 0.4, z = mono ? 0 : 0.12 + R() * 0.3, kind = pick(['forest', 'forest', 'ridges', 'mist']), rim = pick(['solid', 'solid', 'gradient', 'spin']);
  applyLook({ fg: hsl(H, z, 0.68), accent: hsl(H, z, 0.93), dim: hsl(H, z * 0.7, 0.5), tint: hsl(H, z, 0.08 + R() * 0.1), rimC: hsl(H, z, 0.66), rimF: hsl(H, z, 0.9), rimC2: hsl(H + 40, z, 0.3), glassTintA: 35 + Math.round(R() * 35), glassBlur: 12 + Math.round(R() * 36), glassBright: 60 + Math.round(R() * 30), radius: pick([0, 4, 10, 16, 24]), gap: pick([4, 8, 12, 18]), margin: pick([6, 12, 20]), rim, rimW: pick([1, 1.5, 2]), rimA: 35 + Math.round(R() * 45), wallKind: kind, wallSeed: 1 + Math.floor(R() * 9999), wallTint: hsl(H, 0.4, 0.45), wallTintA: mono ? 0 : 50 + Math.round(R() * 35), wallBright: 60 + Math.round(R() * 35), wallFog: 30 + Math.round(R() * 50), air: pick(['none', 'none', 'dust', 'rain', 'snow', 'leaves', 'fireflies']) }); if (open) paint();
}
function tileSec() {
  const n = leaf(tileId); if (!n) return [h('p', { class: 'note' }, 'Click a tile on the desktop to adjust it.')]; const src = tileSrc(tileId);
  return [h('div', { class: 'tilehd' }, h('div', {}, h('b', {}, WIDGETS[n.w].label), h('small', {}, WIDGETS[n.w].desc)), h('button', { type: 'button', class: 'tb', onclick: () => wm.pick('replace', n.id) }, 'Change widget')), ...WIDGETS[n.w].schema.map(it => row(it, src)), ...TILE_STYLE.map(it => row(it, src))];
}
function dataSec() {
  const list = h('div', { class: 'linked' }), put = () => { save(); touched(); };
  const draw = () => list.replaceChildren(...state.links.map((l, i) => h('div', { class: 'lr' }, h('input', { value: l.name, 'aria-label': 'Link name', onchange() { l.name = this.value; put(); } }), h('input', { value: l.url, 'aria-label': 'Link address', onchange() { l.url = this.value; put(); } }), btn('up', 'Move up', () => { if (i) { state.links.splice(i - 1, 0, state.links.splice(i, 1)[0]); put(); draw(); } }), btn('close', `Remove ${l.name}`, () => { state.links.splice(i, 1); put(); draw(); })))); draw();
  const imp = h('input', { type: 'file', class: 'vh', id: 'imp', accept: '.json,application/json', async onchange() { const f = imp.files[0]; imp.value = ''; if (!f) return; try { const p = JSON.parse(await f.text()); if (!p.s && !p.ws) throw 0; replaceAll(p, KNOWN); show(); toast('Settings imported'); } catch { toast('That file is not an Understory export.'); } } });
  let sure = 0; const rs = h('button', { type: 'button', class: 'tb', onclick() { if (Date.now() - sure > 3500) { sure = Date.now(); rs.textContent = 'Press again to reset'; setTimeout(() => { rs.textContent = 'Reset everything'; }, 3500); } else { sure = 0; rs.textContent = 'Reset everything'; resetAll(); paint(); toast('Back to the original look. Undo brings yours back.'); } } }, 'Reset everything');
  return [h('h3', {}, 'Links'), list, h('div', { class: 'acts' }, h('button', { type: 'button', class: 'tb', onclick() { state.links.push({ name: 'new link', url: 'https://' }); save(); draw(); list.lastChild.querySelector('input').select(); } }, 'Add link')),
    h('h3', {}, 'Backup'), h('div', { class: 'acts' }, h('button', { type: 'button', class: 'tb', onclick() { const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ v: 1, s: state.s, ws: state.ws, data: state.data, presets: state.presets, links: state.links }, null, 2)], { type: 'application/json' })), download: 'understory.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); } }, 'Export'), h('label', { class: 'tb', for: 'imp' }, 'Import'), imp, rs), h('p', { class: 'note' }, 'Exports hold settings, tiles, notes and links. Pictures, videos and fonts you added stay on this computer.'),
    h('h3', {}, 'Custom CSS'), row({ ...ITEMS.css, label: 'Applied to the new tab page' }, GLOBAL)];
}

// --- shell -----------------------------------------------------------------
const undoB = btn('undo', 'Undo (Ctrl+Z)', () => { undo(); paint(); });
export function initPanel() {
  search = h('input', { type: 'search', placeholder: 'Find a setting', 'aria-label': 'Find a setting', oninput: () => show(), onkeydown(e) { if (e.key === 'Escape' && search.value) { e.stopPropagation(); search.value = ''; show(); } } }); head = h('h2'); body = h('div', { class: 'pbody' });
  rail = h('nav', { class: 'rail', 'aria-label': 'Settings sections' }, SECTIONS.map(s => { const b = btn(s.icon, s.label, () => { search.value = ''; tab = s.id; show(true); }); b.dataset.tab = s.id; return b; }));
  root().replaceChildren(rail, h('div', { class: 'pmain' }, h('header', {}, head, undoB, btn('swap', 'Move the panel to the other side', () => { const l = root().classList.toggle('left'); localStorage.setItem('side', l ? 'left' : ''); }), btn('close', 'Close settings (Esc)', () => toggle(false))), search, body));
  if (localStorage.getItem('side')) root().classList.add('left');
  root().inert = true;
  onWm(() => { if (open && tab === 'tile' && !search.value && (wm.focus !== tileId || leaf(tileId)?.w !== tileW)) { tileId = wm.focus; show(); } });
}
let tileW = null;
export function show(fresh) {
  if (!open) return; const top = body.scrollTop; live = []; const q = search.value.trim().toLowerCase(), sec = SECTIONS.find(s => s.id === tab); tileId = wm.focus; tileW = leaf(tileId)?.w;
  rail.querySelectorAll('button').forEach(b => b.setAttribute('aria-current', String(!q && b.dataset.tab === tab)));
  if (q) { head.textContent = 'Results'; const hit = SECTIONS.flatMap(s => { const m = s.items.filter(i => i.k && i.t !== 'modules' && (i.label + ' ' + s.label + ' ' + i.k).toLowerCase().includes(q)); return m.length ? [h('h3', {}, s.label), ...m.map(i => row(i, GLOBAL))] : []; }); body.replaceChildren(...(hit.length ? hit : [h('p', { class: 'note' }, `Nothing matches "${search.value.trim()}".`)])); }
  else { head.textContent = sec.label; body.replaceChildren(...(sec.custom === 'presets' ? presets() : sec.custom === 'tile' ? tileSec() : sec.custom === 'data' ? dataSec() : sec.items.map(i => row(i, GLOBAL)))); }
  if (sec.id === 'motion' && !q) body.prepend(h('div', { class: 'demo', 'aria-hidden': 'true' }, h('i')));
  paint(); body.scrollTop = fresh ? 0 : top; if (fresh) { body.classList.remove('in'); void body.offsetWidth; body.classList.add('in'); }
}
export function toggle(on = !open, to) { if (to) tab = to; open = on; root().classList.toggle('on', on); root().inert = !on; document.body.classList.toggle('editing', on); if (on) show(true); else if (root().contains(document.activeElement)) document.activeElement.blur(); }
export const refresh = kind => { if (!open) return; if (kind === 'all' && !root().contains(document.activeElement)) show(); else paint(); };
