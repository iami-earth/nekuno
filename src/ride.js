// The rooftop carousel: everybody who is online, one ride, eight short rounds. No host and no server.
// The rules run on every phone by themselves. Whoever's number comes first only says "everybody has answered, open them" a little earlier than the clock would.
// Nothing here trusts a phone's clock: a round is told as "it began 4 seconds ago", so phones that are wrong by an hour still play together.
import * as E from './engine.js'; import { sha256 } from './crypto.js';
const num = (...a) => { const b = sha256(new TextEncoder().encode(a.join('|'))); return b[0] * 16777216 + b[1] * 65536 + b[2] * 256 + b[3]; }, hex64 = s => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);

/* ---------- what a ride is made of ---------- */
// same: everybody answers, and sees who said the same. ring: grab the brass ring as it swings by. who: point at somebody. mind: guess what one of you said. emoji: say it in three pictures. vote: the best three. end: the podium.
export const ROUNDS = 8, RIDES = [['same', 'ring', 'who', 'mind', 'same', 'emoji', 'vote', 'end'], ['same', 'who', 'ring', 'same', 'mind', 'emoji', 'vote', 'end'], ['same', 'mind', 'emoji', 'vote', 'ring', 'same', 'who', 'end']];
export const PLAY = { same: 15000, ring: 13500, who: 15000, mind: 17000, emoji: 27000, vote: 14000, end: 1500 }, SHOW = { same: 9500, ring: 8000, who: 9000, mind: 9500, emoji: 0, vote: 9500, end: 19000 };
export const SEATS = 12, PASS = [3400, 6900, 9700], SWING = [1500, 1150, 850]; // when the ring swings by, and how long it takes to cross
export const WHO = ['Who of us would survive longest on a desert island?', 'Who of us laughs first at their own jokes?', 'Who of us has the most tabs open right now?', 'Who of us would talk to a ghost instead of running away?', 'Who of us is always late, but brings cake?', 'Who of us has already planned the next three meals?', 'Who of us would adopt the ugliest dog in the shelter?', 'Who of us sings when nobody is home?', 'Who of us could sell sand in a desert?', 'Who of us would get lost in a supermarket?', 'Who of us has the strangest search history?', 'Which of us would you call at 3 a.m.?', 'Who of us cries at adverts?', 'Which of us would you want next to you on a long flight?', 'Who of us has a talent nobody here would guess?', 'Who of us would still eat it after it fell on the floor?', 'Who of us gives the best hugs?', 'Who of us will be famous by accident?', 'Who of us would stay calm in a zombie film?', 'Who of us sends voice messages of four minutes?', 'Who of us dances first at a wedding?', 'Who of us owns too many plants?', 'Who of us would believe a good lie the longest?', 'Who of us is secretly a morning person?', 'Who of us would write the best love letter?', 'Who of us would leave everything and open a beach bar?', 'Who of us says sorry to furniture?', 'Who of us would bring a book to a party?', 'Which of us would you trust with your unlocked phone?', 'Who of us could live a month without a phone?', 'Who of us makes the best first impression?', 'Who of us would be first on the roof when it snows?', 'Who of us needs a holiday the most?', 'Who of us has the best stories and never tells them?', 'Who of us would win a staring contest with Potoo?', 'Who of us would travel to the past instead of the future?'];
export const SHOWME = ['Your day so far', 'Your love life as a weather report', 'The film everybody must see', 'How you wake up', 'Your perfect Sunday', 'What is in your bag', 'Your superpower', 'Your kitchen at midnight', 'You at a party', 'Your childhood', 'The next ten years', 'The house of your dreams', 'Your worst date', 'Your holidays, honestly', 'Why you were late', 'Your hidden talent', 'The best meal of your life', 'How to win your heart', 'Your Monday', 'What your phone thinks of you', 'A secret, in code', 'Your last message to a friend', 'You before coffee', 'What you would take to the moon'];
export const EMOJI = ['😂', '😭', '😍', '🥱', '🤯', '😴', '🥶', '🤠', '👻', '🤖', '👽', '🙈', '🐢', '🐝', '🦊', '🐙', '🦄', '🐔', '🌧️', '☀️', '🌈', '🔥', '🌊', '🌵', '🌙', '⭐', '🍕', '🍝', '🌮', '🍰', '☕', '🍷', '❤️', '💔', '💃', '🏃', '🛋️', '🛌', '📱', '💻', '🎸', '🎬', '📚', '🚲', '✈️', '🏝️', '🧦', '🔑', '💸', '🎉'];
export const CHEER = ['😂', '❤️', '😮', '👏', '🔥', '🤝'];
// Short ones that one can read while turning.
export const ASK = E.Q.filter(q => !q.priv && q.a.length > 2 && q.text.length < 84 && q.a.every(a => a.length < 46)).map(q => q.id);
const mixed = new Map(), deck = (g, name, n) => { const k = g + name; if (!mixed.has(k)) { if (mixed.size > 12) mixed.clear(); const r = E.rng(num(k)), l = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[l[i], l[j]] = [l[j], l[i]]; } mixed.set(k, l); } return mixed.get(k); };
export function roundOf(g, r) { // what comes in round r of game g, the same on every phone
  const ride = Math.floor(r / ROUNDS), i = r % ROUNDS, plan = RIDES[num(g, 'plan', ride) % RIDES.length], k = plan[i], o = { k, i, ride, r }, before = plan.slice(0, i).filter(x => x === 'same' || x === 'mind').length;
  if (k === 'same' || k === 'mind') o.q = ASK[deck(g, 'ask', ASK.length)[(ride * 3 + before) % ASK.length]]; if (k === 'who') o.w = deck(g, 'who', WHO.length)[ride % WHO.length]; if (k === 'emoji' || k === 'vote') o.e = deck(g, 'emoji', SHOWME.length)[ride % SHOWME.length]; return o;
}

/* ---------- is this an answer? ---------- */
export function fine(c, v, ids) { // ids: everybody on board
  if (c.k === 'same' || c.k === 'mind') return Number.isInteger(v) && v >= 0 && v < E.Q[c.q].a.length; if (c.k === 'who' || c.k === 'vote') return hex64(v) && ids.includes(v); if (c.k === 'ring') return Number.isInteger(v) && v >= 0 && v <= 9999; if (c.k === 'emoji') return Array.isArray(v) && v.length > 0 && v.length < 4 && v.every(i => Number.isInteger(i) && i >= 0 && i < EMOJI.length); return false;
}
/* ---------- who gets what ---------- */
const most = m => { let b = 0; for (const n of m.values()) b = Math.max(b, n); return b ? [...m].filter(x => x[1] === b).map(x => x[0]).sort() : []; };
// A: id -> answer. last: the answers of the round before (for the vote). Gives points, who is celebrated, and a count for each choice.
export function judge(c, A, { star, last } = {}) {
  const pts = {}, add = (i, n) => { if (n) pts[i] = (pts[i] || 0) + n; }, out = { pts, top: [], count: new Map() }, ids = [...A.keys()].sort(); for (const v of A.values()) { const k = Array.isArray(v) ? v.join() : v; out.count.set(k, (out.count.get(k) || 0) + 1); }
  if (c.k === 'same') for (const i of ids) add(i, Math.min(3, out.count.get(A.get(i)) - 1));
  if (c.k === 'mind' && A.has(star)) { let n = 0; for (const i of ids) if (i !== star && A.get(i) === A.get(star)) { add(i, 2); out.top.push(i); n++; } add(star, Math.min(3, n)); }
  if (c.k === 'who') { out.top = most(out.count); for (const i of out.top) add(i, 1); for (const i of ids) if (out.top.includes(A.get(i))) add(i, 1); }
  if (c.k === 'ring') { const l = ids.map(i => [A.get(i), i]).sort((a, b) => a[0] - b[0]); for (const [v, i] of l) add(i, v <= 60 ? 3 : v <= 130 ? 2 : v <= 230 ? 1 : 0); if (l.length && l[0][0] <= 230) { out.top = [l[0][1]]; add(l[0][1], 1); } out.list = l; }
  if (c.k === 'vote') { const ok = new Map([...out.count].filter(([i]) => last && last.has(i))); out.top = most(ok); for (const [i, n] of ok) add(i, 2 * n); }
  return out;
}

/* ---------- the game on one phone ---------- */
export class Ride {
  // room: who is here, and how to reach them (see hotel.js). crew(c, id, k): what a resident does. f(what): something changed.
  constructor(room, f, { now = () => Date.now(), later = (g, ms) => setTimeout(g, ms), crew = null } = {}) {
    Object.assign(this, { room, f, now, crew, later }); this.g = Math.random() * 2 ** 31 | 0; this.age0 = now(); this.r = 0; this.t = now(); this.o = 0; this.star = ''; this.A = new Map(); this.last = new Map(); this.ready = new Set(); this.pts = {}; this.lazy = new Map(); this.pair = new Map(); this.mine = null; this.told = now() - 4100; this.fx = []; this.joined = false; this.out = null; this.crown = ''; this.brass = '';
    this.off = room.on((e, g, o) => { if (e === 'g' && o && typeof o.k === 'string') this.hear(g, o); else if (e === 'newcomer') this.tell(1); else if (e === 'in' || e === 'out') f('people'); }); this.begin(0); room.play({ k: 'ask' }); this.tm = setInterval(() => this.tick(), 200);
  }
  stop() { clearInterval(this.tm); this.off(); }
  get c() { return roundOf(this.g, this.r); }
  get open() { return !!this.o; }
  get left() { const c = this.c; return Math.max(0, this.o ? SHOW[c.k] - (this.now() - this.o) : PLAY[c.k] - (this.now() - this.t)); }
  get me() { return this.room.me.id; }
  // Everybody who turns with me: the guests, and the residents while nobody else is here.
  riders() { return [...this.room.guests.values(), ...this.room.residents].sort((a, b) => a.id < b.id ? -1 : 1).slice(0, SEATS + 6); }
  real() { return [...this.room.guests.keys()].filter(i => i === this.me || (this.room.guests.get(i).ride_ === this.g)).sort(); }
  leads() { return this.real()[0] === this.me; }
  begin(r, t = this.now()) { if (r !== this.r || !this.cur) { const c0 = this.cur; this.last = c0 && c0.k === 'emoji' ? this.A : new Map(); } this.r = r; this.t = t; this.o = 0; this.cur = this.c; this.A = new Map(); this.ready = new Set(); this.mine = null; this.out = null; if (this.cur.i === 0) { this.pts = {}; this.pair = new Map(); } if (this.cur.k === 'mind' && !this.star_) { const l = this.riders(); this.star = l.length ? l[num(this.g, r) % l.length].id : this.me; } this.f('round'); }
  // ----- what everybody tells each other ----- (t, n and p belong to the envelope, see wrapUp in hotel.js)
  tell(force) { if (!force && !this.leads()) return; if (force && !this.leads() && this.real().length > 1 && Math.random() > 1 / this.real().length + .2) return; const t = this.now(); this.told = t; this.room.play({ k: 'st', g: this.g, y: t - this.age0, r: this.r, e: t - this.t, o: this.o ? t - this.o : -1, s: this.star, z: Object.fromEntries(Object.entries(this.pts).filter(([i]) => hex64(i)).slice(0, 24)) }); }
  hear(g, o) {
    const t = this.now(), int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
    if (o.k === 'ask') { g.ride_ = g.ride_ || 0; if (this.joined || t - this.age0 > 1200) this.later(() => this.tell(1), Math.random() * 350); return; }
    if (o.k === 'st') {
      if (!int(o.g, 0, 2 ** 31) || !int(o.y, 0, 9e7) || !int(o.r, 0, 1e5) || !int(o.e, 0, 12e4) || !int(o.o, -1, 12e4)) return; const was = g.ride_; g.ride_ = o.g; const age = t - this.age0;
      if (o.g !== this.g) { if (o.y > age + 1500 || (Math.abs(o.y - age) <= 1500 && o.g < this.g)) { this.g = o.g; this.age0 = t - o.y; this.joined = true; this.pts = {}; this.follow(o, t, true); this.room.play({ k: 'in', g: this.g }); } else if (t - this.told > 900) this.tell(1); return; }
      if (was !== o.g) this.f('people'); const first = this.real()[0]; if (g.id === first || o.r > this.r) this.follow(o, t); return;
    }
    if (o.k === 'in') { if (int(o.g, 0, 2 ** 31)) { g.ride_ = o.g; this.f('people'); } return; }
    if (o.k === 'e' && int(o.e, 0, CHEER.length - 1)) { if (t - (g.cheer || 0) > 250) { g.cheer = t; this.cheer(g.id, o.e); } return; }
    if (o.g !== this.g) return; g.ride_ = this.g; if (o.k === 'a' && o.r === this.r && !this.A.has(g.id)) { const c = this.cur, ids = this.riders().map(x => x.id).concat(...(c.k === 'vote' ? [...this.last.keys()] : [])); if (fine(c, o.v, ids) && !(c.k === 'vote' && o.v === g.id)) { this.A.set(g.id, o.v); this.lazy.delete(g.id); if (this.o) this.settle(); this.f('answer'); } }
    if (o.k === 'go' && o.r === this.r && this.o) { this.ready.add(g.id); this.f('ready'); }
  }
  follow(o, t, fresh) {
    const star = hex64(o.s) ? o.s : ''; if (fresh || o.r !== this.r) { if (!fresh && o.r < this.r - 1) return; this.star_ = star; this.begin(o.r, t - o.e); this.star_ = ''; if (star) this.star = star; } else { if (star && !this.o) this.star = star; if (t - o.e < this.t - 400) this.t = t - o.e; }
    // Before a round is opened nobody has points from it yet, so the table of the one who counts is simply everybody's.
    const before = (!this.o && o.o < 0) || this.cur.k === 'end', l = o.z && typeof o.z === 'object' ? Object.entries(o.z).slice(0, 24).filter(([i, n]) => hex64(i) && Number.isInteger(n) && n >= 0 && n < 400) : []; if (before && o.z) this.pts = Object.fromEntries(l); if (o.o >= 0 && !this.o) this.reveal(t - o.o); if (!before) for (const [i, n] of l) if (fresh || !(i in this.pts)) this.pts[i] = n; this.f('state');
  }
  // ----- what I do -----
  answer(v) { const c = this.cur; if (this.o || this.mine !== null || c.k === 'end' || !fine(c, v, this.riders().map(x => x.id).concat([...this.last.keys()])) || (c.k === 'vote' && v === this.me)) return false; this.mine = v; this.A.set(this.me, v); this.lazy.delete(this.me); this.room.play({ k: 'a', g: this.g, r: this.r, v }); this.f('answer'); return true; }
  go() { if (!this.o || this.ready.has(this.me)) return; this.ready.add(this.me); this.room.play({ k: 'go', g: this.g, r: this.r }); this.f('ready'); }
  cheer(id, e) { if (id === this.me) this.room.play({ k: 'e', e }); this.fx = [...this.fx.filter(x => this.now() - x.at < 2600), { id, e, at: this.now() }].slice(-40); this.f('cheer'); }
  // ----- the clock -----
  // Nobody waits for somebody who let the last two rounds go by.
  awaited() { const c = this.cur, l = this.real().filter(i => (this.lazy.get(i) || 0) < 2); return c.k === 'vote' ? l.filter(i => this.room.guests.has(i) && [...this.last.keys()].some(x => x !== i)) : l; }
  tick() {
    const t = this.now(), c = this.cur, lead = this.leads(), e = t - this.t; if (this.crew) for (const g of this.room.residents) if (!this.A.has(g.id) && !this.o && c.k !== 'end' && e > 1700 + num(g.id, this.r) % 5200) { const v = this.crew(c, g, this); if (v !== null && v !== undefined) { this.A.set(g.id, v); this.f('answer'); } }
    if (!this.o) { const all = this.awaited(), crew = this.crew ? this.room.residents : []; const done = c.k !== 'ring' && c.k !== 'end' && e > 2600 && all.length > 0 && all.every(i => this.A.has(i)) && crew.every(g => this.A.has(g.id) || this.crew(c, g, this) === null); if ((lead && (e >= PLAY[c.k] || done)) || e >= PLAY[c.k] + 1800) { this.reveal(t); if (lead) this.tell(); } }
    else { const s = t - this.o, all = this.real().filter(i => (this.lazy.get(i) || 0) < 2), skip = c.k !== 'end' && s > 1800 && all.length > 0 && all.every(i => this.ready.has(i)); if ((lead && (s >= SHOW[c.k] || skip)) || s >= SHOW[c.k] + 1800) { this.begin(this.r + 1); if (lead) this.tell(); } }
    if (lead && t - this.told > (c.k === 'end' ? 1500 : 5000)) this.tell();
  }
  reveal(at) { this.o = at; for (const i of this.real()) if (!this.A.has(i) && this.cur.k !== 'end') this.lazy.set(i, (this.lazy.get(i) || 0) + 1); this.scored = null; this.settle(); this.f('open'); }
  // Counted again when an answer comes in a moment late, without giving anything twice.
  settle() {
    const was = this.scored, out = this.out = judge(this.cur, this.A, { star: this.star, last: this.last }); if (was) for (const i in was.pts) this.pts[i] = (this.pts[i] || 0) - was.pts[i]; for (const i in out.pts) this.pts[i] = (this.pts[i] || 0) + out.pts[i]; this.scored = out; const c = this.cur, me = this.A.get(this.me);
    if (c.k === 'who' && out.top.length) this.crown = out.top[0]; if (c.k === 'ring') this.brass = out.top[0] || '';
    if ((c.k === 'same' || (c.k === 'mind' && this.star === this.me)) && me !== undefined) for (const [i, v] of this.A) if (i !== this.me) { const p = this.pair.get(i) || { s: 0, of: 0, seen: {} }; const had = p.seen[this.r]; if (!had) p.of++; if (v === me && had !== 2) p.s++; p.seen[this.r] = v === me ? 2 : 1; this.pair.set(i, p); }
  }
  // Best first. Whoever left is left out.
  table() { const here = this.riders(); return here.map(g => ({ g, n: this.pts[g.id] || 0 })).sort((a, b) => b.n - a.n || (a.g.id < b.g.id ? -1 : 1)); }
  // The one who said the same as me most often on this ride.
  mate() { return [...this.pair].filter(([i, p]) => p.of > 1 && p.s > 0 && this.room.guests.has(i)).sort((a, b) => b[1].s / b[1].of - a[1].s / a[1].of || b[1].of - a[1].of).map(([id, p]) => ({ id, s: p.s, of: p.of }))[0] || null; }
}
