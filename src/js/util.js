// Small DOM, colour and random helpers shared by every module.
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter(x => x != null && x !== false));
  return el;
}

const PATHS = {
  grip: 'M6 4h.01M10 4h.01M6 8h.01M10 8h.01M6 12h.01M10 12h.01',
  swap: 'M3 5h9l-2.5-2.5M13 11H4l2.5 2.5',
  split: 'M2.5 3h11v10h-11zM8 3v10',
  splitv: 'M2.5 3h11v10h-11zM2.5 8h11',
  full: 'M3 6V3h3M10 3h3v3M13 10v3h-3M6 13H3v-3',
  close: 'M4 4l8 8M12 4l-8 8',
  plus: 'M8 3v10M3 8h10',
  gear: 'M3 4.5h6M12 4.5h1M3 11.5h1M7 11.5h6M10.5 3v3M5.5 10v3',
  search: 'M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10zM10.8 10.8L14 14',
  undo: 'M6 3L3 6l3 3M3 6h6.5a3.5 3.5 0 0 1 0 7H6',
  dice: 'M3 3h10v10H3zM6 6h.01M10 10h.01M8 8h.01',
  swatch: 'M8 2a6 6 0 1 0 0 12c1.5 0 1-1.6.6-2.3-.5-1 .2-1.7 1.2-1.7H12a2 2 0 0 0 2-2c0-3.300-2.700-6-6-6zM5 7h.01M8 5h.01M11 7h.01',
  glass: 'M3 3h7v7H3zM6 10v3h7V6h-3',
  drop: 'M8 2s4 4.300 4 7.200A4 4 0 0 1 4 9.200C4 6.300 8 2 8 2z',
  image: 'M2.500 3h11v10h-11zM3 11l3.500-3.500L9 10l2-2 2.500 2.500',
  wave: 'M2 8c2-5 4-5 6 0s4 5 6 0',
  type: 'M3 4V3h10v1M8 3v10M6 13h4',
  bar: 'M2.500 3h11v10h-11zM2.500 6h11',
  tile: 'M3 3h4v10H3zM9 3h4v4H9zM9 9h4v4H9z',
  globe: 'M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12zM2 8h12M8 2c2.500 3 2.500 9 0 12M8 2c-2.500 3-2.500 9 0 12',
  window: 'M2 3h12v10H2zM2 6h12M4 4.500h.01M6 4.500h.01',
  data: 'M3 4c0-2 10-2 10 0v8c0 2-10 2-10 0zM3 4c0 2 10 2 10 0M3 8c0 2 10 2 10 0',
  leaf: 'M3 13C3 6 7 3 13 3c0 6-3 10-9 9M3 13l5-5',
  out: 'M6 3h7v7M13 3L4 12', play: 'M5 3l8 5-8 5z', pause: 'M5 3v10M11 3v10', next: 'M4 3l7 5-7 5zM13 3v10', prev: 'M12 3L5 8l7 5zM3 3v10',
  up: 'M4 10l4-4 4 4', down: 'M4 6l4 4 4-4', reset: 'M13 8a5 5 0 1 1-1.500-3.500M13 2.500V5h-2.500',
};
export function icon(name, size = 14) {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 16 16', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', PATHS[name] || PATHS.tile);
  s.append(p);
  return s;
}
export const btn = (ic, label, onclick, cls = 'ib') => h('button', { class: cls, type: 'button', title: label, 'aria-label': label, onclick }, icon(ic));

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const uid = () => Math.random().toString(36).slice(2, 9);
export const isHex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
export function rgb(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
export function mix(a, b, t) {
  const A = rgb(a), B = rgb(b);
  return '#' + A.map((x, i) => Math.round(lerp(x, B[i], t)).toString(16).padStart(2, '0')).join('');
}
export const rgba = (hex, a) => `rgba(${rgb(hex).join(',')},${a})`;
export const luma = hex => { const [r, g, b] = rgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function hash(str) { let x = 2166136261; for (let i = 0; i < str.length; i++) x = Math.imul(x ^ str.charCodeAt(i), 16777619); return (x >>> 0).toString(36); }
export function safeUrl(u) {
  u = String(u || '').trim();
  if (!/^[a-z][a-z0-9+.-]*:/i.test(u) || /^[\w.-]+:\d+/.test(u)) u = (/^(localhost|127\.|\[::1\])/.test(u) ? 'http://' : 'https://') + u;
  try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; }
}
