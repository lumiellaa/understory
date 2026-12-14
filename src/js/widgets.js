// Widget catalogue. Each widget has an options schema and a mount(ctx) that may return
// { frame(t, dt), fps, real, resize, update, theme, destroy }.
import { S, state, files } from './store.js';
import { range as r, select as s, toggle as b, text as tx, color as c, group as g } from './schema.js';
import { h, btn, clamp, lerp, rng, safeUrl } from './util.js';
import { leaves } from './wm.js';
import { runCommand } from './commands.js';
import { quick, media, discord } from './live.js';

const font = (px, w = 400) => `${w} ${px}px ${getComputedStyle(document.documentElement).getPropertyValue('--font') || 'monospace'}`;
function canvas(ctx) {
  const cv = h('canvas', { class: 'cv' }); ctx.el.append(cv); const q = cv.getContext('2d');
  return { cv, g: q, begin() { const [w, H] = ctx.size(), k = Math.min(devicePixelRatio || 1, 2), W = Math.round(w * k), Y = Math.round(H * k); if (cv.width !== W || cv.height !== Y) { cv.width = W; cv.height = Y; } q.setTransform(k, 0, 0, k, 0, 0); q.clearRect(0, 0, w, H); q.globalAlpha = 1; if (S.textGlow) { q.shadowColor = ctx.fg; q.shadowBlur = S.textGlow * k; } else q.shadowBlur = 0; return [w, H]; } };
}

// --- block digits ----------------------------------------------------------
const GL = { '0': '111101101101111', '1': '001001001001001', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001001001001', '8': '111101111101111', '9': '111101111001111', ':': '01010', '-': '000000111000000' };
function blocks(q, str, cx, cy, maxW, maxH, style, blink) {
  const widths = [...str].map(ch => ch === ':' ? 1 : 3), cols = widths.reduce((a, w) => a + w, 0) + str.length - 1;
  const u = Math.max(1, Math.floor(Math.min(maxW / cols, maxH / 5.6))), v = Math.round(u * 1.12); let x = Math.round(cx - cols * u / 2); const y = Math.round(cy - v * 2.5);
  [...str].forEach((ch, i) => {
    const w = widths[i], gl = GL[ch] || '';
    if (!(ch === ':' && blink)) for (let k = 0; k < gl.length; k++) if (gl[k] === '1') {
      const px = x + (k % w) * u, py = y + Math.floor(k / w) * v;
      if (style === 'dots') { q.beginPath(); q.arc(px + u / 2, py + v / 2, u * 0.36, 0, 7); q.fill(); } else if (style === 'grid') q.fillRect(px, py, u - Math.max(1, u * 0.14), v - Math.max(1, u * 0.14)); else q.fillRect(px, py, u, v);
    }
    x += (w + 1) * u;
  });
  return { bottom: y + v * 5, u };
}
const BLOCK = s('style', 'Digits', 'solid', [['solid', 'Solid'], ['grid', 'Tiles'], ['dots', 'Dots']]);
const pad = n => String(n).padStart(2, '0');

const clock = { label: 'Clock', desc: 'Block digits and the date', schema: [
  BLOCK, r('size', 'Size', 76, 10, 100, 1, '%'), b('h24', '24-hour time', true), b('sec', 'Seconds', false), b('blink', 'Blink the colon', false), r('alpha', 'Digit opacity', 62, 5, 100, 1, '%'),
  s('date', 'Date', 'iso', [['iso', '06-22'], ['full', '2026-06-22'], ['long', 'Monday 22 June'], ['none', 'Hidden']]), tx('zone', 'Time zone', '', { placeholder: 'Local, or e.g. Asia/Tokyo' }),
], mount(ctx) {
  const C = canvas(ctx);
  return { real: true, fps: 2, frame() {
    const o = ctx.o, [w, H] = C.begin(), q = C.g; let d = new Date();
    if (o.zone) try { d = new Date(d.toLocaleString('en-US', { timeZone: o.zone })); } catch { /* unknown zone: show local time */ }
    const hr = o.h24 ? d.getHours() : d.getHours() % 12 || 12, str = `${pad(hr)}:${pad(d.getMinutes())}${o.sec ? ':' + pad(d.getSeconds()) : ''}`;
    q.fillStyle = ctx.fg; q.globalAlpha = o.alpha / 100;
    const z = o.size / 100, res = blocks(q, str, w / 2, H / 2, w * z, H * z * 0.8, o.style, o.blink && d.getMilliseconds() > 500);
    if (o.date !== 'none') { const md = `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; q.globalAlpha *= 0.75; q.textAlign = 'center'; q.textBaseline = 'top'; q.font = font(clamp(res.u * 1.02, 9, 26)); q.fillText({ iso: md, full: `${d.getFullYear()}-${md}`, long: d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) }[o.date], w / 2, res.bottom + res.u * 1.3); }
  } };
} };

const timer = { label: 'Timer', desc: 'Focus and break countdown', schema: [BLOCK, r('size', 'Size', 66, 10, 100, 1, '%'), r('work', 'Focus', 25, 1, 180, 1, 'min'), r('rest', 'Break', 5, 1, 60, 1, 'min')], mount(ctx) {
  const C = canvas(ctx); let left = null, on = false, rest = false, end = 0;
  const total = () => (rest ? ctx.o.rest : ctx.o.work) * 60000;
  const play = h('button', { class: 'tb', type: 'button', onclick() { if (on) { left = end - Date.now(); on = false; } else { end = Date.now() + (left ?? total()); on = true; } label(); } });
  const label = () => { play.textContent = on ? 'Pause' : 'Start'; ctx.redraw(); };
  ctx.el.append(h('div', { class: 'timer-b' }, play, h('button', { class: 'tb', type: 'button', onclick() { on = false; left = null; label(); } }, 'Reset'), h('button', { class: 'tb', type: 'button', onclick() { rest = !rest; on = false; left = null; label(); } }, 'Switch'))); label();
  return { real: true, fps: 4, update() { if (!on) left = null; }, frame() {
    let ms = on ? end - Date.now() : left ?? total(); if (on && ms <= 0) { rest = !rest; on = false; left = null; ms = total(); label(); }
    const [w, H] = C.begin(), q = C.g, t = Math.ceil(ms / 1000), z = ctx.o.size / 100; q.fillStyle = ctx.fg;
    const k = blocks(q, `${pad(Math.floor(t / 60))}:${pad(t % 60)}`, w / 2, H / 2 - 14, w * z, H * z * 0.7, ctx.o.style); q.globalAlpha = 0.2; q.fillRect(w * (1 - z) / 2, k.bottom + 14, w * z, 3); q.globalAlpha = 0.9; q.fillRect(w * (1 - z) / 2, k.bottom + 14, w * z * (1 - ms / total()), 3);
    q.globalAlpha = 0.7; q.font = font(11); q.textAlign = 'center'; q.textBaseline = 'bottom'; q.fillText(rest ? 'break' : 'focus', w / 2, k.bottom - k.u * 5.6 - 8);
  } };
} };

// --- pixel figure / picture ------------------------------------------------
const BODY = [168, 55, 172, 55, 292, 55, 294, 55, 292, 120, 285, 145, 278, 162, 278, 185, 310, 208, 340, 235, 370, 275, 408, 330, 440, 290, 470, 250, 500, 212, 530, 192, 572, 190, 572, 415, 548, 430, 480, 442, 463, 458, 460, 530, 453, 580, 447, 640, 285, 640, 270, 625, 245, 625, 240, 635, 165, 630, 140, 605, 118, 560, 95, 500, 80, 440, 60, 410, 42, 370, 36, 330, 50, 295, 80, 270, 120, 258, 160, 250, 190, 230, 205, 200, 205, 180, 185, 155, 165, 120];
const SCENE = {
  figure(q, w, H, t, m) {
    const k = Math.min(w / 578, H / 615), ox = w - 578 * k, oy = H - 615 * k, br = Math.sin(t * 1.1) * m, sw = Math.sin(t * 0.55) * m, P = [];
    for (let i = 0; i < BODY.length; i += 2) {
      let x = BODY[i], y = BODY[i + 1];
      if (y < 200 && x < 320) { const f = (200 - y) / 145; x += sw * 16 * f; y += br * 3; }
      if (x > 400 && y < 450) { const f = (x - 400) / 172; y += (Math.sin(t * 0.8 + 1) * 34 * f - 6 * f) * m; if (x < 560) x += sw * 8 * f; }
      if (x < 160 && y < 420) { x -= br * 7; y -= br * 5; }
      P.push([ox + (x - 3) * k + (x > 569 ? 14 : 0), oy + (y - 40) * k + (y > 620 ? 6 : 0)]);
    }
    q.beginPath(); P.forEach((p, i) => { const n = P[(i + 1) % P.length], mx = (p[0] + n[0]) / 2, my = (p[1] + n[1]) / 2; i ? q.quadraticCurveTo(p[0], p[1], mx, my) : q.moveTo(mx, my); }); q.closePath(); q.fill();
  },
  cat(q, w, H, t, m) {
    const k = Math.min(w / 100, H / 110), x = w / 2, y = H; q.save(); q.translate(x, y); q.scale(k, k);
    const br = Math.sin(t * 1.2) * m; q.beginPath(); q.ellipse(0, -22, 27 + br * 0.7, 30 + br, 0, 0, 7); q.ellipse(0, -6, 33, 14, 0, 0, 7); q.fill();
    const tilt = Math.sin(t * 0.5) * 0.08 * m; q.save(); q.translate(0, -52); q.rotate(tilt); q.beginPath(); q.ellipse(0, -8, 20, 16.500, 0, 0, 7); q.fill();
    const ear = Math.sin(t * 3) > 0.96 ? 2 * m : 0; q.beginPath(); q.moveTo(-19, -10); q.lineTo(-17 - ear, -34); q.lineTo(-3, -22); q.moveTo(19, -10); q.lineTo(17, -34); q.lineTo(3, -22); q.fill(); q.restore();
    q.lineWidth = 7; q.lineCap = 'round'; q.beginPath(); q.moveTo(24, -5); const a = Math.sin(t * 0.9) * 12 * m; q.bezierCurveTo(48, -4, 50, -28, 42 + a, -42); q.stroke(); q.restore();
  },
  moon(q, w, H, t, m) {
    const R = Math.min(w, H) * 0.24; q.beginPath(); q.arc(w * 0.62, H * 0.36 + Math.sin(t * 0.3) * 3 * m, R, 0, 7); q.fill(); q.globalCompositeOperation = 'destination-out'; q.beginPath(); q.arc(w * 0.62 - R * 0.42, H * 0.36 - R * 0.16, R * 0.86, 0, 7); q.fill(); q.globalCompositeOperation = 'source-over';
    for (let l = 0; l < 2; l++) { q.beginPath(); q.moveTo(0, H); for (let x = 0; x <= w; x += 2) q.lineTo(x, H * (0.74 + l * 0.11) + Math.sin(x / w * 5 + l * 2 + t * 0.06 * m) * H * 0.06 + Math.sin(x / w * 13 + l) * H * 0.015); q.lineTo(w, H); q.globalAlpha = l ? 1 : 0.55; q.fill(); } q.globalAlpha = 1;
  },
};
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const figure = { label: 'Figure', desc: 'A pixelated silhouette, or your own picture or video', schema: [
  s('src', 'Source', 'figure', [['figure', 'Figure'], ['cat', 'Cat'], ['moon', 'Moon'], ['file', 'My image or video']]),
  { t: 'file', k: 'file', label: 'File', d: '', accept: 'image/*,video/*', when: o => o.src === 'file' },
  s('mode', 'Render as', 'blocks', [['blocks', 'Blocks'], ['dither', 'Dithered'], ['ascii', 'ASCII'], ['dots', 'Halftone'], ['plain', 'Untouched']]),
  r('px', 'Block size', 7, 2, 40, 1, 'px', { when: o => o.mode !== 'plain' }), r('levels', 'Shades', 2, 2, 16, 1, '', { when: o => ['blocks', 'dither'].includes(o.mode) }),
  r('cut', 'Threshold', 50, 1, 99, 1, '%', { when: o => o.mode !== 'plain' }), b('invert', 'Invert', false), b('colour', 'Keep original colours', false, { when: o => o.src === 'file' }),
  s('fit', 'Fit', 'cover', [['cover', 'Fill'], ['contain', 'Fit']], { when: o => o.src === 'file' }), r('move', 'Movement', 100, 0, 300, 1, '%', { when: o => o.src !== 'file' }), r('alpha', 'Opacity', 100, 5, 100, 1, '%'),
], mount(ctx) {
  const C = canvas(ctx), lo = document.createElement('canvas'), L = lo.getContext('2d', { willReadFrequently: true }); let media = null, key = null, url = null;
  const drop = () => { if (url) URL.revokeObjectURL(url); url = null; media?.pause?.(); media = null; };
  async function open() {
    const o = ctx.o, k = o.src === 'file' ? o.file : ''; if (k === key) return; key = k; drop(); if (!k) return ctx.redraw();
    const f = await files.get('tile:' + ctx.id); if (!f || key !== k) return; url = URL.createObjectURL(f);
    media = f.type.startsWith('video') ? Object.assign(document.createElement('video'), { muted: true, loop: true, autoplay: true, playsInline: true }) : new Image();
    media.onloadeddata = media.onload = ctx.redraw; media.src = url; media.play?.().catch(() => {});
  }
  open();
  return { fps: 24, update: open, destroy: drop, frame(t) {
    const o = ctx.o, [w, H] = C.begin(), q = C.g, plain = o.mode === 'plain', px = plain ? 0.5 : o.px, W = Math.max(1, Math.ceil(w / px)), Y = Math.max(1, Math.ceil(H / px)), isFile = o.src === 'file';
    q.globalAlpha = o.alpha / 100;
    const mw = media?.videoWidth || media?.naturalWidth, mh = media?.videoHeight || media?.naturalHeight;
    const pic = (G, a, z) => { const k = (o.fit === 'cover' ? Math.max : Math.min)(a / mw, z / mh); G.drawImage(media, (a - mw * k) / 2, (z - mh * k) / 2, mw * k, mh * k); };
    if (isFile && !mw) { q.fillStyle = ctx.dim; q.font = font(12); q.textAlign = 'center'; q.fillText('Choose a file in tile settings', w / 2, H / 2); return; }
    if (plain) { q.fillStyle = q.strokeStyle = ctx.fg; q.filter = isFile ? `${o.colour ? '' : 'grayscale(1) '}${o.invert ? 'invert(1)' : ''}`.trim() || 'none' : 'none'; isFile ? pic(q, w, H) : SCENE[o.src](q, w, H, t, o.move / 100); q.filter = 'none'; return; }
    if (lo.width !== W || lo.height !== Y) { lo.width = W; lo.height = Y; } else L.clearRect(0, 0, W, Y);
    L.fillStyle = L.strokeStyle = '#fff'; isFile ? pic(L, W, Y) : SCENE[o.src](L, W, Y, t, o.move / 100);
    const im = L.getImageData(0, 0, W, Y), D = im.data, n = o.levels - 1, bias = 0.5 - o.cut / 100, [fr, fg, fb] = [1, 3, 5].map(i => parseInt(ctx.fg.slice(i, i + 2), 16)), glyph = o.mode === 'ascii' || o.mode === 'dots', V = glyph && new Float32Array(W * Y);
    for (let i = 0, p = 0; i < D.length; i += 4, p++) {
      let v = (D[i] * 0.299 + D[i + 1] * 0.587 + D[i + 2] * 0.114) / 255 * D[i + 3] / 255; if (o.invert) v = 1 - v; v = clamp(v + bias, 0, 1);
      if (glyph) { V[p] = v; continue; }
      if (o.mode === 'dither') v += (BAYER[(Math.floor(p / W) % 4) * 4 + (p % W) % 4] / 16 - 0.47) / n; v = Math.round(clamp(v, 0, 1) * n) / n;
      if (!o.colour || !isFile) { D[i] = fr; D[i + 1] = fg; D[i + 2] = fb; } D[i + 3] = v * 255;
    }
    if (!glyph) { L.putImageData(im, 0, 0); q.imageSmoothingEnabled = false; q.drawImage(lo, 0, 0, W * px, Y * px); return; }
    q.fillStyle = ctx.fg; q.font = font(px * 1.25); q.textAlign = 'center'; q.textBaseline = 'middle'; const ramp = ' .:-=+*#%@';
    for (let p = 0; p < V.length; p++) { const v = V[p]; if (v < 0.06) continue; const x = (p % W + 0.5) * px, y = (Math.floor(p / W) + 0.5) * px; if (o.mode === 'dots') { q.beginPath(); q.arc(x, y, px * 0.56 * Math.sqrt(v), 0, 7); q.fill(); } else q.fillText(ramp[Math.round(v * 9)], x, y); }
  } };
} };

// --- matrix rain -----------------------------------------------------------
const SETS = { ascii: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%&*()[]{}<>?/\\|=+~;:', kana: 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789', bin: '01', hex: '0123456789ABCDEF', runes: 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ', dots: '⠁⠂⠄⡀⢀⠠⠐⠈⠿⡿⢿⣻⣽⣾⣷⣯⣟' };
const matrix = { label: 'Matrix', desc: 'Falling characters', schema: [
  s('set', 'Characters', 'ascii', [['ascii', 'ASCII'], ['kana', 'Katakana'], ['bin', 'Binary'], ['hex', 'Hex'], ['runes', 'Runes'], ['dots', 'Braille'], ['own', 'My own']]), tx('own', 'My characters', '', { when: o => o.set === 'own' }),
  r('size', 'Character size', 12, 6, 40, 1, 'px'), r('speed', 'Speed', 9, 1, 40, 1), r('dense', 'Density', 78, 2, 100, 1, '%'), r('len', 'Trail length', 13, 2, 60, 1), r('flick', 'Flicker', 12, 0, 100, 1, '%'), r('alpha', 'Opacity', 85, 5, 100, 1, '%'),
], mount(ctx) {
  const C = canvas(ctx), R = Math.random; let cols = [];
  const pick = set => set[Math.floor(R() * set.length)], newCol = (o, rows, any) => ({ y: any ? R() * (rows + o.len) : -R() * rows * 0.6, v: 0.5 + R(), l: o.len * (0.5 + R()), on: R() < o.dense / 100, ch: [] });
  return { fps: 20, frame(t, dt) {
    const o = ctx.o, [w, H] = C.begin(), q = C.g, set = [...(o.set === 'own' ? o.own || '*' : SETS[o.set])], cw = o.size * 1.15, rh = o.size * 1.3, n = Math.ceil(w / cw), rows = Math.ceil(H / rh);
    while (cols.length < n) cols.push(newCol(o, rows, true)); cols.length = n;
    q.font = font(o.size); q.textAlign = 'center'; q.textBaseline = 'middle';
    cols.forEach((k, i) => {
      k.y += k.v * o.speed * dt; if (k.y - k.l > rows) k = cols[i] = newCol(o, rows); if (!k.on) return;
      const head = Math.floor(k.y);
      for (let y = Math.max(0, Math.ceil(head - k.l)); y <= head && y < rows; y++) {
        if (!k.ch[y] || R() < o.flick / 400) k.ch[y] = pick(set); const f = 1 - (head - y) / k.l; q.globalAlpha = Math.max(0.06, (y === head ? 1 : f * f * 0.75)) * o.alpha / 100; q.fillStyle = y === head ? ctx.accent : ctx.fg; q.fillText(k.ch[y], (i + 0.5) * cw, (y + 0.5) * rh);
      }
      if (dt) for (let y = head + 1; y < head + 3; y++) k.ch[y] = null;
    });
  } };
} };

// --- bonsai ----------------------------------------------------------------
function growTree(seed, life0, mult, leafCh) {
  const R = rng(seed), d = n => Math.floor(R() * n), out = []; let shoots = d(2), count = 0;
  const delta = (kind, life, age) => {
    if (kind === 'trunk') { if (age <= 2 || life < 4) return [d(3) - 1, age <= 2 ? 0 : -(d(2))]; const k = d(10); return age < mult * 3 ? [k < 1 ? -2 : k < 4 ? -1 : k < 6 ? 0 : k < 9 ? 1 : 2, age % Math.max(1, Math.floor(mult / 2)) === 0 ? -1 : 0] : [d(3) - 1, d(10) > 2 ? -1 : 0]; }
    if (kind === 'left' || kind === 'right') { const a = d(10), k = d(10), x = k < 2 ? -2 : k < 6 ? -1 : k < 9 ? 0 : 1; return [kind === 'left' ? x : -x, a < 2 ? -1 : a < 8 ? 0 : 1]; }
    if (kind === 'dying') { const a = d(10), k = d(15); return [k < 1 ? -3 : k < 3 ? -2 : k < 6 ? -1 : k < 9 ? 0 : k < 12 ? 1 : k < 14 ? 2 : 3, a < 2 ? -1 : a < 9 ? 0 : 1]; }
    const a = d(10); return [d(3) - 1, a < 3 ? -1 : a < 7 ? 0 : 1];
  };
  const str = (kind, life, dx, dy) => {
    if (kind === 'dying' || kind === 'dead' || life < 4) return [leafCh[d(leafCh.length)] || '&', 1];
    if (kind === 'trunk') return [dy === 0 ? '/~' : dx < 0 ? '\\|' : dx === 0 ? '/|\\' : '|/', 0];
    if (kind === 'left') return [dy > 0 ? '\\' : dy === 0 ? '\\_' : dx < 0 ? '\\|' : dx === 0 ? '/|' : '/', 0];
    return [dy > 0 ? '/' : dy === 0 ? '_/' : dx < 0 ? '\\|' : dx === 0 ? '/|' : '/', 0];
  };
  (function branch(x, y, kind, life) {
    if (++count > 900) return; const L = life; let cool = mult;
    while (life > 0) {
      life--; const age = L - life; let [dx, dy] = delta(kind, life, age); if (dy > 0 && y > -3) dy = 0;
      if (life < 3) branch(x, y, 'dead', life);
      else if (kind !== 'dying' && kind !== 'dead' && life < mult + 2) branch(x, y, 'dying', life);
      else if (kind === 'trunk' && (d(3) === 0 || life % mult === 0)) {
        if (d(8) === 0 && life > 7) { cool = mult * 2; branch(x, y, 'trunk', life + d(5) - 2); }
        else if (cool <= 0) { cool = mult * 2; branch(x, y, shoots++ % 2 ? 'left' : 'right', life + mult); }
      }
      cool--; x += dx; y += dy; if (y > 0) y = 0; const [c, lf] = str(kind, life, dx, dy); out.push([x, y, c, lf, R()]);
    }
  })(0, 0, 'trunk', life0);
  return out;
}
const POTS = { big: [':___________./~~~\\.___________:', ' \\                           / ', '  \\_________________________/ ', '  (_)                     (_)'], small: ['(---./~~~\\.---)', ' (           ) ', '  (_________)  '], none: [] };
const bonsai = { label: 'Bonsai', desc: 'An ASCII tree that grows as you watch', schema: [
  { t: 'seed', k: 'seed', label: 'Seed', d: 0, min: 0, max: 99999, hint: '0 grows a different tree each time.' }, r('life', 'Age', 32, 8, 80, 1), r('mult', 'Branching', 5, 2, 18, 1), r('speed', 'Growth speed', 60, 5, 600, 5), b('loop', 'Regrow', true), r('wait', 'Rest before regrowing', 45, 2, 600, 1, 's', { when: o => o.loop }),
  tx('leaf', 'Leaves', '&', { placeholder: '&' }), s('pot', 'Pot', 'big', [['big', 'Wide'], ['small', 'Small'], ['none', 'None']]), r('size', 'Character size', 12, 6, 30, 1, 'px'), b('wind', 'Wind', true), tx('msg', 'Message', '', { placeholder: 'Written beside the tree' }),
], mount(ctx) {
  const C = canvas(ctx); let tree, n, hold, key;
  const start = () => { const o = ctx.o; key = [o.seed, o.life, o.mult, o.leaf].join(); tree = growTree(o.seed || 1 + Math.floor(Math.random() * 99998), o.life, o.mult, [...(o.leaf || '&')]); n = S.wAnim ? 0 : tree.length; hold = 0; };
  start();
  return { fps: 24, update() { const o = ctx.o; if (key !== [o.seed, o.life, o.mult, o.leaf].join()) { start(); n = tree.length; } }, frame(t, dt) {
    const o = ctx.o; if (matchMedia('(prefers-reduced-motion: reduce)').matches && S.reduce) n = tree.length;
    if (n < tree.length) n = Math.min(tree.length, n + o.speed * dt); else if (o.loop && (hold += dt) > o.wait) start();
    const [w, H] = C.begin(), q = C.g, pot = POTS[o.pot]; let x0 = 16, x1 = -16, top = 0; for (const [x, y, c] of tree) { if (x < x0 || -x > 0) x0 = Math.min(x0, x); x1 = Math.max(x1, x + c.length); top = Math.min(top, y); }
    x0 = Math.min(x0, -16); x1 = Math.max(x1, 16); const reach = Math.max(-x0, x1), cw = Math.min(o.size * 0.62, (w - 24) / (reach * 2 + 2)), lh = cw * 1.95, fit = Math.min(1, (H - 18) / ((pot.length + 1 - top) * lh)), cx = cw * fit, ly = lh * fit, size = cx / 0.602;
    q.font = font(size); q.textBaseline = 'alphabetic'; q.textAlign = 'left'; const gy = H - 8 - pot.length * ly, mid = w / 2, grid = new Map();
    for (let i = 0; i < Math.floor(n); i++) { const [x, y, c, lf, k] = tree[i]; for (let j = 0; j < c.length; j++) grid.set((x + j) * 1000 + y, [x + j, y, c[j], lf, k]); }
    for (const [x, y, c, lf, k] of grid.values()) { const sway = o.wind && lf ? Math.sin(t * 1.3 + y * 0.35 + k * 2) * cx * 0.28 * Math.min(1, -y / 10) : 0; q.globalAlpha = lf ? 0.34 + k * 0.5 : 0.95; q.fillStyle = lf ? ctx.fg : ctx.accent; q.fillText(c, mid + x * cx + sway, gy + y * ly - ly * 0.3); }
    q.globalAlpha = 0.85; q.fillStyle = ctx.fg; pot.forEach((l, i) => { for (let j = 0; j < l.length; j++) if (l[j] !== ' ') q.fillText(l[j], mid + (j - l.length / 2 + 0.5) * cx, gy + (i + 0.7) * ly); });
    if (o.msg) { q.font = font(12); q.globalAlpha = 0.9; q.fillText(o.msg, 16, 26, w - 32); }
  } };
} };

// --- small ornaments -------------------------------------------------------
const bars = { label: 'Visualizer', desc: 'Moving bars. Decorative, it does not listen to audio', schema: [r('n', 'Bars', 36, 4, 160, 1), r('gap', 'Gap', 30, 0, 80, 1, '%'), r('amp', 'Height', 70, 5, 100, 1, '%'), r('speed', 'Energy', 100, 10, 300, 1, '%'), b('mirror', 'Mirror', false), b('seg', 'Segments', false), r('round', 'Rounding', 0, 0, 20, 1, 'px')], mount(ctx) {
  const C = canvas(ctx); let v = [];
  return { fps: 40, frame(t, dt) {
    const o = ctx.o, [w, H] = C.begin(), q = C.g, n = o.n, bw = w / n, T = t * o.speed / 100, beat = Math.pow(Math.max(0, Math.sin(T * 3.4)), 6); q.fillStyle = ctx.fg;
    for (let i = 0; i < n; i++) {
      const u = i / n, e = Math.abs(Math.sin(T * 1.7 + u * 9) * 0.5 + Math.sin(T * 2.9 - u * 23) * 0.3 + Math.sin(T * 5.3 + u * 47) * 0.2), goal = clamp((e * (1 - u * 0.55) + beat * Math.exp(-u * 5) * 0.6), 0.02, 1);
      v[i] = v[i] == null ? goal : goal > v[i] ? lerp(v[i], goal, Math.min(1, dt * 18)) : Math.max(goal, v[i] - dt * 1.6); const hh = v[i] * H * o.amp / 100, x = i * bw + bw * o.gap / 200, ww = bw * (1 - o.gap / 100); q.globalAlpha = 0.45 + v[i] * 0.55;
      if (o.seg) { for (let y = 0; y < hh; y += 7) q.fillRect(x, (o.mirror ? H / 2 + hh / 2 : H) - y - 5, ww, 5); } else { q.beginPath(); q.roundRect(x, o.mirror ? H / 2 - hh / 2 : H - hh, ww, hh, Math.min(o.round, ww / 2)); q.fill(); }
    }
  } };
} };
const PIPE = { heavy: '┃━┏┓┗┛', light: '│─╭╮╰╯', double: '║═╔╗╚╝' };
const pipes = { label: 'Pipes', desc: 'Pipes that fill the tile and start over', schema: [s('set', 'Line', 'heavy', [['heavy', 'Heavy'], ['light', 'Rounded'], ['double', 'Double']]), r('n', 'Pipes', 3, 1, 12, 1), r('size', 'Size', 16, 8, 40, 1, 'px'), r('speed', 'Speed', 26, 2, 120, 1), r('turn', 'Turns', 18, 1, 60, 1, '%'), r('fill', 'Fill before clearing', 45, 5, 95, 1, '%')], mount(ctx) {
  const C = canvas(ctx), R = Math.random; let P = [], cells = new Map(), acc = 0, W, Y; const D = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  return { fps: 24, frame(t, dt) {
    const o = ctx.o, [w, H] = C.begin(), q = C.g, cw = o.size * 0.602, ch = o.size * 1.18; W = Math.max(1, Math.floor(w / cw)); Y = Math.max(1, Math.floor(H / ch));
    while (P.length < o.n) P.push({ x: Math.floor(R() * W), y: Math.floor(R() * Y), d: Math.floor(R() * 4), a: 0.35 + R() * 0.65 }); P.length = o.n; acc = Math.min(30, acc + dt * o.speed); if (!cells.size) acc += 40;
    for (; acc >= 1; acc--) for (const p of P) { let nd = p.d; if (R() < o.turn / 100) nd = (p.d + (R() < 0.5 ? 1 : 3)) % 4; const g = PIPE[o.set], k = p.d === nd ? (p.d % 2 ? 1 : 0) : ({ '01': 2, 32: 2, '03': 3, 12: 3, 21: 4, 30: 4, 23: 5, 10: 5 })[`${p.d}${nd}`]; cells.set(p.y * 4096 + p.x, [p.x, p.y, g[k], p.a]); p.d = nd; p.x = (p.x + D[nd][0] + W) % W; p.y = (p.y + D[nd][1] + Y) % Y; }
    if (cells.size > W * Y * o.fill / 100) cells.clear(); q.font = font(o.size); q.textBaseline = 'middle'; q.fillStyle = ctx.fg; for (const [x, y, c, a] of cells.values()) if (x < W && y < Y) { q.globalAlpha = a; q.fillText(c, x * cw, (y + 0.5) * ch); }
  } };
} };
const life = { label: 'Life', desc: "Conway's Game of Life. Click to draw cells", schema: [r('px', 'Cell size', 9, 3, 30, 1, 'px'), r('speed', 'Generations per second', 8, 1, 30, 1), r('gap', 'Gap', 1, 0, 8, 1, 'px'), b('trail', 'Trails', true), b('round', 'Round cells', false)], mount(ctx) {
  const C = canvas(ctx); let W = 0, Y = 0, G, A, acc = 0, quiet = 0;
  const seed = () => { for (let i = 0; i < G.length; i++) G[i] = Math.random() < 0.24 ? 1 : 0; quiet = 0; };
  const paint = e => { if (!(e.buttons & 1) || e.altKey) return; const R = C.cv.getBoundingClientRect(), x = Math.floor((e.clientX - R.x) / ctx.o.px), y = Math.floor((e.clientY - R.y) / ctx.o.px); for (const [i, j] of [[0, 0], [1, 0], [0, 1], [-1, 0], [1, 1]]) { const p = (y + j) * W + x + i; if (p >= 0 && p < G.length) G[p] = A[p] = 1; } ctx.redraw(); };
  C.cv.addEventListener('pointerdown', paint); C.cv.addEventListener('pointermove', paint);
  return { fps: 30, frame(t, dt) {
    const o = ctx.o, [w, H] = C.begin(), q = C.g, nw = Math.ceil(w / o.px), ny = Math.ceil(H / o.px);
    if (nw !== W || ny !== Y) { const g0 = G, a = W, z = Y; W = nw; Y = ny; G = new Uint8Array(W * Y); A = new Float32Array(W * Y); seed(); if (g0) for (let y = 0; y < Math.min(z, Y); y++) for (let x = 0; x < Math.min(a, W); x++) G[y * W + x] = g0[y * a + x]; }
    for (acc += dt * o.speed; acc >= 1; acc--) { const N = new Uint8Array(G.length); let ch = 0; for (let y = 0; y < Y; y++) for (let x = 0; x < W; x++) { let c = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (i || j) c += G[((y + j + Y) % Y) * W + (x + i + W) % W]; const p = y * W + x; N[p] = c === 3 || (G[p] && c === 2) ? 1 : 0; ch += N[p] !== G[p]; } G = N; quiet = ch < W * Y * 0.012 ? quiet + 1 : 0; if (quiet > 60) seed(); }
    q.fillStyle = ctx.fg; const z = o.px - Math.min(o.gap, o.px - 1);
    for (let p = 0; p < G.length; p++) { A[p] = G[p] ? Math.min(1, A[p] + dt * 6 + 0.2) : o.trail ? Math.max(0, A[p] - dt * 0.9) : 0; const a = G[p] ? 0.35 + A[p] * 0.55 : A[p] * 0.22; if (a < 0.02) continue; q.globalAlpha = a; const x = (p % W) * o.px, y = Math.floor(p / W) * o.px; if (o.round) { q.beginPath(); q.arc(x + z / 2, y + z / 2, z / 2, 0, 7); q.fill(); } else q.fillRect(x, y, z, z); }
  } };
} };
const donut = { label: 'Donut', desc: 'A spinning ASCII torus', schema: [r('size', 'Character size', 11, 5, 30, 1, 'px'), r('scale', 'Scale', 85, 20, 160, 1, '%'), r('fat', 'Thickness', 50, 10, 95, 1, '%'), r('sx', 'Tumble', 100, 0, 400, 1, '%'), r('sz', 'Spin', 100, 0, 400, 1, '%'), tx('ramp', 'Shading', '.,-~:;=!*#$@')], mount(ctx) {
  const C = canvas(ctx); let A = 1, B = 1;
  return { fps: 24, frame(t, dt) {
    const o = ctx.o, [w, H] = C.begin(), q = C.g, cw = o.size * 0.602, ch = o.size * 1.05, W = Math.floor(w / cw), Y = Math.floor(H / ch), zb = new Float32Array(W * Y), lum = new Float32Array(W * Y), r1 = o.fat / 50, ramp = [...(o.ramp || '#')]; A += dt * o.sx / 100; B += dt * 0.5 * o.sz / 100;
    const K = Math.min(w, H) * 0.5 * o.scale / 100 * 5 / (2 + r1), ca = Math.cos(A), sa = Math.sin(A), cb = Math.cos(B), sb = Math.sin(B);
    for (let a = 0; a < 6.283; a += 0.07) for (let p = 0; p < 6.283; p += 0.025) { const ct = Math.cos(a), st = Math.sin(a), cp = Math.cos(p), sp = Math.sin(p), cx = 2 + r1 * ct, cy = r1 * st, x = cx * (cb * cp + sa * sb * sp) - cy * ca * sb, y = cx * (sb * cp - sa * cb * sp) + cy * ca * cb, oz = 1 / (5.5 + ca * cx * sp + cy * sa), X = Math.floor((w / 2 + K * oz * x) / cw), Z = Math.floor((H / 2 - K * oz * y) / ch); if (X < 0 || Z < 0 || X >= W || Z >= Y) continue; const i = Z * W + X; if (oz > zb[i]) { zb[i] = oz; lum[i] = cp * ct * sb - ca * ct * sp - sa * st + cb * (ca * st - ct * sa * sp); } }
    q.font = font(o.size); q.textBaseline = 'top'; for (let i = 0; i < zb.length; i++) if (zb[i]) { const l = clamp(lum[i] / 1.41, 0, 1); q.globalAlpha = 0.28 + l * 0.72; q.fillStyle = l > 0.8 ? ctx.accent : ctx.fg; q.fillText(ramp[Math.min(ramp.length - 1, Math.floor(l * ramp.length))], (i % W) * cw, Math.floor(i / W) * ch); }
  } };
} };

// --- useful things ---------------------------------------------------------
const terminal = { label: 'Terminal', desc: 'Search, open links and run commands', schema: [tx('prompt', 'Prompt', '~ >'), tx('hello', 'Greeting', "Type to search, or 'help' for commands."), b('blank', 'Open searches in a new tab', false)], mount(ctx) {
  const out = h('div', { class: 'term-out', role: 'log' }), inp = h('input', { class: 'term-in', 'aria-label': 'Search or command', autocomplete: 'off', spellcheck: 'false' }), ps = h('span', { class: 'ps' }); let hist = [], at = 0;
  const say = (x, cls) => { out.append(h('div', { class: cls || '' }, x)); while (out.children.length > 200) out.firstChild.remove(); out.scrollTop = 1e9; };
  const set = () => { ps.textContent = ctx.o.prompt; }; set(); if (ctx.o.hello) say(ctx.o.hello, 'q');
  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter') { const v = inp.value.trim(); inp.value = ''; if (!v) return; hist.push(v); at = hist.length; say(`${ctx.o.prompt} ${v}`, 'cmd'); if (v === 'clear') out.replaceChildren(); else runCommand(v, say, ctx.o.blank || e.metaKey || e.ctrlKey); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); at = clamp(at + (e.key === 'ArrowUp' ? -1 : 1), 0, hist.length); inp.value = hist[at] || ''; }
    else if (e.key === 'Escape') inp.blur();
  });
  ctx.el.append(h('div', { class: 'term', onclick: () => getSelection().isCollapsed && inp.focus() }, out, h('label', { class: 'term-l' }, ps, inp))); return { update: set };
} };
const links = { label: 'Links', desc: 'Your shortcuts', schema: [s('view', 'Layout', 'grid', [['grid', 'Grid'], ['list', 'List'], ['inline', 'Inline']]), r('size', 'Text size', 13, 9, 30, 1, 'px'), tx('mark', 'Marker', '›'), b('blank', 'Open in a new tab', false), { t: 'note', label: 'Edit your links under Links and data.' }], mount(ctx) {
  const draw = () => { const o = ctx.o; ctx.el.replaceChildren(h('nav', { class: 'links ' + o.view, style: { 'font-size': o.size + 'px' } }, state.links.map(l => { const u = safeUrl(l.url); return u && h('a', { href: u, target: o.blank ? '_blank' : null, rel: 'noreferrer' }, h('i', {}, o.mark), h('span', {}, l.name)); }))); }; draw(); return { update: draw, theme: draw };
} };
const notes = { label: 'Notes', desc: 'Saves as you type', schema: [r('size', 'Text size', 13, 9, 30, 1, 'px'), s('align', 'Align', 'left', [['left', 'Left'], ['center', 'Centre']])], mount(ctx) {
  const a = h('textarea', { class: 'notes', placeholder: 'Write something', 'aria-label': 'Notes', spellcheck: 'false', oninput() { ctx.data = a.value; } }); const up = () => { const o = ctx.o; a.style.fontSize = o.size + 'px'; a.style.textAlign = o.align; if (document.activeElement !== a) a.value = typeof ctx.data === 'string' ? ctx.data : ''; }; up(); ctx.el.append(a); return { update: up, theme: up };
} };
const todo = { label: 'To-do', desc: 'A short list', schema: [r('size', 'Text size', 13, 9, 30, 1, 'px'), b('sink', 'Move finished to the bottom', true)], mount(ctx) {
  const list = h('ul', { class: 'todo' }), inp = h('input', { placeholder: 'Add a task', 'aria-label': 'Add a task' }), get = () => Array.isArray(ctx.data) ? ctx.data : [];
  const draw = () => { const o = ctx.o; ctx.el.style.fontSize = o.size + 'px'; let l = get().map((x, i) => [x, i]); if (o.sink) l.sort((a, b) => !!a[0].done - !!b[0].done); list.replaceChildren(...l.map(([x, i]) => h('li', { class: x.done ? 'done' : '' }, h('button', { type: 'button', class: 'chk', role: 'checkbox', 'aria-checked': String(!!x.done), onclick() { ctx.data = get().map((y, j) => j === i ? { ...y, done: !y.done } : y); draw(); } }, h('i', {}, x.done ? '[x]' : '[ ]'), h('span', {}, String(x.text))), btn('close', 'Remove task', () => { ctx.data = get().filter((_, j) => j !== i); draw(); })))); };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && inp.value.trim()) { ctx.data = [...get(), { text: inp.value.trim() }]; inp.value = ''; draw(); } if (e.key === 'Escape') inp.blur(); });
  ctx.el.append(h('div', { class: 'todo-w' }, list, h('label', { class: 'todo-add' }, '+', inp))); draw(); return { update: draw, theme: draw };
} };
const calendar = { label: 'Calendar', desc: 'This month', schema: [b('mon', 'Start on Monday', true), r('size', 'Size', 100, 50, 200, 1, '%')], mount(ctx) {
  let off = 0, day = '';
  const draw = () => { const o = ctx.o, now = new Date(), d = new Date(now.getFullYear(), now.getMonth() + off, 1), n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), lead = (d.getDay() + (o.mon ? 6 : 0)) % 7; day = now.toDateString();
    ctx.el.replaceChildren(h('div', { class: 'cal', style: { '--z': o.size / 100 } }, h('header', {}, h('button', { type: 'button', 'aria-label': 'Previous month', onclick() { off--; draw(); } }, '‹'), h('button', { type: 'button', title: 'Back to today', onclick() { off = 0; draw(); } }, d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })), h('button', { type: 'button', 'aria-label': 'Next month', onclick() { off++; draw(); } }, '›')),
      h('div', { class: 'days' }, Array.from({ length: 7 }, (_, i) => h('b', {}, new Date(2024, 0, i + (o.mon ? 1 : 7)).toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2))), Array.from({ length: lead }, () => h('span')), Array.from({ length: n }, (_, i) => h('span', { class: !off && i + 1 === now.getDate() ? 'now' : '' }, i + 1))))); };
  draw(); const iv = setInterval(() => new Date().toDateString() !== day && draw(), 30000); return { update: draw, destroy: () => clearInterval(iv) };
} };
const fetchW = { label: 'Fetch', desc: 'System summary', schema: [tx('title', 'Title', 'you@understory'), b('logo', 'Logo', true), b('pal', 'Palette', true), r('size', 'Text size', 12, 8, 24, 1, 'px')], mount(ctx) {
  const t0 = performance.timeOrigin; let up;
  const draw = () => { const o = ctx.o, ff = navigator.userAgent.match(/Firefox\/(\d+)/)?.[1], rows = [['browser', ff ? 'Firefox ' + ff : 'browser'], ['system', navigator.platform], ['screen', `${screen.width}x${screen.height} @${+devicePixelRatio.toFixed(2)}`], ['cores', navigator.hardwareConcurrency], ['tiles', state.ws.reduce((a, n) => a + leaves(n).length, 0)], ['wall', `${S.wallKind} ${S.wallSeed}`]]; up = h('span');
    ctx.el.replaceChildren(h('div', { class: 'fetch', style: { 'font-size': o.size + 'px' } }, o.logo && h('pre', {}, '    /\\\n   /&&\\\n  /&&&&\\\n /&&/\\&&\\\n/&&&||&&&\\\n    ||\n  __||__'), h('div', {}, h('b', {}, o.title), h('hr'), rows.map(([k, v]) => h('p', {}, h('i', {}, k), String(v))), h('p', {}, h('i', {}, 'open'), up), o.pal && h('div', { class: 'pal' }, ['--tint', '--dim', '--fg', '--rim', '--accent'].map(v => h('u', { style: { background: `var(${v})` } })))))); };
  draw(); return { real: true, fps: 1, update: draw, theme: draw, frame() { const s = Math.floor((Date.now() - t0) / 1000); up.textContent = s < 60 ? s + 's' : `${Math.floor(s / 60)}m ${s % 60}s`; } };
} };
const words = { label: 'Text', desc: 'Any words, as large as you like', schema: [tx('text', 'Text', 'stay quiet', { area: true }), r('size', 'Size', 40, 8, 240, 1, 'px'), r('weight', 'Weight', 400, 100, 900, 100), s('align', 'Align', 'center', [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']]), r('alpha', 'Opacity', 90, 5, 100, 1, '%')], mount(ctx) {
  const p = h('p', { class: 'words' }), up = () => { const o = ctx.o; p.textContent = o.text; Object.assign(p.style, { fontSize: o.size + 'px', fontWeight: o.weight, textAlign: o.align, opacity: o.alpha / 100 }); }; up(); ctx.el.append(p); return { update: up };
} };

export const WIDGETS = { figure, clock, matrix, bonsai, quick, media, discord, terminal, links, notes, todo, calendar, timer, bars, fetch: fetchW, pipes, life, donut, words };
export const KNOWN = new Set(Object.keys(WIDGETS));
export const TILE_STYLE = [
  g('This tile only'), c('_fg', 'Text and shapes', null, { from: 'fg' }), c('_accent', 'Highlights', null, { from: 'accent' }), c('_tint', 'Glass tint', null, { from: 'tint' }), r('_tintA', 'Tint strength', null, 0, 100, 1, '%', { from: 'glassTintA' }),
  c('_rim', 'Border', null, { from: 'rimC' }), r('_radius', 'Corner radius', null, 0, 200, 1, 'px', { from: 'radius' }), r('_pad', 'Padding', null, 0, 80, 1, 'px', { base: 0 }), r('_alpha', 'Content opacity', null, 5, 100, 1, '%', { base: 100 }), b('_bare', 'Remove the glass', false),
];
const memo = {};
export const defaultsOf = w => memo[w] ??= Object.fromEntries(WIDGETS[w].schema.filter(x => x.k).map(x => [x.k, x.d]));
