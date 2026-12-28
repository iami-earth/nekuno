// Do night-walk picks make the matching better? Truth = the original OkCupid score if both had answered everything.
// The simulated world differs from what the engine assumes: distorted loadings, wrong shares, flower tastes 50% off.
import { register } from 'node:module';
const E = await import('../src/engine.js'); const { rng, gauss, newModel, synth, person, match, classic, L0, P0, F0, FW, NQ, NF, M } = E;
const rank = v => { const o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), k = []; for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let t = i; t <= j; t++) k[o[t][1]] = (i + j) / 2; i = j + 1; } return k; };
const corr = (a, b) => { const n = a.length, ma = a.reduce((x, y) => x + y) / n, mb = b.reduce((x, y) => x + y) / n; let s = 0, sa = 0, sb = 0; for (let i = 0; i < n; i++) { s += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2; } return s / Math.sqrt(sa * sb || 1); };
const acc = {};
for (const seed of [1, 2, 3]) {
  const r = rng(seed * 4242), m = newModel(), L = Float32Array.from(L0), P = Float32Array.from(P0), F = Float32Array.from(F0);
  for (let i = 0; i < L.length; i++) { if (L[i]) L[i] *= Math.max(0, 1 + .5 * gauss(r)); if (r() < .06) L[i] += .5 * gauss(r); } for (let q = 0; q < NQ; q++) { let t = 0; for (let j = 0; j < M; j++) t += P[q * M + j] *= Math.exp(.45 * gauss(r)); for (let j = 0; j < M; j++) P[q * M + j] /= t; } for (let i = 0; i < NF; i++) F[i] = Math.max(.04, Math.min(.8, F[i] * Math.exp(.4 * gauss(r))));
  const world = newModel(L, P, I0(), F), keep = Float32Array.from(FW); for (let i = 0; i < FW.length; i++) if (FW[i]) FW[i] = keep[i] * Math.max(-.3, 1 + .5 * gauss(r)) + .1 * gauss(r); world.base = Float32Array.from({ length: NQ }, () => .8 * gauss(r));
  const N = 260, T = 45, ppl = Array.from({ length: N }, () => synth(world, r)); FW.set(keep);
  const order = Array.from({ length: NQ }, (_, i) => i); for (let i = NQ - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[order[i], order[j]] = [order[j], order[i]]; } const fo = Array.from({ length: NF }, (_, i) => i).sort(() => r() - .5);
  const truth = []; for (let t = 0; t < T; t++) truth.push(ppl.map((x, i) => i === t ? 0 : classic(ppl[t].ans, x.ans))); const pick = (a, ids) => { const o = {}; for (const q of ids) if (a[q] !== undefined) o[q] = a[q]; return o; };
  for (const n of [10, 20, 40]) for (const w of [0, 24, 72, 160]) { const X = ppl.map(p => person(m, pick(p.ans, order.slice(0, n)), w ? { kept: pick(p.kept, fo.slice(0, w)) } : null)); let s = 0; for (let t = 0; t < T; t++) { const idx = ppl.map((_, i) => i).filter(i => i !== t); s += corr(rank(idx.map(i => match(m, X[t], X[i], 'raw').score)), rank(idx.map(i => truth[t][i]))); } (acc[n + '|' + w] = acc[n + '|' + w] || []).push(s / T); }
}
function I0() { return E.I0; }
const mean = a => a.reduce((x, y) => x + y, 0) / a.length; console.log('rank correlation with the full truth, by answers given and flowers walked past'); console.log('answers', '  0 flowers   24   72   160'); for (const n of [10, 20, 40]) console.log(String(n).padStart(5), [0, 24, 72, 160].map(w => mean(acc[n + '|' + w]).toFixed(3)).join('   '));
