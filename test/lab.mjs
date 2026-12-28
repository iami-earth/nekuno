const E = await import('../src/engine.js');
const { rng, gauss, newModel, synth, person, match, classic, infer, nextQuestions, demandOf, L0, P0, NQ, M, predict, learn } = E; 
const seed = +process.argv[2] || 1, r = rng(seed * 4242), m0 = newModel(); const L = Float32Array.from(L0), P = Float32Array.from(P0);
for (let i = 0; i < L.length; i++) { if (L[i]) L[i] *= Math.max(0, 1 + .5 * gauss(r)); if (r() < .06) L[i] += .5 * gauss(r); }
for (let q = 0; q < NQ; q++) { let t = 0; for (let j = 0; j < M; j++) t += P[q * M + j] *= Math.exp(.45 * gauss(r)); for (let j = 0; j < M; j++) P[q * M + j] /= t; }
const world = newModel(L, P); world.base = Float32Array.from({ length: NQ }, () => .8 * gauss(r));
const N = 300, T = 50, ppl = Array.from({ length: N }, () => synth(world, r)), full = ppl.map(x => x.ans);
const rank = v => { const o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), k = []; for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let t = i; t <= j; t++) k[o[t][1]] = (i + j) / 2; i = j + 1; } return k; };
const corr = (a, b) => { const n = a.length, ma = a.reduce((x, y) => x + y) / n, mb = b.reduce((x, y) => x + y) / n; let s = 0, sa = 0, sb = 0; for (let i = 0; i < n; i++) { s += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2; } return s / Math.sqrt(sa * sb || 1); };
const order = Array.from({ length: NQ }, (_, i) => i); for (let i = NQ - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[order[i], order[j]] = [order[j], order[i]]; }
const pick = (a, ids) => { const o = {}; for (const q of ids) o[q] = a[q]; return o; };
const w = [0,0,0,0,0]; full.forEach(a => Object.values(a).forEach(x => w[x.w]++)); console.log('importance share', w.map(x => (x / N / NQ).toFixed(3)).join(' '));
const cls = []; for (let t = 0; t < T; t++) cls.push(full.map((x, i) => i === t ? 0 : classic(full[t], x)));
const ev = f => { let s = 0, hit = 0, top1 = 0; for (let t = 0; t < T; t++) { const idx = full.map((_, i) => i).filter(i => i !== t), v = idx.map(i => f(t, i)), u = idx.map(i => cls[t][i]); s += corr(rank(v), rank(u)); const top = a => a.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0]).slice(0, 10).map(x => x[1]); const A = top(v), B = top(u); hit += A.filter(x => B.includes(x)).length / 10; top1 += u.filter(x => x <= u[A[0]]).length / u.length; } return [(s / T).toFixed(2), (100 * hit / T).toFixed(0) + '%', (100 * top1 / T).toFixed(0) + '%'].join(' ').padEnd(14); };
console.log('  n | original same Qs | new, no learning | new, learned | new, learned + adaptive | original on adaptive Qs');
let ada = full.map(() => ({})), am = m0;
for (const n of [10, 20, 40, 80, 160]) {
  const S = full.map(a => pick(a, order.slice(0, n))), X0 = S.map(a => person(m0, a)), ml = learn(S), X1 = S.map(a => person(ml, a));
  while (Object.keys(ada[0]).length < n) { const D = demandOf(am, ada), st = Math.max(2, Object.keys(ada[0]).length / 4 | 0); ada = ada.map((o, i) => { const c = Math.min(st, n - Object.keys(o).length), b = { ...o }; for (const q of nextQuestions(am, o, person(am, o), { count: c, rand: r, demand: D })) b[q] = full[i][q]; return b; }); am = learn(ada, { steps: 3 }); }
  const X2 = ada.map(a => person(am, a));
  console.log(String(n).padStart(3), '|', ev((t, i) => classic(S[t], S[i])), '|', ev((t, i) => match(m0, X0[t], X0[i], 'raw').score), '|', ev((t, i) => match(ml, X1[t], X1[i], 'raw').score), '|', ev((t, i) => match(am, X2[t], X2[i], 'raw').score), '|', ev((t, i) => classic(ada[t], ada[i])));
}
