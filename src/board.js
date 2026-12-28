// Public notice boards. Two phones on different networks need some place to say "I'm here" before they can
// talk directly. These are volunteer-run, interchangeable relays: they see only encrypted noise, there are no
// accounts, and any of them can disappear without breaking the app.
import { schnorr } from '@noble/curves/secp256k1.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { b64, unb64, hex, unhex, te, td, rand, cat, enc, dec } from './bytes.js';
import { topic, topicSeal, topicOpen, newSecret, pub } from './crypto.js'; import { KIND, PARTS, YEAR, toEvent, fromEvent, genuine } from './keep.js';

// The order matters: everyone starts at the top. The two EMQX brokers come early because one of them runs inside China,
// so phones there and phones elsewhere always have a board in common. Relays keep letters and copies for as long as they like, brokers until the date we write on them.
export const RELAYS = [
  'wss://relay.primal.net', 'mqtt+wss://broker.emqx.io:8084/mqtt', 'wss://nostr-pub.wellorder.net', 'mqtt+wss://broker-cn.emqx.io:8084/mqtt', 'wss://nostr.data.haus', 'wss://relay.snort.social', 'wss://nostr.azzamo.net', 'wss://relay.nostr.net', 'wss://nostrelay.circum.space', 'wss://yabu.me',
  'mqtt+wss://broker.hivemq.com:8884/mqtt', 'mqtt+wss://test.mosquitto.org:8081/mqtt',
  'wss://relay.wavlake.com', 'wss://nostr.sathoarder.com', 'wss://relay.ditto.pub', 'wss://soloco.nl', 'wss://nostr.overmind.lol', 'wss://relay.fundstr.me', 'wss://nostr.liberty.fans',
];
const LIVE = 21077, KEPT = 4277, TOP = 'cocuyo3/', ALL = topic('room:all');
const now = () => Math.floor(Date.now() / 1000), EMPTY = new Uint8Array(0);

class Nostr {
  constructor(url, b) { this.url = url; this.b = b; this.kind = 'nostr'; this.up = false; this.wait = 2000; this.has = {}; this.sent = new Map(); this.open(); }
  open() {
    if (this.dead) return; let ws; try { ws = new WebSocket(this.url); } catch { return this.retry(); } this.ws = ws; const t = setTimeout(() => ws.close(), 9000);
    ws.onopen = () => { clearTimeout(t); this.up = true; this.wait = 2000; this.has = {}; this.subs(); for (const pid of this.b.finds.keys()) this.find(pid); this.b.risen(this); }; ws.onclose = () => { clearTimeout(t); this.up = false; this.b.changed(); this.retry(); }; ws.onerror = () => { };
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m[0] === 'EVENT' && m[2]) { const ev = m[2]; if (ev.kind === KIND) { const d = ((ev.tags || []).find(t => t[0] === 'd') || [])[1]; if (d === 'l0') { if (typeof ev.content === 'string' && ev.content) { try { const o = topicOpen('room:all', unb64(ev.content)); if (o && o.l instanceof Uint8Array) this.b.gotLight(o.l); } catch { } } return; } const s = fromEvent(ev); if (s) this.b.slip(s, this, true); return; } const x = ((ev.tags || []).find(t => t[0] === 'x') || [])[1]; if (x && typeof ev.content === 'string') { try { this.b.got(x, unb64(ev.content), ev.kind === KEPT); } catch { } } }
      else if (m[0] === 'OK') { const w = this.sent.get(m[1]); this.sent.delete(m[1]); if (m[2] === false) this.refused = String(m[3]).slice(0, 80); else if (w) this.b.stored(this, w); }
      else if (m[0] === 'EOSE') { if (m[1] === 'k') this.b.swept(); else if (m[1][0] === 'f') this.b.looked(this, m[1].slice(1)); }
    };
  }
  retry() { if (this.dead) return; clearTimeout(this.rt); this.rt = setTimeout(() => this.open(), this.wait * (.7 + .6 * Math.random())); this.wait = Math.min(this.wait * 1.8, 120000); }
  send(a) { if (this.up && this.ws.readyState === 1) this.ws.send(JSON.stringify(a)); }
  subs() { if (!this.up) return; const t = [...this.b.topics.keys()]; if (t.length) this.send(['REQ', 'l', { kinds: [LIVE], '#x': t, since: now() - 8 }]); if (this.b.tags.length) this.send(['REQ', 'k', { kinds: [KEPT], '#x': this.b.tags, since: this.b.since, limit: 400 }]); this.send(['REQ', 'p', { kinds: [KIND], '#d': ['l0'], '#x': [ALL], limit: 250 }]); }
  pub(x, bytes, exp) { const sk = exp ? newSecret() : this.b.sk, ev = { pubkey: hex(pub(sk)), created_at: now(), kind: exp ? KEPT : LIVE, tags: exp ? [['x', x], ['expiration', String(exp)]] : [['x', x]], content: b64(bytes) }; const id = sha256(te.encode(JSON.stringify([0, ev.pubkey, ev.created_at, ev.kind, ev.tags, ev.content]))); ev.id = hex(id); ev.sig = hex(schnorr.sign(id, sk)); this.send(['EVENT', ev]); }
  sendLight(ev) { this.send(['EVENT', ev]); }
  dropLight(sk) { const pk = hex(pub(sk)), at = now(), tags = [['d', 'l0'], ['expiration', String(at + 60)]], id = sha256(te.encode(JSON.stringify([0, pk, at, KIND, tags, '']))); this.send(['EVENT', { pubkey: pk, created_at: at, kind: KIND, tags, content: '', id: hex(id), sig: hex(schnorr.sign(id, sk)) }]); const dt = [['a', `${KIND}:${pk}:l0`]], did = sha256(te.encode(JSON.stringify([0, pk, at, 5, dt, '']))); this.send(['EVENT', { pubkey: pk, created_at: at, kind: 5, tags: dt, content: '', id: hex(did), sig: hex(schnorr.sign(did, sk)) }]); }
  find(pid) { this.send(['REQ', 'f' + pid.slice(0, 32), { kinds: [KIND], authors: [pid], limit: 20 }]); } lose(pid) { this.send(['CLOSE', 'f' + pid.slice(0, 32)]); }
  keep(s) { const e = toEvent(s); this.sent.set(e.id, s); if (this.sent.size > 60) this.sent.delete(this.sent.keys().next().value); this.send(['EVENT', e]); }
  forget(D) { const at = now(), tags = Array.from({ length: PARTS }, (_, n) => ['a', `${KIND}:${D.pid}:c${n}`]), ev = { pubkey: D.pid, created_at: at, kind: 5, tags, content: '' }, id = sha256(te.encode(JSON.stringify([0, ev.pubkey, at, 5, tags, '']))); this.send(['EVENT', { ...ev, id: hex(id), sig: hex(schnorr.sign(id, D.ksk)) }]); }
  close() { this.dead = true; clearTimeout(this.rt); try { this.ws.close(); } catch { } }
}
const vint = n => { const l = []; do { let c = n % 128; n = Math.floor(n / 128); if (n) c |= 128; l.push(c); } while (n); return Uint8Array.from(l); }, str = x => { const b = te.encode(x); return cat(Uint8Array.of(b.length >> 8, b.length & 255), b); };
// MQTT over WebSocket, only what we need. With version 5 a broker also keeps letters and copies, and throws them away by itself when their time is up.
class Mqtt {
  constructor(url, b) { this.url = url.replace('mqtt+', ''); this.b = b; this.kind = 'mqtt'; this.up = false; this.wait = 3000; this.pid = 0; this.v = 5; this.mute = 0; this.has = {}; this.open(); }
  open() {
    if (this.dead) return; let ws, heard = false; try { ws = new WebSocket(this.url, ['mqtt']); } catch { return this.retry(); } ws.binaryType = 'arraybuffer'; this.ws = ws; this.buf = EMPTY; const t = setTimeout(() => { if (!this.up) ws.close(); }, 9000);
    ws.onopen = () => this.packet(0x10, cat(str('MQTT'), Uint8Array.of(this.v, 2, 0, 60), this.v > 4 ? Uint8Array.of(0) : EMPTY, str('cy' + hex(rand(8))))); ws.onclose = () => { clearTimeout(t); clearInterval(this.ping); if (!this.up && ws.greeted && !heard && ++this.mute % 2 === 0) this.v = this.v > 4 ? 4 : 5; this.up = false; this.b.changed(); this.retry(); }; ws.onerror = () => { };
    ws.onmessage = e => { heard = ws.greeted = true; this.buf = cat(this.buf, new Uint8Array(e.data)); for (;;) { let i = 1, n = 0, m = 1; for (;;) { if (i >= this.buf.length) return; const c = this.buf[i++]; n += (c & 127) * m; m *= 128; if (!(c & 128)) break; if (i > 5) return ws.close(); } if (this.buf.length < i + n) return; const h = this.buf[0], p = this.buf.slice(i, i + n); this.buf = this.buf.slice(i + n); this.on(h, p); } };
  }
  on(h, p) {
    if (h >> 4 === 2) { if (p[1]) { if (this.v > 4 && (p[1] === 0x84 || p[1] < 0x80)) this.v = 4; this.refused = 'code ' + p[1]; return this.ws.close(); } this.up = true; this.wait = 3000; this.has = {}; this.ping = setInterval(() => this.packet(0xc0, EMPTY), 45000); this.subs(); for (const pid of this.b.finds.keys()) this.find(pid); this.b.risen(this); }
    else if (h >> 4 === 3) {
      const n = p[0] << 8 | p[1], T = td.decode(p.subarray(2, 2 + n)).split('/'); let i = 2 + n; if (h & 6) i += 2; if (this.v > 4) { let l = 0, m = 1, c; do { c = p[i++]; l += (c & 127) * m; m *= 128; } while (c & 128); i += l; } const b = p.slice(i);
      if (T[1] === 'l') this.b.got(T[2], b, false); else if (T[1] === 'm' && b.length) { this.b.got(T[2], b, true); this.publish(T.slice(1).join('/'), EMPTY, 1); } else if (T[1] === 'p' && b.length) { try { const o = topicOpen('room:all', b); if (o && o.l instanceof Uint8Array) this.b.gotLight(o.l); } catch { } } else if (T[1] === 'k' && b.length) { let o; try { o = dec(b); } catch { return; } const s = o && { p: unhex(T[2]), n: +T[3], at: o.at, b: o.b, s: o.s }; if (genuine(s)) this.b.slip(s, this, !!(h & 1)); }
    }
  }
  packet(h, b) { if (!this.ws || this.ws.readyState !== 1) return; if (h === 0x10) this.ws.greeted = true; this.ws.send(cat(Uint8Array.of(h), vint(b.length), b)); }
  next() { this.pid = this.pid % 65000 + 1; return cat(Uint8Array.of(this.pid >> 8, this.pid & 255), this.v > 4 ? Uint8Array.of(0) : EMPTY); }
  ask(list, opt) { if (this.up && list.length) this.packet(0x82, cat(this.next(), ...list.map(x => cat(str(TOP + x), Uint8Array.of(this.v > 4 ? opt : 0))))); }
  subs() { this.ask([...this.b.topics.keys()].map(x => 'l/' + x), 0x24); this.ask(this.b.tags.map(x => 'm/' + x + '/+'), 4); this.ask(['p/+'], 0); } // live: nothing old, nothing of our own. Letters and public lights: whatever is waiting
  publish(name, bytes, keep = 0) { if (!this.up) return; this.packet(0x30 | (keep ? 1 : 0), cat(str(TOP + name), this.v > 4 ? keep && bytes.length ? Uint8Array.of(5, 2, keep >>> 24, keep >> 16 & 255, keep >> 8 & 255, keep & 255) : Uint8Array.of(0) : EMPTY, bytes)); }
  sendLight(pk, sealed) { if (this.v > 4) this.publish('p/' + pk, sealed, 90 * 86400); }
  dropLight(pk) { this.publish('p/' + pk, EMPTY, 1); }
  pub(x, bytes, exp) { if (!exp) this.publish('l/' + x, bytes); else if (this.v > 4) this.publish(`m/${x}/${hex(sha256(bytes)).slice(0, 16)}`, bytes, Math.max(60, exp - now())); }
  find(pid) { this.ask([`k/${pid}/+`], 4); clearTimeout(this['t' + pid]); this['t' + pid] = setTimeout(() => this.up && this.b.looked(this, pid.slice(0, 32)), 2500); } lose(pid) { if (this.up) this.packet(0xa2, cat(this.next(), str(`${TOP}k/${pid}/+`))); }
  keep(s) { const pid = hex(s.p); this.publish(`k/${pid}/${s.n}`, enc({ at: s.at, b: s.b, s: s.s }), 90 * 86400); clearTimeout(this.again); this.again = setTimeout(() => this.find(pid), 1200); } // ask for it right away: a broker has no other way of saying "kept"
  forget(D) { for (let n = 0; n < PARTS; n++) this.publish(`k/${D.pid}/${n}`, EMPTY, 1); }
  retry() { if (this.dead) return; clearTimeout(this.rt); this.rt = setTimeout(() => this.open(), this.wait * (.7 + .6 * Math.random())); this.wait = Math.min(this.wait * 1.8, 120000); }
  close() { this.dead = true; clearTimeout(this.rt); clearInterval(this.ping); try { this.ws.close(); } catch { } }
}

export class Board {
  constructor({ relays = RELAYS, want = 6, since = 0, onMail = () => { }, onLight = () => { }, onChange = () => { }, onPosted = () => { } } = {}) { Object.assign(this, { list: relays, want, since: Math.max(since, now() - 14 * 86400), onMail, onLight, onChange, onPosted }); this.sk = newSecret(); this.topics = new Map(); this.tags = []; this.seen = new Map(); this.r = []; this.out = new Map(); this.finds = new Map(); this.mine = null; this.myLight = null; }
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
  pub(name, obj) { const x = topic(name), b = topicSeal(name, obj); for (const r of this.r) r.pub(x, b); }
  // Letters wait here until every board has had them, also the boards that only come up later.
  post(id, tag, bytes, exp, did = []) { const o = { tag, bytes, exp, did: new Set(did) }; this.out.set(id, o); for (const r of this.r) this.drop(r, id, o); } drop(r, id, o) { if (!r.up || o.did.has(r.url)) return; if (o.exp < now()) return this.out.delete(id); o.did.add(r.url); r.pub(o.tag, o.bytes, o.exp); this.onPosted(id, [...o.did]); }
  risen(r) { for (const [id, o] of [...this.out]) this.drop(r, id, o); if (this.myLight) { if (r.kind === 'nostr') r.sendLight(this.myLight.ev); else r.sendLight(this.myLight.pk, this.myLight.sealed); } this.changed(); }
  pubLight(sk, bytes) {
    const pk = hex(pub(sk));
    if (!bytes) { this.myLight = null; for (const r of this.r) if (r.up) { if (r.kind === 'nostr') r.dropLight(sk); else r.dropLight(pk); } return; }
    if (this.myLight && this.myLight.raw === bytes) return;
    const at = now(), sealed = topicSeal('room:all', { l: bytes }), tags = [['d', 'l0'], ['x', ALL], ['expiration', String(at + YEAR)]], content = b64(sealed), id = sha256(te.encode(JSON.stringify([0, pk, at, KIND, tags, content])));
    const ev = { pubkey: pk, created_at: at, kind: KIND, tags, content, id: hex(id), sig: hex(schnorr.sign(id, sk)) };
    this.myLight = { pk, raw: bytes, sealed, ev };
    for (const r of this.r) if (r.up) { if (r.kind === 'nostr') r.sendLight(ev); else r.sendLight(pk, sealed); }
  }
  gotLight(bytes) {
    const k = 'p:' + hex(sha256(bytes)).slice(0, 20); if (this.seen.has(k)) return; this.seen.set(k, 1); if (this.seen.size > 4000) for (const y of [...this.seen.keys()].slice(0, 1500)) this.seen.delete(y);
    this.onLight(bytes);
  }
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
    const k = hex(sha256(bytes)).slice(0, 20); if (this.seen.has(k)) return; this.seen.set(k, 1); if (this.seen.size > 4000) for (const y of [...this.seen.keys()].slice(0, 1500)) this.seen.delete(y);
    if (kept) return this.onMail(x, bytes); const t = this.topics.get(x); if (t) { const o = topicOpen(t.name, bytes); if (o) t.f(o); }
  }
}
