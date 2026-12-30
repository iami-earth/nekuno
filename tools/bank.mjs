// Turns the plain-text question bank into compact JSON.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { FI } from '../src/facets.js';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src');
const out = [], cats = [];
for (const f of ['bank1','bank2','bank3','bank4','bank5','bank6']) {
  let cat = 'odd';
  for (const block of fs.readFileSync(`${dir}/${f}.txt`, 'utf8').split(/\n\s*\n/)) {
    let lines = block.trim().split('\n'); if (!lines[0]) continue;
    if (lines[0].startsWith('# ')) { cat = lines[0].slice(2).trim(); if (!cats.includes(cat)) cats.push(cat); lines = lines.slice(1); }
    if (!lines.length) continue;
    let t = lines[0].trim(), s = 0; if (t[0] === '!') { s = 1; t = t.slice(1).trim(); }
    const a = lines.slice(1).map(l => {
      const m = l.match(/^(\d+) (.+?) \| (.+)$/); if (!m) throw new Error('bad line: ' + l);
      const l2 = {}; for (const z of m[3].trim().split(/\s+/)) { const k = z.slice(0, 3); if (!(k in FI)) throw new Error('bad facet ' + z); l2[FI[k]] = +z.slice(3); }
      return [m[2].trim(), +m[1], l2];
    });
    out.push([t, s, cats.indexOf(cat), a]);
  }
}
fs.writeFileSync(`${dir}/bank.json`, JSON.stringify({ cats, q: out }));
console.log(out.length, 'questions', cats.length, 'categories', out.filter(q => q[1]).length, 'private by default', fs.statSync(`${dir}/bank.json`).size, 'bytes');

// Night flowers: short things to keep or walk past. [text, kind, share of people expected to pick it, dials]
const kinds = [], fl = []; let kind = '';
for (const l of fs.readFileSync(`${dir}/flowers.txt`, 'utf8').split('\n')) { if (l.startsWith('# ')) { kind = l.slice(2).trim(); kinds.push(kind); continue; } if (!l.trim()) continue; const m = l.match(/^(\d+) (.+?) \| (.+)$/); if (!m) throw new Error('bad flower: ' + l); const l2 = {}; for (const z of m[3].trim().split(/\s+/)) { const k = z.slice(0, 3); if (!(k in FI)) throw new Error('bad facet ' + z); l2[FI[k]] = +z.slice(3); } fl.push([m[2].trim(), kinds.length - 1, +m[1], l2]); }
if (fl.length > 256) throw new Error('too many flowers');
// The words behind everybody's two sentences: five lists of exactly 256.
for (const [from, to, last] of [['phrase.txt', 'phrase.json', 1], ['phrase.es.txt', 'phrase.es.json', 1], ['phrase.zh.txt', 'phrase.zh.json', 0]]) {
  const ph = {}; let pk = ''; for (const l of fs.readFileSync(`${dir}/${from}`, 'utf8').split('\n')) { if (!l.trim() || l[0] === '#') continue; const m = l.match(/^\[(\w+)\]$/); if (m) { ph[pk = m[1]] = []; continue; } ph[pk].push(...(pk === 'place' ? l.split('|') : l.split(' '))); }
  for (const k in ph) if (ph[k].length !== 256 || new Set(ph[k].map(x => last ? x.split(' ').pop() : x)).size !== 256) throw new Error(from + ' list ' + k); fs.writeFileSync(`${dir}/${to}`, JSON.stringify(ph));
}
fs.writeFileSync(`${dir}/flowers.json`, JSON.stringify({ kinds, f: fl })); console.log(fl.length, 'flowers', kinds.length, 'kinds', fs.statSync(`${dir}/flowers.json`).size, 'bytes');
