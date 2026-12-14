// What the terminal widget understands.
import { S, state, set, applyLook, undo, ext } from './store.js';
import { ITEMS, PRESETS } from './schema.js';
import { safeUrl } from './util.js';
import { WIDGETS } from './widgets.js';
import { add, close, go, wm } from './wm.js';

export async function openUrl(u, blank) { if (!blank) location.href = u; else if (ext?.tabs) ext.tabs.create({ url: u }); else window.open(u, '_blank', 'noreferrer'); }
export function search(q, blank) {
  if (ext?.search) ext.search.query({ text: q, disposition: blank ? 'NEW_TAB' : 'CURRENT_TAB' });
  else openUrl('https://duckduckgo.com/?q=' + encodeURIComponent(q), blank);
}
const looksUrl = v => /^https?:\/\/\S+$/i.test(v) || /^localhost(:\d+)?(\/\S*)?$/.test(v) || (!/\s/.test(v) && /^[\w-]+(\.[\w-]+)*\.[a-z]{2,}(:\d+)?([/?#]\S*)?$/i.test(v));
const HELP = [['<words>', 'search with your default engine'], ['<address>', 'open it'], ['ls', 'list links'], ['open <link>', 'open a link by name'], ['add <widget>', 'add a tile'], ['close', 'close the focused tile'], ['ws <n>', 'go to a workspace'], ['theme <name>', 'apply a preset'], ['set <key> <value>', 'change any setting'], ['get <key>', 'read settings, partial names work'], ['undo', 'undo the last change'], ['settings', 'open the panel'], ['search <words>', 'search for a word that is also a command'], ['clear', 'empty the terminal']];

export function runCommand(v, say, blank) {
  const [cmd, ...rest] = v.split(/\s+/), arg = rest.join(' '), low = arg.toLowerCase();
  switch (cmd.toLowerCase()) {
    case 'help': if (arg) break; return HELP.forEach(([a, b]) => say(a.padEnd(20) + b));
    case 'ls': if (arg) break; return state.links.length ? state.links.forEach(l => say(l.name.padEnd(16) + l.url)) : say('No links yet. Add some under Links and data.');
    case 'open': { const l = low && state.links.find(x => x.name.toLowerCase().startsWith(low)), u = l && safeUrl(l.url); if (u) return openUrl(u, blank); if (looksUrl(arg)) return openUrl(safeUrl(arg), blank); if (!arg) return say("Which link? 'ls' lists them."); break; }
    case 'add': { const w = Object.keys(WIDGETS).find(k => k === low || WIDGETS[k].label.toLowerCase() === low); if (w) return void add(w); if (rest.length < 2) return say('Widgets: ' + Object.keys(WIDGETS).join(' ')); break; }
    case 'close': if (arg) break; return close();
    case 'ws': if (+arg >= 1 && +arg <= S.wsN) return go(+arg - 1); return say(`Workspaces run from 1 to ${S.wsN}. You are on ${wm.cur + 1}.`);
    case 'theme': { const p = [...PRESETS, ...state.presets].find(x => x.name.toLowerCase() === low); if (p) { applyLook(p.s); return say(`Applied ${p.name}.`); } if (rest.length < 2) return say('Presets: ' + [...PRESETS, ...state.presets].map(x => x.name).join(', ')); break; }
    case 'get': { if (rest.length !== 1) break; const m = Object.keys(ITEMS).filter(k => k.toLowerCase().includes(low) && ITEMS[k].t !== 'file'); return m.length ? m.forEach(k => say(k.padEnd(16) + JSON.stringify(S[k]))) : say(`No setting matches ${arg}.`); }
    case 'set': { const k = Object.keys(ITEMS).find(x => x.toLowerCase() === rest[0]?.toLowerCase()); if (!k) { if (rest.length === 2 || !arg) return say("No such setting. Try 'get' with part of a name."); break; } if (['file', 'siteToggle'].includes(ITEMS[k].t)) return say('Change that one in the settings panel.'); return say(set(k, rest.slice(1).join(' ')) ? `${k} = ${JSON.stringify(S[k])}` : `${k} does not accept that value.`); }
    case 'undo': if (arg) break; return say(undo() ? 'Undone.' : 'Nothing to undo.');
    case 'settings': if (arg) break; return document.dispatchEvent(new CustomEvent('panel'));
    case 'search': if (arg) return search(arg, blank); break;
  }
  looksUrl(v) ? openUrl(safeUrl(v), blank) : search(v, blank);
}
