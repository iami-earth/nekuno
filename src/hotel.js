// Hotel Potoo: rooms where bugs walk, talk and play together, right now. There is no hotel server.
// A room is a topic on the public notice boards, and also travels over direct links and the Wi-Fi, so it works in a tent too.
// Everybody's phone draws the same room from the same few messages. Games run by the clock: every phone knows what time it is,
// so every phone knows which question is up, when Potoo opens its eyes, and whose turn it is to draw. Nobody has to be the host.
import { texts } from './lang.js'; import { enc, dec, hex, cat, unhex } from './bytes.js'; import { H, topic, topicSeal, topicOpen, sign, verify, shared, sha256 } from './crypto.js'; import * as K from './core.js'; import { E } from './core.js'; import { practiceSouls } from './practice.js'; import { tidy } from './light.js'; import { cut, len } from './album.js'; import { unlink } from './shelf.js';

const S = K.S, rng = E.rng, num = (...a) => { const b = sha256(new TextEncoder().encode(a.join('|'))); return b[0] * 16777216 + b[1] * 65536 + b[2] * 256 + b[3]; };
export const SAY = 140, FULL = 22, STEP = 3.1; // letters in a bubble, guests in a room, tiles a second
export const KIND = {
  ride: { n: 'Rooftop carousel', d: 'Everybody who is online, one ride: quick questions, the brass ring, and who said the same as you.', w: 10, h: 10, crew: 3, f: 8, open: [5, 8], sky: 1, r: [] },
  lobby: { n: 'The lobby', d: 'Sit down, look around, talk.', w: 9, h: 9, crew: 3, f: 0, open: [4, 7], r: [[107, 3, 7, 1], [108, 15, 4, 0], [102, 27, 1, 5], [102, 27, 1, 3], [104, 9, 2, 4], [101, 1, 0, 7], [105, 3, 0, 3], [105, 40, 8, 0], [116, 7, 7, 2], [106, 5, 5, 0], [110, 5, 6, 0], [100, 25, 4, 4], [117, 9, 3, 0]] },
  corners: { n: 'Four corners', d: 'A question. Everybody runs to an answer. Who ends up beside you?', w: 10, h: 10, crew: 5, f: 1, open: [5, 5], r: [] },
  hush: { n: "Don't wake Potoo", d: 'Run while it sleeps. Freeze when it looks.', w: 9, h: 9, crew: 3, f: 2, open: [4, 7], r: [] },
  draw: { n: 'The drawing room', d: 'One draws, everybody guesses.', w: 9, h: 6, crew: 2, f: 3, open: [4, 4], r: [[102, 62, 0, 1], [105, 3, 8, 0], [101, 6, 0, 4], [104, 13, 1, 1]] },
  wheel: { n: 'The slow carousel', d: 'It turns when four are here, and seats you with whoever fits you best. Three minutes each.', w: 10, h: 10, crew: 2, f: 5, open: [5, 8], r: [] },
  roof: { n: 'The roof', d: 'Wishes rise from here. Catch one, and answer whoever sent it.', w: 9, h: 6, crew: 2, f: 8, open: [4, 4], sky: 1, r: [[102, 62, 0, 1], [105, 3, 8, 0], [112, 15, 7, 1], [104, 13, 1, 1], [117, 9, 0, 5], [108, 15, 4, 0]] },
};
export const kindOf = key => key.split(':')[0].split('.')[0];
export const twoKey = id => 'two:' + hex(H('two-room', shared(K.forTests(), unhex(id)))).slice(0, 24); // only the two of you can work out this address
export const homeKey = id => 'home:' + id, doorKey = k => 'door:' + k, lampKey = l => (l.h === 2 ? 'wheel:' : 'lamp:') + l.k;
const HOME = [[100, 13, 3, 3], [101, 1, 0, 0], [105, 3, 7, 0], [104, 9, 4, 3], [116, 2, 5, 4]], TWO = [[102, 100, 1, 3], [108, 15, 3, 0], [100, 97, 3, 3], [101, 7, 0, 0], [105, 3, 7, 0], [118, 2, 6, 6], [104, 9, 2, 3], [116, 2, 5, 3]];
export const wide = { 102: [1, 2], 103: [1, 2], 115: [1, 2] };
export function planOf(key) { // what a room looks like
  const k = kindOf(key), id = key.split(':')[1]; if (KIND[k]) { const l = id && S.lamps.find(l => l.k === id); return { ...KIND[k], k, ...(l ? { n: l.n } : {}) }; } if (k === 'two') { const p = [...S.people.values()].find(p => S.chats[p.id] && twoKey(p.id) === key); return { k, n: p ? `You and ${p.u.name}` : 'Just the two of you', w: 8, h: 8, f: 4, open: [3, 6], r: TWO, crew: 0 }; }
  if (k === 'lamp') { const l = S.lamps.find(l => l.k === id); return { k, n: l ? l.n : 'By lantern light', w: 9, h: 9, f: 3, open: [4, 7], r: [[108, 15, 4, 0], [102, 13, 1, 5], [102, 13, 1, 3], [104, 1, 2, 4], [118, 2, 0, 7], [105, 3, 0, 3], [116, 1, 7, 2], [116, 7, 7, 4], [100, 1, 4, 4], [101, 13, 8, 0]], crew: 0 }; }
  if (k === 'door') { const d = S.doors.find(d => d.k === id); return { k, n: d ? d.n : 'Behind a door', w: 9, h: 9, f: 5, open: [4, 7], r: KIND.lobby.r.slice(1), crew: 0 }; } const mine = id === K.myId(), p = S.people.get(id); return { k, n: mine ? 'My room' : p ? `${p.u.name}'s room` : 'A room', w: 8, h: 8, f: 6, open: [4, 6], r: HOME, crew: 0, of: id };
}
export const homeOf = more => more && more.r && more.r.length ? { r: more.r, f: more.f || 0 } : { r: HOME, f: 6 };

/* ---------- messages ---------- */
// Everything is signed with the light, so nobody can speak through somebody else's bug. The boards only see noise: the key of a public room is its name, the key of a private one is known to its guests.
const wrapUp = (name, o) => { const b = enc({ ...o, p: K.pubKey() }); return topicSeal(name, { o: b, s: sign(H('hotel', name, b), K.forTests()) }); };
const unwrap = (name, w) => { try { if (!(w.o instanceof Uint8Array) || w.o.length > 9000 || !(w.s instanceof Uint8Array)) return null; const o = dec(w.o); if (!o || !(o.p instanceof Uint8Array) || o.p.length !== 32 || !verify(w.s, H('hotel', name, w.o), o.p)) return null; o.id = hex(o.p); o.key = hex(w.s).slice(0, 20); return o; } catch { return null; } };
class Line { // one topic, over every road there is
  constructor(name, f) { this.name = 'hotel:' + name; this.x = topic(this.name); this.f = f; this.seen = new Set(); this.off = [K.on('live', d => this.raw(d)), K.on('direct', d => this.raw(d))]; this.plug(); }
  plug() { const b = K.network().board; if (b === this.b) return; this.b = b; if (b) b.sub(this.name, w => this.got(w)); }
  raw(d) { if (!d || d.t !== 'h' || d.x !== this.x || !(d.b instanceof Uint8Array)) return; const w = topicOpen(this.name, d.b); if (w) this.got(w); }
  got(w) { const o = unwrap(this.name, w); if (!o || o.id === K.myId() || this.seen.has(o.key) || K.gossip().blocked.has(o.id)) return; this.seen.add(o.key); if (this.seen.size > 900) this.seen = new Set([...this.seen].slice(-300)); this.f(o); }
  // near: the guests a phone may be linked to directly. Without a list it goes to everybody in reach, which is how two phones in a tent find each other.
  send(o, near) { this.plug(); const b = wrapUp(this.name, { n: Date.now(), ...o }), G = K.gossip(), m = { t: 'h', x: this.x, b }; if (near) for (const id of near) G.direct(id, m); else G.live(m); if (this.b) this.b.raw(this.name, b); }
  close() { this.off.forEach(f => f()); if (this.b) this.b.unsub(this.name); }
}
const safe = s => cut(unlink(tidy(String(s), 900)), SAY);

/* ---------- the front desk: which rooms are open, and the bell ---------- */
export const desk = { rooms: new Map(), line: null, rang: 0, rang2: 0, heard: 0, heard2: 0, said: 0, asked: 0, here: null, door: null, home: null, shut: 0, bogus: new Set() };
const names = l => (Array.isArray(l) ? l : []).filter(i => typeof i === 'string' && /^[0-9a-f]{64}$/.test(i)).slice(0, 8);
// Who is on the rooftop right now, as far as this phone knows them. n counts the others too.
export const upThere = () => { let n = 0; const l = []; for (const [r, x] of desk.rooms) if (r.startsWith('ride.')) { n += x.c; for (const i of x.who || []) if (K.gossip().blocked.has(i)) n--; else if (i !== K.myId() && !l.includes(i)) l.push(i); } return { n: Math.max(0, n), who: l.map(i => S.people.get(i)).filter(Boolean) }; };
// Whoever comes in asks once who is where, instead of waiting for the next round of news.
export const knockDesk = () => { const b = K.network().board; if (desk.line && b && b.up && Date.now() - desk.asked > 8000) { desk.asked = Date.now(); desk.line.send({ t: 'ask' }); } };
export const openTo = () => !!(S.flags.on && S.me.name && !S.moved && !S.me.sealed);
export function deskOn() { if (desk.line || !openTo()) return; desk.line = new Line('desk', o => { if (o.t === 'r' && typeof o.r === 'string' && /^(lobby|corners|hush|draw|wheel|roof|ride)\.\d{1,3}$/.test(o.r) && Number.isInteger(o.c) && o.c >= 0 && o.c <= 60) { const before = guestsAll(); desk.rooms.set(o.r, { c: o.c, at: Date.now(), who: names(o.g) }); if (desk.rooms.size > 300) desk.rooms.delete(desk.rooms.keys().next().value); const after = guestsAll(); if (S.set.hotelPing && before === 0 && after > 0 && o.c > 0 && !desk.here && Date.now() - (desk.pinged || 0) > 6e5) { desk.pinged = Date.now(); K.fire('hotelOpen', o.r, o.c); } K.bump(); } else if (o.t === 'bell' && o.r === 'wheel') called(o); else if (o.t === 'bell' && KIND[o.r] && Date.now() - desk.heard > (o.r === 'ride' ? 12e4 : 6e5)) { desk.heard = Date.now(); K.fire('bell', cut(safe(o.w || ''), 24) || 'Somebody', o.r); } else if (o.t === 'ask' && desk.here && Date.now() - desk.said > 2500) { desk.said = Date.now(); desk.here.told = -1; desk.here.count(); } }); clearInterval(desk.tm); desk.tm = setInterval(() => { if (!openTo()) return; desk.line.plug(); if (!desk.asked) knockDesk(); ajar(); let n = 0; for (const [k, x] of desk.rooms) if (Date.now() - x.at > 55000) { desk.rooms.delete(k); n++; } if (n) K.bump(); }, 5000); }
// My own room stays ajar: while Nek.uno is open anywhere, it tells me when somebody steps in.
const seenAt = new Map(); function ajar() { if (desk.door) return desk.door.plug(); if (desk.home || Date.now() < desk.shut) return; desk.door = new Line(homeKey(K.myId()), o => { if (o.t !== 'hi' || !(o.l instanceof Uint8Array) || Date.now() - (seenAt.get(o.id) || 0) < 6e5) return; K.gossip().addLight(o.l); if (!S.people.has(o.id)) return; seenAt.set(o.id, Date.now()); if (seenAt.size > 50) seenAt.clear(); K.fire('visit', o.id); }); }
// The carousel's own bell. It names who is waiting, and only rings where somebody fits.
function called(o) {
  if (Date.now() - desk.heard2 < 3e5 || (desk.here && desk.here.plan.k === 'wheel')) return; if (o.l instanceof Uint8Array) K.gossip().addLight(o.l); const seek = S.me.seek[0] || 'friend', l = (Array.isArray(o.g) ? o.g : []).filter(i => typeof i === 'string' && /^[0-9a-f]{64}$/.test(i)).slice(0, 12).concat(o.id).filter((x, i, a) => a.indexOf(x) === i && S.people.has(x) && !K.gossip().blocked.has(x)), good = l.map(i => S.people.get(i)).filter(p => K.fit(p, seek).score >= 55);
  if (good.length) { desk.heard2 = Date.now(); K.fire('wheel', good.length, l.length); }
}
export function callWheel(room) { if (Date.now() - desk.rang2 < 9e4 || !desk.line) return false; desk.rang2 = Date.now(); desk.line.send({ t: 'bell', r: 'wheel', w: S.me.name, l: K.myLight(), g: [...room.guests.keys()].slice(0, 12) }); return true; }
export const guestsIn = k => { let n = 0; for (const [r, x] of desk.rooms) if (r.startsWith(k + '.')) n += x.c; return n; }, guestsAll = () => Object.keys(KIND).reduce((a, k) => a + guestsIn(k), 0);
export function ring(k) { if (Date.now() - desk.rang < 3e5 || !desk.line) return false; desk.rang = Date.now(); desk.line.send({ t: 'bell', w: S.me.name, r: k }); return true; }
// The fullest room that still has a free chair, so few people never miss each other. Only when all are full does another one open.
export function pickRoom(k) { let best = null, used = new Set(); for (const [r, x] of desk.rooms) if (r.startsWith(k + '.')) { used.add(+r.split('.')[1]); if (x.c < (k === 'ride' ? 12 : FULL) && !desk.bogus.has(r) && (!best || x.c > best.c)) best = { r, c: x.c }; } if (best) return best.r; let i = 1; while (used.has(i)) i++; return `${k}.${i}`; }

/* ---------- residents ---------- */
// Invented people who live here, always labelled. Where they stand and what they say follows from the clock, so everybody sees the same thing.
const LINES = ['The piano is out of tune. We like it that way.', 'Has anybody seen my other shoe?', 'I came for one night. That was a while ago.', 'Careful, the third step creaks.', 'It smells like rain and toast.', 'Somebody left a poem in the lift.', "Don't sit there. That one is wet.", 'I counted the stars on the ceiling. One is missing.', 'Good evening to everyone with legs.', 'You look like somebody who knows a good story.', 'Tonight I am being brave. Hello.', "I'm not lost. I'm early.", 'Who keeps feeding the plant coffee?', 'Potoo says breakfast is at an hour it will not name.', 'If you hum, the lamp hums back.', 'I dreamt I had elbows.'];
// Every phone teaches its own model, so the residents live by the one all phones start with.
let souls = null, first = null; const plainModel = () => first || (first = E.newModel()), crewOf = (key, n) => { souls = souls || practiceSouls(plainModel()); const day = Math.floor(Date.now() / 864e5), r = rng(num(key, day)), o = [], l = souls.slice(); while (o.length < n && l.length) o.push(l.splice(r() * l.length | 0, 1)[0]); return o; };

/* ---------- a room ---------- */
export class Room {
  constructor(key, { quiet } = {}) {
    this.told0 = (desk.rooms.get(key) || { c: 0 }).c;
    this.key = key; this.plan = planOf(key); this.guests = new Map(); this.log = []; this.fx = []; this.ears = new Set(); this.skews = new Map(); this.born = Date.now(); this.quiet = quiet; this.votes = new Map(); this.dead = false; this.open = !!KIND[this.plan.k] && !key.includes(':'); /* rooms with a key are never mentioned at the front desk */ if (this.open) desk.here = this; if (key === homeKey(K.myId())) { desk.home = this; if (desk.door) { desk.door.close(); desk.door = null; } } this.furnish(this.plan.r); const [x, y] = this.free(this.plan.open[0] + (Math.random() * 4 | 0) - 2, this.plan.open[1] + (Math.random() * 3 | 0) - 1); this.me = { id: K.myId(), me: 1, u: { ...S.me, name: S.me.name }, v: K.self().post.mu, n: Math.max(30, K.answered()), x, y, path: null, says: [], last: Infinity, since: Date.now() }; this.guests.set(this.me.id, this.me);
    this.line = new Line(key, o => this.hear(o)); this.hi(1); for (const ms of [1400, 3800]) setTimeout(() => { if (!this.dead && this.guests.size < 2) this.hi(1); }, ms); /* two who come in at the same moment would miss each other's first word */ this.tm = setInterval(() => this.tick(), 1000); this.crew = this.plan.crew ? crewOf(key, this.plan.crew).map((p, i) => ({ id: p.id, npc: 1 + i, u: p, v: E.infer(plainModel(), p.ans).mu, n: 60, says: [] })) : []; this.tick();
  }
  on(f) { this.ears.add(f); return () => this.ears.delete(f); } tell(e, ...a) { for (const f of this.ears) f(e, ...a); }
  // Phone clocks differ a little. The middle of everybody's clocks is what counts in here.
  now() { const l = [0, ...this.skews.values()].sort((a, b) => a - b), m = l[l.length >> 1]; return Date.now() + (Math.abs(m) > 400 && l.length > 2 ? m : 0); }
  furnish(r) { this.r = r; const w = this.plan.w; this.block = new Set(); for (const [i, , x, y] of r) { if (i === 100) continue; const [a, b] = wide[i] || [1, 1]; for (let p = 0; p < a; p++) for (let q = 0; q < b; q++) this.block.add((y + q) * w + x + p); } if (this.plan.k === 'lobby') for (const c of [[1, 1], [2, 1], [1, 2], [0, 0], [1, 0], [2, 0]]) this.block.add(c[1] * w + c[0]); if (this.plan.k === 'wheel') for (const c of [[4, 4], [5, 4], [4, 5], [5, 5]]) this.block.add(c[1] * w + c[0]); }
  ok(x, y) { return x >= 0 && y >= 0 && x < this.plan.w && y < this.plan.h && !this.block.has(y * this.plan.w + x); }
  free(x, y) { for (let d = 0; d < 9; d++) for (let i = -d; i <= d; i++) for (let j = -d; j <= d; j++) if (Math.max(Math.abs(i), Math.abs(j)) === d && this.ok(x + i, y + j) && ![...this.guests.values(), ...(this.crew ? this.residents : [])].some(g => Math.round(g.x) === x + i && Math.round(g.y) === y + j)) return [x + i, y + j]; return [x, y]; }
  route(a, b) { // shortest way around the furniture
    const w = this.plan.w, s = a[1] * w + a[0], t = b[1] * w + b[0], from = new Map([[s, -1]]), q = [s]; for (let i = 0; i < q.length && !from.has(t); i++) { const c = q[i], x = c % w, y = c / w | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const X = x + dx, Y = y + dy, n = Y * w + X; if (!this.ok(X, Y) || from.has(n) || (dx && dy && (!this.ok(x + dx, y) || !this.ok(x, y + dy)))) continue; from.set(n, c); q.push(n); } }
    if (!from.has(t)) return null; const o = []; for (let c = t; c !== -1; c = from.get(c)) o.unshift([c % w, c / w | 0]); return o;
  }
  // Where somebody is at this moment. They walk the same way on every screen.
  at(g, t = Date.now()) { if (g.ride) { const [x, y] = g.ride(); return { x, y, go: 0 }; } const p = g.path; if (!p) return { x: g.x, y: g.y, go: 0 }; let d = (t - g.t0) / 1000 * STEP; for (let i = 1; i < p.length; i++) { const s = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (d < s) { const k = Math.max(0, d / s); return { x: p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k, y: p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k, go: 1, dx: p[i][0] - p[i - 1][0] - (p[i][1] - p[i - 1][1]) }; } d -= s; } const e = p[p.length - 1]; g.x = e[0]; g.y = e[1]; g.path = null; return { x: g.x, y: g.y, go: 0, end: 1 }; }
  walk(g, x, y, from) { const a = from || this.at(g), p = this.route([Math.round(a.x), Math.round(a.y)], [x, y]); if (!p) return false; p[0] = [a.x, a.y]; g.path = p; g.t0 = Date.now(); g.x = x; g.y = y; g.rest = 0; return true; }
  near() { return [...this.guests.keys()].filter(i => i !== this.me.id); }
  send(o) { if (!this.dead) this.line.send(o, this.near()); }
  hi(ask) { this.said = Date.now(); const a = this.at(this.me); this.line.send({ t: 'hi', l: K.myLight(), x: Math.round(a.x), y: Math.round(a.y), ...(ask ? { a: 1 } : {}) }, ask ? undefined : this.near()); }
  /* ----- what I do ----- */
  go(x, y) { if ([...this.guests.values(), ...this.residents].some(g => !g.me && Math.round(g.x) === x && Math.round(g.y) === y)) [x, y] = this.free(x, y); if (this.walk(this.me, x, y)) { this.last = Date.now(); this.send({ t: 'go', x, y }); return true; } return false; }
  say(t) { t = safe(t).trim(); if (!t) return; this.bubble(this.me, t); this.last = Date.now(); this.send({ t: 'say', x: t }); }
  act(e, to) { this.do(this.me, e, to); this.last = Date.now(); this.send({ t: 'do', e, ...(to ? { to } : {}) }); }
  invite(id) { this.send({ t: 'inv', to: id }); }
  play(o) { this.last = Date.now(); this.send({ t: 'g', ...o }); }
  bubble(g, x) { g.says = [...g.says.filter(s => Date.now() - s.at < 9000), { x, at: Date.now() }].slice(-2); g.rest = 0; this.log = [...this.log, { id: g.id, n: g.u.name, x, me: g.me, npc: g.npc, at: Date.now() }].slice(-60); this.tell('say', g, x); }
  do(g, e, to) { g.act = { e, to, at: Date.now() }; this.tell('do', g, e, to); }
  /* ----- what others do ----- */
  hear(o) {
    const t = Date.now(); let g = this.guests.get(o.id); if (Number.isFinite(o.n)) { const k = o.n - t; if (Math.abs(k) < 36e5) { this.skews.set(o.id, k); if (this.skews.size > 40) this.skews.delete(this.skews.keys().next().value); } } if (this.hid && this.hid.has(o.id)) return;
    const cell = (x, y) => Number.isInteger(x) && Number.isInteger(y) && this.ok(x, y);
    if (o.t === 'hi') { if (!(o.l instanceof Uint8Array)) return; K.gossip().addLight(o.l, this.open ? { id: '' } : null); const p = S.people.get(o.id); if (!p) return; const fresh = !g; if (fresh) { if (this.guests.size > 60) return; g = { id: o.id, x: this.plan.open[0], y: this.plan.open[1], says: [], since: t, n: Math.max(24, Object.keys(p.u.ans).length) }; this.guests.set(o.id, g); } g.u = p.u; g.v = K.cardOf(p).post.mu; g.last = t; if (fresh && cell(o.x, o.y)) { g.x = o.x; g.y = o.y; if (g.x === this.me.x && g.y === this.me.y && this.me.id > g.id && !this.me.path) setTimeout(() => { if (!this.dead) this.go(o.x, o.y); }, 300); /* nobody stands on anybody */ } if (fresh) { this.tell('in', g); this.count(); } if (o.a && !this.answering) { this.answering = 1; setTimeout(() => { this.answering = 0; if (!this.dead) { this.hi(); this.tell('newcomer'); } }, 150 + Math.random() * 900); } return; }
    if (o.t === 'who') { if (o.to === this.me.id && t - this.said > 3000) this.hi(); return; } if (!g) { if (o.t !== 'bye' && (!this.asked || t - this.asked > 2500)) { this.asked = t; this.line.send({ t: 'who', to: o.id }, this.near()); } return; }
    g.last = t; if (o.t === 'bye') { this.guests.delete(o.id); this.tell('out', g); this.count(); return; } if (o.t === 'at') { const a = this.at(g); if (!g.path && cell(o.x, o.y) && (a.x !== o.x || a.y !== o.y)) this.walk(g, o.x, o.y); return; }
    g.pace = (g.pace || []).filter(x => t - x < 6000); if (g.pace.length > 22) return; g.pace.push(t); // nobody gets to flood a room
    if (o.t === 'go') { if (cell(o.x, o.y)) this.walk(g, o.x, o.y); } else if (o.t === 'say') { const x = safe(o.x || '').trim(); if (x) this.bubble(g, x); } else if (o.t === 'do') { if (Number.isInteger(o.e) && o.e >= 0 && o.e < 12) this.do(g, o.e, typeof o.to === 'string' ? o.to : ''); } else if (o.t === 'g') this.tell('g', g, o); else if (o.t === 'inv' && o.to === this.me.id && (!g.inv || t - g.inv > 30000)) { g.inv = t; this.tell('inv', g); }
  }
  hide(id) { (this.hid = this.hid || new Set()).add(id); this.guests.delete(id); this.count(); }
  // The guest whose number comes first tells the front desk how many are here. One message for the whole room.
  count() { this.tell('count'); if (!this.open) return; const ids = [...this.guests.keys()].sort(), c = this.guests.size; if (c < 2 && this.told0 > 0 && Date.now() - this.born < 5000) return; /* others are in here, we just haven't seen each other yet */ desk.rooms.set(this.key, { c, at: Date.now(), who: ids.slice(0, 8) }); if (ids[0] === this.me.id && desk.line && (this.told !== c || Date.now() - this.toldAt > 16000)) { this.told = c; this.toldAt = Date.now(); desk.line.send({ t: 'r', r: this.key, c, ...(this.plan.k === 'ride' ? { g: ids.slice(0, 8) } : {}) }); } K.bump(); }
  tick() {
    const t = Date.now(), beat = 9000 * Math.max(1, this.guests.size / 10); this.line.plug(); for (const g of this.guests.values()) if (!g.me && t - g.last > 2.9 * beat + 4000) { this.guests.delete(g.id); this.tell('out', g); this.count(); } if (t - Math.max(this.last || 0, this.said) > beat) { this.last = t; const a = this.at(this.me); this.send({ t: 'at', x: Math.round(a.x), y: Math.round(a.y) }); } if (t - (this.toldAt || 0) > 16000) this.count(); if (this.told0 > 1 && this.guests.size < 2 && t - this.born > 8000) { this.told0 = 0; desk.bogus.add(this.key); this.tell('ghost'); } else if (this.guests.size > 1) this.told0 = 0; this.live();
  }
  // As people arrive, the residents make room for them.
  get residents() { const real = this.guests.size - 1; if (this.plan.k === 'ride') return real ? [] : this.crew; /* they only ride with somebody who would be alone */ return this.crew.slice(0, Math.max(0, this.crew.length - real)); }
  live() { if (!['lobby', 'draw', 'roof', 'wheel'].includes(this.plan.k)) return; const t = this.now(); for (const g of this.residents) { const P = 9000 + g.npc * 1700, k = Math.floor((t + g.npc * 3100) / P); if (g.k === k) continue; const spot = n => { const r = rng(num(this.key, g.npc, n)); for (let i = 0; i < 30; i++) { const x = r() * this.plan.w | 0, y = r() * this.plan.h | 0; if (this.ok(x, y)) return [x, y, r()]; } return [this.plan.open[0], this.plan.open[1], 1]; }, a = spot(k - 1), b = spot(k); if (g.x === undefined) { g.x = a[0]; g.y = a[1]; } const first = g.k === undefined; g.k = k; if (b[2] < .7) this.walk(g, b[0], b[1]); if (!first && b[2] > .72 && this.plan.k === 'lobby') setTimeout(() => { if (!this.dead) this.bubble(g, b[2] > .93 ? cut(g.u.line, SAY) : LINES[Math.floor(b[2] * 1000) % LINES.length]); }, 1500); } }
  leave() { if (this.dead) return; this.line.send({ t: 'bye' }, this.near()); this.dead = true; if (desk.here === this) desk.here = null; if (desk.home === this) { desk.home = null; desk.shut = Date.now() + 1500; } clearInterval(this.tm); this.guests.delete(this.me.id); if (this.open) { desk.rooms.set(this.key, { c: this.guests.size, at: Date.now(), who: [...this.guests.keys()].slice(0, 8) }); if (desk.line && !this.guests.size) desk.line.send({ t: 'r', r: this.key, c: 0 }); if (!this.guests.size) desk.rooms.delete(this.key); } setTimeout(() => this.line.close(), 300); K.bump(); }
}

/* ---------- four corners ---------- */
export const ROUND = 22000, PICK = 14000; const OPEN = E.Q.filter(q => !q.priv && q.a.length > 2).map(q => q.id);
export const cornerAt = t => { const r = Math.floor(t / ROUND), n = OPEN.length, e = Math.floor(r / n), g = rng(5077 + e), a = cornerAt.e === e ? cornerAt.a : OPEN.slice(); if (cornerAt.e !== e) { for (let i = n - 1; i > 0; i--) { const j = g() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } cornerAt.e = e; cornerAt.a = a; } return { r, q: a[r - e * n], t: t - r * ROUND }; };
const BASE = [[0, 0], [5, 0], [0, 5], [5, 5]]; // Sixteen places in every corner. If one is taken, the next one will do.
export const spotIn = (a, id, r, k = 0) => { const i = (num(id, r, a) + k * 7) % 16, [x, y] = BASE[a]; return [x + i % 4 + (x ? 1 : 0), y + (i >> 2) + (y ? 1 : 0)]; };
export const middle = (id, r) => { const g = rng(num(id, r)); return [3 + (g() * 4 | 0), 3 + (g() * 4 | 0)]; };
// What a resident answers: what the model thinks somebody like them would say, with a little luck.
export const crewSays = (g, q, r) => { if (g.u.ans[q]) return g.u.ans[q].a; const p = E.predict(plainModel(), E.infer(plainModel(), g.u.ans), q), x = rng(num(g.id, r))(); let s = 0; for (let i = 0; i < p.length; i++) { s += p[i]; if (x < s) return i; } return 0; };

/* ---------- don't wake potoo ---------- */
export const RACE = 60000, LINEUP = 8000, RUN = 52000, FAR = 100, FAST = 8.4, BACK = 30, STUN = 1500, GRACE = 240;
const nights = new Map(); export function sleepOf(r) { // when Potoo sleeps and when it looks, for one race: [falls asleep, opens an eye, looks, stops looking, only pretended]
  if (nights.has(r)) return nights.get(r); const g = rng(num('hush', r)), o = []; let t = LINEUP; while (t < RUN) { const a = t, b = a + 1500 + g() * 2900, fake = g() < .2, c = b + 480 + g() * 260, d = fake ? c : c + 1000 + g() * 1100; o.push([a, b, c, d, fake]); t = d; } if (nights.size > 6) nights.clear(); nights.set(r, o); return o;
}
export const eyes = (r, t) => { for (const [a, b, c, d, f] of sleepOf(r)) if (t >= a && t < d) return t < b ? 0 : t < c ? 1 : 2; return 0; }, looking = (r, t) => sleepOf(r).some(([, , c, d, f]) => !f && t > c && t < d);
// How a resident runs: brave ones start late and stop late.
export function crewRun(g, r) { const k = 'run' + r; if (g[k]) return g[k]; const x = rng(num(g.id, r)), l = []; let d = 0, t; for (const [a, b, c, e, f] of sleepOf(r)) { const from = a + 150 + x() * 700, slip = x() < .14 && !f, to = Math.min(slip ? c + GRACE + 60 : b + 150 + x() * 330 * (f ? .5 : 1), RUN); if (to <= from) continue; const n = d + (to - from) / 1000 * FAST * .97; l.push([from, d, to, Math.min(FAR, n)]); d = n; if (d >= FAR) { t = to - (n - FAR) / FAST / .97 * 1000; break; } if (slip) { d = Math.max(0, d - BACK); l.push([to + 260, d, to + 261, d, 1]); } } g[k] = { l, done: t }; return g[k]; }
export const crewAt = (run, t) => { let d = 0, go = 0; for (const [a, p, b, q] of run.l) { if (t < a) break; go = t < b ? 1 : 0; d = go ? p + (q - p) * (t - a) / (b - a) : q; } return { d, go }; };

/* ---------- the drawing room ---------- */
export const DRAW = 80000, SHOW = 7000, OVER = 67000;
export const WORDS = 'apple anchor angel ant balloon banana bed bee bell bicycle bird boat book boot bottle bread bridge brush bus butterfly cactus cake camel camera candle car carrot castle cat chair cheese cherry clock cloud coffee crab crown cup diamond dog door dragon drum duck ear egg elephant eye feather fire fish flag flower foot fork fox frog ghost giraffe glasses guitar hammer hand hat heart house ice key kite knife ladder lamp leaf lemon lighthouse lion lock mermaid mirror monkey moon mountain mouse mushroom nest nose octopus onion owl penguin piano pig pirate pizza queen rabbit rain rainbow ring robot rocket rose sandwich scissors shark sheep shoe skateboard snail snake snowman sock spider spoon star sun swan sword table tent tiger tooth train tree umbrella unicorn volcano whale window witch zebra'.split(' ');
export const norm = s => tidy(String(s), 80).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^(an?|the) /, '').replace(/[^a-z]/g, ''), seal_ = (w, r) => hex(H('draw', norm(canon(w)), String(r))).slice(0, 16);
// The words travel in English and are shown in the reader's language, so people who don't share one can still draw for each other. A guess counts in both.
const OWN = (texts('w') || []).map(w => w.split('/')), key = s => tidy(String(s), 80).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^(an?|the|una?|el|la|los|las) /, '').replace(/^(这|那)?是?一?[个只条把朵棵颗艘架台张本辆头匹座顶]/, '').replace(/[^\p{L}]/gu, '');
export const inWords = w => { const i = WORDS.indexOf(w); return OWN[i] ? OWN[i][0] : w; };
export function canon(s) { const k = key(s), i = OWN.findIndex(l => l.some(x => key(x) === k)); return i < 0 ? s : WORDS[i]; }
// Whose turn it is follows from the clock and the guest list. Potoo steps in when nobody else is here.
export const turnOf = (room, r) => { const l = [...room.guests.values()].filter(g => Date.now() - g.since > 6000 || g.me).map(g => g.id).sort(); return l.length > 1 ? l[num('turn', r) % l.length] : ''; };
export const wordsFor = r => { const g = rng(num('words', r, K.myId())), o = []; while (o.length < 3) { const w = WORDS[g() * WORDS.length | 0]; if (!o.includes(w)) o.push(w); } return o; };
// What Potoo can draw: lines on a 100 by 80 board.
const ART = { house: 'M20 70V38L50 14L80 38V70ZM42 70V50H58V70M62 46H72V56H62Z', fish: 'M18 40C32 16 62 18 74 40C62 62 32 64 18 40M74 40L90 24V56ZM32 36L33 36M48 28C54 36 54 46 48 54', moon: 'M62 12C30 12 22 54 48 68C58 73 70 70 76 62C54 62 46 30 62 12', cup: 'M26 26H64V48C64 66 26 66 26 48ZM64 32C82 30 80 52 62 50M36 18C32 12 40 10 36 4M50 18C46 12 54 10 50 4', star: 'M50 8L60 32L86 34L66 50L73 74L50 60L27 74L34 50L14 34L40 32Z', boat: 'M14 52H86L72 70H28ZM48 52V10L78 44H48M42 46L42 18L24 44H42', tree: 'M45 74V50M55 74V50M50 8C24 8 16 34 30 44C36 56 64 56 70 44C84 34 76 8 50 8', heart: 'M50 70C10 44 18 12 38 14C46 15 50 24 50 28C50 24 54 15 62 14C82 12 90 44 50 70', umbrella: 'M12 42C14 4 86 4 88 42C78 34 72 34 62 42C56 34 46 34 38 42C30 34 22 34 12 42M50 38V66C50 76 38 76 38 66', key: 'M34 26A14 14 0 1034 54A14 14 0 1034 26M48 40H88V54M76 40V52', snail: 'M12 66H70C84 66 84 40 80 30M80 34L74 22M82 32L90 22M62 66C76 40 54 20 36 30C18 40 24 64 42 60C56 56 54 40 44 40C36 40 36 50 42 50', cactus: 'M42 72V18C42 8 58 8 58 18V72ZM42 48H28C20 48 20 40 20 28M58 40H72C80 40 80 32 80 22M30 72H70', ghost: 'M26 70V34C26 6 74 6 74 34V70L64 60L56 70L48 60L38 70ZM42 32L42 38M58 32L58 38M46 50C48 46 54 46 56 50', mushroom: 'M12 42C14 6 86 6 88 42ZM40 42C40 56 36 66 34 72H66C64 66 60 56 60 42M34 26L35 26M52 18L53 18M68 30L69 30', cat: 'M24 70C10 44 22 34 24 10L40 24H60L76 10C78 34 90 44 76 70ZM38 42L38 46M62 42L62 46M46 54L50 58L54 54M14 50L32 54M86 50L68 54', rocket: 'M50 4C68 20 68 44 62 58H38C32 44 32 20 50 4M50 26A7 7 0 1050 40A7 7 0 1050 26M38 46L24 64H40M62 46L76 64H60M44 62L50 78L56 62', candle: 'M36 74V30H62V74ZM49 30V22M49 22C40 14 48 8 49 2C52 8 58 14 49 22M26 74H72', snowman: 'M50 78A18 16 0 1150 46A18 16 0 1150 78M50 46A13 12 0 1150 22A13 12 0 1150 46M36 22H64M42 22V6H58V22M45 32L46 32M55 32L56 32M32 58L14 46M68 58L86 46', spider: 'M50 56A14 12 0 1150 30A14 12 0 1150 56M50 30V2M37 38L18 26L10 36M37 46L16 46L8 58M40 52L24 64L20 76M63 38L82 26L90 36M63 46L84 46L92 58M60 52L76 64L80 76', glasses: 'M30 28A16 15 0 1030 58A16 15 0 1030 28M70 28A16 15 0 1070 58A16 15 0 1070 28M46 42Q50 36 54 42M14 40L4 30M86 40L96 30' }; const ARTS = Object.keys(ART);
export const potooDraws = r => { const w = ARTS[num('potoo-draws', r) % ARTS.length]; return { w, d: ART[w] }; };
// Potoo hears every guess. It also tells whether somebody was close.
export const close = (a, b) => { a = norm(a); b = norm(b); if (!a || !b || Math.abs(a.length - b.length) > 1 || b.length < 4) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++; return Math.max(a.length, b.length) - i - j <= 1; };
export { len, num };
