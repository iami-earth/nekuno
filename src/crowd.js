// A group, read as a whole: who fits whom, and what makes this room different from any other. No page in here, only sums.
import * as E from './engine.js'; import { FACETS } from './facets.js';
// The questions a room answers together. The same ones behind every door, so that everybody has something to compare.
export const ROUND = [47, 23, 35, 57, 36, 154, 32, 28, 5, 26, 17, 98];
const wantsBoth = (a, b) => !(a.wants && b.gender && !(a.wants >> b.gender & 1)) && !(b.wants && a.gender && !(b.wants >> a.gender & 1));
// Are these two here for the same thing? For love and for something light: also open to each other. A friend can be anybody in the room, so there everybody is with everybody.
export const open = (a, b, seek) => { if (seek === 'friend') return true; const s = u => !(u.seek && u.seek.length) || u.seek.includes(seek); return s(a) && s(b) && (seek !== 'love' && seek !== 'light' || wantsBoth(a, b)); };
// Everybody with everybody, a few milliseconds at a time. P: [{ id, u, X }]. Yields the share that is done, returns { score, alike, ok } as flat squares.
const memo = new Map(); export function pair(m, a, b, seek) { const [x, y] = a.id < b.id ? [a, b] : [b, a], k = x.id + y.id + seek, h = memo.get(k); if (h && h[0] === x.X && h[1] === y.X) return h[2]; const f = E.match(m, x.X, y.X, seek), r = { score: Math.max(1, Math.min(99, f.score - 32 * Math.min(2, f.veto.length))), alike: f.similar, veto: f.veto.length }; if (memo.size > 12000) memo.clear(); memo.set(k, [x.X, y.X, r]); return r; }
export function* square(m, P, seek, slice = 10) { const n = P.length, score = new Float32Array(n * n), alike = new Float32Array(n * n), ok = new Uint8Array(n * n), all = n * (n - 1) / 2 || 1; let t = Date.now(), c = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const r = pair(m, P[i], P[j], seek), a = i * n + j, b = j * n + i; score[a] = score[b] = r.score; alike[a] = alike[b] = r.alike; ok[a] = ok[b] = open(P[i].u, P[j].u, seek) ? 1 : 0; c++; if (Date.now() - t > slice) { yield c / all; t = Date.now(); } } return { n, score, alike, ok }; }
// The pairs, best first; and one person's own list.
export const pairs = F => { const o = []; for (let i = 0; i < F.n; i++) for (let j = i + 1; j < F.n; j++) if (F.ok[i * F.n + j]) o.push([i, j, F.score[i * F.n + j]]); return o.sort((a, b) => b[2] - a[2]); };
export const listOf = (F, i) => { const o = []; for (let j = 0; j < F.n; j++) if (j !== i && F.ok[i * F.n + j]) o.push([j, F.score[i * F.n + j]]); return o.sort((a, b) => b[1] - a[1]); };
// How the room answered: [{ q, by: [[index, ...] x 4], n, top, share, world }]
export function said(P) { const o = new Map(); P.forEach((p, i) => { for (const q in p.a) { if (!E.Q[q] || E.Q[q].priv) continue; let r = o.get(+q); if (!r) o.set(+q, r = { q: +q, by: [[], [], [], []], n: 0 }); r.by[p.a[q].a].push(i); r.n++; } }); for (const r of o.values()) { r.top = r.by.reduce((b, l, k) => l.length > r.by[b].length ? k : b, 0); r.share = r.by[r.top].length / r.n; r.world = E.P0[r.q * E.M + r.top]; } return [...o.values()]; }
const mess = r => -r.by.reduce((s, l) => s + (l.length ? l.length / r.n * Math.log(l.length / r.n) : 0), 0);
// What there is to tell about this room. Every fact is a kind, the people in it (indexes) and a number or a question; the page finds the words.
export function facts(P, F) {
  const n = P.length, o = [], add = (k, who, x) => o.push({ k, who, x }), all = pairs(F), at = (i, j) => i * n + j; if (n < 2) return o; const every = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) every.push([i, j]);
  const best = all[0]; if (n > 2) { const twin = every.reduce((b, p) => F.alike[at(...p)] > F.alike[at(...b)] ? p : b); add('twins', twin, Math.round(F.alike[at(...twin)])); }
  if (n > 3) {
    const mean = P.map((_, i) => { const l = listOf(F, i); return l.length > 1 ? l.reduce((s, x) => s + x[1], 0) / l.length : -1; }), star = mean.indexOf(Math.max(...mean)); if (mean[star] > 0) add('star', [star], listOf(F, star).filter(x => x[1] >= 50).length);
    const odd = P.map((_, i) => P.reduce((s, _, j) => s + (i === j ? 0 : F.alike[at(i, j)]), 0) / (n - 1)), lone = odd.map((x, i) => i === star ? 1e9 : x); add('one', [lone.indexOf(Math.min(...lone))]);
    const far = all.filter(p => !(best && p[0] === best[0] && p[1] === best[1])).slice(0, Math.max(2, Math.ceil(all.length / 3))).sort((a, b) => F.alike[at(a[0], a[1])] - F.alike[at(b[0], b[1])])[0]; if (far && F.alike[at(far[0], far[1])] < 45 && far[2] >= 50) add('magnets', [far[0], far[1]], Math.round(far[2]));
  }
  const S = said(P).filter(r => r.n >= Math.max(3, Math.ceil(n * .4))); if (S.length) {
    const split = S.slice().sort((a, b) => mess(b) * Math.sqrt(b.n) - mess(a) * Math.sqrt(a.n))[0], one = S.filter(r => r !== split && r.by[r.top].length > 1).sort((a, b) => (b.share - b.world) * Math.sqrt(b.n) - (a.share - a.world) * Math.sqrt(a.n))[0]; if (one && one.share > one.world + .08) add('same', one.by[one.top], one); if (mess(split) > .6) add('split', [], split);
  }
  if (n > 2) { let k = 0, v = 0; for (let d = 0; d < FACETS.length; d++) { const s = P.reduce((s, p) => s + p.X.post.mu[d], 0) / n; if (Math.abs(s) > Math.abs(v)) { v = s; k = d; } } if (Math.abs(v) > .12) add('mood', [], FACETS[k][v > 0 ? 6 : 5]); }
  return o;
}
// What two of them have in common that few people say, and one thing to argue about.
export function between(a, b) { const both = [], apart = []; for (const q in a.a) { if (!b.a[q] || !E.Q[q] || E.Q[q].priv) continue; const x = a.a[q].a, y = b.a[q].a; if (x === y) both.push([+q, x, E.P0[q * E.M + x]]); else apart.push([+q, x, y]); } both.sort((a, b) => a[2] - b[2]); return { both, apart }; }
