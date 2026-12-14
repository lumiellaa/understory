// Drifting particles: dust, leaves, rain, snow, fireflies.
import { S } from './store.js';
import { reduced } from './wm.js';
let P = [], kind = '', last = 0;
const mk = (w, h, any) => ({ x: Math.random() * w, y: any ? Math.random() * h : -20, z: 0.3 + Math.random() * 0.7, p: Math.random() * 7, r: Math.random() * 7 });
export function air(now) {
  requestAnimationFrame(air); const c = document.getElementById('air'), on = S.air !== 'none' && !reduced() && S.wAnim; c.hidden = !on; if (!on || now - last < 1000 / S.fps - 3) return;
  const dt = Math.min(0.1, (now - last) / 1000) * S.airSpeed / 100; last = now; const w = innerWidth, h = innerHeight; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext('2d'), N = Math.round(S.airN * { dust: 1.6, leaves: 0.5, rain: 4, snow: 3, fireflies: 0.6 }[S.air]); if (kind !== S.air) { P = []; kind = S.air; } while (P.length < N) P.push(mk(w, h, true)); P.length = N;
  g.clearRect(0, 0, w, h); g.fillStyle = g.strokeStyle = S.accent; const T = now / 1000, A = S.airA / 100;
  for (const p of P) {
    if (kind === 'rain') { p.y += (900 * p.z + 300) * dt; p.x -= 90 * p.z * dt; g.globalAlpha = A * p.z; g.lineWidth = p.z * 1.3; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + 2.2 * p.z, p.y - 22 * p.z); g.stroke(); }
    else if (kind === 'snow') { p.y += 55 * p.z * dt; p.x += Math.sin(T * 0.7 + p.p) * 16 * dt; g.globalAlpha = A * p.z; g.beginPath(); g.arc(p.x, p.y, 2.4 * p.z, 0, 7); g.fill(); }
    else if (kind === 'leaves') { p.y += 46 * p.z * dt; p.x += (Math.sin(T + p.p) * 46 + 14) * dt; p.r += dt * 1.3; g.globalAlpha = A * p.z; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.cos(T * 1.4 + p.p)); const s = 11 * p.z; g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * 0.7, s, 0); g.quadraticCurveTo(0, s * 0.7, -s, 0); g.fill(); g.restore(); }
    else if (kind === 'dust') { p.y += Math.cos(T * 0.3 + p.p) * 7 * dt + 3 * dt; p.x += Math.sin(T * 0.2 + p.p) * 12 * dt; g.globalAlpha = A * p.z * (0.5 + 0.5 * Math.sin(T * 0.8 + p.p)); g.beginPath(); g.arc(p.x, p.y, 1.5 * p.z, 0, 7); g.fill(); }
    else { p.x += Math.sin(T * 0.5 + p.p * 3) * 26 * dt; p.y += Math.cos(T * 0.4 + p.p * 5) * 22 * dt; const f = Math.pow(Math.max(0, Math.sin(T * 0.9 + p.p)), 3); g.globalAlpha = A * f * 0.18; g.beginPath(); g.arc(p.x, p.y, 10, 0, 7); g.fill(); g.globalAlpha = A * f; g.beginPath(); g.arc(p.x, p.y, 1.8, 0, 7); g.fill(); }
    if (p.y > h + 24) Object.assign(p, mk(w, h)); if (p.x < -30) p.x = w + 20; if (p.x > w + 30) p.x = -20; if (p.y < -30) p.y = h;
  }
}
