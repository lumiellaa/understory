// Runs on websites only after you turn on "Restyle websites". Adds one stylesheet; reads nothing from the page.
(() => {
  if (globalThis.__understory) return; globalThis.__understory = true;
  let el = null;
  const draw = c => {
    const host = location.hostname, skip = (c?.siteSkip || '').toLowerCase().split(/[\s,]+/).filter(Boolean).some(d => host === d || host.endsWith('.' + d));
    if (!c?.siteOn || skip) { el?.remove(); el = null; return; }
    const f = [c.siteGrey && `grayscale(${c.siteGrey}%)`, c.siteBright !== 100 && `brightness(${c.siteBright}%)`, c.siteContrast !== 100 && `contrast(${c.siteContrast}%)`, c.siteSepia && `sepia(${c.siteSepia}%)`].filter(Boolean).join(' ');
    let css = f ? `html{filter:${f}!important}` : '';
    if (c.siteScroll) css += `*{scrollbar-color:${c.fg} ${c.tint}!important}`;
    if (c.siteSel) css += `::selection{background:${c.accent}!important;color:${c.tint}!important}`;
    if (c.siteMono) css += `body,p,a,li,td,th,h1,h2,h3,h4,h5,h6,button,input,textarea,select,label,blockquote{font-family:${c.font}!important}`;
    if (!el) { el = document.createElement('style'); (document.head || document.documentElement).append(el); } el.textContent = css;
  };
  browser.storage.local.get('site').then(r => draw(r.site)); browser.storage.onChanged.addListener((c, a) => { if (a === 'local' && c.site) draw(c.site.newValue); });
})();
