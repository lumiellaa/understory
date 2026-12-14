import { S, load, onChange, undo, files, FONTS, save } from './store.js';
import { SECTION_OF } from './schema.js';
import { rgba, luma, mix } from './util.js';
import { KNOWN } from './widgets.js';
import { wm, sync, go, step, zoom, rotate, close, send, loop, redrawAll, ease, dur, onData } from './wm.js';
import { bake, video } from './wallpaper.js';
import { renderBar } from './bar.js';
import { initPanel, toggle, isOpen, refresh, roll } from './panel.js';
import { initLauncher, launch, launching, hide } from './launcher.js';
import { air } from './air.js';

const root = document.documentElement, $ = id => document.getElementById(id);
let fontKey = '', face = null;
async function loadFont() {
  if (S.font !== 'file' || !S.fontFile || S.fontFile === fontKey) return; fontKey = S.fontFile; const f = await files.get('fontFile'); if (!f) return;
  try { const n = new FontFace('UnderstoryFile', await f.arrayBuffer()); await n.load(); if (face) document.fonts.delete(face); document.fonts.add(face = n); redrawAll(); } catch (e) { console.error('That font file could not be read', e); }
}
function vars() {
  const custom = S.fontName.replace(/["\;{}]/g, ''), font = S.font === 'custom' && custom ? `"${custom}",Menlo,monospace` : S.font === 'file' ? `UnderstoryFile,Menlo,monospace` : FONTS[S.font] || FONTS.jet;
  const v = { '--fg': S.fg, '--accent': S.accent, '--dim': S.dim, '--tint': S.tint, '--rim': S.rimC, '--rimf': S.rimF, '--rim2': S.rimC2, '--rim-a': S.rimA + '%', '--bw': (S.rim === 'none' ? 0 : S.rimW) + 'px', '--spin': S.rimSpin + 's', '--tint-a': S.glassTintA + '%', '--sheen': S.glassSheen / 100, '--r': S.radius + 'px', '--gap': S.gap + 'px', '--m': S.margin + 'px',
    '--live': `blur(${S.glassBlur}px) brightness(${S.glassBright}%) saturate(${S.glassSat}%)`, '--sh': `0 ${S.shadowSize * 0.35}px ${S.shadowSize}px rgba(0,0,0,${S.shadow / 100})`, '--glow': S.glow ? `0 0 ${S.glow}px ${rgba(S.rimF, 0.5)}` : '0 0 0 transparent', '--fade': 1 - S.inactive / 100, '--lift': -S.lift + 'px', '--vig': S.vignette / 100, '--grain': S.grain / 100, '--air': S.airFront ? 5 : 1,
    '--font': font, '--fs': S.fontSize + 'px', '--fw': S.fontWeight, '--track': S.track + 'px', '--lead': S.leading, '--tg': S.textGlow ? `0 0 ${S.textGlow}px currentColor` : 'none', '--dur': dur() + 'ms', '--ease': ease(), '--vw': innerWidth + 'px', '--vh': innerHeight + 'px', '--bar-h': S.barH + 'px', '--bar-f': S.barFont + 'px', '--bar-p': S.barPad + 'px', '--bar-g': S.barGap + 'px', '--ink': luma(S.accent) > 0.5 ? mix(S.tint, '#000000', 0.5) : mix(S.tint, '#ffffff', 0.5) };
  for (const k in v) root.style.setProperty(k, v[k]);
  root.dataset.rim = S.rim; root.classList.toggle('live', S.glassLive || S.wallKind === 'video'); root.style.colorScheme = luma(S.tint) < 0.5 ? 'dark' : 'light'; $('css').textContent = S.css; loadFont();
}
let baking = 0; const rebake = () => { if (!baking) baking = requestAnimationFrame(async () => { try { await bake(); } catch (e) { console.error(e); } baking = 0; if (again) { again = false; rebake(); } }); else again = true; }; let again = false;
const WALLY = new Set(['glassBlur', 'glassBright', 'glassSat', 'tint', 'fg', 'accent', 'rimC', 'rimF', 'anim']);

const acts = { launcher: () => launching() ? hide() : launch(), add: () => launch('add'), zoom: () => zoom(), undo: () => undo(), roll, panel: () => toggle() };
function apply(kind, keys) {
  vars(); const secs = kind === 'all' ? null : new Set(keys.map(k => SECTION_OF[k]));
  if (!secs || keys.some(k => ['gap', 'margin', 'wsN'].includes(k)) || secs.has('bar')) sync({ still: kind !== 'all' }); if (!secs || secs.has('bar')) renderBar(acts);
  if (!secs || secs.has('wall') || secs.has('fx') || keys.some(k => WALLY.has(k))) rebake(); redrawAll(); refresh(kind);
}
function grain() { const c = document.createElement('canvas'); c.width = c.height = 180; const g = c.getContext('2d'), i = g.createImageData(180, 180); for (let p = 0; p < i.data.length; p += 4) { i.data[p] = i.data[p + 1] = i.data[p + 2] = Math.random() * 255; i.data[p + 3] = 255; } g.putImageData(i, 0, 0); c.toBlob(b => { $('grain').style.backgroundImage = `url("${URL.createObjectURL(b)}")`; }); }

addEventListener('keydown', e => {
  const typing = e.target.closest?.('input,textarea,select,[contenteditable]'), mod = e.ctrlKey || e.metaKey;
  if (e.key === 'Escape') { if (launching()) hide(); else if (typing) e.target.blur(); else if (wm.zoom) zoom(wm.zoom); else if (isOpen()) toggle(false); return; }
  if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); return acts.launcher(); }
  if (typing || launching()) return; if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); return undo(); } if (mod || e.altKey) return;
  const d = /^Digit(\d)$/.exec(e.code); if (d) { const i = (+d[1] || 10) - 1; e.preventDefault(); return e.shiftKey ? wm.focus && send(wm.focus, i) : go(i); }
  const ar = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd' }[e.key]; if (ar && !e.target.closest('#panel')) { e.preventDefault(); return step(ar, e.shiftKey); }
  if (e.target.closest('button,a') && (e.key === ' ' || e.key === 'Enter')) return;
  const k = { ' ': acts.launcher, n: acts.add, ',': acts.panel, f: acts.zoom, x: () => close(), r: () => rotate(), '/': () => { const t = document.querySelector('.ws:not([hidden]) .term-in'); t ? t.focus() : launch(); }, '?': () => launch() }[e.key.toLowerCase()]; if (k) { e.preventDefault(); k(); }
});
let rz = 0; addEventListener('resize', () => { vars(); sync({ still: true }); clearTimeout(rz); rz = setTimeout(rebake, 120); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) rebake(); }); document.addEventListener('panel', () => toggle(true)); matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => apply('all'));

wm.panelOpen = isOpen; wm.pick = (m, id) => launch(m, id); wm.openTile = () => toggle(true, 'tile'); onData(save);
await load(KNOWN); $('wall').after(video); initPanel(); initLauncher(); vars(); grain(); renderBar(acts);
try { await bake(); } catch (e) { console.error(e); }
sync({ boot: true }); root.classList.add('ready'); requestAnimationFrame(loop); requestAnimationFrame(air); onChange(apply);
if (location.hash === '#settings') toggle(true);
