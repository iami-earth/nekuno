// Which language the page speaks, and how a text finds its words. The tables are put in while building (see tools/lang.mjs).
// It is decided before anything else runs: what you chose once, then the page you opened (/es/, /zh/), then your browser.
import { inflateSync, strFromU8 } from 'fflate'; import { unb64 } from './bytes.js';
/* tables */ const EN = [], PACK = {}; /* end */
export const NAMES = { en: 'English', es: 'Español', zh: '中文' }, HTML = { en: 'en', es: 'es', zh: 'zh-Hans' }, KEY = 'nekuno-lang';
const known = x => { const c = String(x || '').slice(0, 2).toLowerCase(); return NAMES[c] ? c : ''; }, web = typeof document !== 'undefined', stored = () => { try { return known(localStorage.getItem(KEY)); } catch { return ''; } };
const mine = web ? (navigator.languages || [navigator.language]).map(known).find(Boolean) || '' : '', page = web ? known(document.documentElement.dataset.lang) : ''; // a link from a friend comes from the friend's page, so there the reader's browser knows better
export const LANG = !web ? 'en' : known((window.__opts || {}).lang) || known(new URLSearchParams(location.search).get('lang')) || stored() || (location.hash.length > 10 && mine) || page || mine || 'en';
export const speak = c => { try { localStorage.setItem(KEY, c); return localStorage.getItem(KEY) === c; } catch { return false; } }; if (web) document.documentElement.lang = HTML[LANG];
if (web && LANG === 'zh') try { const e = document.createElement('style'), f = (n, w, l) => `@font-face{font-family:'${n}';font-weight:${w};src:${l.map(x => `local('${x}')`).join()};unicode-range:U+2014,U+2018-201D,U+2026}`, b = ['PingFangSC-Semibold', 'PingFang SC Semibold', 'NotoSansCJKsc-Bold', 'Noto Sans CJK SC Bold', 'SourceHanSansSC-Bold', 'HarmonyOS_Sans_SC_Bold', 'MiSans-Bold', 'MicrosoftYaHei-Bold'], r = ['PingFangSC-Regular', 'PingFang SC Regular', 'NotoSansCJKsc-Regular', 'Noto Sans CJK SC', 'SourceHanSansSC-Regular', 'HarmonyOS_Sans_SC', 'MiSans-Normal', 'MicrosoftYaHei']; e.textContent = f('Swash', 700, b) + f('Sansita', 700, b) + f('Aleg', 800, b) + f('Aleg', 500, r); document.head.appendChild(e); } catch { } // Chinese quotation marks are as wide as the characters around them
let P = null; try { P = PACK[LANG] ? JSON.parse(strFromU8(inflateSync(unb64(PACK[LANG])))) : null; } catch (e) { console.error('language', e); }
const T = i => P && P.t[i] || EN[i], tight = LANG === 'zh';

/* ----- the four ways a text appears ----- */
// Alone, with spaces around it (which Chinese doesn't want), with things filled in, and with pieces of page inside.
export const __t = i => { const s = T(i); return s.indexOf('\\') < 0 ? s : s.replace(/\\([{}\\])/g, '$1'); };
export const __w = (i, a, b) => tight && P.t[i] ? __t(i) : a + __t(i) + b;
const many = (s, v) => s.replace(/\{(\d+)\|([^|{}]*)\|([^{}]*)\}/g, (_, n, one, more) => +v[n] === 1 ? one : more);
const dry = v => v === null || v === undefined || v === false || v === true ? '' : v; // in a template a missing number should not say "undefined"
export const __f = (i, v, a = '', b = '') => { const s = many(T(i), v).replace(/\\([{}\\])|\{(\d+)\}/g, (_, c, n) => c || String(dry(v[n]))); return tight && P.t[i] ? s : a + s + b; };
const cut = new Map(), parse = s => { let o = cut.get(s); if (o) return o; const root = [], st = [root]; for (const m of s.matchAll(/\\([{}\\])|\{(\d+)\}|<(\d+)>|<\/(\d+)>|([^\\{}<]+|<)/g)) { const top = st[st.length - 1]; if (m[1] || m[5]) { const t = m[1] || m[5]; typeof top[top.length - 1] === 'string' ? top[top.length - 1] += t : top.push(t); } else if (m[2]) top.push(+m[2]); else if (m[3]) { const g = { n: +m[3], c: [] }; top.push(g); st.push(g.c); } else if (st.length > 1) st.pop(); } cut.set(s, root); return root; };
export const __x = (i, v, a = '', b = '') => { const go = l => l.map(x => typeof x === 'string' ? x : typeof x === 'number' ? v[x] : v[x.n](go(x.c))), l = go(parse(many(T(i), v))); return tight && P.t[i] ? l : a || b ? [a, ...l, b] : l; };
// Numbers, dates and lists, the way each language writes them.
const near = (() => { const l = web ? navigator.languages || [navigator.language] : []; return l.find(x => known(x) === LANG) || { en: 'en-US', es: 'es-ES', zh: 'zh-CN' }[LANG]; })(); // the reader's own country, if it speaks this language
export const num = n => n.toLocaleString({ en: 'en-US', es: 'es-ES', zh: 'zh-CN' }[LANG]), date = (d, o) => new Date(d).toLocaleDateString(near, o), time = (d, o) => new Date(d).toLocaleTimeString(near, o), moment = (d, o) => new Date(d).toLocaleString(near, o);
export const list = (l, or) => l.length < 2 ? l.join('') : LANG === 'zh' ? l.slice(0, -1).join('、') + (or ? '或' : '和') + l[l.length - 1] : l.slice(0, -1).join(', ') + ({ en: [' and ', ' or '], es: [/^h?i(?!e)/i.test(l[l.length - 1]) ? ' e ' : ' y ', /^h?o/i.test(l[l.length - 1]) ? ' u ' : ' o '] }[LANG])[or ? 1 : 0] + l[l.length - 1];
export const small = s => LANG === 'zh' ? s : s.toLowerCase();
export const gap = LANG === 'zh' ? '' : ' '; // between two sentences
export const comma = LANG === 'zh' ? '、' : ', ', clause = LANG === 'zh' ? '，' : ', '; // between things, and between pieces of a description
export const kind = w => LANG === 'en' ? (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w : w, one = w => LANG === 'en' ? (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w : LANG === 'es' ? `«${w}»` : `“${w}”`; // a Hopeful Monk, an apple
// Big numbers and time left, in the units people count in: 3.2 million, 3,2 millones, 320万; 1 day 12 h, 1 día 12 h, 1天12小时.
export const million = n => { const r = x => x >= 10 ? Math.round(x) : Math.round(x * 10) / 10; if (LANG === 'zh') return n >= 1e8 ? r(n / 1e8) + '亿' : Math.round(n / 1e4) + '万'; const m = r(n / 1e6); return LANG === 'es' ? num(m) + (m === 1 ? ' millón de' : ' millones de') : m + ' million'; };
export const days = (d, h) => LANG === 'zh' ? `${d}天${h}小时` : LANG === 'es' ? `${d} ${d === 1 ? 'día' : 'días'} ${h} h` : `${d} ${d === 1 ? 'day' : 'days'} ${h} h`;
// "Tomorrow, 20:00" is 明天 20:00; "Sunday, 3 Jan" is 1月3日 星期日; "Fri 1" is 周五 1日.
export const at = (day, clock) => day + (LANG === 'zh' ? ' ' : ', ') + clock, dated = (name, d, mon) => LANG === 'zh' ? `${mon}${d}日 ${name}` : `${name}, ${d} ${mon}`, short = (name, d) => LANG === 'zh' ? `${name.replace('星期', '周')} ${d}日` : `${name.slice(0, 3)} ${d}`;
export const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
// "Hopeful Monk", "Monje esperanzado", "充满希望的僧侣".
export const named = (adj, noun) => LANG === 'es' ? noun + ' ' + adj.toLowerCase() : LANG === 'zh' ? adj + '的' + noun : adj + ' ' + noun;
// The pieces a line may be broken between, each with the space that belongs before it. Chinese breaks almost anywhere, but never before a full stop.
export const crumbs = s => { const o = []; for (const w of String(s).split(' ')) { let first = true; for (const m of w.matchAll(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}“‘（《「][，。！？；：、”’）》」…·,.!?]*|[^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}“‘（《「]+/gu)) { if (!first && /^[，。！？；：、”’）》」…]/.test(m[0])) o[o.length - 1][1] += m[0]; else o.push([first && o.length ? ' ' : '', m[0]]); first = false; } if (!w) o.push([' ', '']); } return o; };
export const lay = (s, max, wide) => { const o = []; let l = ''; for (const [gap, w] of crumbs(s)) { const n = l ? l + gap + w : w; if (l && wide(n) > max) { o.push(l); l = w; } else l = n; } o.push(l); return o; };
// The questions and the flowers in this language, if somebody has translated them.
export const texts = k => P && P[k] || null;
