// How the swarm works: any two phones that meet compare notes and each leaves knowing more.
// Every phone keeps the lights most like its owner's plus a random handful, so nobody needs to hold everyone.
import { enc, dec, hex, unhex, rand, cat, eq } from './bytes.js';
import { H, channel, seal, open, sealFresh, openFresh, newSecret, pub, shared, mailTag, verify, sign } from './crypto.js';
import { unpack, mins, tidy, DOORS, TAG } from './light.js'; import { genuine, wire, YEAR } from './keep.js';

const WEEK = 7 * 1440, MAIL_TTL = 14 * 1440, FRAME = 60000;
export const LIMITS = { slips: 6e6, strangers: 3e6, lights: 3000, mail: 600, mailSize: 8192, questions: 800, posts: 400, wall: 7 * 1440 };

/* Doors: private circles inside the swarm. A door is nothing but a random key that travels in a link. Every light carries
   four short marks; whoever holds a door's key can tell which lights belong to it, for everyone else the marks are noise. */
export const doorId = key => hex(H('door', key)).slice(0, 16), doorTag = (key, pk) => H('door-mark', key, pk).slice(0, TAG);
const doorProof = (key, a, b, pk) => H('door-proof', key, ...[hex(a), hex(b)].sort(), pk).slice(0, 12);

/* A Bloom filter: "here is roughly everything I already have", in a few bytes. */
export function bloomMake(keys, salt) { const m = Math.max(64, keys.length * 12 >> 3), b = new Uint8Array(m); for (const k of keys) for (let i = 0; i < 6; i++) { const h = fnv(k, salt + i * 0x9e37) % (m * 8); b[h >> 3] |= 1 << (h & 7); } return b; }
export function bloomHas(b, key, salt) { for (let i = 0; i < 6; i++) { const h = fnv(key, salt + i * 0x9e37) % (b.length * 8); if (!(b[h >> 3] >> (h & 7) & 1)) return false; } return true; }
function fnv(s, seed) { let h = 2166136261 ^ seed; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ h >>> 15) >>> 0; }

export function questionHash(t, a) { return hex(H('question', t, ...a.flatMap(x => ['|', x]))).slice(0, 12); }
export function packQuestion(q, sk, pk) { const a = q.a.map(x => tidy(x, 60)), t = tidy(q.t, 140), h = questionHash(t, a); return { t, a, by: pk, at: mins(), s: sign(H('q', t, ...a, String(mins())), sk), h }; }
export function checkQuestion(q) { if (!q || typeof q.t !== 'string' || !Array.isArray(q.a) || q.a.length < 2 || q.a.length > 4 || q.t.length > 200) return null; if (!verify(q.s, H('q', q.t, ...q.a, String(q.at)), q.by)) return null; return { t: tidy(q.t, 140), a: q.a.map(x => tidy(x, 60)), by: q.by, at: q.at, s: q.s, h: questionHash(q.t, q.a) }; }

// Housekeeping between two phones: keys, hearts, a secret yes. It travels like any letter, and no phone rings for it, or a ring would give a secret yes away.
const SILENT = new Set(['v', 'vk', 'ak', 'lk', 're', 'lo', 'ghost', 'nod']);
export class Gossip {
  // hooks: vecOf(light) -> Float array describing a person; similarity uses dot products of these.
  constructor({ sk, pk, hooks = {}, now = () => Date.now(), version = 1 }) {
    Object.assign(this, { sk, pk, id: hex(pk), hooks, now, version }); this.lights = new Map(); this.gone = new Map(); this.mail = new Map(); this.seenMail = new Map(); this.questions = new Map(); this.blocked = new Set(); this.pinned = new Set();
    this.peers = new Map(); this.mine = null; this.vec = null; this.listeners = {}; this.stats = { in: 0, out: 0, lights: 0 }; this.seenLive = new Map(); this.doors = []; this.posts = new Map(); this.sealed = false; this.slips = new Map(); this.D = null; this.own = []; this.asks = new Map(); this.keepers = new Map();
  }
  on(e, f) { (this.listeners[e] = this.listeners[e] || []).push(f); return () => { this.listeners[e] = this.listeners[e].filter(x => x !== f); }; }
  emit(e, ...a) { for (const f of this.listeners[e] || []) try { f(...a); } catch (x) { console.error('gossip listener', e, x); } }
  mins() { return mins(this.now()); }

  /* ----- records ----- */
  setMine(bytes, vec, sealed = false) { this.mine = bytes; this.vec = vec; this.sealed = sealed; for (const p of this.peers.values()) if (p.ready && this.mayMeet(p)) this.push(p, { k: 'lt', r: [bytes] }); }
  mayMeet(p) { return !this.sealed || !!(p.doors && p.doors.size); }
  addLight(bytes, from = null, { quiet = false, met = false, trusted = false, vec = null } = {}) {
    let u; try { u = unpack(bytes, { check: !trusted }); } catch { return null; } if (u.id === this.id || this.blocked.has(u.id)) return null; if (u.seq > this.mins() + 60 * 26) return null; if (!u.gone && this.hooks.accept && !this.hooks.accept(u)) return null; const doors = this.marks(u); if (u.sealed && !u.gone && !doors) return null; if (from && !met && !doors && !u.gone && from.id !== u.id && !this.pinned.has(u.id) && !this.lights.has(u.id) && this.hooks.wary && !this.hooks.wary(u)) return null;
    const old = this.lights.get(u.id), dead = this.gone.get(u.id); if (dead && dead.seq >= u.seq) return null;
    if (u.gone) { this.gone.set(u.id, { seq: u.seq, bytes }); this.lights.delete(u.id); for (const [k, m] of this.mail) if (m.by === u.id) this.mail.delete(k); this.emit('gone', u.id); this.relay({ k: 'lt', r: [bytes] }, from); return u; }
    if (old && (old.u.seq > u.seq || (old.u.seq === u.seq && (old.u.full || !u.full)))) { if (met) { old.met = this.mins(); this.emit('light', old, false); } return null; }
    const rec = { u, bytes, got: this.mins(), first: old ? old.first : this.mins(), met: met ? this.mins() : old ? old.met : 0, vec: vec || (this.hooks.vecOf ? this.hooks.vecOf(u) : null), quiet, seen: old ? old.seen : 0, doors };
    this.lights.set(u.id, rec); this.stats.lights++; this.emit('light', rec, !old); if (!quiet && u.full) this.relay({ k: 'lt', r: [bytes] }, from, p => this.visible(rec, p)); if (this.lights.size > LIMITS.lights * 1.05) this.evict(); return rec;
  }
  near(rec, vec) { if (!vec || !rec.vec) return 0; let s = 0; for (let i = 0; i < vec.length; i++) s += vec[i] * rec.vec[i]; return s; }
  /* ----- doors ----- */
  setDoors(list) { this.doors = list; for (const r of this.lights.values()) r.doors = this.marks(r.u); for (const [i, x] of this.posts) if (!list.some(d => d.id === x.d)) { this.posts.delete(i); this.emit('unpost', i); } for (const p of this.peers.values()) if (p.ready) { this.prove(p); if (p.proofs) this.proved(p, { t: p.proofs }); } }
  marks(u) { if (!u.tags || !this.doors.length) return null; const o = []; for (const d of this.doors) { const t = doorTag(d.key, u.pk); for (let i = 0; i < DOORS; i++) if (eq(t, u.tags.subarray(i * TAG, i * TAG + TAG))) { o.push(d.id); break; } } return o.length ? o : null; }
  // A light that is only shown inside its doors never leaves for a phone that has not proved it holds the same key.
  visible(r, p) { return !r.u.sealed || !!(p.doors && r.doors && r.doors.some(d => p.doors.has(d))); }
  prove(p) { if (!p.theirNonce) return; const t = this.doors.slice(0, DOORS).map(d => doorProof(d.key, p.nonce, p.theirNonce, this.pk)); while (t.length < DOORS) t.push(rand(12)); this.push(p, { k: 'dr', t: t.sort(() => Math.random() - .5) }); }
  proved(p, m) { p.proofs = m.t; const had = p.doors ? p.doors.size : 0, s = new Set(); // kept, in case this phone gets the same key later
    for (const d of this.doors) { const x = doorProof(d.key, p.nonce, p.theirNonce, p.pk); if ((m.t || []).slice(0, 8).some(y => y instanceof Uint8Array && eq(x, y))) s.add(d.id); } p.doors = s; if (s.size && s.size !== had) { if (this.sealed && this.mine) this.push(p, { k: 'lt', r: [this.mine] }); this.summary(p); this.emit('door', p, s); } }
  // The wall behind a door: short signed notes that members carry to each other. They fade after a week.
  say(d, x) { const at = this.mins(), t = tidy(x, 400); if (!t) return null; return this.addPost({ d, by: this.pk, at, x: t, s: sign(H('post', d, String(at), t), this.sk) }); }
  addPost(o, from = null, quiet = false) {
    if (!o || typeof o.d !== 'string' || typeof o.x !== 'string' || o.x.length > 500 || !(o.by instanceof Uint8Array) || o.by.length !== 32 || !Number.isInteger(o.at) || !this.doors.some(d => d.id === o.d) || (from && !(from.doors && from.doors.has(o.d)))) return null; const now = this.mins(); if (o.at > now + 60 || o.at < now - LIMITS.wall) return null;
    const by = hex(o.by), i = hex(H('post-id', o.d, o.by, String(o.at), o.x)).slice(0, 14); if (this.posts.has(i) || this.blocked.has(by)) return null; let n = 0, same = 0; for (const p of this.posts.values()) if (p.d === o.d) { n++; if (p.id === by && p.at > now - 1440) same++; } if (same >= 60 || (!quiet && !verify(o.s, H('post', o.d, String(o.at), o.x), o.by))) return null;
    if (n >= LIMITS.posts) { const old = [...this.posts].filter(x => x[1].d === o.d).sort((a, b) => a[1].at - b[1].at)[0]; if (old[1].at > o.at) return null; this.posts.delete(old[0]); this.emit('unpost', old[0]); } const rec = { i, d: o.d, by: o.by, id: by, at: o.at, x: tidy(o.x, 400), s: o.s, quiet }; this.posts.set(i, rec); this.emit('post', rec); if (!quiet) this.relay({ k: 'ps', p: [this.wireP(rec)] }, from, p => p.doors && p.doors.has(o.d)); return rec;
  }
  wireP(p) { return { d: p.d, by: p.by, at: p.at, x: p.x, s: p.s }; }
  evict() { // keep people you know, then the most similar, then a random sample (needed for honest statistics)
    const all = [...this.lights.values()].filter(r => !this.pinned.has(r.u.id) && !r.met), room = Math.max(0, LIMITS.lights - (this.lights.size - all.length)); all.sort((a, b) => this.near(b, this.vec) - this.near(a, this.vec));
    const keep = new Set(all.slice(0, room * .7 | 0)), rest = all.slice(room * .7 | 0).sort((a, b) => fnv(a.u.id, 17) - fnv(b.u.id, 17)); for (const r of rest.slice(0, room - keep.size)) keep.add(r); for (const r of all) if (!keep.has(r)) { this.lights.delete(r.u.id); this.emit('forget', r.u.id); }
  }
  addQuestion(q, from = null) { const c = checkQuestion(q); if (!c || this.questions.has(c.h) || this.blocked.has(hex(c.by)) || this.questions.size >= LIMITS.questions) return null; const rec = { ...c, from: from ? from.id : null, ok: false }; this.questions.set(c.h, rec); this.emit('question', rec); return rec; }
  // A question only travels on from phones whose owner answered it and did not hide it.
  endorse(h) { const q = this.questions.get(h); if (q && !q.ok) { q.ok = true; this.relay({ k: 'qs', q: [this.wireQ(q)] }); } }
  wireQ(q) { return { t: q.t, a: q.a, by: q.by, at: q.at, s: q.s }; }

  /* ----- mail: sealed letters, carried by whoever passes ----- */
  week() { return Math.floor(this.mins() / WEEK); }
  // A letter waits on the boards for a month, so somebody who stays away for four weeks still finds it.
  myTags() { const w = this.week(); return [w - 5, w - 4, w - 3, w - 2, w - 1, w, w + 1].map(x => mailTag(this.pk, x)); }
  // Tags for the coming weeks too: a phone that isn't opened for a while still knows its own letters.
  tagsAhead(n = 8) { const w = this.week(); return Array.from({ length: n + 3 }, (_, i) => mailTag(this.pk, w - 2 + i)); }
  compose(toId, obj) { const to = unhex(toId), L = this.lights.get(toId), k = this.locks && L && L.u.ver > 6 ? this.locks.to(toId, L.u.key) : null, box = k ? sealFresh(this.sk, to, k, { ...obj, rk: this.locks.mine(toId) }) : seal(this.sk, to, obj), e = { to: mailTag(to, this.week()), x: this.mins() + MAIL_TTL, b: box }; const id = this.envId(e), all = SILENT.has(obj.t) ? { ...e, q: 1 } : e; this.mail.set(id, { ...all, own: true, by: this.id, at: this.mins() }); this.relay({ k: 'ml', e: [e] }); this.emit('envelope', id, all); return { id, e }; }
  envId(e) { return hex(H('env', e.b)).slice(0, 24); }
  addMail(e, from = null) {
    if (!e || !(e.b instanceof Uint8Array) || e.b.length > LIMITS.mailSize || e.b.length < 100 || typeof e.to !== 'string' || !(e.x > this.mins()) || e.x > this.mins() + MAIL_TTL + 60) return false;
    const id = this.envId(e); if (this.seenMail.has(id) || this.mail.has(id)) return false; this.seenMail.set(id, e.x);
    if (this.myTags().includes(e.to)) { const got = open(this.sk, e.b) || (this.locks && openFresh(this.sk, e.b, (by, tag) => this.locks.find(by, tag))); if (got) { const by = hex(got.from); if (this.blocked.has(by)) return true; if (got.lost) { this.emit('lost', by, id); return true; } if (this.locks && got.obj && got.obj.rk) this.locks.heard(by, got.tag, got.obj.rk, got.obj.at); this.emit('mail', by, got.obj, id); return true; } }
    this.mail.set(id, { to: e.to, x: e.x, b: e.b, at: this.mins() }); this.relay({ k: 'ml', e: [{ to: e.to, x: e.x, b: e.b }] }, from);
    if (this.mail.size > LIMITS.mail) { const k = [...this.mail].filter(([, m]) => !m.own).sort((a, b) => a[1].x - b[1].x); for (const [i] of k.slice(0, this.mail.size - LIMITS.mail)) this.mail.delete(i); } return true;
  }
  sweep() { const t = this.mins(); for (const [k, m] of this.mail) if (m.x <= t) this.mail.delete(k); for (const [k, x] of this.seenMail) if (x <= t) this.seenMail.delete(k); for (const [k, x] of this.seenLive) if (x < this.now() - 60000) this.seenLive.delete(k); for (const [k, g] of this.gone) if (g.seq < t - 90 * 1440) this.gone.delete(k); for (const [k, p] of this.posts) if (p.at < t - LIMITS.wall) { this.posts.delete(k); this.emit('unpost', k); } for (const [k, a] of this.asks) if (a.at < this.now() - 3e5 && !a.mine) this.asks.delete(k); for (const [k, s] of this.slips) if (s.at < this.now() / 1000 - YEAR) this.dropSlip(k); }

  /* ----- holding on to each other's copies ----- */
  // Every phone keeps the sealed copies of the phones it meets. It can't read them and doesn't need to. They are there for the day somebody comes back with nothing but two sentences.
  room() { let n = 0; for (const s of this.slips.values()) n += s.b.length + 200; return n; } dropSlip(k) { this.slips.delete(k); this.emit('slip-', k); }
  setOwn(D, slips) { this.D = D; this.own = slips; for (const p of this.peers.values()) if (p.ready) this.offer(p); }
  offer(p) { if (this.D && this.own.length) this.push(p, { k: 'kh', p: this.D.p, v: this.own.map(s => [s.n, s.at]) }); }
  // Somebody tells me which versions they have. I answer which ones I'm missing, and which I hold.
  offered(p, m) { if (!(m.p instanceof Uint8Array) || m.p.length !== 32 || !Array.isArray(m.v)) return; const pid = hex(m.p), l = m.v.slice(0, 9).filter(x => Array.isArray(x) && Number.isInteger(x[0]) && Number.isInteger(x[1])); const n = l.filter(([n, at]) => ((this.slips.get(pid + n) || { at: 0 }).at) < at).map(x => x[0]), full = n.length && this.room() > (this.pinned.has(p.id) ? LIMITS.slips : LIMITS.strangers) - 6e4 && ![...this.slips.values()].some(s => !this.pinned.has(s.from)); this.push(p, full ? { k: 'kw', n: [], no: 1 } : { k: 'kw', n }); }
  wanted(p, m) { if (!Array.isArray(m.n) || !this.own.length) return; if (!m.n.length) { if (m.no) return; this.keepers.set(p.id, this.own.reduce((a, s) => Math.max(a, s.at), 0)); return this.emit('kept', p.id); } p.given = p.given || {}; const l = this.own.filter(s => m.n.includes(s.n) && p.given[s.n] !== s.at); if (!l.length) return; for (const s of l) p.given[s.n] = s.at; this.chunks(p, 'kc', 'c', l.map(wire), s => s.b.length + 200, { o: 1 }); setTimeout(() => this.offer(p), 2500); }
  took(p, m) { for (const s of (m.c || []).slice(0, 9)) { if (!s || !(s.p instanceof Uint8Array) || s.p.length !== 32) continue; const pid = hex(s.p), k = pid + s.n, old = this.slips.get(k), mine = this.D && pid === this.D.pid, ask = this.asks.get(pid); if (!mine && !ask && !(m.o && (!old || old.at < s.at))) continue; if (!genuine(s) || s.at > this.now() / 1000 + 86400) continue;
    if (mine) { this.emit('mine', s, p); continue; } if (ask) { for (const [q, had] of ask.who) if (q !== p && q.ready && !(had[s.n] >= s.at)) { had[s.n] = s.at; this.push(q, { k: 'kc', c: [wire(s)] }); } if (ask.mine) this.emit('slip', s, p); } if (m.o && (!old || old.at < s.at)) this.hold(k, pid, s, p); } }
  hold(k, pid, s, p) { // one person, one set of copies. Friends come first when it gets tight
    const near = this.pinned.has(p.id); for (const [x, o] of this.slips) if (o.from === p.id && o.pid !== pid) this.dropSlip(x); if (!s.b.length) { for (const [x, o] of this.slips) if (o.pid === pid) this.dropSlip(x); return; }
    const over = () => this.room() + s.b.length > (near ? LIMITS.slips : LIMITS.strangers); if (over()) { for (const [x, o] of [...this.slips].filter(([, o]) => !this.pinned.has(o.from)).sort((a, b) => a[1].got - b[1].got)) { if (!over()) break; this.dropSlip(x); } if (over()) return; } const rec = { ...wire(s), pid, from: p.id, got: this.mins() }; this.slips.set(k, rec); this.emit('slip+', k, rec); }
  // Looking for copies: the question hops at most twice, the answer comes back the same way. Nobody passes the same copy to the same phone twice, or it would run in circles for ever.
  seek(D) { const i = hex(rand(6)); this.asks.set(D.pid, { at: this.now(), who: new Map(), mine: D }); for (const p of this.peers.values()) if (p.ready) this.beg(p, D, i); return () => this.asks.delete(D.pid); }
  beg(p, D, i = hex(rand(6))) { this.push(p, { k: 'kq', p: D.p, u: D.id, i, h: 0 }); this.push(p, { k: 'kf', s: sign(this.bind(p), D.ksk) }); }
  bind(p) { return H('full', ...[hex(p.nonce), hex(p.theirNonce)].sort()); }
  asked(p, m) {
    if (!(m.p instanceof Uint8Array) || m.p.length !== 32 || typeof m.i !== 'string' || m.i.length > 24 || this.seenLive.has(m.i)) return; const t = this.now(); p.asks = (p.asks || []).filter(x => t - x < 60000); if (p.asks.length > 12) return; p.asks.push(t); this.seenLive.set(m.i, t); const pid = hex(m.p), a = this.asks.get(pid) || { at: t, who: new Map() }; if (a.mine) return; /* my own question came back to me */ a.at = t; const had = a.who.get(p) || {}; a.who.set(p, had); if (this.asks.size < 200) this.asks.set(pid, a);
    const have = this.D && pid === this.D.pid ? this.own : [...this.slips.values()].filter(s => s.pid === pid); for (const s of have) had[s.n] = Math.max(had[s.n] || 0, s.at); if (have.length) this.chunks(p, 'kc', 'c', have.map(wire), s => s.b.length + 200); const L = typeof m.u === 'string' && this.lights.get(m.u), b = L && L.u.full && this.visible(L, p) ? L.bytes : this.id === m.u ? this.mine : null; if (b) this.push(p, { k: 'lt', r: [b] }); if ((m.h || 0) < 2) this.relay({ ...m, h: (m.h || 0) + 1 }, p);
  }
  // Another phone that knows my sentences wants everything, straight from me.
  full(p, m) { if (this.D && m.s instanceof Uint8Array && verify(m.s, this.bind(p), this.D.p) && !p.fed) { p.fed = true; this.emit('full', p); } }
  feed(p, b) { const N = 48000, of = Math.ceil(b.length / N); for (let i = 0; i < of; i++) this.push(p, { k: 'kd', i, of, b: b.subarray(i * N, i * N + N) }); }
  fed(p, m) { if (![...this.asks.values()].some(a => a.mine) || !(m.b instanceof Uint8Array) || !Number.isInteger(m.i) || !Number.isInteger(m.of) || m.of > 500 || m.i < 0 || m.i >= m.of || m.b.length > 48000) return; const w = p.whole = p.whole || []; w[m.i] = m.b; for (let i = 0; i < m.of; i++) if (!w[i]) return; p.whole = null; this.emit('whole', cat(...w), p); }

  /* ----- links ----- */
  // link: { kind, send(Uint8Array), close(), onmessage, onclose }
  attach(link) {
    const once = newSecret(), p = { link, nonce: rand(16), ready: false, id: null, since: this.now(), budget: 0 }; const drop = () => { if (p.dead) return; p.dead = true; clearInterval(p.timer); if (p.id && this.peers.get(p.id) === p) { this.peers.delete(p.id); this.emit('peer', p, false); } try { link.close(); } catch { } };
    p.drop = drop; link.onclose = drop; const raw = o => { const b = enc(o); this.stats.out += b.length; link.send(b); };
    link.onmessage = b => { this.stats.in += b.length; if (b.length > FRAME * 4) return drop(); try {
      if (!p.ch) { const m = dec(b); if (m.k !== 'hi' || !(m.p instanceof Uint8Array) || m.p.length !== 32 || eq(m.p, this.pk) || this.blocked.has(hex(m.p))) return drop(); p.pk = m.p; p.id = hex(m.p); p.version = m.v; p.theirNonce = m.n; p.ch = channel(this.sk, this.pk, m.p, p.nonce, m.n, m.e instanceof Uint8Array && m.e.length === 32 ? shared(once, m.e) : undefined); this.push(p, { k: 'ok' }); return; }
      const m = p.ch.open(b); if (!p.ready) { if (m.k !== 'ok') return drop(); this.settle(p); return; } this.handle(p, m); } catch (e) { drop(); } };
    raw({ k: 'hi', p: this.pk, n: p.nonce, v: this.version, e: pub(once) }); setTimeout(() => { if (!p.ready) drop(); }, 15000); return p;
  }
  settle(p) {
    const other = this.peers.get(p.id), rank = { lan: 3, rtc: 2, relay: 1 }; // two routes to one person: both sides keep the same, better one
    if (other && !other.dead) { if ((rank[other.link.kind] || 0) > (rank[p.link.kind] || 0) || (rank[other.link.kind] === rank[p.link.kind] && this.now() - other.since > 4000 && !other.stale)) return p.drop(); other.dead = true; clearInterval(other.timer); try { other.link.close(); } catch { } }
    p.ready = true; this.peers.set(p.id, p); this.emit('peer', p, true); this.prove(p); if (this.mayMeet(p)) this.push(p, { k: 'lt', r: [this.mine].filter(Boolean) }); this.summary(p); this.offer(p); for (const a of this.asks.values()) if (a.mine) this.beg(p, a.mine); p.timer = setInterval(() => this.summary(p), 45000 + Math.random() * 30000);
  }
  push(p, o) { if (p.dead || !p.ch) return; try { const b = p.ch.seal(o); this.stats.out += b.length; p.link.send(b); } catch { p.drop(); } }
  relay(o, except, test) { for (const p of this.peers.values()) if (p !== except && p.ready && (!test || test(p))) this.push(p, o); }
  summary(p) {
    const salt = Math.random() * 65536 | 0, keys = []; for (const r of this.lights.values()) keys.push(r.u.id.slice(0, 16) + r.u.seq + (r.u.full ? '' : 'x')); for (const [id, g] of this.gone) keys.push(id.slice(0, 16) + g.seq);
    this.push(p, { k: 'sum', s: salt, b: bloomMake(keys, salt), n: keys.length, v: this.vec ? Int8Array.from(this.vec, x => Math.max(-127, Math.min(127, Math.round(x * 40)))) : null, m: [...this.mail.keys(), ...this.seenMail.keys()].slice(-900), q: [...this.questions.keys()], ...(p.doors && p.doors.size ? { w: [...this.posts.values()].filter(x => p.doors.has(x.d)).map(x => x.i).slice(-900) } : {}) });
  }
  handle(p, m) {
    if (m.k === 'lt') this.queue(p, (m.r || []).slice(0, 120));
    else if (m.k === 'ml') for (const e of (m.e || []).slice(0, 80)) this.addMail(e, p);
    else if (m.k === 'qs') for (const q of (m.q || []).slice(0, 40)) this.addQuestion(q, p);
    else if (m.k === 'sum') this.answer(p, m);
    else if (m.k === 'lv') this.live(m, p);
    else if (m.k === 'dm') this.emit('direct', p, m.d);
    else if (m.k === 'dr') this.proved(p, m);
    else if (m.k === 'ps') for (const x of (m.p || []).slice(0, 60)) this.addPost(x, p);
    else if (m.k === 'kh') this.offered(p, m); else if (m.k === 'kw') this.wanted(p, m); else if (m.k === 'kc') this.took(p, m); else if (m.k === 'kq') this.asked(p, m); else if (m.k === 'bq' || m.k === 'ba') this.emit(m.k, p, m); else if (m.k === 'kf') this.full(p, m); else if (m.k === 'kd') this.fed(p, m);
  }
  // Checking signatures takes a few milliseconds each on a phone, so big batches are digested in small bites.
  queue(p, list) { this.todo = this.todo || []; for (const b of list) if (b instanceof Uint8Array) this.todo.push([p, b]); if (this.todo.length > 4000) this.todo.length = 4000; if (this.busy) return; this.busy = true; const bite = () => { const t = Date.now(); while (this.todo.length && Date.now() - t < 10) { const [q, b] = this.todo.shift(), r = this.addLight(b, q); if (r && r.u && q.id && r.u.id === q.id && this.lights.get(q.id)) this.lights.get(q.id).seen = this.mins(); } if (this.todo.length) setTimeout(bite); else this.busy = false; }; bite(); }
  answer(p, m) {
    const v = m.v instanceof Uint8Array ? Array.from(new Int8Array(m.v.buffer, m.v.byteOffset, m.v.length), x => x / 40) : null, miss = [];
    for (const r of this.lights.values()) if (r.u.id !== p.id && r.u.full && this.visible(r, p) && !bloomHas(m.b, r.u.id.slice(0, 16) + r.u.seq, m.s)) miss.push(r);
    miss.sort((a, b) => this.near(b, v) - this.near(a, v)); const pick = miss.slice(0, 45), rest = miss.slice(45); for (let i = 0; i < 15 && rest.length; i++) pick.push(rest.splice(Math.random() * rest.length | 0, 1)[0]);
    const out = pick.map(r => r.bytes); for (const [id, g] of this.gone) if (out.length < 80 && !bloomHas(m.b, id.slice(0, 16) + g.seq, m.s)) out.push(g.bytes); this.chunks(p, 'lt', 'r', out, b => b.length);
    const have = new Set(m.m || []), w = this.week(), tags = p.pk ? [w - 2, w - 1, w].map(x => mailTag(p.pk, x)) : [], mail = []; for (const [id, e] of this.mail) if (!have.has(id)) mail.push(e); mail.sort((a, b) => tags.includes(b.to) - tags.includes(a.to)); this.chunks(p, 'ml', 'e', mail.slice(0, 80).map(e => ({ to: e.to, x: e.x, b: e.b })), e => e.b.length + 60);
    const hq = new Set(m.q || []), qs = [...this.questions.values()].filter(q => q.ok && !hq.has(q.h)).slice(-30); if (qs.length) this.chunks(p, 'qs', 'q', qs.map(q => this.wireQ(q)), () => 400);
    if (p.doors && p.doors.size) { const hw = new Set(m.w || []), ps = [...this.posts.values()].filter(x => p.doors.has(x.d) && !hw.has(x.i)).sort((a, b) => b.at - a.at).slice(0, 120); if (ps.length) this.chunks(p, 'ps', 'p', ps.map(x => this.wireP(x)), x => x.x.length + 160); }
  }
  chunks(p, k, f, list, size, more = {}) { let cur = [], n = 0; for (const x of list) { const s = size(x); if (n + s > FRAME && cur.length) { this.push(p, { k, [f]: cur, ...more }); cur = []; n = 0; } cur.push(x); n += s; } if (cur.length) this.push(p, { k, [f]: cur, ...more }); }
  // Things that only matter right now (someone holding their light, a flash): hop at most twice, never stored.
  live(m, from = null) {
    if (from) { if (typeof m.i !== 'string' || this.seenLive.has(m.i)) return; this.seenLive.set(m.i, this.now()); this.emit('live', m.d, from, m.h || 0); if ((m.h || 0) < 2) this.relay({ ...m, h: (m.h || 0) + 1 }, from); }
    else { const i = hex(rand(6)); this.seenLive.set(i, this.now()); this.relay({ k: 'lv', i, h: 0, d: m }); }
  }
  direct(id, d) { const p = this.peers.get(id); if (!p || !p.ready) return false; this.push(p, { k: 'dm', d }); return true; }
}
