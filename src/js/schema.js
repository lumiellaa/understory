// Every adjustable setting lives here. Defaults, the panel UI, presets,
// import validation and the terminal's `set` command are all derived from it.
const r = (k, label, d, min, max, step = 1, unit = '', x) => ({ t: 'range', k, label, d, min, max, step, unit, ...x });
const c = (k, label, d, x) => ({ t: 'color', k, label, d, ...x });
const b = (k, label, d, x) => ({ t: 'toggle', k, label, d, ...x });
const s = (k, label, d, o, x) => ({ t: 'select', k, label, d, o, ...x });
const t = (k, label, d, x) => ({ t: 'text', k, label, d, ...x });
const g = label => ({ t: 'group', label });
export { r as range, c as color, b as toggle, s as select, t as text, g as group };

const gen = S => ['forest', 'ridges', 'mist'].includes(S.wallKind);

export const SECTIONS = [
  { id: 'presets', label: 'Presets', icon: 'swatch', custom: 'presets', items: [] },
  { id: 'glass', label: 'Glass', icon: 'glass', look: true, items: [
    g('Frost'),
    r('glassBlur', 'Blur', 26, 0, 80, 1, 'px'),
    r('glassTintA', 'Tint strength', 46, 0, 100, 1, '%'),
    r('glassBright', 'Brightness', 78, 20, 180, 1, '%'),
    r('glassSat', 'Saturation', 100, 0, 250, 1, '%'),
    r('glassSheen', 'Sheen', 5, 0, 40, 1, '%'),
    b('glassLive', 'Live blur', false, { hint: 'Blurs whatever moves behind the glass. Heavier on the GPU.' }),
    g('Spacing'),
    r('gap', 'Gap between tiles', 8, 0, 60, 1, 'px'),
    r('margin', 'Screen margin', 6, 0, 120, 1, 'px'),
    r('radius', 'Corner radius', 14, 0, 60, 1, 'px'),
    g('Border'),
    s('rim', 'Style', 'solid', [['solid', 'Solid'], ['gradient', 'Gradient'], ['spin', 'Turning gradient'], ['none', 'None']]),
    r('rimW', 'Width', 1.5, 0, 8, 0.5, 'px', { when: S => S.rim !== 'none' }),
    r('rimA', 'Opacity', 62, 0, 100, 1, '%', { when: S => S.rim !== 'none' }),
    r('rimSpin', 'Turn time', 8, 1, 40, 1, 's', { when: S => S.rim === 'spin' }),
    g('Depth'),
    r('shadow', 'Shadow', 28, 0, 100, 1, '%'),
    r('shadowSize', 'Shadow size', 24, 0, 100, 1, 'px'),
    r('glow', 'Focused glow', 0, 0, 60, 1, 'px'),
    r('inactive', 'Fade unfocused tiles', 0, 0, 80, 1, '%'),
  ] },
  { id: 'colour', label: 'Colour', icon: 'drop', look: true, items: [
    c('fg', 'Text and shapes', '#a9a9a9'),
    c('accent', 'Highlights', '#ececec'),
    c('dim', 'Quiet text', '#7a7a7c'),
    c('tint', 'Glass tint', '#2b2b2e'),
    c('rimC', 'Border', '#c4c4c4'),
    c('rimF', 'Focused border', '#f2f2f2'),
    c('rimC2', 'Border gradient end', '#4a4a4d'),
    r('textGlow', 'Text glow', 0, 0, 30, 1, 'px'),
  ] },
  { id: 'wall', label: 'Wallpaper', icon: 'image', look: true, items: [
    s('wallKind', 'Source', 'forest', [['forest', 'Forest, generated'], ['ridges', 'Ridges, generated'], ['mist', 'Mist, generated'], ['gradient', 'Gradient'], ['solid', 'Solid colour'], ['image', 'My image'], ['video', 'My video']]),
    { t: 'file', k: 'wallImage', label: 'Image file', d: '', accept: 'image/*', when: S => S.wallKind === 'image' },
    { t: 'file', k: 'wallVideo', label: 'Video file', d: '', accept: 'video/*', when: S => S.wallKind === 'video' },
    { t: 'seed', k: 'wallSeed', label: 'Seed', d: 7, min: 1, max: 99999, when: gen },
    r('wallTrees', 'Trees', 50, 0, 100, 1, '%', { when: S => S.wallKind === 'forest' }),
    r('wallLeaves', 'Canopy', 60, 0, 100, 1, '%', { when: S => S.wallKind === 'forest' }),
    r('wallFog', 'Fog', 50, 0, 100, 1, '%', { when: gen }),
    c('wallA', 'Colour one', '#1b1b1d', { when: S => ['gradient', 'solid'].includes(S.wallKind) }),
    c('wallB', 'Colour two', '#8b8b8e', { when: S => S.wallKind === 'gradient' }),
    r('wallAngle', 'Angle', 160, 0, 360, 1, '°', { when: S => S.wallKind === 'gradient' }),
    g('Develop'),
    r('wallBright', 'Brightness', 92, 10, 200, 1, '%'),
    r('wallContrast', 'Contrast', 108, 20, 250, 1, '%'),
    r('wallSat', 'Saturation', 0, 0, 250, 1, '%'),
    r('wallBlur', 'Blur', 0, 0, 60, 1, 'px'),
    c('wallTint', 'Tint', '#8fa3b8'),
    r('wallTintA', 'Tint strength', 0, 0, 100, 1, '%'),
    r('vignette', 'Vignette', 30, 0, 100, 1, '%'),
    r('grain', 'Film grain', 10, 0, 60, 1, '%'),
    g('Framing'),
    r('wallZoom', 'Zoom', 100, 100, 300, 1, '%'),
    r('wallX', 'Horizontal', 50, 0, 100, 1, '%'),
    r('wallY', 'Vertical', 30, 0, 100, 1, '%'),
    b('wallFlip', 'Mirror', false),
    g('Atmosphere'),
    s('air', 'Particles', 'none', [['none', 'None'], ['dust', 'Dust'], ['leaves', 'Falling leaves'], ['rain', 'Rain'], ['snow', 'Snow'], ['fireflies', 'Fireflies']]),
    r('airN', 'Amount', 40, 1, 100, 1, '%', { when: S => S.air !== 'none' }),
    r('airSpeed', 'Speed', 100, 10, 300, 1, '%', { when: S => S.air !== 'none' }),
    r('airA', 'Opacity', 45, 5, 100, 1, '%', { when: S => S.air !== 'none' }),
    b('airFront', 'In front of tiles', true, { when: S => S.air !== 'none' }),
  ] },
  { id: 'motion', label: 'Motion', icon: 'wave', look: true, items: [
    b('anim', 'Interface animations', true),
    r('animMs', 'Duration', 420, 60, 2000, 10, 'ms', { when: S => S.anim }),
    s('ease', 'Feel', 'smooth', [['smooth', 'Smooth'], ['snappy', 'Snappy'], ['soft', 'Soft'], ['over', 'Overshoot'], ['spring', 'Spring'], ['linear', 'Linear'], ['custom', 'Custom curve']], { when: S => S.anim }),
    r('bx1', 'Curve x1', 0.2, 0, 1, 0.01, '', { when: S => S.anim && S.ease === 'custom' }),
    r('by1', 'Curve y1', 0.9, -1, 2, 0.01, '', { when: S => S.anim && S.ease === 'custom' }),
    r('bx2', 'Curve x2', 0.2, 0, 1, 0.01, '', { when: S => S.anim && S.ease === 'custom' }),
    r('by2', 'Curve y2', 1, -1, 2, 0.01, '', { when: S => S.anim && S.ease === 'custom' }),
    s('openFx', 'Tiles open with', 'pop', [['pop', 'Pop'], ['fade', 'Fade'], ['rise', 'Rise'], ['unfold', 'Unfold']], { when: S => S.anim }),
    s('wsFx', 'Workspaces change with', 'slide', [['slide', 'Slide'], ['slidev', 'Vertical slide'], ['zoom', 'Zoom'], ['fade', 'Fade']], { when: S => S.anim }),
    r('stagger', 'Opening stagger', 60, 0, 300, 10, 'ms', { when: S => S.anim }),
    r('lift', 'Lift on hover', 0, 0, 20, 1, 'px'),
    g('Widgets'),
    b('wAnim', 'Animate widgets', true),
    r('wSpeed', 'Widget speed', 100, 10, 400, 5, '%', { when: S => S.wAnim }),
    r('fps', 'Frame rate limit', 30, 5, 60, 1, 'fps', { when: S => S.wAnim }),
    b('reduce', 'Follow system reduced motion', true),
  ] },
  { id: 'type', label: 'Type', icon: 'type', look: true, items: [
    s('font', 'Typeface', 'jet', [['jet', 'JetBrains Mono, else Menlo'], ['menlo', 'Menlo'], ['monaco', 'Monaco'], ['sf', 'SF Mono'], ['courier', 'Courier New'], ['andale', 'Andale Mono'], ['system', 'System sans'], ['serif', 'Serif'], ['custom', 'By name'], ['file', 'My font file']]),
    t('fontName', 'Font name', '', { placeholder: 'Any installed font', when: S => S.font === 'custom' }),
    { t: 'file', k: 'fontFile', label: 'Font file', d: '', accept: '.ttf,.otf,.woff,.woff2', when: S => S.font === 'file' },
    r('fontSize', 'Size', 13, 9, 24, 0.5, 'px'),
    r('fontWeight', 'Weight', 400, 100, 900, 100),
    r('track', 'Letter spacing', 0, -2, 8, 0.1, 'px'),
    r('leading', 'Line height', 1.55, 1, 2.4, 0.05),
  ] },
  { id: 'bar', label: 'Bar', icon: 'bar', items: [
    b('barOn', 'Show bar', true),
    s('barPos', 'Position', 'top', [['top', 'Top'], ['bottom', 'Bottom']], { when: S => S.barOn }),
    s('barStyle', 'Style', 'bare', [['bare', 'Bare'], ['glass', 'Glass strip'], ['island', 'Glass islands']], { when: S => S.barOn }),
    r('barH', 'Height', 32, 22, 64, 1, 'px', { when: S => S.barOn }),
    r('barFont', 'Text size', 10, 8, 18, 0.5, 'px', { when: S => S.barOn }),
    r('barPad', 'Side padding', 12, 0, 400, 1, 'px', { when: S => S.barOn }),
    r('barGap', 'Module spacing', 18, 2, 60, 1, 'px', { when: S => S.barOn }),
    b('barHide', 'Hide until hovered', false, { when: S => S.barOn }),
    g('Workspaces'),
    r('wsN', 'How many', 8, 1, 10, 1),
    s('wsStyle', 'Markers', 'num', [['num', 'Numbers'], ['dot', 'Dots'], ['roman', 'Roman'], ['kanji', 'Kanji'], ['custom', 'My own']]),
    t('wsGlyphs', 'Marker text', 'web dev art sys log io tmp etc', { hint: 'Separate markers with spaces.', when: S => S.wsStyle === 'custom' }),
    b('wsScroll', 'Scroll the bar to switch', true),
    g('Clock'),
    b('bar24', '24-hour time', false),
    b('barSec', 'Show seconds', false),
    s('barDate', 'Date', 'dmy', [['dmy', 'Monday, 22/06'], ['mdy', 'Monday, 06/22'], ['iso', '2026-06-22'], ['long', '22 June 2026'], ['none', 'Hidden']]),
    { t: 'modules', k: 'barMods', label: 'Modules', d: 'menu:l title:l actions:l spaces:c clock:c links:r edit:r' },
  ] },
  { id: 'tile', label: 'Tile', icon: 'tile', custom: 'tile', items: [] },
  { id: 'fx', label: 'Firefox', icon: 'window', items: [
    b('ffOn', 'Theme the browser window', true, { hint: 'Recolours tabs, toolbar, menus and sidebar.' }),
    b('ffImg', 'Run the wallpaper behind the tabs', true, { when: S => S.ffOn }),
    r('ffDim', 'Darken behind tabs', 48, 0, 100, 1, '%', { when: S => S.ffOn && S.ffImg }),
    r('ffBlur', 'Blur behind tabs', 3, 0, 40, 1, 'px', { when: S => S.ffOn && S.ffImg }),
    r('ffBar', 'Toolbar opacity', 30, 0, 100, 1, '%', { when: S => S.ffOn }),
    r('ffField', 'Address bar opacity', 45, 0, 100, 1, '%', { when: S => S.ffOn }),
    b('ffOwn', 'Use separate colours', false, { when: S => S.ffOn }),
    c('ffFrame', 'Window', '#1b1b1d', { when: S => S.ffOn && S.ffOwn }),
    c('ffText', 'Text', '#d6d6d6', { when: S => S.ffOn && S.ffOwn }),
    c('ffPopup', 'Menus', '#232325', { when: S => S.ffOn && S.ffOwn }),
    c('ffLine', 'Selected tab line', '#ececec', { when: S => S.ffOn && S.ffOwn }),
  ] },
  { id: 'site', label: 'Websites', icon: 'globe', items: [
    { t: 'siteToggle', k: 'siteOn', label: 'Restyle websites', d: false, hint: 'Firefox will ask for access to the sites you visit. Nothing is read or sent.' },
    r('siteGrey', 'Remove colour', 100, 0, 100, 1, '%', { when: S => S.siteOn }),
    r('siteBright', 'Brightness', 90, 30, 130, 1, '%', { when: S => S.siteOn }),
    r('siteContrast', 'Contrast', 100, 50, 150, 1, '%', { when: S => S.siteOn }),
    r('siteSepia', 'Warmth', 0, 0, 100, 1, '%', { when: S => S.siteOn }),
    b('siteScroll', 'Match scrollbars', true, { when: S => S.siteOn }),
    b('siteSel', 'Match text selection', true, { when: S => S.siteOn }),
    b('siteMono', 'Use my typeface', false, { when: S => S.siteOn }),
    t('siteSkip', 'Leave these sites alone', 'youtube.com netflix.com', { area: true, hint: 'Separate sites with spaces.', when: S => S.siteOn }),
  ] },
  { id: 'data', label: 'Links and data', icon: 'data', custom: 'data', items: [
    { t: 'text', k: 'css', label: 'Custom CSS', d: '', area: true, code: true, placeholder: '.tile { }' },
  ] },
];

export const ITEMS = {}, DEFAULTS = {}, SECTION_OF = {}, LOOK = new Set();
for (const sec of SECTIONS) for (const it of sec.items) if (it.k) {
  ITEMS[it.k] = it; DEFAULTS[it.k] = it.d; SECTION_OF[it.k] = sec.id;
  if (sec.look) LOOK.add(it.k);
}

// Coerce an untrusted value (import file, terminal) to something valid, or undefined.
export function coerce(it, v) {
  switch (it.t) {
    case 'range': case 'seed': v = typeof v === 'string' ? parseFloat(v) : v; return Number.isFinite(v) ? Math.min(it.max, Math.max(it.min, v)) : undefined;
    case 'color': return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : undefined;
    case 'toggle': case 'siteToggle': return v === true || /^(true|on|yes|1)$/i.test(v) ? true : v === false || /^(false|off|no|0)$/i.test(v) ? false : undefined;
    case 'select': return it.o.some(o => o[0] === v) ? v : undefined;
    default: return typeof v === 'string' ? v.slice(0, 50000) : undefined;
  }
}

export const PRESETS = [
  { name: 'Understory', s: {} },
  { name: 'Ink', s: { fg: '#d9d9d9', accent: '#ffffff', dim: '#6c6c6c', tint: '#050505', glassTintA: 74, glassBright: 60, rimC: '#8a8a8a', rimA: 45, radius: 4, gap: 6, rimW: 1, wallBright: 58, wallContrast: 140, grain: 16, wallSeed: 41, shadow: 60 } },
  { name: 'Paper', s: { fg: '#3a3a3c', accent: '#0f0f10', dim: '#77777b', tint: '#f1f1ef', glassTintA: 66, glassBright: 125, rimC: '#ffffff', rimF: '#1c1c1e', rimA: 80, wallBright: 140, wallContrast: 82, wallFog: 85, vignette: 0, grain: 8, radius: 18, gap: 12, shadow: 16 } },
  { name: 'Phosphor', s: { fg: '#5fbf7a', accent: '#b6ffc8', dim: '#39704a', tint: '#07120b', glassTintA: 66, glassBright: 62, rimC: '#3f8a56', rimF: '#8dffac', rimA: 70, wallTint: '#2f7d4a', wallTintA: 80, wallBright: 62, radius: 6, textGlow: 8, grain: 20, wallSeed: 12 } },
  { name: 'Ember', s: { fg: '#d39a6a', accent: '#ffd9b0', dim: '#8a6246', tint: '#1c100a', glassTintA: 58, glassBright: 70, rimC: '#a8683e', rimF: '#ffb77a', rimC2: '#3a1c0e', rim: 'gradient', wallTint: '#b0602c', wallTintA: 85, wallBright: 74, air: 'fireflies', airN: 30, radius: 16, wallSeed: 23 } },
  { name: 'Fjord', s: { fg: '#a9bccb', accent: '#eaf4fb', dim: '#6d8092', tint: '#111c26', glassTintA: 52, glassBright: 82, rimC: '#8fa9bd', rimF: '#dff0fb', wallKind: 'ridges', wallTint: '#4d7796', wallTintA: 75, wallBright: 88, wallFog: 62, radius: 20, gap: 12, margin: 12, air: 'snow', airN: 35, wallSeed: 5 } },
  { name: 'Wisteria', s: { fg: '#b9aed0', accent: '#f1eaff', dim: '#7f7596', tint: '#1a1526', glassTintA: 54, glassBright: 82, glassBlur: 40, rim: 'spin', rimC: '#a391cf', rimF: '#d9c8ff', rimC2: '#4a3a72', rimW: 2, wallTint: '#7c62b0', wallTintA: 78, wallBright: 84, radius: 22, gap: 14, margin: 14, glow: 14, ease: 'spring', animMs: 620, wallSeed: 77 } },
  { name: 'Rain', s: { fg: '#9fa8a8', accent: '#e3ecec', dim: '#6a7474', tint: '#161b1c', glassTintA: 40, glassBright: 70, glassBlur: 34, rimC: '#93a0a0', rimA: 30, rimW: 1, wallTint: '#5d7376', wallTintA: 55, wallBright: 62, wallFog: 70, air: 'rain', airN: 60, airA: 35, radius: 10, gap: 10, wallSeed: 88 } },
];
