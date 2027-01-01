// Direct phone-to-phone connections over the internet (WebRTC data channels), introduced through a notice board.
// When two networks refuse to connect directly, the same encrypted frames travel through the board instead.
import { hex, unhex, rand, cat, enc, dec } from './bytes.js';
import { seal, open } from './crypto.js';

export const STUN = ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302', 'stun:stun.miwifi.com:3478', 'stun:stun.nextcloud.com:443'];
const CHUNK = 15000;

export class Hub {
  constructor({ board, sk, pk, onLink, linked, max = 7, shy = () => false, prefer = () => 0, version = 1 }) { Object.assign(this, { board, sk, pk, id: hex(pk), onLink, linked, max, shy, prefer, version }); this.sid = hex(rand(8)); this.try = new Map(); this.links = new Map(); this.around = new Map(); this.rooms = ['all']; }
  start(rooms = ['all'], ears = []) { this.rooms = rooms; for (const r of [...rooms, ...ears]) this.board.sub('room:' + r, m => this.heard(m, r)); // ears: rooms where this phone listens without speaking up
    this.board.sub('to:' + this.sid, m => this.inbox(m)); this.board.sub('pk:' + this.id, m => this.inbox(m)); this.on = true; this.beat(1200); }
  setRooms(rooms) { const alone = !this.rooms.length; if (alone && rooms.length && this.on) this.beat(700); for (const r of this.rooms) if (!rooms.includes(r)) this.board.unsub('room:' + r); for (const r of rooms) if (!this.rooms.includes(r)) this.board.sub('room:' + r, m => this.heard(m, r)); this.rooms = rooms; }
  stop() { this.on = false; clearTimeout(this.tm); for (const l of this.links.values()) l.close(); }
  // The busier the swarm, the less often each phone speaks up, so the boards see a steady trickle.
  beat(ms) { clearTimeout(this.tm); this.tm = setTimeout(() => { if (!this.on) return; this.announce(); const busy = Math.max(1, this.awake() / 12); this.beat((this.links.size ? 26000 : 9000) * busy * (.75 + .5 * Math.random())); }, ms); }
  announce() { if (!this.board.up) return; const m = { s: this.sid, p: this.pk, n: this.links.size, v: this.version, ...(this.away && this.away() ? { i: 1 } : {}) /* open somewhere, but nobody is looking at it */ }; for (const r of this.rooms) this.board.pub('room:' + r, m); }
  awake() { const t = Date.now(); for (const [k, x] of this.around) if (t - x.t > 150000) this.around.delete(k); return this.around.size; }
  heard(m, room = '') {
    if (!(m.p instanceof Uint8Array) || m.p.length !== 32 || typeof m.s !== 'string' || m.s === this.sid) return; const id = hex(m.p); if (id === this.id) return; const fresh = !this.around.has(id); this.around.set(id, { t: Date.now(), s: m.s, v: m.v, i: m.i ? 1 : 0 }); if (this.around.size > 2500) this.around.delete(this.around.keys().next().value); if (fresh && this.onAround) this.onAround(id);
    if (this.linked(id) && !(this.poked && this.poked[m.s] > Date.now() - 30000) && [...this.links.values()].some(l => l.kind === 'relay' && l.id === id && l.s !== m.s)) { (this.poked = this.poked || {})[m.s] = Date.now(); return this.send('to:' + m.s, m.p, { t: 'p' }); } // back with a new page: a sealed knock, and only the real one can answer it
    if (this.linked(id) || this.try.has(m.s) || this.links.has(m.s)) return; const p = this.prefer(id, room); if (this.links.size >= this.max && p < 2) return; if (p < 3 && [...this.links.values()].filter(l => l.kind === 'relay').length >= (p < 2 ? 4 : 6)) return; /* the boards belong to everybody */ if (this.links.size >= 3 && p < 1 && Math.random() > .45) return;
    if (this.sid < m.s) this.dial(m.s, m.p); else if (!(this.poked && this.poked[m.s] > Date.now() - 30000)) { (this.poked = this.poked || {})[m.s] = Date.now(); this.send('to:' + m.s, m.p, { t: 'p' }); }
  }
  knock(id) { if (!this.linked(id)) this.send('pk:' + id, unhex(id), { t: 'p' }); } // ask one particular person to connect
  // Two people who met over the boards and may now see each other's address: a direct line is tried next to the old one, which stays until the new one stands.
  closer(l, now = Date.now()) { if (!l || l.kind !== 'relay' || this.links.get(l.s) !== l || this.try.has(l.s) || this.shy(l.id) || typeof RTCPeerConnection === 'undefined' || (l.asked || 0) > 2 || now - (l.at || 0) < 20000) return; l.asked = (l.asked || 0) + 1; l.at = now; if (this.sid < l.s) this.dial(l.s, unhex(l.id)); else this.send('to:' + l.s, unhex(l.id), { t: 'c' }); }
  mayUp(s, id) { const l = this.links.get(s); if (!l || l.kind !== 'relay' || l.id !== id || this.shy(id) || typeof RTCPeerConnection === 'undefined' || (l.ups || 0) > 5) return false; l.ups = (l.ups || 0) + 1; return true; }
  send(name, pk, o) { this.board.pub(name, { b: seal(this.sk, pk, { ...o, s: this.sid }) }, o.t === 'd'); }
  // Nobody can fill this phone with connections: beyond the usual few, only people I know or share a door with get in.
  full(id) { return this.links.size + this.try.size >= this.max + 5 && this.prefer(id, '') < 3; }
  async inbox(m) {
    if (!(m.b instanceof Uint8Array) || m.b.length > 20000) return; const g = open(this.sk, m.b); if (!g || typeof g.obj.s !== 'string') return; const o = g.obj, id = hex(g.from), s = o.s; if (id === this.id || s.length > 40 || (o.t !== 'd' && !this.links.has(s) && !this.try.has(s) && this.full(id))) return;
    if (o.t !== 'd') for (const l of [...this.links.values()]) if (l.kind === 'relay' && l.id === id && l.s !== s) { l.close(); l.onclose && l.onclose(); } // the page was opened again over there: its old line leads nowhere
    if (o.t === 'p') { this.around.set(id, { ...(this.around.get(id) || {}), t: Date.now(), s }); if (!this.linked(id) && !this.try.has(s) && !this.links.has(s)) this.sid < s ? this.dial(s, g.from) : this.send('to:' + s, g.from, { t: 'p' }); }
    else if (o.t === 'c') { if (this.sid < s && this.mayUp(s, id)) { const old = this.try.get(s); if (old) { old.stop(); this.try.delete(s); } this.dial(s, g.from); } }
    else if (o.t === 'o') { if ((this.linked(id) || this.links.has(s)) && !this.mayUp(s, id)) return; const old = this.try.get(s); if (old) old.stop(); this.answer(s, g.from, o); }
    else if (o.t === 'a') { const t = this.try.get(s); if (t && t.pc) try { await t.pc.setRemoteDescription({ type: 'answer', sdp: o.d }); } catch { } }
    else if (o.t === 'r') { if (this.linked(id)) return; const t = this.try.get(s); if (t) { t.stop(); this.try.delete(s); } if (!this.links.has(s)) this.viaBoard(s, g.from, !!o.k); }
    else if (o.t === 'd') { const l = this.links.get(s), r = l && (l.feed ? l : l.was); if (r && r.feed && r.id === id) r.feed(o); }
  }
  peer(s, pk) {
    const pc = new RTCPeerConnection({ iceServers: STUN.map(urls => ({ urls })) }), t = { pc, stop: () => { clearTimeout(t.tm); try { pc.close(); } catch { } } }; this.try.set(s, t);
    t.tm = setTimeout(() => { if (this.try.get(s) === t) { t.stop(); this.try.delete(s); if (this.on && !this.links.has(s) && this.sid < s) { this.send('to:' + s, pk, { t: 'r' }); this.viaBoard(s, pk, true); } } }, 14000); return t;
  }
  gathered(pc) { return new Promise(f => { if (pc.iceGatheringState === 'complete') return f(); const t = setTimeout(f, 2200); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); f(); } }); }); }
  async dial(s, pk) { if (this.shy(hex(pk)) || typeof RTCPeerConnection === 'undefined') { this.send('to:' + s, pk, { t: 'r' }); return this.viaBoard(s, pk, true); } const t = this.peer(s, pk); try { this.chan(s, t, t.pc.createDataChannel('c')); await t.pc.setLocalDescription(await t.pc.createOffer()); await this.gathered(t.pc); this.send('to:' + s, pk, { t: 'o', d: t.pc.localDescription.sdp }); } catch { t.stop(); this.try.delete(s); } }
  async answer(s, pk, o) { if (this.shy(hex(pk)) || typeof RTCPeerConnection === 'undefined') { this.send('to:' + s, pk, { t: 'r', k: true }); return this.viaBoard(s, pk, false); } const t = this.peer(s, pk); try { t.pc.ondatachannel = e => this.chan(s, t, e.channel); await t.pc.setRemoteDescription({ type: 'offer', sdp: o.d }); await t.pc.setLocalDescription(await t.pc.createAnswer()); await this.gathered(t.pc); this.send('to:' + s, pk, { t: 'a', d: t.pc.localDescription.sdp }); } catch { t.stop(); this.try.delete(s); } }
  chan(s, t, dc) {
    dc.binaryType = 'arraybuffer'; let parts = [], q = []; const link = { kind: 'rtc', send: b => { for (let i = 0; i < b.length || i === 0; i += CHUNK) q.push(cat(Uint8Array.of(i + CHUNK < b.length ? 1 : 0), b.subarray(i, i + CHUNK))); flush(); }, close: () => { off(); try { dc.close(); } catch { } setTimeout(() => t.stop(), 200); } }, off = () => { if (this.links.get(s) !== link) return; if (link.was && !link.was.over) this.links.set(s, link.was); else this.links.delete(s); };
    const flush = () => { while (q.length && dc.readyState === 'open' && dc.bufferedAmount < 262144) dc.send(q.shift()); }; dc.bufferedAmountLowThreshold = 65536; dc.onbufferedamountlow = flush;
    dc.onopen = () => { clearTimeout(t.tm); this.try.delete(s); const was = this.links.get(s); if (was && was.kind !== 'relay') return link.close(); link.was = was; this.links.set(s, link); this.onLink(link); };
    dc.onmessage = e => { const b = new Uint8Array(e.data); parts.push(b.subarray(1)); if (parts.length > 40) return link.close(); if (!b[0]) { const m = parts.length > 1 ? cat(...parts) : parts[0]; parts = []; link.onmessage && link.onmessage(m); } };
    const gone = () => { off(); clearTimeout(t.tm); link.onclose && link.onclose(); }; dc.onclose = gone; t.pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(t.pc.connectionState)) gone(); };
  }
  viaBoard(s, pk) { // numbered pieces, a few per second, reassembled in order on the other side
    let out = [], n = 0, want = 0, last = Date.now(); const hold = new Map(); let parts = []; const name = 'to:' + s;
    const link = { kind: 'relay', s, id: hex(pk), send: b => { for (let i = 0; i < b.length || i === 0; i += 9000) out.push({ t: 'd', n: n++, m: i + 9000 < b.length ? 1 : 0, b: b.subarray(i, i + 9000) }); }, close: () => { link.over = true; clearInterval(tm); if (this.links.get(s) === link) this.links.delete(s); } };
    link.feed = o => { last = Date.now(); if (o.z) return; if (o.n < want || hold.size > 200) return; hold.set(o.n, o); while (hold.has(want)) { const x = hold.get(want); hold.delete(want++); parts.push(x.b); if (!x.m) { const m = cat(...parts); parts = []; link.onmessage && link.onmessage(m); } } };
    let tick = 0; const tm = setInterval(() => { tick++; if (out.length) for (let i = out.length > 8 ? 3 : 1; i && out.length; i--) this.send(name, pk, out.shift()); else if (tick % 100 === 0) this.send(name, pk, { t: 'd', z: 1 }); if (Date.now() - last > 90000) { link.close(); link.onclose && link.onclose(); } }, 260); this.links.set(s, link); this.onLink(link);
  }
}
