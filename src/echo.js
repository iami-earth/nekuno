// Two people wrote about the same thing, each in their own words, maybe in two languages: "Rain on a tent", 下雨天，一本书，一只猫, La lluvia.
// The book (echo.json) has one line for every thing people love: English | Spanish | Chinese | German. A star stands for any ending. No model, no network.

import BOOK from './echo.json';
const rows = BOOK.map(r => { const [en, es, zh, de] = r.split('|'), W = [en, es, de].flatMap(x => x.split(',')).map(w => w.trim().toLowerCase()).filter(Boolean); return { name: en.split(',')[0], zh: zh.split(',').filter(Boolean), one: W.filter(w => !w.includes(' ')), more: W.filter(w => w.includes(' ')) }; });
const exact = new Map(), stems = []; rows.forEach((r, i) => { for (const w of r.one) if (w.endsWith('*')) stems.push([w.slice(0, -1), i]); else if (!w.includes('*')) exact.set(w, [...(exact.get(w) || []), i]); });
const memo = new Map();
// Which things a text is about: { number of the thing: the words that say it }
export function about(text) {
  const t = String(text || '').toLowerCase(); if (memo.has(t)) return memo.get(t); const o = {}, put = (i, w) => { if (!(i in o)) o[i] = w; };
  for (const w of t.match(/[\p{L}\p{M}]+(?:['’][\p{L}]+)?/gu) || []) { for (const i of exact.get(w) || []) put(i, w); for (const [s, i] of stems) if (w.length <= s.length + 7 && w.startsWith(s)) put(i, w); }
  rows.forEach((r, i) => { for (const z of r.zh) if (t.includes(z)) { put(i, z); break; } for (const m of r.more) if (t.includes(m.replace('*', ''))) { put(i, m.replace('*', '')); break; } }); if (memo.size > 3000) memo.clear(); memo.set(t, o); return o;
}
// What two texts have in common: [[number, my word, their word]]. Half the world writes about music and the night, so those count half.
const COMMON = new Set(rows.map((r, i) => /^(night|music|travel|film|book|sea|funn|alone|dream|Sunday)/.test(r.name) ? i : -1));
export function echo(a, b) { const A = about(a), B = about(b); return Object.keys(A).filter(i => i in B).map(i => [+i, A[i], B[i]]).sort((x, y) => COMMON.has(x[0]) - COMMON.has(y[0])); }
export const strong = l => l.reduce((s, x) => s + (COMMON.has(x[0]) ? .5 : 1), 0);
export const said = u => [u.line || '', ...(u.prompts || []).map(x => x[1]), ...(u.plans || []).map(x => x[1])].join('\n');
