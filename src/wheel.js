// The carousel. Everybody in the room is seated two by two with whoever fits them best, for three minutes, then it turns.
// The guest whose number comes first does the sums and says who sits where; every phone checks that it makes sense.
// What is said at a table is sealed for the two people sitting at it. The rest of the room only sees that they are talking.
import * as K from './core.js'; import { E } from './core.js'; import { SEEK_KEYS } from './facets.js'; import { topicSeal, topicOpen } from './crypto.js'; import { twoKey } from './hotel.js'; import { tidy } from './light.js'; import { cut } from './album.js'; import { MINLAMP } from './version.js';
const S = K.S; export const TURN = 210000, SEAT = 20000, TALK = 200000, NEED = 4;
export const at = t => { const r = Math.floor(t / TURN), m = t - r * TURN; return { r, m, p: m < SEAT ? 'seat' : m < TALK ? 'talk' : 'bye' }; };
const card = id => id === K.myId() ? { X: K.self(), u: S.me } : S.people.has(id) ? { X: K.cardOf(S.people.get(id)), u: S.people.get(id).u } : null;
// What two people could both be here for. Love only where both would look at each other.
export function purpose(a, b) { const w = (x, y) => !x.wants || !y.gender || (x.wants >> y.gender & 1); for (const k of a.seek || []) if ((b.seek || []).includes(k) && (!['love', 'light'].includes(k) || (w(a, b) && w(b, a)))) return k; return 'friend'; }
export function pairUp(ids, met, card_ = card) {
  const L = ids.map(id => [id, card_(id)]).filter(x => x[1]), n = L.length, M = L.map(() => new Float32Array(n)); for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const f = E.match(K.engine(), L[i][1].X, L[j][1].X, purpose(L[i][1].u, L[j][1].u)); M[i][j] = M[j][i] = f.score - 30 * Math.min(2, f.veto.length) - 250 * (met(L[i][0], L[j][0]) || 0); }
  const all = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) all.push([M[i][j], i, j]); all.sort((a, b) => b[0] - a[0]); const used = new Set(), P = []; for (const [, i, j] of all) if (!used.has(i) && !used.has(j)) { used.add(i); used.add(j); P.push([i, j]); }
  for (let turn = 0, better = true; better && turn < 20; turn++) { better = false; for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) { const [i, j] = P[a], [k, l] = P[b], now = M[i][j] + M[k][l]; for (const [x, y] of [[[i, k], [j, l]], [[i, l], [j, k]]]) if (M[x[0]][x[1]] + M[y[0]][y[1]] > now + .01) { P[a] = x; P[b] = y; better = true; break; } } }
  return P.map(([i, j]) => [L[i][0], L[j][0]]);
}
const same = (a, b) => a.length === b.length && a.every((x, i) => x[0] === b[i][0] && x[1] === b[i][1]);
export class Wheel {
  constructor(room, f) { this.room = room; this.f = f; this.r = -1; this.plan = null; this.met = new Map(); this.words = []; this.with = null; this.off = room.on((e, g, o) => { if (e === 'g') this.hear(g, o); else if (e === 'newcomer' || e === 'in') this.tell(); else if (e === 'out' && this.with === g.id && !this.gone) { this.gone = true; f(); } }); this.tm = setInterval(() => this.tick(), 250); this.tick(); }
  stop() { clearInterval(this.tm); this.off(); for (const g of this.room.guests.values()) g.ride = null; }
  key(a, b) { return a < b ? a + b : b + a; }
  get now() { return at(this.room.now()); }
  // Only phones that know the carousel can sit on it.
  riders() { return [...this.room.guests.keys()].filter(i => i === K.myId() || (S.people.has(i) && S.people.get(i).u.ver >= MINLAMP)).sort(); }
  tell() { if (this.plan && this.plan.by === K.myId() && this.plan.r === this.r) this.room.play({ r: this.r, v: this.plan.v, q: this.plan.p }); }
  tick() {
    const c = this.now, ids = this.riders(); if (c.r !== this.r) { this.r = c.r; this.plan = null; this.with = null; this.words = []; this.gone = false; this.said = false; this.f(); }
    if (c.p === 'seat' && c.m > 3500 && c.m < 14500 && ids.length >= NEED && ids[0] === K.myId()) { const key = ids.join(); if (!this.plan || this.plan.by !== K.myId() || this.plan.key !== key) { const p = pairUp(ids, (a, b) => this.met.get(this.key(a, b))); if (!this.plan || !same(p, this.plan.p)) { this.plan = { r: c.r, by: K.myId(), v: (this.plan ? this.plan.v : 0) + 1, p }; this.tell(); this.f(); } this.plan.key = key; } }
    if (c.m > 15500 && this.plan && !this.sat) { this.sat = c.r; const mine = this.plan.p.find(x => x.includes(K.myId())); this.with = mine ? mine.find(x => x !== K.myId()) : null; for (const [a, b] of this.plan.p) this.met.set(this.key(a, b), (this.met.get(this.key(a, b)) || 0) + 1); this.seat(); this.f(this.with ? 'pair' : 'alone'); } if (this.sat && this.sat !== c.r) { this.sat = 0; for (const g of this.room.guests.values()) g.ride = null; }
    if (this.sat) this.rest(); if (c.p !== this.phase) { this.phase = c.p; this.f(c.p); }
  }
  // Everybody rides along slowly, two to a table.
  seat() { const P = this.plan.p, n = P.length; P.forEach(([a, b], i) => [a, b].forEach((id, k) => { const g = this.room.guests.get(id); if (g) { g.path = null; g.ride = () => { const w = i / n * Math.PI * 2 + this.room.now() / 14000, s = (k ? 1 : -1) * .3; return [4.5 + Math.cos(w + s) * 3.5, 4.5 + Math.sin(w + s) * 3.5]; }; } })); this.tables = P.map((_, i) => () => { const w = i / n * Math.PI * 2 + this.room.now() / 14000; return [5 + Math.cos(w) * 3.5, 5 + Math.sin(w) * 3.5]; }); }
  // Whoever has no table this time stands in the middle, where Potoo can see them.
  rest() { const P = this.plan.p.flat(); let i = 0; for (const g of this.room.guests.values()) if (!g.ride && !P.includes(g.id)) { const k = i++; g.path = null; g.ride = () => { const w = k * 1.1 - this.room.now() / 14000; return [4.5 + Math.cos(w) * 1.5, 4.5 + Math.sin(w) * 1.5]; }; } }
  hear(g, o) {
    const me = K.myId(); if (o.b instanceof Uint8Array && o.to === me) { if (g.id !== this.with || o.r !== this.r) return; const w = topicOpen(twoKey(g.id), o.b); if (w && typeof w.x === 'string' && tidy(w.x, 200)) { this.words = [...this.words, { x: cut(tidy(w.x, 900), 200), at: Date.now() }].slice(-80); this.f('word'); } return; }
    if (!Array.isArray(o.q) || o.r !== this.r || this.sat) return; const ids = new Set(this.riders()), flat = o.q.flat(); if (o.q.length > 30 || flat.length !== o.q.length * 2 || new Set(flat).size !== flat.length || !flat.every(i => typeof i === 'string' && /^[0-9a-f]{64}$/.test(i)) || !ids.has(g.id)) return; if (this.plan && (this.plan.by < g.id || (this.plan.by === g.id && this.plan.v >= o.v))) return; this.plan = { r: o.r, by: g.id, v: Number.isInteger(o.v) ? o.v : 0, p: o.q }; this.f();
  }
  say(x) { x = cut(tidy(x, 900), 200); if (!x || !this.with) return; this.words = [...this.words, { me: 1, x, at: Date.now() }].slice(-80); this.room.last = Date.now(); this.room.send({ t: 'g', r: this.r, to: this.with, b: topicSeal(twoKey(this.with), { x }) }); this.f(); }
}
