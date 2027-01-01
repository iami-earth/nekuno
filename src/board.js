// Public notice boards. Two phones on different networks need some place to say "I'm here" before they can
// talk directly. These are volunteer-run, interchangeable relays: they see only encrypted noise, there are no
// accounts, and any of them can disappear without breaking the app.
import { schnorr } from '@noble/curves/secp256k1.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { b64, unb64, hex, unhex, te, td, rand, cat, enc, dec } from './bytes.js';
import { H, topic, topicSeal, topicOpen, newSecret, pub } from './crypto.js'; import { KIND, PARTS, toEvent, fromEvent, genuine } from './keep.js';

// The order matters: everyone starts at the top. The first one is a small board of our own (see board/): where this page opens, it opens too,
// also in countries that block the public ones, so phones there and phones elsewhere always have a board in common. Relays keep letters and copies for as long as they like, brokers until the date we write on them.
export const RELAYS = [
  'wss://nek.uno/board', 'wss://relay.primal.net', 'mqtt+wss://broker.emqx.io:8084/mqtt', 'wss://nostr-pub.wellorder.net', 'mqtt+wss://broker-cn.emqx.io:8084/mqtt', 'wss://nostr.data.haus', 'wss://relay.snort.social', 'wss://nostr.azzamo.net', 'wss://relay.nostr.net', 'wss://nostrelay.circum.space', 'wss://yabu.me',
  'mqtt+wss://broker.hivemq.com:8884/mqtt', 'mqtt+wss://test.mosquitto.org:8081/mqtt',
  'wss://relay.wavlake.com', 'wss://nostr.sathoarder.com', 'wss://relay.ditto.pub', 'wss://soloco.nl', 'wss://nostr.overmind.lol', 'wss://relay.fundstr.me', 'wss://nostr.liberty.fans',
];
export const TIME = { dead: 12000, broker: 15000, shut: 8000, slow: 15000 }; // the tests are in a hurry
const LIVE = 21077, KEPT = 4277, TOP = 'cocuyo3/', WEEK = 7 * 86400;
let skew = 0; export const setSkew = s => { skew = Math.abs(s) > 20 && Math.abs(s) < 4e8 ? Math.round(s) : 0; }; // how many seconds this clock is behind, once somebody who knows has told us
const now = () => Math.floor(Date.now() / 1000) + skew, EMPTY = new Uint8Array(0);
const signed = (sk, kind, tags, content, at = now()) => { const pubkey = hex(pub(sk)), id = sha256(te.encode(JSON.stringify([0, pubkey, at, kind, tags, content]))); return { pubkey, created_at: at, kind, tags, content, id: hex(id), sig: hex(schnorr.sign(id, sk)) }; };

class Nostr {
  constructor(url, b) { this.url = url; this.b = b; this.kind = 'nostr'; this.up = false; this.wait = 2000; this.has = {}; this.open_ = {}; this.sent = new Map(); this.shut = {}; this.open(); }
  open() {
    if (this.dead) return; let ws; try { ws = new WebSocket(this.url); } catch { return this.retry(); } this.ws = ws; const t = setTimeout(() => ws.close(), 9000);
    ws.onopen = () => { clearTimeout(t); this.up = true; this.wait = 2000; this.has = {}; this.open_ = {}; this.shut = {}; this.heard = Date.now(); this.open0 = 0; this.subs(); for (const pid of this.b.finds.keys()) this.find(pid); this.b.risen(this); }; ws.onclose = () => { clearTimeout(t); this.fell(); }; ws.onerror = () => { };
    ws.onmessage = e => {
      this.heard = Date.now(); this.open0 = 0; let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m[0] === 'EVENT' && m[1] === 'n' && m[2]) return this.b.told(m[2]);
      if (m[0] === 'EVENT' && m[2]) { const ev = m[2]; if (m[1] === 'l' && !this.calm && !(ev.created_at > now() - 10)) return; /* some boards keep even the fleeting for a few minutes */ if (ev.kind === KIND) { if (typeof ev.content !== 'string') return; const xs = (ev.tags || []).filter(t => t[0] === 'x').map(t => t[1]); if (xs.length) { if (ev.content.length > 40) try { this.b.found(xs, unb64(ev.content)); } catch { } return; } const s = fromEvent(ev); if (s) this.b.slip(s, this, true); return; } const x = ((ev.tags || []).find(t => t[0] === 'x') || [])[1]; if (x && typeof ev.content === 'string') { try { this.b.got(x, unb64(ev.content), ev.kind === KEPT); } catch { } } }
      else if (m[0] === 'OK') { const w = this.sent.get(m[1]), why = String(m[3] || '').slice(0, 80), good = m[2] !== false || /^duplicate/.test(why); this.sent.delete(m[1]); this.answers = true; if (!good) this.refused = why; if (w) w(good, why); else if (good) this.b.landed(this, m[1]); }
      else if (m[0] === 'CLOSED' && typeof m[1] === 'string' && this.open_[m[1]]) { const id = m[1], n = this.shut[id] = (this.shut[id] || 0) + 1; this.open_[id] = ''; if (n < 5) setTimeout(() => this.subs(), TIME.shut * n); } // it stopped listening to a question: ask again, a little later each time
      else if (m[0] === 'BELL') { const f = this.bell; this.bell = null; f && f(m); }
      else if (m[0] === 'EOSE' && typeof m[1] === 'string') { if (m[1] === 'l') this.calm = true; else if (m[1] === 'k') this.b.swept(); else if (m[1][0] === 'f') this.b.looked(this, m[1].slice(1)); }
    };
  }
  // The line is down. Whatever wasn't confirmed yet goes out again when it is back.
  fell() { const was = this.up; this.up = false; this.sent.clear(); clearTimeout(this.due); this.due = null; if (was) this.b.sunk(this); this.b.changed(); this.retry(); }
  // A phone that changed its network or slept can hold a line that looks alive and leads nowhere. A board that usually answers and is silent for twelve seconds is called again.
  expect(sure) { if (!(sure || this.answers)) return; this.open0 = this.open0 || Date.now(); if (!this.due) this.watch_(); }
  watch_() { this.due = setTimeout(() => { this.due = null; if (!this.up || !this.open0) return; if (Date.now() - this.open0 < TIME.dead - 20) return this.watch_(); const w = this.ws; w.onclose = w.onmessage = w.onopen = null; try { w.close(); } catch { } this.wait = 1000; this.fell(); }, Math.max(20, this.open0 + TIME.dead - Date.now())); }
  retry() { if (this.dead) return; clearTimeout(this.rt); this.rt = setTimeout(() => this.open(), this.wait * (.7 + .6 * Math.random())); this.wait = Math.min(this.wait * 1.8, 120000); }
  // The network is back: don't wait for the clock.
  wake() { if (this.dead) return; if (this.up) { if (this.b.topics.size) { this.open_.l = ''; this.subs(); this.expect(true); } return; } if (this.ws && this.ws.readyState === 0) return; this.wait = 2000; clearTimeout(this.rt); this.open(); }
  send(a) { if (this.up && this.ws.readyState === 1) { this.ws.send(JSON.stringify(a)); if (a[0] === 'EVENT') this.expect(); } }
  tell(id, f) { this.sent.set(id, f); if (this.sent.size > 300) this.sent.delete(this.sent.keys().next().value); }
  // A question that is already open is not asked again, or every change would download everything once more.
  req(id, key, ...f) { if (!key || this.open_[id] === key) return; this.open_[id] = key; if (id === 'l') this.calm = false; this.send(['REQ', id, ...f]); }
  subs() { if (!this.up) return; const N = this.b.maker; if (N) this.req('n', N.key, { kinds: [KIND], authors: [N.key], '#d': [N.d], limit: 3 }); const t = [...this.b.topics.keys()], w = [...this.b.walls.keys()], s = this.b.shelves; this.req('l', t.join(), { kinds: [LIVE], '#x': t, since: now() - 900 }); this.req('k', this.b.tags.join(), { kinds: [KEPT], '#x': this.b.tags, since: this.b.since, limit: 400 }); this.req('p', s.map(x => x.x).join(), ...s.map(x => ({ kinds: [KIND], '#x': [x.x], limit: x.limit }))); const pub_ = w.filter(x => this.b.walls.get(x).open), own = w.filter(x => !pub_.includes(x)); this.req('w', w.join(), ...(own.length ? [{ kinds: [KEPT], '#x': own, since: now() - WEEK, limit: 300 }] : []), ...pub_.map(x => ({ kinds: [KEPT], '#x': [x], since: now() - WEEK, limit: 120 }))); const b = [...this.b.wants.keys()]; if (b.length) this.req('b', b.join(), { kinds: [KIND], '#x': b, limit: 6 * b.length }); else if (this.open_.b) { this.open_.b = ''; this.send(['CLOSE', 'b']); } }
  pub(x, bytes, exp, wall, once = {}, quiet, yes) { const e = exp ? signed(newSecret(), KEPT, [['x', x], ['expiration', String(exp)], ...(quiet ? [['s', '1']] : [])], b64(bytes)) : once.e = once.e || signed(this.b.sk, LIVE, [['x', x]], b64(bytes)); if (yes) this.tell(e.id, yes); this.send(['EVENT', e]); }
  stand(r, yes) { this.send(['EVENT', r.ev = r.ev || signed(r.sk, KIND, [['d', r.d], ...r.xs.map(x => ['x', x]), ['expiration', String(now() + r.life)]], b64(r.box), this.b.later(r.id))]); if (yes) this.tell(r.ev.id, yes); }
  fall(r) { const at = r.at = r.at || this.b.later(r.id); this.send(['EVENT', signed(r.sk, KIND, [['d', r.d], ['expiration', String(at + 60)]], '', at)]); this.send(['EVENT', signed(r.sk, 5, [['a', `${KIND}:${hex(pub(r.sk))}:${r.d}`]], '', at)]); }
  find(pid) { this.send(['REQ', 'f' + pid.slice(0, 32), { kinds: [KIND], authors: [pid], limit: 20 }]); } lose(pid) { this.send(['CLOSE', 'f' + pid.slice(0, 32)]); }
  keep(s) { const e = toEvent(s); this.tell(e.id, good => good && this.b.stored(this, s)); this.send(['EVENT', e]); }
  forget(D) { this.send(['EVENT', signed(D.ksk, 5, Array.from({ length: PARTS }, (_, n) => ['a', `${KIND}:${D.pid}:c${n}`]), '')]); }
  leaf(e) { this.send(['EVENT', e]); }
  asks(m) { return new Promise(f => { if (!this.up) return f(null); const t = setTimeout(() => { this.bell = null; f(null); }, 6000); this.bell = r => { clearTimeout(t); f(r); }; this.send(m); }); }
  close() { this.dead = true; clearTimeout(this.rt); clearTimeout(this.due); try { this.ws.close(); } catch { } }
}
const vint = n => { const l = []; do { let c = n % 128; n = Math.floor(n / 128); if (n) c |= 128; l.push(c); } while (n); return Uint8Array.from(l); }, str = x => { const b = te.encode(x); return cat(Uint8Array.of(b.length >> 8, b.length & 255), b); };
// MQTT over WebSocket, only what we need. With version 5 a broker also keeps letters and copies, and throws them away by itself when their time is up.
class Mqtt {
  constructor(url, b) { this.url = url.replace('mqtt+', ''); this.b = b; this.kind = 'mqtt'; this.up = false; this.wait = 3000; this.pid = 0; this.v = 5; this.mute = 0; this.has = {}; this.un = []; this.asked_ = []; this.open(); }
  open() {
    if (this.dead) return; let ws, heard = false; try { ws = new WebSocket(this.url, ['mqtt']); } catch { return this.retry(); } ws.binaryType = 'arraybuffer'; this.ws = ws; this.buf = EMPTY; const t = setTimeout(() => { if (!this.up) ws.close(); }, 9000);
    ws.onopen = () => this.packet(0x10, cat(str('MQTT'), Uint8Array.of(this.v, 2, 0, 60), this.v > 4 ? Uint8Array.of(0) : EMPTY, str('cy' + hex(rand(8))))); ws.onclose = () => { clearTimeout(t); if (!this.up && ws.greeted && !heard && ++this.mute % 2 === 0) this.v = this.v > 4 ? 4 : 5; this.fell(); }; ws.onerror = () => { };
    ws.onmessage = e => { heard = ws.greeted = true; this.buf = cat(this.buf, new Uint8Array(e.data)); for (;;) { let i = 1, n = 0, m = 1; for (;;) { if (i >= this.buf.length) return; const c = this.buf[i++]; n += (c & 127) * m; m *= 128; if (!(c & 128)) break; if (i > 5) return ws.close(); } if (this.buf.length < i + n) return; const h = this.buf[0], p = this.buf.slice(i, i + n); this.buf = this.buf.slice(i + n); this.on(h, p); } };
  }
  fell() { const was = this.up; clearInterval(this.ping); clearTimeout(this.due); clearTimeout(this.pt); this.due = null; this.un = []; this.asked_ = []; this.up = false; if (was) this.b.sunk(this); this.b.changed(); this.retry(); }
  // A broker never says "taken". But it works through what it gets in order, so once it answers the question behind a letter, it has had the letter too. No answer at all: the line leads nowhere.
  probe() { if (!this.up) return; this.asked_.push(this.un); this.un = []; this.packet(0xc0, EMPTY); this.due = this.due || setTimeout(() => { this.due = null; if (!this.up || !this.asked_.length) return; const w = this.ws; w.onclose = w.onmessage = w.onopen = null; try { w.close(); } catch { } this.wait = 1000; this.fell(); }, TIME.broker); }
  sure(yes) { if (!yes) return; this.un.push(yes); clearTimeout(this.pt); this.pt = setTimeout(() => this.probe(), 300); }
  wake() { if (this.dead) return; if (this.up) return this.probe(); if (this.ws && this.ws.readyState === 0) return; this.wait = 2000; clearTimeout(this.rt); this.open(); }
  on(h, p) {
    if (h >> 4 === 13) { const l = this.asked_.shift(); if (!this.asked_.length) { clearTimeout(this.due); this.due = null; } return l && l.forEach(f => f(true)); }
    if (h >> 4 === 2) { if (p[1]) { if (this.v > 4 && (p[1] === 0x84 || p[1] < 0x80)) this.v = 4; this.refused = 'code ' + p[1]; return this.ws.close(); } this.up = true; this.wait = 3000; this.has = {}; this.asked = new Set(); this.seats = new Map(); clearInterval(this.ping); this.ping = setInterval(() => this.probe(), 45000); this.subs(); for (const pid of this.b.finds.keys()) this.find(pid); this.b.risen(this); }
    else if (h >> 4 === 3) {
      const n = p[0] << 8 | p[1], T = td.decode(p.subarray(2, 2 + n)).split('/'); let i = 2 + n; if (h & 6) i += 2; if (this.v > 4) { let l = 0, m = 1, c; do { c = p[i++]; l += (c & 127) * m; m *= 128; } while (c & 128); i += l; } const b = p.slice(i);
      if (T[1] === 'l') this.b.got(T[2], b, false); else if (T[1] === 'm' && b.length) { this.b.got(T[2], b, true); this.publish(T.slice(1).join('/'), EMPTY, 1); } else if (T[1] === 's') { if (b.length) { if (!this.b.own(b)) this.seats.set(T[2] + T[3], 0); this.b.found([T[2]], b); } } else if (T[1] === 'w' && b.length) this.b.got(T[2], b, true); else if (T[1] === 'k' && b.length) { let o; try { o = dec(b); } catch { return; } const s = o && { p: unhex(T[2]), n: +T[3], at: o.at, b: o.b, s: o.s }; if (genuine(s)) this.b.slip(s, this, !!(h & 1)); }
    }
  }
  packet(h, b) { if (!this.ws || this.ws.readyState !== 1) return; if (h === 0x10) this.ws.greeted = true; this.ws.send(cat(Uint8Array.of(h), vint(b.length), b)); }
  next() { this.pid = this.pid % 65000 + 1; return cat(Uint8Array.of(this.pid >> 8, this.pid & 255), this.v > 4 ? Uint8Array.of(0) : EMPTY); }
  ask(list, opt, again) { if (!this.up) return; if (!again) list = list.filter(x => !this.asked.has(x) && this.asked.add(x)); if (list.length) this.packet(0x82, cat(this.next(), ...list.map(x => cat(str(TOP + x), Uint8Array.of(this.v > 4 ? opt : 0))))); }
  subs() { this.ask([...this.b.topics.keys()].map(x => 'l/' + x), 0x24); this.ask(this.b.tags.map(x => 'm/' + x + '/+'), 4); this.ask([...this.b.walls.keys()].map(x => 'w/' + x + '/+'), 4); this.ask(this.b.shelves.map(s => 's/' + s.x + '/+'), 4); this.ask([...this.b.wants.keys()].map(x => 's/' + x + '/+'), 4); } // live: nothing old, nothing of our own. Letters, walls and shelves: whatever is waiting
  publish(name, bytes, keep = 0) { if (!this.up) return; this.packet(0x30 | (keep ? 1 : 0), cat(str(TOP + name), this.v > 4 ? keep && bytes.length ? Uint8Array.of(5, 2, keep >>> 24, keep >> 16 & 255, keep >> 8 & 255, keep & 255) : Uint8Array.of(0) : EMPTY, bytes)); }
  // A shelf on a broker has numbered places: 256 on the one for everybody, where each light takes two, and 64 on the others.
  // When two lights share a place, the newer one gets it, so a shelf can never grow without end. A place somebody else has taken is left alone.
  stand(r, yes) { if (this.v < 5) return; this.sure(yes); for (const x of r.left || []) this.leave(r, x); for (const x of r.xs) for (const n of r.seat(x)) { this.publish(`s/${x}/${n}`, r.box, r.life); this.seats.set(x + n, 1); } }
  leave(r, x) { for (const n of r.seat(x)) if (this.seats.get(x + n) !== 0) this.publish(`s/${x}/${n}`, EMPTY, 1); }
  fall(r) { if (r.old) this.publish('p/' + r.old, EMPTY, 1); else for (const x of r.xs) this.leave(r, x); }
  pub(x, bytes, exp, wall, once, quiet, yes) { if (!exp) this.publish('l/' + x, bytes); else if (this.v > 4) this.sure(yes), this.publish(`${wall ? 'w' : 'm'}/${x}/${hex(sha256(bytes)).slice(0, 16)}${quiet && !wall ? 'q' : ''}`, bytes, Math.max(60, exp - now())); }
  find(pid) { this.ask([`k/${pid}/+`], 4, true); clearTimeout(this['t' + pid]); this['t' + pid] = setTimeout(() => this.up && this.b.looked(this, pid.slice(0, 32)), 2500); } lose(pid) { if (this.up) this.packet(0xa2, cat(this.next(), str(`${TOP}k/${pid}/+`))); }
  keep(s) { const pid = hex(s.p); this.publish(`k/${pid}/${s.n}`, enc({ at: s.at, b: s.b, s: s.s }), 90 * 86400); clearTimeout(this.again); this.again = setTimeout(() => this.find(pid), 1200); } // ask for it right away: a broker has no other way of saying "kept"
  forget(D) { for (let n = 0; n < PARTS; n++) this.publish(`k/${D.pid}/${n}`, EMPTY, 1); }
  retry() { if (this.dead) return; clearTimeout(this.rt); this.rt = setTimeout(() => this.open(), this.wait * (.7 + .6 * Math.random())); this.wait = Math.min(this.wait * 1.8, 120000); }
  close() { this.dead = true; clearTimeout(this.rt); clearInterval(this.ping); try { this.ws.close(); } catch { } }
}

export class Board {
  constructor({ relays = RELAYS, want = 6, since = 0, onMail = () => { }, onChange = () => { }, onPosted = () => { } } = {}) { Object.assign(this, { list: relays, want, since: Math.max(since, now() - 31 * 86400), onMail, onChange, onPosted }); this.sk = newSecret(); this.topics = new Map(); this.tags = []; this.seen = new Map(); this.r = []; this.out = new Map(); this.finds = new Map(); this.mine = null; this.stands = new Map(); this.dates = new Map(); this.shelves = []; this.walls = new Map(); this.wants = new Map(); this.leaves = new Map(); }
  // Everyone starts from the same list in the same order, so any two phones share several boards. Dead ones are replaced from further down.
  start() { this.on = true; let i = 0; const add = () => { if (!this.on) return; while (i < this.list.length && this.r.filter(x => x.up).length + this.fresh() < this.want + 1) { const u = this.list[i++], x = u.startsWith('mqtt+') ? new Mqtt(u, this) : new Nostr(u, this); x.born = Date.now(); this.r.push(x); } if (i < this.list.length || !this.r.some(x => x.up)) this.tm = setTimeout(add, 5000); }; add(); }
  fresh() { return this.r.filter(x => !x.up && Date.now() - x.born < 10000).length; }
  stop() { this.on = false; clearTimeout(this.tm); for (const x of this.r) x.close(); this.r = []; }
  get up() { return this.r.filter(x => x.up).length; }
  changed() { clearTimeout(this.ct); this.ct = setTimeout(() => this.onChange(this), 150); }
  resub() { clearTimeout(this.st); this.st = setTimeout(() => this.r.forEach(x => x.subs()), 60); }
  sub(name, f) { this.topics.set(topic(name), { name, f }); this.resub(); } unsub(name) { this.topics.delete(topic(name)); this.resub(); }
  watch(tags) { if (tags.join() === this.tags.join()) return; this.tags = tags; this.resub(); }
  swept() { this.since = now() - 3 * 86400; }
  // Everybody starts from the same list, so what two phones say to each other all the time goes over our own board and one or two more, and spares the others.
  pub(name, obj, few) { const x = topic(name), b = topicSeal(name, obj), once = {}, up = this.r.filter(r => r.up), own = few && up.find(r => r.url === RELAYS[0]); for (const r of !few ? up : own ? [own, ...up.filter(r => r !== own).slice(0, 1)] : up.slice(0, 3)) r.pub(x, b, 0, false, once); }
  raw(name, b) { const x = topic(name), once = {}; for (const r of this.r) if (r.up) r.pub(x, b, 0, false, once); } // already sealed
  // Letters wait here until every board has had them, also the boards that only come up later.
  post(id, tag, bytes, exp, did = [], wall = false, quiet = false) { const o = { tag, bytes, exp, wall, quiet, did: new Set(did), ask: new Set() }; this.out.set(id, o); for (const r of this.r) this.drop(r, id, o); } 
  // "did" are the boards that have said they have it. Until one says so the letter counts as not hung up, and goes out again when that board is back.
  drop(r, id, o) {
    if (!r.up || o.did.has(r.url) || o.ask.has(r.url)) return; if (o.exp < now()) return this.out.delete(id); o.ask.add(r.url); const at = Date.now(), yes = () => { if (o.did.has(r.url)) return; o.ask.delete(r.url); o.did.add(r.url); this.onPosted(id, [...o.did]); };
    r.pub(o.tag, o.bytes, o.exp, o.wall, {}, o.quiet, (good, why) => { if (good) yes(); else { o.no = true; if (/rate|slow|many/i.test(why || '') && (o.again = (o.again || 0) + 1) < 8) setTimeout(() => { o.ask.delete(r.url); this.drop(r, id, o); }, TIME.slow * o.again); } });
    if (r.kind === 'nostr' && !r.answers) setTimeout(() => { if (!r.answers && r.up && o.ask.has(r.url) && r.heard >= at) yes(); }, 20000); // an old board that never answers
  }
  sunk(r) { for (const o of this.out.values()) o.ask.delete(r.url); for (const s of this.stands.values()) if (s.due && s.due.delete(r.url)) s.did.delete(r.url); for (const l of this.leaves.values()) if (!l.ok || !l.ok.has(r.url)) l.did.delete(r.url); }
  // The phone is awake again or has a network again.
  wake() { if (!this.on) return; for (const r of this.r) r.wake(); }
  risen(r) { for (const [id, o] of [...this.out]) this.drop(r, id, o); for (const s of this.stands.values()) this.place(s); for (const l of this.leaves.values()) this.hang(l, r); this.changed(); }
  // What a short link stands for (brief.js): one note, on every relay. Whoever hung it hears which boards have taken it.
  leaf(name, ev, f) { const l = { ev, f, did: new Set() }; this.leaves.delete(name); this.leaves.set(name, l); if (this.leaves.size > 40) this.leaves.delete(this.leaves.keys().next().value); for (const r of this.r) this.hang(l, r); } hang(l, r) { if (!r.up || !r.leaf || l.did.has(r.url)) return; l.did.add(r.url); r.leaf(l.ev); }
  landed(r, id) { for (const l of this.leaves.values()) if (l.ev.id === id) { (l.ok = l.ok || new Set()).add(r.url); return l.f && l.f(r.url); } }
  pluck(name, sk, d) { this.leaves.delete(name); for (const r of this.r) if (r.up && r.leaf) r.fall({ id: 's' + name, sk, d }); }
  // Boards that can ring a closed browser: our own, or one that somebody runs themselves. The public ones are never asked.
  ringers() { return this.r.filter(r => r.up && r.asks && (r.url === RELAYS[0] || !RELAYS.includes(r.url))); }
  /* ----- shelves ----- */
  stand(s) { const old = this.stands.get(s.id); if (old && old.key === s.key) return; s.did = new Set(s.had); this.stands.set(s.id, s); this.place(s); }
  place(s) { for (const r of this.r) if (r.up && !s.did.has(r.url) && (!s.half || this.half(s).includes(r))) { s.did.add(r.url); setTimeout(() => { if (this.stands.get(s.id) !== s) return; if (r.up) { s.due = s.due || new Set(); s.due.add(r.url); r.stand(s, good => { s.due.delete(r.url); if (good) s.told && s.told(r.url); }); } else s.did.delete(r.url); }, s.wait ? s.wait * (.25 + .75 * Math.random()) : 0); } }
  // Which boards get to see somebody's light is drawn once per person: half of the relays and half of the brokers, at least one of each.
  half(s) { const o = []; for (const k of ['nostr', 'mqtt']) { const l = this.r.filter(r => r.up && r.kind === k).map(r => [hex(H('half', s.sk, r.url)), r]).sort((a, b) => a[0] < b[0] ? -1 : 1); o.push(...l.slice(0, Math.max(1, Math.ceil(l.length / 2))).map(x => x[1])); } return o; }
  // Of two versions from the same second a board keeps either one, so every new one is dated at least a second later.
  later(id) { const at = Math.max(now(), (this.dates.get(id) || 0) + 1); this.dates.set(id, at); return at; }
  take(s) { const old = this.stands.get(s.id); if (old) s = { ...s, xs: [...new Set([...s.xs, ...old.xs])] }; this.stands.delete(s.id); for (const r of this.r) if (r.up) r.fall(s); }
  read(l) { if (l.map(s => s.x + s.limit).join() === this.shelves.map(s => s.x + s.limit).join()) return; this.shelves = l; this.resub(); }
  hear(m) { if ([...m.keys()].join() === [...this.walls.keys()].join()) return; this.walls = m; this.resub(); }
  own(box) { for (const s of this.stands.values()) if (s.box.length === box.length && s.box.every((v, i) => v === box[i])) return true; return false; }
  // Pieces of a page or a photo, by address. Whoever asks checks what comes, because anybody could put something there.
  askFor(x, f) { this.wants.set(x, f); this.resub(); } letGo(x) { if (!this.wants.delete(x)) return; for (const r of this.r) if (r.asked) r.asked.delete('s/' + x + '/+'); this.resub(); }
  found(xs, box) { for (const x of xs) { const f = this.wants.get(x); if (f) return box.length < 24000 && f(box); } if (box.length > 2600) return; const s = this.shelves.find(s => xs.includes(s.x)); if (!s) return; const o = topicOpen(s.name, box); if (!o || !(o.l instanceof Uint8Array)) return; const k = 'p' + s.name + hex(sha256(o.l)).slice(0, 18); if (this.known(k)) return; s.f(o); }
  known(k) { if (this.seen.has(k)) return true; this.seen.set(k, 1); if (this.seen.size > 6000) for (const y of [...this.seen.keys()].slice(0, 2000)) this.seen.delete(y); return false; }
  /* ----- a word from the makers ----- */
  // One signed note says which version is the newest. A board can keep it back, but nobody can write one in the makers' name.
  news(key, d, f) { this.maker = { key, d, f }; this.resub(); }
  told(ev) { const N = this.maker; if (!N || ev.pubkey !== N.key || ev.kind !== KIND || !Array.isArray(ev.tags) || typeof ev.content !== 'string' || ev.content.length > 6000 || !ev.tags.some(t => t[0] === 'd' && t[1] === N.d)) return; try { const id = sha256(te.encode(JSON.stringify([0, ev.pubkey, ev.created_at, ev.kind, ev.tags, ev.content]))); if (hex(id) === ev.id && schnorr.verify(unhex(ev.sig), id, unhex(ev.pubkey))) N.f(JSON.parse(ev.content)); } catch { } }
  /* ----- sealed copies ----- */
  find(pid, f) { this.finds.set(pid, f); for (const r of this.r) if (r.up) r.find(pid); } lose(pid) { this.finds.delete(pid); for (const r of this.r) if (r.up) r.lose(pid); }
  keep(pid, slips) { this.mine = { pid, slips: new Map(slips.map(s => [s.n, s])) }; for (const r of this.r) if (r.up && r.looked === pid) this.fill(r); }
  fill(r) { const h = r.has[this.mine.pid] || {}, t = r.tries = r.tries || {}; for (const [n, s] of this.mine.slips) if ((h[n] || 0) < s.at) { const k = n + ':' + s.at; t[k] = (t[k] || 0) + 1; if (t[k] < 3) r.keep(s); } } // a board that doesn't want it is asked twice, not for ever
  slip(s, r, kept) { const pid = hex(s.p); if (kept) { const h = r.has[pid] = r.has[pid] || {}; h[s.n] = Math.max(h[s.n] || 0, s.at); } const f = this.finds.get(pid); if (f) f(s, r.url); this.changed(); }
  stored(r, s) { const pid = hex(s.p), h = r.has[pid] = r.has[pid] || {}; h[s.n] = Math.max(h[s.n] || 0, s.at); this.changed(); }
  looked(r, short) { for (const pid of this.finds.keys()) if (pid.startsWith(short)) { r.looked = pid; const f = this.finds.get(pid); f && f(null, r.url); if (this.mine && this.mine.pid === pid) this.fill(r); } }
  // On how many boards the newest version of all my pieces has arrived.
  safe() { if (!this.mine) return 0; const { pid, slips } = this.mine; return this.r.filter(r => r.up && [...slips].every(([n, s]) => ((r.has[pid] || {})[n] || 0) >= s.at)).length; }
  forget(D) { this.mine = null; for (const r of this.r) if (r.up) r.forget(D); }
  got(x, bytes, kept) {
    if (this.known(hex(sha256(bytes)).slice(0, 20))) return; const w = kept && this.walls.get(x); if (w) { const o = topicOpen(w.name, bytes); if (o) w.f(o); return; }
    if (kept) return this.onMail(x, bytes); const t = this.topics.get(x); if (t) { const o = topicOpen(t.name, bytes); if (o) t.f(o); }
  }
}
