// A duet: two people, the same few questions. It has to fit in a link short enough to look harmless, so it is packed by hand:
// a name, a key, the 24 dials that shape a creature, the answers, and, when it is a reply, how well the sender guessed.
import { cat, te, td, clip } from './bytes.js'; import { NQ, Q } from './engine.js'; import { K } from './facets.js'; import { tidy } from './light.js';
export const MAXQ = 8;
// o: { n: name, pk, v: dials, of: answers in total, q: [[question, answer, accepted, weight]], re: { to: first bytes of the other key, hit: bit per question, s: score } }
export function packDuet(o) {
  const n = te.encode(clip(o.n, 30)).subarray(0, 48), q = o.q.slice(0, MAXQ), b = [1 | (o.re ? 2 : 0), n.length, ...n, ...o.pk, ...Array.from(o.v, x => Math.max(-127, Math.min(127, Math.round(x * 50))) & 255), Math.min(255, o.of), q.length];
  for (const [i, a, acc, w] of q) b.push(i, a << 6 | acc << 2 | Math.min(3, w)); if (o.re) b.push(...o.re.to.subarray(0, 4), o.re.hit & 255, Math.max(0, Math.min(100, Math.round(o.re.s)))); return Uint8Array.from(b);
}
export function readDuet(b) {
  let p = 0; const take = n => { if (p + n > b.length) throw new Error('short'); p += n; return b.subarray(p - n, p); }, u = () => take(1)[0], f = u(); if ((f & 1) !== 1 || f > 3 || b.length > 200) return null; const n = tidy(td.decode(take(u())), 30) || 'Someone', pk = take(32).slice(), v = Array.from(new Int8Array(take(K).slice().buffer), x => x / 50), of = u(), q = [], seen = new Set(), c = u(); if (c < 1 || c > MAXQ) return null;
  for (let i = 0; i < c; i++) { const id = u(), x = u(); if (id >= NQ || Q[id].priv || seen.has(id)) return null; seen.add(id); const a = x >> 6; q.push([id, a, x >> 2 & 15 || 1 << a, x & 3]); } const re = f & 2 ? { to: take(4).slice(), hit: u() & (1 << c) - 1, s: Math.min(100, u()) } : null; if (p !== b.length || !pk.some(Boolean)) return null; return { kind: 'duet', n, pk, v, of, q, re };
}
export const bitsOn = x => { let n = 0; for (; x; x >>= 1) n += x & 1; return n; };
