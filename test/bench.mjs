// How much of the truth can each method see after only a few answers?
// Truth = the ORIGINAL OkCupid score two people would get if both had answered all 240 questions.
// The simulated people come from a deliberately different model than the one the engine assumes.
import { register } from 'node:module'; import fs from 'node:fs';
const E = await import('../src/engine.js');
const { rng, gauss, newModel, synth, person, match, classic, infer, nextQuestions, L0, P0, NQ, M, Q, predict, learn } = E; import { K } from '../src/facets.js';
const seed = +process.argv[2] || 1, r = rng(seed * 977), m = newModel();
// misspecified world: loadings distorted, extra hidden cross-influences, answer shares off
const L = Float32Array.from(L0), P = Float32Array.from(P0);
for (let i = 0; i < L.length; i++) { if (L[i]) L[i] *= Math.max(0, 1 + .5 * gauss(r)); if (r() < .06) L[i] += .5 * gauss(r); }
for (let q = 0; q < NQ; q++) { let t = 0; for (let j = 0; j < M; j++) t += P[q * M + j] *= Math.exp(.45 * gauss(r)); for (let j = 0; j < M; j++) P[q * M + j] /= t; }
const world = newModel(L, P), N = 420, T = 70, full = Array.from({ length: N }, () => synth(world, r).ans);
const rank = v => { const o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), k = []; for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let t = i; t <= j; t++) k[o[t][1]] = (i + j) / 2; i = j + 1; } return k; };
const corr = (a, b) => { const n = a.length, ma = a.reduce((x, y) => x + y) / n, mb = b.reduce((x, y) => x + y) / n; let s = 0, sa = 0, sb = 0; for (let i = 0; i < n; i++) { s += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2; } return s / Math.sqrt(sa * sb || 1); };
const truth = []; for (let t = 0; t < T; t++) truth.push(full.map((x, i) => i === t ? -1 : classic(full[t], x)));
const evalr = f => { let rho = 0, hit = 0, best = 0; for (let t = 0; t < T; t++) { const s = full.map((_, i) => i === t ? -1e9 : f(t, i)), idx = s.map((_, i) => i).filter(i => i !== t); rho += corr(rank(idx.map(i => s[i])), rank(idx.map(i => truth[t][i]))); const top = (v) => idx.slice().sort((a, b) => v[b] - v[a]); const A = top(s).slice(0, 10), B = top(truth[t]).slice(0, 10); hit += A.filter(x => B.includes(x)).length / 10; best += idx.filter(i => truth[t][i] <= truth[t][A[0]]).length / idx.length; } return [rho / T, hit / T, best / T]; };
const pick = (a, ids) => { const o = {}; for (const q of ids) o[q] = a[q]; return o; };
const order = Array.from({ length: NQ }, (_, i) => i); for (let i = NQ - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[order[i], order[j]] = [order[j], order[i]]; }
console.log('answers | original formula        | new engine, same Qs     | new engine, adaptive Qs   (rank correlation / true top-10 found / percentile of #1 pick)');
const f = x => x.map((v, i) => i ? (100 * v).toFixed(0).padStart(3) + '%' : v.toFixed(2)).join(' ');
const out = [];
for (const n of [10, 20, 40, 80, 160]) {
  const same = full.map(a => pick(a, order.slice(0, n))), ada = full.map(a => { const o = {}; let post = infer(m, o); while (Object.keys(o).length < n) { for (const q of nextQuestions(m, o, post, { count: n > 40 ? 5 : 2, rand: r })) if (Object.keys(o).length < n) o[q] = a[q]; post = infer(m, o); } return o; });
  const S = same.map(a => person(m, a)), D = ada.map(a => person(m, a));
  const res = [evalr((t, i) => classic(same[t], same[i])), evalr((t, i) => match(m, S[t], S[i], 'none').z), evalr((t, i) => match(m, D[t], D[i], 'none').z)];
  out.push([n, ...res]); console.log(String(n).padStart(7), '|', res.map(x => f(x).padEnd(22)).join(' | '));
}
// can it guess your next answer?
let ok = 0, base = 0, tot = 0; const O = learn(full.slice(200, 420).map(a => pick(a, order.slice(0, 100)))); let ok2 = 0;
for (let t = 0; t < 120; t++) { const a = pick(full[t], order.slice(0, 60)), po = infer(m, a), pl = infer(O, a); for (const q of order.slice(100, 240)) { const am = (p) => p.indexOf(Math.max(...p)); tot++; ok += am(Array.from(predict(m, po, q))) === full[t][q].a; ok2 += am(Array.from(predict(O, pl, q))) === full[t][q].a; base += am(Array.from(P0.slice(q * M, q * M + M))) === full[t][q].a; } }
console.log(`guessing an unseen answer: most common answer ${(100 * base / tot).toFixed(1)}%, engine after 60 answers ${(100 * ok / tot).toFixed(1)}%, after also learning from 220 synced people ${(100 * ok2 / tot).toFixed(1)}%`);
fs.writeFileSync(new URL(`./bench-${seed}.json`, import.meta.url), JSON.stringify(out));
