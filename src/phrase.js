// Two sentences that are you. Twelve random bytes, written as something a person can picture and remember:
// "Six talkative pigeons blame a sandy spoon at the picnic." Two of those hold 96 random bits and a small checksum.
import L from './phrase.json'; import { H } from './crypto.js';
const NUM = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'], last = s => s.split(' ').pop(), KEYS = { ...L, place: L.place.map(last) };
const FORM = ['num', 'adj', 'who', 'verb', 'adj', 'thing', 'place'], SLOTS = [...FORM, ...FORM], list = k => k === 'num' ? NUM : KEYS[k], bitsOf = k => k === 'num' ? 3 : 8;
const FILL = new Set('a an the my under behind near in on inside beside across at before after during above over and of'.split(' '));
const sum = ent => H('phrase', ent)[0] >> 2, an = w => /^[aeiou]|^honest/.test(w) ? 'an' : 'a', cap = s => s[0].toUpperCase() + s.slice(1);

function split(ent) { let v = 0n; for (const b of ent) v = v << 8n | BigInt(b); v = v << 6n | BigInt(sum(ent)); const o = []; for (let i = SLOTS.length - 1; i >= 0; i--) { const n = BigInt(bitsOf(SLOTS[i])); o[i] = Number(v & (1n << n) - 1n); v >>= n; } return o; }
function join(ix) { let v = 0n; ix.forEach((x, i) => { v = v << BigInt(bitsOf(SLOTS[i])) | BigInt(x); }); const c = Number(v & 63n); v >>= 6n; const ent = new Uint8Array(12); for (let i = 11; i >= 0; i--) { ent[i] = Number(v & 255n); v >>= 8n; } return sum(ent) === c ? ent : null; }
export const sentences = ent => { const w = split(ent), s = o => `${cap(NUM[w[o]])} ${L.adj[w[o + 1]]} ${L.who[w[o + 2]]} ${L.verb[w[o + 3]]} ${an(L.adj[w[o + 4]])} ${L.adj[w[o + 4]]} ${L.thing[w[o + 5]]} ${L.place[w[o + 6]]}.`; return [s(0), s(7)]; };

/* ---------- reading them back, however they were typed ---------- */
function far(a, b, max) { if (Math.abs(a.length - b.length) > max) return 99; let p = Array.from({ length: b.length + 1 }, (_, i) => i), q = null; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (q && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], q[j - 2] + 1); } q = p; p = c; } return p[b.length]; }
const slack = n => n < 4 ? 0 : n < 6 ? 1 : n < 9 ? 2 : 3;
// The words of one list that this could have been, nearest first: [index, distance]. A number may be a digit too.
function near(t, kind) { const l = list(kind); if (kind === 'num') { const d = +t; if (d >= 2 && d <= 9) return [[d - 2, 0]]; } const i = l.indexOf(t); if (i >= 0) return [[i, 0]]; const s = slack(t.length), o = []; l.forEach((w, j) => { const d = Math.min(far(t, w, s), t === w.replace(/s$/, '') || t.replace(/s$/, '') === w ? .5 : 99); if (d <= s) o.push([j, d]); }); return o.sort((a, b) => a[1] - b[1]).slice(0, 5); }
export const starts = (t, kind) => { const l = list(kind), a = l.filter(w => w.startsWith(t)); return (a.length ? a : near(t, kind).map(x => l[x[0]])).slice(0, 6); };
// -> { got: how many of the 14 words are clear, ent: the bytes if it all fits, stuck: the word it can't place, kind and hints: what belongs there }
export function read(text) {
  const raw = String(text).replace(/(^|\s)\d\s*[).:]\s/g, ' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean), open = /[a-z0-9]$/i.test(String(text)), T = raw.filter(t => !FILL.has(t)), slot = []; let k = 0, stuck = null;
  for (let i = 0; i < T.length && k < SLOTS.length; i++) { const c = near(T[i], SLOTS[k]); if (c.length) { slot.push(c); k++; continue; } if (i === T.length - 1 && open) { stuck = T[i]; break; } if (T[i + 1] && near(T[i + 1], SLOTS[k]).length && !(SLOTS[k + 1] && near(T[i + 1], SLOTS[k + 1]).some(x => !x[1]))) continue; stuck = T[i]; break; }
  let ent = null, many = 1; if (k === SLOTS.length) { for (const c of slot) many *= c.length; const pick = i => c => c[Math.floor(i) % c.length]; for (let n = 0, m = Math.min(many, 5000); n < m && !ent; n++) { let r = n; ent = join(slot.map(c => { const x = c[r % c.length][0]; r = Math.floor(r / c.length); return x; })); } }
  const kind = SLOTS[k]; return { got: k, of: SLOTS.length, ent, stuck, kind, hints: stuck && kind ? starts(stuck, kind) : [], wrong: k === SLOTS.length && !ent ? slot.map((c, i) => c[0][1] ? list(SLOTS[i])[c[0][0]] : null).filter(Boolean) : [], words: slot.map((c, i) => list(SLOTS[i])[c[0][0]]) };
}
export const WHAT = { num: 'a number', adj: 'a word like "sleepy"', who: 'who it is about', verb: 'what they do', thing: 'a thing', place: 'where or when' };
