// Runs on music sites only after you press Connect in the Media player widget.
// Remembers the site's own play, pause and skip handlers (the ones media keys use) so the widget can call them.
(() => {
  const key = Symbol.for('understory'); if (window[key]) return;
  const st = { h: {}, m: [] }; Object.defineProperty(window, key, { value: st });
  if (window.MediaSession) { const set = MediaSession.prototype.setActionHandler; MediaSession.prototype.setActionHandler = function (a, f) { const r = set.call(this, a, f); st.h[a] = f; return r; }; }
  const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (!st.m.includes(this)) { st.m.push(this); if (st.m.length > 6) st.m.shift(); } return play.apply(this, arguments); };
})();
