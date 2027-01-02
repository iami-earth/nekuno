// Cocuyo matching engine. Pure functions, no I/O: runs on the phone, in tests and in simulation.
//
// The idea in one paragraph: the original OkCupid only compared questions BOTH people had answered.
// Here every answer also teaches a small model of the person (24 hidden dials), so unanswered questions
// can be estimated, with honest uncertainty. A pair is scored by asking, question by question,
// "would A be happy with B's answer?" and the reverse, weighted by how much A cares, how telling the
// answer is, how much it repeats other questions, and what kind of relationship A is looking for.
import bank from './bank.json';
import garden from './flowers.json';
import { K, SEEK } from './facets.js'; import { texts } from './lang.js';

const QT = texts('q'), FT = texts('f'); let qi = 0; const say = t => { const x = QT && QT[qi]; qi++; return x || t; }; // the same questions, in the reader's language
export const Q = bank.q.map((q, i) => ({ id: i, text: say(q[0]), priv: !!q[1], cat: bank.cats[q[2]], a: q[3].map(x => say(x[0])) }));
export const NQ = Q.length, M = 4;
export const IMP = [0, 1, 10, 50, 250];             // doesn't matter, a little, matters, matters a lot, dealbreaker
export const IMP_NAME = ["Doesn't matter", 'Matters a little', 'Matters', 'Matters a lot', 'A must'];
const GAIN = 1.25, N0 = 24;
// Night flowers: 160 short things to pick or walk past. Each pick nudges the same dials as an answer, only softer.
export const KINDS = garden.kinds, FL = garden.f.map((f, i) => ({ id: i, text: FT && FT[i] || f[0], kind: f[1] })), NF = FL.length;
export const F0 = Float32Array.from(garden.f, f => f[2] / 100), FW = new Float32Array(NF * 24); garden.f.forEach((f, i) => { for (const k in f[3]) FW[i * 24 + +k] = f[3][k] * 1.15; });
const FK = garden.f.map(f => Object.keys(f[3]).map(Number).sort((a, b) => a - b)), FN = Float32Array.from({ length: NF }, (_, i) => { let v = 0; for (let k = 0; k < 24; k++) v += FW[i * 24 + k] ** 2; return Math.sqrt(1 + .39 * v); });

/* ---------- small maths ---------- */
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s |= 0; s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function gauss(r) { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307 * r()); }
export function phi(z) { const t = 1 / (1 + .3275911 * Math.abs(z) / Math.SQRT2), x = z / Math.SQRT2; const e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x); return z >= 0 ? (1 + e) / 2 : (1 - e) / 2; }
export function phiInv(p) { let lo = -8, hi = 8; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; phi(m) < p ? lo = m : hi = m; } return (lo + hi) / 2; }

/* ---------- the model every phone carries ---------- */
export const P0 = new Float32Array(NQ * M), L0 = new Float32Array(NQ * M * K);
bank.q.forEach((q, i) => q[3].forEach((a, j) => { P0[i * M + j] = a[1] / 100; for (const k in a[2]) L0[(i * M + j) * K + +k] = a[2][k] * GAIN; }));
for (let i = 0; i < NQ; i++) for (let k = 0; k < K; k++) { let m = 0; for (let j = 0; j < M; j++) m += P0[i * M + j] * L0[(i * M + j) * K + k]; for (let j = 0; j < M; j++) L0[(i * M + j) * K + k] -= m; }

const HEAVY = { love: 26, values: 28, belief: 30, world: 20, body: 22, future: 18, money: 18, meeting: 16, home: 15, heat: 15, self: 13, friends: 13, more: 13 };
export const I0 = Float32Array.from(Q, q => HEAVY[q.cat] || 8); // how much people usually care about a question (first guess)
export function newModel(L = L0, P = P0, I = I0, F = F0) {
  const m = { L: Float32Array.from(L), P: Float32Array.from(P), B: new Float32Array(NQ * M), I: Float32Array.from(I), F: Float32Array.from(F), n: 0 }; m.Fs = m.F.reduce((a, b) => a + b, 0);
  intercepts(m); prepare(m); return m;
}
// Intercepts so that the model's average answer matches the observed share of each answer.
function intercepts(m) {
  const r = rng(7), S = 160, T = new Float32Array(S * K); for (let i = 0; i < S * K; i += 2) { const g = gauss(r); T[i] = g; if (i + 1 < S * K) T[i + 1] = gauss(r); }
  const e = new Float64Array(M * S), av = new Float64Array(M), p = new Float64Array(M);
  for (let q = 0; q < NQ; q++) {
    for (let j = 0; j < M; j++) { m.B[q * M + j] = Math.log(m.P[q * M + j] + 1e-4); for (let s = 0; s < S; s++) { let d = 0, o = (q * M + j) * K; for (let k = 0; k < K; k++) d += m.L[o + k] * T[s * K + k]; e[j * S + s] = d; } }
    for (let it = 0; it < 4; it++) { av.fill(0); for (let s = 0; s < S; s++) { let t = 0; for (let j = 0; j < M; j++) t += p[j] = Math.exp(m.B[q * M + j] + e[j * S + s]); for (let j = 0; j < M; j++) av[j] += p[j] / t / S; } for (let j = 0; j < M; j++) m.B[q * M + j] += Math.log((m.P[q * M + j] + 1e-4) / (av[j] + 1e-4)); }
  }
}
// Closeness of two answers to the same question, share of each dial in each question, redundancy between questions.
function prepare(m) {
  m.near = new Float32Array(NQ * M * M); m.mix = new Float32Array(NQ * K); m.red = new Float32Array(NQ);
  for (let q = 0; q < NQ; q++) {
    let tot = 0; for (let k = 0; k < K; k++) { let v = 0; for (let j = 0; j < M; j++) v += m.P[q * M + j] * m.L[(q * M + j) * K + k] ** 2; m.mix[q * K + k] = v; tot += v; } for (let k = 0; k < K; k++) m.mix[q * K + k] /= tot || 1;
    for (let a = 0; a < M; a++) for (let b = 0; b < M; b++) { let d = 0; for (let k = 0; k < K; k++) d += (m.L[(q * M + a) * K + k] - m.L[(q * M + b) * K + k]) ** 2; m.near[(q * M + a) * M + b] = Math.exp(-d / 1.6); }
  }
  for (let q = 0; q < NQ; q++) { let s = 0; for (let r = 0; r < NQ; r++) { let c = 0; for (let k = 0; k < K; k++) c += Math.sqrt(m.mix[q * K + k] * m.mix[r * K + k]); s += c ** 4; } m.red[q] = s; }
  const mean = m.red.reduce((a, b) => a + b, 0) / NQ; m.d = m.red.map(x => Math.sqrt(mean / x));
}

/* ---------- a person ---------- */
// answers: Map-like {qid: {a, acc, w}}  a = own answer 0..3, acc = bit mask of accepted answers, w = importance 0..4
// Posterior over the 24 dials (Laplace approximation of a multinomial logit model).
// fl: { kept: {flower: 2 picked | 3 treasured}, passed: {flower: 1} }  (what someone walked past is known only for the owner of this phone)
export function infer(m, ans, fl = null) {
  const ids = Object.keys(ans), mu = new Float64Array(K), P = new Float64Array(K * K), g = new Float64Array(K), pr = new Float64Array(M), mean = new Float64Array(K);
  let S = null; const kept = fl && fl.kept || {}, nk = Object.keys(kept).length, seen = nk ? Math.min(1, (nk + 1) / (m.Fs * 1.02)) : 0, pick = []; // [flower, picked?, weight, how likely it was seen at all]
  // Nobody publishes what they walked past. For other people the phone only guesses, from how many they picked, how much of the path they have walked.
  if (nk || (fl && fl.passed)) for (let i = 0; i < NF; i++) if (kept[i]) pick.push([i, 1, kept[i] > 2 ? 1.4 : 1, 1]); else if (fl.passed) { if (fl.passed[i]) pick.push([i, 0, 1, 1]); } else pick.push([i, 0, 1, seen]);
  for (let it = 0; it < (ids.length || pick.length ? 5 : 1); it++) {
    P.fill(0); for (let k = 0; k < K; k++) { P[k * K + k] = 1; g[k] = -mu[k]; }
    for (const id of ids) {
      const q = +id, a = ans[id].a; if (q >= NQ) continue; softmax(m, q, mu, 1, pr);
      mean.fill(0); for (let j = 0; j < M; j++) { const o = (q * M + j) * K; for (let k = 0; k < K; k++) mean[k] += pr[j] * m.L[o + k]; }
      const oa = (q * M + a) * K; for (let k = 0; k < K; k++) g[k] += m.L[oa + k] - mean[k];
      for (let j = 0; j < M; j++) { const o = (q * M + j) * K; for (let k = 0; k < K; k++) { const x = (m.L[o + k] - mean[k]) * pr[j]; if (x) for (let l = 0; l <= k; l++) P[k * K + l] += x * (m.L[o + l] - mean[l]); } }
    }
    for (const [i, y, w, e] of pick) { const o = i * K, r = m.F[i]; let d = Math.log(r / (1 - r)) * FN[i]; for (const k of FK[i]) d += FW[o + k] * mu[k]; const p = 1 / (1 + Math.exp(-d)), c = y ? w * (1 - p) : -e * p * (1 - p) / (1 - e * p), v = y ? w * p * (1 - p) : e * p * (1 - p) * (1 - p) / (1 - e * p); for (const k of FK[i]) { const x = FW[o + k]; g[k] += c * x; for (const l of FK[i]) if (l <= k) P[k * K + l] += v * x * FW[o + l]; } }
    for (let k = 0; k < K; k++) for (let l = 0; l < k; l++) P[l * K + k] = P[k * K + l];
    S = invert(P); let step = 0; for (let k = 0; k < K; k++) { let d = 0; for (let l = 0; l < K; l++) d += S[k * K + l] * g[l]; d = Math.max(-1.5, Math.min(1.5, d)); mu[k] += d; step += d * d; }
    if (step < 1e-5) break;
  }
  return { mu, S, n: ids.length };
}
function invert(A) { // symmetric positive definite, via Cholesky
  const n = K, L = new Float64Array(n * n), I = new Float64Array(n * n), R = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = A[i * n + j]; for (let k = 0; k < j; k++) s -= L[i * n + k] * L[j * n + k]; L[i * n + j] = i === j ? Math.sqrt(Math.max(s, 1e-9)) : s / L[j * n + j]; }
  for (let c = 0; c < n; c++) for (let i = c; i < n; i++) { let s = i === c ? 1 : 0; for (let k = c; k < i; k++) s -= L[i * n + k] * I[k * n + c]; I[i * n + c] = s / L[i * n + i]; }
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = 0; for (let k = i; k < n; k++) s += I[k * n + i] * I[k * n + j]; R[i * n + j] = R[j * n + i] = s; }
  return R;
}
function softmax(m, q, mu, shrink, out) { let t = 0; for (let j = 0; j < M; j++) { let d = 0; const o = (q * M + j) * K; for (let k = 0; k < K; k++) d += m.L[o + k] * mu[k]; t += out[j] = Math.exp(m.B[q * M + j] + shrink * d); } for (let j = 0; j < M; j++) out[j] /= t; return out; }
export function predict(m, post, q, out = new Float64Array(M)) { // probability of each answer, allowing for what we don't know yet
  let v = 0; for (let k = 0; k < K; k++) { const x = m.mix[q * K + k]; if (x > .02) v += x * post.S[k * K + k]; }
  // with nothing known this returns the plain share of each answer; the more we know, the more the dials decide
  const g = 1 / Math.sqrt(1 + .55 * v), u = Math.min(1, v); let t = 0;
  for (let j = 0; j < M; j++) { let d = 0; const o = (q * M + j) * K; for (let k = 0; k < K; k++) d += m.L[o + k] * post.mu[k]; t += out[j] = Math.exp(m.B[q * M + j] * (1 - u) + Math.log(m.P[q * M + j] + 1e-4) * u + g * d); }
  for (let j = 0; j < M; j++) out[j] /= t; return out;
}
// Complete "card" of a person: known answers, estimated answers, what they would accept, how much they care.
export function profile(m, ans, post = infer(m, ans)) {
  const A = new Float32Array(NQ * M), C = new Float32Array(NQ * M), W = new Float32Array(NQ), known = new Uint8Array(NQ), p = new Float64Array(M);
  // How much this person cares, overall and per dial, relative to how much people usually care about each question.
  const num = new Float64Array(K), den = new Float64Array(K); let tn = 0, td = 0, open = 0, on = 0;
  for (const id in ans) if (+id < NQ) {
    const q = +id, h = ans[id], w = Math.sqrt(IMP[h.w]), e = Math.sqrt(m.I[q]); tn += w; td += e;
    for (let k = 0; k < K; k++) { const x = m.mix[q * K + k]; num[k] += x * w; den[k] += x * e; }
    for (let j = 0; j < M; j++) if (j !== h.a) { open += h.acc >> j & 1; on += .12 + .6 * m.near[(q * M + h.a) * M + j]; }
  }
  const all = (tn + 6) / (td + 6), tol = (open + 4) / (on + 4), care = num.map((x, k) => (x + 1.6 * all) / (den[k] + 1.6));
  for (let q = 0, o = 0; q < NQ; q++, o += M) {
    const h = ans[q];
    if (h) { known[q] = 1; for (let j = 0; j < M; j++) { A[o + j] = h.a === j ? 1 : 0; C[o + j] = h.acc >> j & 1; } W[q] = IMP[h.w]; }
    else {
      predict(m, post, q, p); let c = 0; for (let k = 0; k < K; k++) c += m.mix[q * K + k] * care[k];
      for (let j = 0; j < M; j++) { A[o + j] = p[j]; let s = 0; for (let i = 0; i < M; i++) s += p[i] * (i === j ? 1 : Math.min(.95, tol * (.12 + .6 * m.near[(o + i) * M + j]))); C[o + j] = s; }
      W[q] = m.I[q] * c * c;
    }
  }
  return { A, C, W, known, post };
}

/* ---------- a pair ---------- */
const relW = {}; // how much each question matters for each kind of relationship
export function relevance(m, seek, taste) {
  const key = seek + (taste ? '*' : ''); if (relW[key] && relW[key].m === m && relW[key].t === taste) return relW[key].w;
  const w = new Float32Array(NQ), F = SEEK[seek] ? SEEK[seek].w : null, v = new Float64Array(K);
  bankKeys.forEach((f, k) => { v[k] = (F ? (f in F ? F[f] : .65) : 1) * (taste ? Math.exp(taste[k]) : 1); });
  for (let q = 0; q < NQ; q++) { let s = 0; for (let k = 0; k < K; k++) s += m.mix[q * K + k] * v[k]; w[q] = seek === 'raw' ? 1 : s * m.d[q]; }
  relW[key] = { m, w, t: taste }; return w;
}
import { FACETS } from './facets.js';
const bankKeys = FACETS.map(f => f[0]);

// Share of what matters to X that Y satisfies: known answers count as they are, unknown ones as probabilities.
function side(X, Y, R) {
  let num = 0, den = 0, unc = 0;
  for (let q = 0, o = 0; q < NQ; q++, o += M) {
    const u = X.W[q] * R[q]; if (!u) continue; const s = X.C[o] * Y.A[o] + X.C[o + 1] * Y.A[o + 1] + X.C[o + 2] * Y.A[o + 2] + X.C[o + 3] * Y.A[o + 3];
    num += u * s; den += u; if (!(X.known[q] && Y.known[q])) unc += u * u * Math.max(s * (1 - s), .01) * (X.known[q] ? 1 : 1.6);
  }
  if (X.extra && Y.extra) for (const h in X.extra) { const x = X.extra[h], y = Y.extra[h]; if (y) { const u = IMP[x.w]; den += u; if (x.acc >> y.a & 1) num += u; } }
  return den ? [num / den, unc / (den * den)] : [.5, .06];
}
export function match(m, X, Y, seek = 'love', taste = null) {
  const R = relevance(m, seek, taste), [a, ua] = side(X, Y, R), [b, ub] = side(Y, X, R);
  const t = Math.sqrt(a * b), sd = t / 2 * Math.sqrt(ua / (a * a + 1e-6) + ub / (b * b + 1e-6)), veto = [];
  let same = 0, sden = 0, odd = 0, on = 0, common = 0;
  for (let q = 0, o = 0; q < NQ; q++, o += M) {
    const d = m.d[q], kx = X.known[q], ky = Y.known[q]; let s = 0, p = 0;
    for (let j = 0; j < M; j++) { s += X.A[o + j] * Y.A[o + j]; const pj = m.P[o + j]; p += pj * pj; }
    same += d * (s - p); sden += d * d * p * (1 - p);
    if (kx && ky) { common++; let e = 0; for (let j = 0; j < M; j++) { const pj = m.P[o + j], w = -Math.log(pj + .01); e += pj * pj * w; if (X.A[o + j] && Y.A[o + j]) odd += w; } odd -= e; on += e * 1.5;
      if (X.db[q] && !meets(X, Y, o)) veto.push([q, 0]); if (Y.db[q] && !meets(Y, X, o)) veto.push([q, 1]); }
  }
  // Flowers: how much more two people picked the same rare things than their numbers alone would explain.
  if (X.fl && Y.fl) { const side = (a, b) => { const nb = Object.keys(b).length, e = Math.min(1, nb / m.Fs); for (const i in a) { const r = m.F[i]; if (r === undefined) continue; const w = -Math.log(r), p = r * e, hit = b[i] ? 1 : 0; odd += .5 * w * (hit - p); on += .5 * w * w * p * (1 - p); same += .6 * (hit - p); sden += .72 * p * (1 - p); } }; side(X.fl, Y.fl); side(Y.fl, X.fl); }
  const zs = same / Math.sqrt(sden), zo = on ? odd / Math.sqrt(on + 4) : 0, z = (t - MID) / SPREAD;
  // score = "fits better than this many strangers out of 100"; it can only get extreme once there is evidence.
  return { score: 100 * phi(z), lo: 100 * phi(z - sd / SPREAD), hi: 100 * phi(z + sd / SPREAD), z, t, a: 100 * a, b: 100 * b, similar: 100 * phi(zs / 1.5), zs, odd: 100 * phi(zo / 1.35), zo, veto, common };
}
// Maximum compatibility our 24-dial model reaches for a perfect-agreement twin at N shared answers (monotone empirical envelope).
const CEIL = [[0, 0], [1, 59], [2, 62], [3, 69], [4, 72], [5, 75], [6, 77], [8, 79], [10, 81], [12, 86], [15, 90], [20, 95], [25, 97], [30, 98], [40, 99], [100, 99], [252, 100]];
export function ceiling(n) {
  if (!n || n <= 0) return 0; if (n >= 252) return 100;
  for (let i = 1; i < CEIL.length; i++) if (n <= CEIL[i][0]) { const [x0, y0] = CEIL[i - 1], [x1, y1] = CEIL[i]; return Math.round(y0 + (y1 - y0) * (n - x0) / (x1 - x0)); }
  return 100;
}
export function ringOf(f, common) {
  const n = common == null ? (f && f.common) || 0 : common;
  if (n < 3 || !f) return { cur: null, cap: 0, n };
  const cur = Math.max(0, Math.min(100, Math.round(f.score)));
  const cap = Math.min(100, Math.max(cur, ceiling(n)));
  return { cur, cap, n };
}
export const MID = .533, SPREAD = .1; // full-information scores of random pairs in simulation
const meets = (X, Y, o) => { for (let j = 0; j < M; j++) if (X.C[o + j] && Y.A[o + j]) return true; return false; };
export function person(m, ans, fl = null) { const X = profile(m, ans, infer(m, ans, fl)); X.fl = fl && fl.kept && Object.keys(fl.kept).length ? fl.kept : null; X.db = {}; for (const q in ans) if (ans[q].w === 4) X.db[q] = 1; X.ans = ans; return X; }

// The original formula (0/1/10/50/250, geometric mean, minus 1/n), kept for comparison.
const OK = [0, 1, 10, 50, 250];
export function classic(ansA, ansB) {
  let n = 0, ga = 0, ta = 0, gb = 0, tb = 0;
  for (const q in ansA) { const a = ansA[q], b = ansB[q]; if (!b) continue; n++; ta += OK[a.w]; if (a.acc >> b.a & 1) ga += OK[a.w]; tb += OK[b.w]; if (b.acc >> a.a & 1) gb += OK[b.w]; }
  if (!n) return 0; return Math.max(0, 100 * (Math.sqrt((ta ? ga / ta : 1) * (tb ? gb / tb : 1)) - 1 / n));
}
export function defaultAccept(m, q, a) { let k = 1 << a; for (let j = 0; j < M; j++) if (m.near[(q * M + a) * M + j] > .34) k |= 1 << j; return k; }

/* ---------- "1 in N" ---------- */
// Fit of this person against a made-up crowd that answered everything. Returns their personal odds curve.
let crowd = null; const FLAT = { mu: new Float64Array(K), S: Float64Array.from({ length: K * K }, (_, i) => i % (K + 1) ? 0 : 1) };
export function odds(m, X, seek = 'love', size = 700) {
  if (!crowd || crowd.m !== m || crowd.p.length < size) { const r = rng(20260621); crowd = { m, p: Array.from({ length: size }, () => { const a = synth(m, r).ans, Y = profile(m, a, FLAT); Y.db = {}; return Y; }) }; }
  const z = []; for (const Y of crowd.p) z.push(match(m, X, Y, seek).z); let mu = 0, sd = 0; for (const x of z) mu += x / z.length; for (const x of z) sd += (x - mu) ** 2 / z.length; sd = Math.sqrt(sd);
  const need = 2.326; // the level of a 99% fit
  const full = Math.sqrt(sd * sd + .55 * Math.max(0, 1 - sd * sd)); // spread still hidden behind unanswered questions
  const tail = 1 - phi((need - mu) / full);
  return { mu, sd: full, one: Math.max(2, Math.round(1 / Math.max(tail, 1e-6))), bestOf: n => 100 * phi(mu + full * phiInv(1 - 1 / (n + 1.6))) };
}

/* ---------- which question next ---------- */
// The one whose answer is hardest to deduce from everything already said: low correlation by construction.
export function gain(m, post, q, p = new Float64Array(M)) {
  predict(m, post, q, p); let g = 0; const mean = new Float64Array(K);
  for (let j = 0; j < M; j++) for (let k = 0; k < K; k++) mean[k] += p[j] * m.L[(q * M + j) * K + k];
  for (let j = 0; j < M; j++) for (let k = 0; k < K; k++) { const x = m.L[(q * M + j) * K + k] - mean[k]; if (x > .01 || x < -.01) for (let l = 0; l < K; l++) { const y = m.L[(q * M + j) * K + l] - mean[l]; if (y) g += p[j] * x * y * post.S[k * K + l]; } }
  return Math.log(1 + g);
}
// demand[q]: how much the people this phone knows care about q (their weight on it). Asking what others
// care about fills exactly the blanks that decide a match.
export function demandOf(m, people) { const d = new Float64Array(NQ); let n = 4; for (const a of people) { n++; for (const q in a) if (+q < NQ) d[q] += Math.sqrt(IMP[a[q].w]); } for (let q = 0; q < NQ; q++) d[q] = (d[q] + 4 * Math.sqrt(m.I[q])) / n; return d; }
export function nextQuestions(m, ans, X, { count = 1, skip = {}, rand = Math.random, lastCats = [], demand = null } = {}) {
  const c = [], p = new Float64Array(M); let mg = 0, md = 0, mw = 0;
  for (let q = 0; q < NQ; q++) if (!(q in ans) && !(q in skip)) { const g = gain(m, X.post, q, p); let h = 1; for (let j = 0; j < M; j++) h -= p[j] * p[j]; const d = (demand ? demand[q] : Math.sqrt(m.I[q])) * h, w = Math.sqrt(X.W[q]); mg += g; md += d; mw += w; c.push([g, d, w, q]); }
  const n = c.length || 1; for (const x of c) x[4] = (.7 * x[0] / mg + x[1] / md + 1.1 * x[2] / mw) * n * (.85 + .3 * rand()) * (lastCats.includes(Q[x[3]].cat) ? .6 : 1);
  c.sort((a, b) => b[4] - a[4]); return c.slice(0, count).map(x => x[3]);
}

/* ---------- learning from the swarm ---------- */
// people: array of answer maps this phone has synced. Shares are updated with a prior worth N0 people;
// loadings take small gradient steps and are pulled back toward the starting model.
export function learn(people, o) { const g = learnSteps(people, o); let r; do r = g.next(); while (!r.done); return r.value; }
// The same work in small bites, so a phone can do it between two frames.
export function* learnSteps(people, { steps = 4, rate = .35, sample = 170, rand = rng(people.length + 1), picks = [] } = {}) {
  const P = Float32Array.from(P0), I = Float32Array.from(I0), n = new Float64Array(NQ), c = new Float64Array(NQ * M), w = new Float64Array(NQ);
  for (const ans of people) for (const id in ans) if (+id < NQ) { n[id]++; c[+id * M + ans[id].a]++; w[id] += Math.sqrt(IMP[ans[id].w]); }
  for (let q = 0; q < NQ; q++) I[q] = ((Math.sqrt(I0[q]) * N0 / 2 + w[q]) / (N0 / 2 + n[q])) ** 2;
  for (let q = 0; q < NQ; q++) for (let j = 0; j < M; j++) P[q * M + j] = (P0[q * M + j] * N0 + c[q * M + j]) / (N0 + n[q]);
  const F = Float32Array.from(F0), fs = F0.reduce((a, b) => a + b, 0), fc = new Float64Array(NF); let seen = 0; for (const k of picks) { const l = Object.keys(k); seen += Math.min(1, l.length / fs); for (const i of l) if (+i < NF) fc[i]++; } for (let i = 0; i < NF; i++) F[i] = Math.min(.9, (F0[i] * 30 + fc[i]) / (30 + seen));
  const m = newModel(L0, P, I, F); m.n = people.length; if (people.length < 60) return m; yield;
  const all = people.filter(a => Object.keys(a).length >= 12), big = all.length > sample ? Array.from({ length: sample }, () => all[rand() * all.length | 0]) : all, scale = all.length / (big.length || 1), G = new Float64Array(NQ * M * K), p = new Float64Array(M);
  for (let it = 0; it < steps; it++) {
    G.fill(0); let k0 = 0; for (const ans of big) { if (++k0 % 4 === 0) yield; const { mu } = infer(m, ans); for (const id in ans) { const q = +id; if (q >= NQ) continue; softmax(m, q, mu, 1, p); for (let j = 0; j < M; j++) { const e = (ans[id].a === j ? 1 : 0) - p[j], o = (q * M + j) * K; for (let k = 0; k < K; k++) G[o + k] += e * mu[k]; } } }
    for (let q = 0; q < NQ; q++) { const f = 1 / (n[q] * .19 + 28); for (let i = q * M * K; i < (q + 1) * M * K; i++) m.L[i] += rate * 2 * f * (G[i] * scale - 28 * .19 * (m.L[i] - L0[i])); }
    intercepts(m);
  }
  prepare(m); return m;
}

/* ---------- a made-up population, for tests, practice souls and "1 in N" ---------- */
const TIES = [['crw','sil',.2],['crw','tru',.2],['wan','ris',.4],['wan','roo',-.3],['mys','roo',.3],['roo','nes',.35],['roo','cau',-.2],['ord','ris',-.2],['ord','dri',.3],['sto','tru',-.3],['ten','cau',.3],['drk','roo',-.2],['fig','blu',.4],['lea','dri',.3],['lea','fig',.2],['wil','scr',-.3],['owl','ord',-.2],['sen','spe',.25],['mer','nes',.25],['abs','drk',.15],['mys','ten',.15],['spe','ord',-.2]];
let CH = null;
function ties() { if (CH) return CH; const S = new Float64Array(K * K); for (let k = 0; k < K; k++) S[k * K + k] = 1; for (const [a, b, r] of TIES) { const i = bankKeys.indexOf(a), j = bankKeys.indexOf(b); S[i * K + j] = S[j * K + i] = r * .9; } CH = new Float64Array(K * K); for (let i = 0; i < K; i++) for (let j = 0; j <= i; j++) { let s = S[i * K + j]; for (let k = 0; k < j; k++) s -= CH[i * K + k] * CH[j * K + k]; CH[i * K + j] = i === j ? Math.sqrt(Math.max(s, .02)) : s / CH[j * K + j]; } return CH; }
export function synth(m, r, { share = 1, only = null } = {}) {
  const C = ties(), e = Array.from({ length: K }, () => gauss(r)), th = new Float64Array(K); for (let i = 0; i < K; i++) for (let j = 0; j <= i; j++) th[i] += C[i * K + j] * e[j];
  const care = Array.from({ length: K }, () => Math.exp(.6 * gauss(r))), tol = .15 + .55 * r(), strict = .7 * gauss(r), p = new Float64Array(M), ans = {};
  for (let q = 0; q < NQ; q++) {
    if (only ? !only.includes(q) : r() > share) continue; softmax(m, q, th, 1, p); let u = r(), a = 0; while (a < M - 1 && (u -= p[a]) > 0) a++;
    let acc = 1 << a; for (let j = 0; j < M; j++) if (j !== a && r() < tol * (.35 + 1.5 * m.near[(q * M + a) * M + j])) acc |= 1 << j;
    let c = 0; for (let k = 0; k < K; k++) c += m.mix[q * K + k] * Math.log(care[k]); const x = c * 1.4 + strict + .9 * gauss(r) + (m.base ? m.base[q] : Math.log(m.I[q] / 14) * .8);
    ans[q] = { a, acc, w: x < -1.35 ? 0 : x < .1 ? 1 : x < 1.05 ? 2 : x < 2 ? 3 : 4 };
  }
  const kept = {}; for (let i = 0; i < NF; i++) { if (r() > share) continue; let d = Math.log(m.F[i] / (1 - m.F[i])) * FN[i]; for (let k = 0; k < K; k++) d += FW[i * K + k] * th[k]; if (r() < 1 / (1 + Math.exp(-d))) kept[i] = r() < .15 ? 3 : 2; }
  return { ans, theta: th, kept };
}

/* ---------- who says what ---------- */
// The line that divides people most on one question. Dials come from the model every phone carries; age and gender only
// from people this phone has really met, and only once there are enough of them on both sides.
export function splits(m, q, sides, groups = []) {
  const o = [], one = new Float64Array(K), S = new Float64Array(K * K);
  for (let k = 0; k < K; k++) { if (m.mix[q * K + k] < .1) continue; const p = [-1, 1].map(s => { one.fill(0); one[k] = s * 1.1; S.fill(0); for (let l = 0; l < K; l++) S[l * K + l] = l === k ? .2 : 1; return Array.from(predict(m, { mu: one, S }, q)); }); let d = 0; for (let j = 0; j < M; j++) d += Math.abs(p[0][j] - p[1][j]) / 2; o.push({ k, names: sides[k], p, d, real: 0 }); }
  for (const g of groups) { const n = g.c.map(c => c.reduce((a, b) => a + b, 0)); if (n[0] < 8 || n[1] < 8) continue; const p = g.c.map((c, i) => c.map((x, j) => (x + 6 * m.P[q * M + j]) / (n[i] + 6))); let d = 0; for (let j = 0; j < M; j++) d += Math.abs(p[0][j] - p[1][j]) / 2; o.push({ k: g.k, names: g.names, p, d: d - .4 * Math.sqrt(1 / n[0] + 1 / n[1]), real: n[0] + n[1] }); }
  return o.sort((a, b) => b.d - a.d);
}
// "About 1 in N people share all of these." Tastes run in packs, so every further match counts three times less than pure chance would say.
export const together = ps => Math.max(2, Math.round(1 / ps.slice().sort((a, b) => a - b).reduce((r, p, i) => r * (i ? Math.min(1, 3 * p) : p), 1)));

/* ---------- tables ---------- */
// Seats n people at tables of about `size`. f(i, j) is how well two people fit; -Infinity means never together.
// Every seat counts its table's average and its second-best neighbour, so nobody ends up beside only one person they like.
export function seat(n, size, f, r = rng(n * 31 + size)) {
  const T = Math.max(1, Math.round(n / size)), F = Array.from({ length: n }, (_, i) => Float64Array.from({ length: n }, (_, j) => i === j ? 0 : Math.max(-400, f(i, j)))), val = t => { let s = 0; for (const i of t) { let a = 0, b1 = -1e9, b2 = -1e9; for (const j of t) if (i !== j) { const x = F[i][j]; a += x; if (x > b1) { b2 = b1; b1 = x; } else if (x > b2) b2 = x; } s += t.length < 2 ? 0 : .6 * a / (t.length - 1) + .4 * (t.length > 2 ? b2 : b1); } return s; };
  let best = null; for (let run = 0; run < (n > 60 ? 2 : 6); run++) { const o = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[o[i], o[j]] = [o[j], o[i]]; } const t = Array.from({ length: T }, () => []); o.forEach((x, i) => t[i % T].push(x)); const v = t.map(val); let still = 0; for (let it = 0; it < 900 * T && still < 260 * T; it++) { still++; const a = r() * T | 0; let b = r() * (T - 1) | 0; if (T < 2) break; if (b >= a) b++; const i = r() * t[a].length | 0, j = r() * t[b].length | 0, x = t[a][i], y = t[b][j]; t[a][i] = y; t[b][j] = x; const va = val(t[a]), vb = val(t[b]); if (va + vb > v[a] + v[b] + 1e-9) { v[a] = va; v[b] = vb; still = 0; } else { t[a][i] = x; t[b][j] = y; } } const s = v.reduce((a, b) => a + b, 0); if (!best || s > best.s) best = { s, t: t.map(x => x.slice()) }; } return best.t;
}
// The best table that includes person 0: everyone must get along with everyone.
export function gather(n, size, f, floor = 40) { const t = [0], left = new Set([...Array(n).keys()].slice(1)); while (t.length < size && left.size) { let b = -1, bv = -1e9; for (const j of left) { let lo = 1e9, sum = 0; for (const i of t) { const x = f(i, j); lo = Math.min(lo, x); sum += x; } const v = .5 * lo + .5 * sum / t.length + (f(0, j) - 50) * .3; if (lo >= floor && v > bv) { bv = v; b = j; } } if (b < 0) break; t.push(b); left.delete(b); } return t; }
// Two people as two gears: the 24 questions that weigh most for both, and whether each would be glad of the other's answer.
export function teeth(m, X, Y, seek = 'love', n = 24) { const R = relevance(m, seek, null), o = []; for (let q = 0, i = 0; q < NQ; q++, i += M) { let a = 0, b = 0; for (let j = 0; j < M; j++) { a += X.C[i + j] * Y.A[i + j]; b += Y.C[i + j] * X.A[i + j]; } const both = X.known[q] && Y.known[q]; o.push({ q, known: !!both, ok: both ? a > .5 && b > .5 : a * b > .4, w: Math.sqrt(X.W[q] * Y.W[q]) * R[q] * (both ? 4 : X.known[q] || Y.known[q] ? 1.3 : 1) }); } return o.sort((a, b) => b.w - a.w).slice(0, n); }

/* ---------- ten thousand people ---------- */
// An invented crowd, as varied as the model thinks real people are, and what each of them would say to a few questions.
// Built in bites, because a phone has other things to do.
export function* throng(m, qs, n = 10000, r = rng(77)) {
  const said = new Uint8Array(n * qs.length), p = new Float32Array(n * qs.length * M), th = new Float32Array(K), list = qs.map(q => Array.from({ length: K }, (_, k) => k).filter(k => m.mix[q * K + k] > .015));
  for (let i = 0; i < n; i++) { for (let k = 0; k < K; k++) th[k] = gauss(r); for (let j = 0; j < qs.length; j++) { let t = 0; const q = qs[j], o = (i * qs.length + j) * M; for (let a = 0; a < M; a++) { let d = m.B[q * M + a]; const l = (q * M + a) * K; for (const k of list[j]) d += m.L[l + k] * th[k]; t += p[o + a] = Math.exp(d); } let u = r() * t, a = 0; while (a < M - 1 && (u -= p[o + a]) > 0) a++; said[i * qs.length + j] = a; for (let b = 0; b < M; b++) p[o + b] /= t; } if (i % 250 === 249) yield i; }
  return { n, of: qs.length, said, p };
}
// When not one of them said all the same: how many missed by the fewest answers, and which lights those are.
export function nearest(c, ans) { const miss = new Uint8Array(c.n); let least = 99; for (let i = 0; i < c.n; i++) { let k = 0; for (let j = 0; j < ans.length; j++) k += c.said[i * c.of + j] !== ans[j]; miss[i] = k; if (k < least) least = k; } let count = 0; for (let i = 0; i < c.n; i++) { miss[i] = miss[i] === least ? 1 : 0; count += miss[i]; } return { on: miss, count, same: ans.length - least }; }
// Who is still there after the first answers, and how likely one more person would be. The second number never drops to nothing.
export function left(c, ans) { const on = new Uint8Array(c.n); let count = 0, sum = 0; for (let i = 0; i < c.n; i++) { let ok = 1, z = 1; for (let j = 0; j < ans.length; j++) { if (c.said[i * c.of + j] !== ans[j]) ok = 0; z *= c.p[(i * c.of + j) * M + ans[j]]; } on[i] = ok; count += ok; sum += z; } return { on, count, chance: sum / c.n }; }
