// Draws the wallpaper, the blurred copy the glass tiles show, and the strip behind Firefox's tabs.
import { S, ext, files } from './store.js';
import { rng, lerp, hash, mix, rgba, luma, clamp } from './util.js';

const BW = 2240, BH = 1400;
const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
const grey = v => { v = Math.round(clamp(v, 0, 255)); return `rgb(${v},${v},${v})`; };

function sky(g, R, hi, lo, blobs = 16) {
  const gr = g.createLinearGradient(0, 0, 0, BH);
  gr.addColorStop(0, grey(hi)); gr.addColorStop(1, grey(lo));
  g.fillStyle = gr; g.fillRect(0, 0, BW, BH);
  for (let i = 0; i < blobs; i++) {
    const x = R() * BW, y = R() * BH, r = 200 + R() * 620, up = R() > 0.45;
    const q = g.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, up ? 'rgba(255,255,255,.30)' : 'rgba(30,30,30,.30)'); q.addColorStop(1, 'rgba(128,128,128,0)');
    g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
function leaf(g, x, y, len, ang, fat) {
  const c = Math.cos(ang), s = Math.sin(ang), w = len * fat;
  g.moveTo(x, y);
  g.quadraticCurveTo(x + c * len * 0.45 - s * w, y + s * len * 0.45 + c * w, x + c * len, y + s * len);
  g.quadraticCurveTo(x + c * len * 0.45 + s * w, y + s * len * 0.45 - c * w, x, y);
}
function limb(g, R, x, y, ang, len, w, depth, tips) {
  const n = 7; let px = x, py = y;
  for (let i = 0; i < n; i++) {
    ang += (R() - 0.5) * 0.28;
    const nx = px + Math.cos(ang) * len / n, ny = py + Math.sin(ang) * len / n;
    g.lineWidth = Math.max(0.8, w * (1 - i / n * 0.65)); g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
    px = nx; py = ny;
    if (depth > 0 && i > 1 && R() < 0.5) limb(g, R, px, py, ang + (R() < 0.5 ? -1 : 1) * (0.4 + R() * 0.7), len * (0.35 + R() * 0.3), w * 0.45, depth - 1, tips);
    if (depth < 2) tips.push([px, py, ang]);
  }
}
function forest(g, R) {
  const fog = S.wallFog / 100, trees = S.wallTrees / 100, can = S.wallLeaves / 100;
  sky(g, R, lerp(150, 238, fog), lerp(80, 178, fog));
  const L = 5;
  for (let l = 0; l < L; l++) {
    const k = l / (L - 1), c = cv(BW, BH), q = c.getContext('2d');
    const shade = lerp(lerp(120, 196, fog), 9, Math.pow(k, 0.75));
    q.strokeStyle = q.fillStyle = grey(shade); q.lineCap = 'round';
    const n = Math.round(lerp(22, 4, k) * trees * 2 * (0.8 + R() * 0.4)), tips = [];
    for (let i = 0; i < n; i++) {
      const x = ((i + R()) / n) * BW * 1.1 - BW * 0.05, w = lerp(9, 78, k * k) * (0.55 + R() * 0.9), lean = (R() - 0.5) * lerp(0.1, 0.34, k);
      const bend = (R() - 0.5) * 160 * k;
      q.beginPath();
      const tx = x + lean * BH;
      q.moveTo(x - w * 0.8, BH); q.quadraticCurveTo(x + (tx - x) * 0.5 + bend - w * 0.5, BH * 0.5, tx - w * 0.3, -20);
      q.lineTo(tx + w * 0.3, -20); q.quadraticCurveTo(x + (tx - x) * 0.5 + bend + w * 0.5, BH * 0.5, x + w * 0.9, BH); q.fill();
      for (let b = 0; b < 3 + k * 3; b++) {
        const f = 0.35 + R() * 0.6, by = BH * (1 - f), bx = lerp(x, tx, f) + bend * 2 * f * (1 - f);
        limb(q, R, bx, by, -Math.PI / 2 + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.8), lerp(130, 480, k) * (0.6 + R() * 0.7), w * 0.26, 2, tips);
      }
    }
    q.beginPath();
    for (const [x, y, a] of tips) for (let j = 0; j < can * lerp(3, 4, k); j++) if (R() < 0.85)
      leaf(q, x + (R() - 0.5) * 34, y + (R() - 0.5) * 34, lerp(7, 24, k) * (0.6 + R() * 0.8), a + (R() - 0.5) * 2.6, 0.34);
    q.fill();
    g.filter = `blur(${lerp(5, 0.4, Math.pow(k, 0.6)).toFixed(1)}px)`; g.drawImage(c, 0, 0); g.filter = 'none';
    if (l < L - 1) {
      const m = g.createLinearGradient(0, 0, 0, BH), a = fog * 0.34;
      m.addColorStop(0, `rgba(205,205,205,${a * 0.3})`); m.addColorStop(0.65, `rgba(205,205,205,${a})`); m.addColorStop(1, `rgba(170,170,170,${a * 0.6})`);
      g.fillStyle = m; g.fillRect(0, 0, BW, BH);
    }
  }
  // Undergrowth: the floor falls into shadow, with ferns and a few leaves catching light.
  const fl = g.createLinearGradient(0, BH * 0.68, 0, BH); fl.addColorStop(0, 'rgba(8,8,8,0)'); fl.addColorStop(0.6, 'rgba(8,8,8,.62)'); fl.addColorStop(1, 'rgba(6,6,6,.96)');
  g.fillStyle = fl; g.fillRect(0, BH * 0.68, BW, BH * 0.32);
  for (let row = 0; row < 3; row++) {
    const n = Math.round((16 + can * 26) * (1 + row * 0.3)); g.fillStyle = grey([58, 30, 6][row]);
    for (let i = 0; i < n; i++) {
      const x = R() * BW, y = BH * (0.93 + row * 0.04) + R() * 30, fronds = 4 + Math.floor(R() * 4), size = (90 + R() * 120) * (0.8 + row * 0.2);
      for (let f = 0; f < fronds; f++) {
        const spread = f / (fronds - 1) - 0.5; let a = -Math.PI / 2 + spread * 2.3, px = x, py = y; g.beginPath();
        for (let j = 0; j < 11; j++) { a += spread * 0.17; px += Math.cos(a) * size / 11; py += Math.sin(a) * size / 11; const l = size * 0.17 * (1 - j / 12); leaf(g, px, py, l, a + 1.15, 0.3); leaf(g, px, py, l, a - 1.15, 0.3); }
        g.fill();
      }
    }
  }
  g.beginPath(); for (let i = 0; i < 260 * can; i++) leaf(g, R() * BW, BH - Math.pow(R(), 2) * BH * 0.11, 6 + R() * 14, R() * 7, 0.3); g.fillStyle = 'rgba(200,200,200,.3)'; g.fill();
  // Canopy: hanging black branches along the top edge.
  g.strokeStyle = g.fillStyle = '#060606'; g.lineCap = 'round';
  const tips = [], nb = Math.round(can * 46);
  for (let i = 0; i < nb; i++) limb(g, R, R() * BW, -30, Math.PI / 2 + (R() - 0.5) * 2.1, 90 + R() * 230 * (0.5 + can), 2 + R() * 5, 1, tips);
  g.beginPath();
  for (const [x, y, a] of tips) for (let j = 0; j < 3; j++) leaf(g, x + (R() - 0.5) * 22, y + (R() - 0.5) * 22, 13 + R() * 26, a + (R() - 0.5) * 2.2, 0.36);
  g.fill();
}
function ridges(g, R) {
  const fog = S.wallFog / 100;
  sky(g, R, lerp(120, 225, fog), lerp(150, 240, fog), 10);
  const x = BW * (0.2 + R() * 0.6); g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(x, BH * (0.16 + R() * 0.14), 54, 0, 7); g.fill();
  const L = 7;
  for (let l = 0; l < L; l++) {
    const k = l / (L - 1), base = BH * lerp(0.36, 0.9, k), amp = lerp(150, 190, k);
    const ph = [R() * 9, R() * 9, R() * 9, R() * 9, R() * 9], top = [];
    for (let px = 0; px <= BW; px += 6) {
      const u = px / BW; let y = 0, a = 1, f = 2 + k;
      for (const p of ph) { y += a * (1 - Math.abs(Math.sin(u * f * 2 + p)) * 1.6); a *= 0.48; f *= 2.1; }
      top.push([px, base - y * amp * 0.6]);
    }
    g.beginPath(); g.moveTo(0, BH); for (const p of top) g.lineTo(...p); g.lineTo(BW, BH); g.closePath();
    const sh = lerp(lerp(110, 190, fog), 12, Math.pow(k, 0.8)), q = g.createLinearGradient(0, base - amp, 0, base + 380);
    q.addColorStop(0, grey(sh)); q.addColorStop(1, grey(lerp(sh, 215, fog * 0.6 * (1 - k)))); g.fillStyle = q; g.fill();
    if (k > 0.6) { g.beginPath(); g.fillStyle = grey(sh);
      for (const [px, y] of top) if (R() < 0.75) { const t = 14 + R() * 46 * k, w = t * 0.24; g.moveTo(px - w, y + 8); g.lineTo(px, y - t); g.lineTo(px + w, y + 8); } g.fill(); }
  }
}
function mist(g, R) { sky(g, R, lerp(70, 190, S.wallFog / 100), 60, 46); }

// --- source ----------------------------------------------------------------
let base = null, baseKey = '';
export const video = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, id: 'wallvideo' });
let videoKey = '';
async function source() {
  const kind = S.wallKind;
  const key = { forest: `forest4|${S.wallSeed}|${S.wallTrees}|${S.wallLeaves}|${S.wallFog}`, ridges: `ridges3|${S.wallSeed}|${S.wallFog}`, mist: `mist3|${S.wallSeed}|${S.wallFog}`, image: 'image|' + S.wallImage }[kind] || `${kind}|${S.wallA}|${S.wallB}|${S.wallAngle}`;
  if (key === baseKey && base) return base;
  let out = null;
  if (kind === 'image') {
    const f = S.wallImage && await files.get('wallImage');
    if (f) try { out = await createImageBitmap(f); } catch { /* unreadable image: fall through to the plain backdrop */ }
  } else if (kind in { forest: 1, ridges: 1, mist: 1 }) {
    const id = 'wall:' + kind, hit = await files.get(id);
    if (hit?.key === key) out = await createImageBitmap(hit.blob).catch(() => null);
    if (!out) {
      out = cv(BW, BH); ({ forest, ridges, mist })[kind](out.getContext('2d'), rng(S.wallSeed));
      out.toBlob(b => b && files.put(id, { key, blob: b }).catch(() => {}), 'image/jpeg', 0.93);
    }
  }
  if (!out) {
    out = cv(1120, 700); const g = out.getContext('2d');
    if (kind === 'solid') g.fillStyle = S.wallA;
    else { const a = (S.wallAngle - 90) * Math.PI / 180, x = Math.cos(a) * 560, y = Math.sin(a) * 350, q = g.createLinearGradient(560 - x, 350 - y, 560 + x, 350 + y); q.addColorStop(0, S.wallA); q.addColorStop(1, S.wallB); g.fillStyle = q; }
    g.fillRect(0, 0, 1120, 700);
  }
  base = out; baseKey = key; return out;
}

// --- compose ---------------------------------------------------------------
// The wallpaper is laid out over the whole browser window, so the page shows the
// part below the toolbar and the theme strip shows the part behind it.
function frame() {
  const w = innerWidth, h = innerHeight;
  if (!S.ffOn || !S.ffImg) return { W: w, H: h, x: 0, y: 0, w, h };
  const x = clamp((window.mozInnerScreenX || 0) - window.screenX, 0, 420), y = clamp((window.mozInnerScreenY || 0) - window.screenY, 0, 320);
  return { W: Math.max(w + x, outerWidth || 0), H: h + y, x, y, w, h };
}
const tuned = () => `brightness(${S.wallBright}%) contrast(${S.wallContrast}%) saturate(${S.wallSat}%)`;
function paint(g, src, f, ox, oy, w, h, k, blur) {
  const sw = src.width, sh = src.height, z = Math.max(f.W / sw, f.H / sh) * S.wallZoom / 100, dw = sw * z, dh = sh * z;
  const dx = (f.W - dw) * S.wallX / 100 - ox, dy = (f.H - dh) * S.wallY / 100 - oy;
  g.save(); g.scale(k, k);
  g.filter = tuned() + (blur ? ` blur(${blur * k}px)` : '');
  if (S.wallFlip) { g.translate(w, 0); g.scale(-1, 1); }
  g.drawImage(src, dx, dy, dw, dh);
  g.restore();
  if (S.wallTintA) { g.globalCompositeOperation = 'color'; g.globalAlpha = S.wallTintA / 100; g.fillStyle = S.wallTint; g.fillRect(0, 0, w * k, h * k); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
}

const main = () => document.getElementById('wall');
let glassUrl = '', run = 0, shown = '';
export async function bake() {
  const me = ++run, root = document.documentElement, isVid = S.wallKind === 'video';
  root.classList.toggle('livewall', isVid);
  if (isVid) {
    if (videoKey !== S.wallVideo) { videoKey = S.wallVideo; const f = videoKey && await files.get('wallVideo'); if (f) { if (video.src) URL.revokeObjectURL(video.src); video.src = URL.createObjectURL(f); } }
    video.style.filter = tuned() + (S.wallBlur ? ` blur(${S.wallBlur}px)` : '');
    video.style.objectPosition = `${S.wallX}% ${S.wallY}%`; video.style.transform = `scale(${S.wallFlip ? -1 : 1},1) scale(${S.wallZoom / 100})`;
    video.play().catch(() => {});
  } else video.pause();
  const src = await source(); if (me !== run) return;
  const f = frame(), k = Math.min(devicePixelRatio || 1, 1.5), c = main();
  const fading = shown && shown !== baseKey && S.anim && !document.hidden;
  if (fading) {
    const old = cv(c.width, c.height); old.className = 'wallold'; old.getContext('2d').drawImage(c, 0, 0); c.after(old);
    old.animate({ opacity: [1, 0] }, { duration: Math.max(300, S.animMs * 1.6), easing: 'ease' }).finished.finally(() => old.remove());
  }
  shown = baseKey;
  c.width = Math.round(f.w * k); c.height = Math.round(f.h * k);
  paint(c.getContext('2d', { alpha: false }), src, f, f.x, f.y, f.w, f.h, k, S.wallBlur);
  // Blurred copy, small because blur hides the resolution.
  const gk = S.glassBlur < 8 ? 1 : 640 / f.w, b = cv(f.w * gk, f.h * gk), g = b.getContext('2d', { alpha: false }), m = S.glassBlur * gk;
  const fx = `brightness(${S.glassBright}%) saturate(${S.glassSat}%)`;
  g.filter = fx; g.drawImage(c, 0, 0, b.width, b.height);
  if (m) { g.filter = `blur(${m}px) ${fx}`; g.drawImage(c, -m * 2, -m * 2, b.width + m * 4, b.height + m * 4); }
  const blob = await new Promise(ok => b.toBlob(ok, 'image/png')); if (me !== run || !blob) return;
  const url = URL.createObjectURL(blob), im = new Image(); im.src = url; await im.decode().catch(() => {});
  if (me !== run) return URL.revokeObjectURL(url);
  root.style.setProperty('--glass-img', `url("${url}")`);
  if (glassUrl) { const u = glassUrl; setTimeout(() => URL.revokeObjectURL(u), 800); } glassUrl = url;
  clearTimeout(themeT); themeT = setTimeout(() => sendTheme(src, f), 350);
}

// --- Firefox theme ----------------------------------------------------------
let themeT = 0;
export function themeColors() {
  const own = S.ffOwn, dark = luma(S.tint) < 0.5;
  const frameC = own ? S.ffFrame : mix(S.tint, dark ? '#000000' : '#ffffff', 0.35), text = own ? S.ffText : mix(S.fg, S.accent, 0.55);
  const pop = own ? S.ffPopup : mix(S.tint, dark ? '#000000' : '#ffffff', 0.2), line = own ? S.ffLine : S.accent, hov = mix(pop, text, 0.16);
  return { dark: luma(frameC) < 0.5, colors: {
    frame: frameC, frame_inactive: frameC, tab_background_text: text, tab_text: own ? S.ffText : S.accent, tab_selected: rgba(mix(frameC, text, 0.22), 0.72), tab_line: line, tab_loading: line,
    tab_background_separator: 'rgba(0,0,0,0)', toolbar: rgba(frameC, S.ffBar / 100), toolbar_text: text, bookmark_text: text, icons: text, icons_attention: line,
    toolbar_field: rgba(mix(frameC, dark ? '#000000' : '#ffffff', 0.25), S.ffField / 100), toolbar_field_text: text, toolbar_field_border: rgba(S.rimC, 0.28),
    toolbar_field_focus: pop, toolbar_field_text_focus: text, toolbar_field_border_focus: rgba(S.rimF, 0.7), toolbar_field_highlight: mix(pop, text, 0.4), toolbar_field_highlight_text: line,
    toolbar_top_separator: 'rgba(0,0,0,0)', toolbar_bottom_separator: 'rgba(0,0,0,0)', toolbar_vertical_separator: rgba(text, 0.2),
    button_background_hover: rgba(text, 0.14), button_background_active: rgba(text, 0.24),
    popup: pop, popup_text: text, popup_border: mix(pop, S.rimC, 0.45), popup_highlight: hov, popup_highlight_text: line,
    sidebar: frameC, sidebar_text: text, sidebar_border: mix(frameC, S.rimC, 0.25), sidebar_highlight: hov, sidebar_highlight_text: line, ntp_background: frameC, ntp_text: text,
  } };
}
async function sendTheme(src, f) {
  if (!ext || document.hidden) return;
  if (!S.ffOn) { await ext.storage.local.remove('ffTheme'); return; }
  const { dark, colors } = themeColors(), image = S.ffImg && S.wallKind !== 'video' && f.y >= 24;
  const sig = hash(JSON.stringify([colors, image && [baseKey, f.W, f.y, S.ffDim, S.ffBlur, S.wallBright, S.wallContrast, S.wallSat, S.wallBlur, S.wallTint, S.wallTintA, S.wallZoom, S.wallX, S.wallY, S.wallFlip]]));
  const had = (await ext.storage.local.get('ffTheme')).ffTheme;
  if (had?.sig === sig) return;
  const theme = { colors, properties: { color_scheme: dark ? 'dark' : 'light', content_color_scheme: 'system' } };
  if (image) {
    const pad = 60, big = cv(f.W, f.y + pad), g = big.getContext('2d', { alpha: false }); paint(g, src, f, 0, 0, f.W, f.y + pad, 1, S.wallBlur + S.ffBlur);
    g.fillStyle = rgba(colors.frame, S.ffDim / 100); g.fillRect(0, 0, f.W, f.y + pad);
    theme.images = { theme_frame: big.toDataURL('image/jpeg', 0.9) };
  }
  await ext.storage.local.set({ ffTheme: { sig, theme } });
}
