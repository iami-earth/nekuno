// Two sentences that are you. Twelve random bytes, written as something a person can picture and remember:
// "Six talkative pigeons blame a sandy spoon at the picnic." Two of those hold 96 random bits and a small checksum.
// Every language says the same bytes with its own words, in its own order. Whatever language they were written down in, they open the same light.
import EN from './phrase.json'; import ES from './phrase.es.json'; import ZH from './phrase.zh.json'; import { H } from './crypto.js'; import { LANG } from './lang.js';
const bare = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), cap = s => s[0].toUpperCase() + s.slice(1), last = s => s.split(' ').pop(), bitsOf = k => k === 'num' ? 3 : 8;
const many = e => /z$/.test(e) ? e.slice(0, -1) + 'ces' : /[aeo]$/.test(e) ? e + 's' : e.replace(/([áéíóú])([nr])$/, (_, v, c) => 'aeiou'['áéíóú'.indexOf(v)] + c) + 'es'; // dormilón, dormilones
const set = s => new Set(s.split(' ')), twice = l => [...l, ...l];
const L = {
  en: { w: EN, num: ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'], form: twice(['num', 'adj', 'who', 'verb', 'adj', 'thing', 'place']), fill: set('a an the my under behind near in on inside beside across at before after during above over and of'), say: (w, [n, a, o, v, b, t, p]) => `${cap(n)} ${a} ${o} ${v} ${/^[aeiou]|^honest/.test(b) ? 'an' : 'a'} ${b} ${t} ${p}.` },
  es: { w: ES, num: ['dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'], form: twice(['num', 'who', 'adj', 'verb', 'thing', 'adj', 'place']), fill: set('a al ante antes bajo cerca con de del dentro despues durante el en entre frente hacia junto la las los mi por sobre tras un una unos unas y'), also: { adj: ES.adj.map(x => bare(many(x))) }, say: (w, [n, o, a, v, t, b, p]) => `${cap(n)} ${o} ${many(a)} ${v} un ${t} ${b} ${p}.` },
  zh: { w: ZH, num: ['两位', '三位', '四位', '五位', '六位', '七位', '八位', '九位'], form: twice(['num', 'adj', 'who', 'place', 'verb', 'adj', 'thing']), say: (w, [n, a, o, p, v, b, t]) => `${n}${a}的${o}${p}${v}一个${b}的${t}。` },
};
for (const k in L) { const x = L[k]; x.lists = { ...x.w, num: x.num, place: k === 'zh' ? x.w.place : x.w.place.map(last) }; x.keys = Object.fromEntries(Object.entries(x.lists).map(([n, l]) => [n, k === 'zh' ? l : l.map(bare)])); x.k = k; }

const sum = ent => H('phrase', ent)[0] >> 2;
function split(ent, form) { let v = 0n; for (const b of ent) v = v << 8n | BigInt(b); v = v << 6n | BigInt(sum(ent)); const o = []; for (let i = form.length - 1; i >= 0; i--) { const n = BigInt(bitsOf(form[i])); o[i] = Number(v & (1n << n) - 1n); v >>= n; } return o; }
function join(ix, form) { let v = 0n; ix.forEach((x, i) => { v = v << BigInt(bitsOf(form[i])) | BigInt(x); }); const c = Number(v & 63n); v >>= 6n; const ent = new Uint8Array(12); for (let i = 11; i >= 0; i--) { ent[i] = Number(v & 255n); v >>= 8n; } return sum(ent) === c ? ent : null; }
export const sentences = (ent, lang = LANG) => { const x = L[lang] || L.en, i = split(ent, x.form), w = i.map((n, k) => x.form[k] === 'num' ? x.num[n] : x.w[x.form[k]][n]); return [x.say(x, w.slice(0, 7)), x.say(x, w.slice(7))]; };

/* ---------- reading them back, however they were typed ---------- */
function far(a, b, max) { if (Math.abs(a.length - b.length) > max) return 99; let p = Array.from({ length: b.length + 1 }, (_, i) => i), q = null; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (q && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], q[j - 2] + 1); } q = p; p = c; } return p[b.length]; }
const slack = n => n < 4 ? 0 : n < 6 ? 1 : n < 9 ? 2 : 3;
// The words of one list that this could have been, nearest first: [index, distance]. A number may be a digit too.
function near(x, t, kind) { const l = x.keys[kind], m = (x.also || {})[kind]; if (kind === 'num') { const d = +t; if (d >= 2 && d <= 9) return [[d - 2, 0]]; } const i = l.indexOf(t); if (i >= 0) return [[i, 0]]; if (m && m.indexOf(t) >= 0) return [[m.indexOf(t), 0]]; const s = slack(t.length), o = []; l.forEach((w, j) => { const d = Math.min(far(t, w, s), m ? far(t, m[j], s) : t === w.replace(/e?s$/, '') || t.replace(/e?s$/, '') === w ? .5 : 99); if (d <= s) o.push([j, d]); }); return o.sort((a, b) => a[1] - b[1]).slice(0, 5); }
const starts = (x, t, kind) => { const l = x.keys[kind], s = x.lists[kind], m = (x.also || {})[kind], a = s.filter((_, i) => l[i].startsWith(t) || (m && m[i].startsWith(t))); return (a.length ? a : near(x, t, kind).map(c => s[c[0]])).slice(0, 6); };
function solve(slot, form) { let many = 1, ent = null; for (const c of slot) many *= c.length; for (let n = 0, m = Math.min(many, 5000); n < m && !ent; n++) { let r = n; ent = join(slot.map(c => { const v = c[r % c.length][0]; r = Math.floor(r / c.length); return v; }), form); } return ent; }
const report = (x, slot, stuck, hints) => { const F = x.form, k = slot.length, ent = k === F.length ? solve(slot, F) : null; return { lang: x.k, got: k, of: F.length, ent, stuck, kind: F[k], hints, wrong: k === F.length && !ent ? slot.map((c, i) => c[0][1] ? x.lists[F[i]][c[0][0]] : null).filter(Boolean) : [], words: slot.map((c, i) => x.lists[F[i]][c[0][0]]) }; };
function latin(x, text) {
  const raw = bare(String(text).replace(/(^|\s)\d\s*[).:]\s/g, ' ')).split(/[^a-z0-9]+/).filter(Boolean), open = /[\p{L}\p{N}]$/u.test(String(text)), T = raw.filter(t => !x.fill.has(t)), F = x.form, slot = []; let stuck = null;
  for (let i = 0; i < T.length && slot.length < F.length; i++) { const k = slot.length, c = near(x, T[i], F[k]); if (c.length) { slot.push(c); continue; } if (i === T.length - 1 && open) { stuck = T[i]; break; } if (T[i + 1] && near(x, T[i + 1], F[k]).length && !(F[k + 1] && near(x, T[i + 1], F[k + 1]).some(c => !c[1]))) continue; stuck = T[i]; break; }
  const kind = F[slot.length]; return report(x, slot, stuck, stuck && kind ? starts(x, stuck, kind) : []);
}
// Chinese has no gaps between words, so the reader tries every word that fits at each place and goes back when it runs into a wall. One wrong character per word is forgiven.
function han(x, text) {
  const s = String(text).normalize('NFKC').replace(/(^|\s)\d\s*[).:、]\s*(?=\D)/g, ' ').replace(/[2-9](?=[位个只名])/g, d => '两三四五六七八九'[d - 2]).replace(/[^\p{Script=Han}]/gu, '').replace(/的/g, '').replace(/([两二三四五六七八九])[个只名]/g, '$1位').replace(/二位/g, '两位').replace(/一[个只把条张件本台辆座块顶双朵颗根支]/g, ''), F = x.form; let best = { k: -1, p: 0, slot: [] }, steps = 0;
  const at = (p, kind, loose) => { const o = []; x.keys[kind].forEach((w, i) => { if (s.startsWith(w, p)) o.push([i, 0, w.length]); else if (loose && w.length > 1 && s.length >= p + w.length) { let d = 0; for (let j = 0; j < w.length; j++) if (s[p + j] !== w[j]) d++; if (d === 1) o.push([i, 1, w.length]); } }); return o.sort((a, b) => a[1] - b[1] || b[2] - a[2]).slice(0, loose ? 6 : 9); };
  const go = (p, slot, slips) => { if (slot.length > best.k) best = { k: slot.length, p, slot }; if (slot.length === F.length) return p === s.length; if (++steps > 4000) return false; for (const c of at(p, F[slot.length], slips > 0)) if (go(p + c[2], [...slot, [[c[0], c[1]]]], slips - c[1])) return true; return false; };
  if (!go(0, [], 0)) { const b = best; steps = 0; best = { k: -1, p: 0, slot: [] }; if (!go(0, [], 2) && best.k <= b.k) best = b; }
  const rest = s.slice(best.p), kind = F[best.k], l = kind ? x.lists[kind] : [], coming = rest && l.some(w => w.startsWith(rest)), stuck = rest && kind && !coming ? rest.slice(0, 4) : null, like = w => [...w].filter(c => (stuck || rest).includes(c)).length; return report(x, best.slot, stuck, kind && rest ? coming ? l.filter(w => w.startsWith(rest)).slice(0, 6) : l.filter(w => like(w)).sort((a, b) => like(b) - like(a)).slice(0, 6) : []);
}
// -> { got: how many of the 14 words are clear, ent: the bytes if it all fits, stuck: the word it can't place, kind and hints: what belongs there, lang }
export function read(text) { if (/\p{Script=Han}/u.test(String(text))) return han(L.zh, text); const a = latin(L.en, text), b = latin(L.es, text); return a.ent ? a : b.ent ? b : a.got > b.got || (a.got === b.got && LANG !== 'es') ? a : b; }
// Puts a suggested word in the place of the one that was stuck.
export function mend(text, r, w) { const gap = r.lang === 'zh' ? '' : ' '; if (!r.stuck) { if (r.lang === 'zh' && r.hints.length) { let n = 0; for (let k = 1; k <= w.length; k++) if (text.endsWith(w.slice(0, k))) n = k; return text.slice(0, text.length - n) + w; } return text + w + gap; } const i = r.lang === 'zh' ? text.lastIndexOf(r.stuck) : bare(text).lastIndexOf(r.stuck); return i < 0 ? text + gap + w + gap : text.slice(0, i) + w + (text.slice(i + r.stuck.length) || gap); }
