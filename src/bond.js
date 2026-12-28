// Everything two people only learn if both of them said it: secret yeses, hidden answers, secret cards.
// And the opposite of a secret: telling someone what you see in them.
import * as K from './core.js'; import { E } from './core.js'; import { offer, reply, agree, slow } from './veil.js'; import { DECKS, NCARD } from './decks.js'; import { SEEK_KEYS } from './facets.js'; import { hex, rand, b64, unb64 } from './bytes.js'; import { H } from './crypto.js';
const S = K.S, KINDS = SEEK_KEYS.length, DAY = 864e5;
export const HID = E.Q.filter(q => q.priv).map(q => q.id).slice(0, 26), SLOTS = KINDS + 26; // slots 0-5: six kinds of yes. 6-31: the questions nobody shows
const line = new Map(), turn = (id, f) => { const p = (line.get(id) || Promise.resolve()).then(f).catch(e => { if (window.__dev) console.warn('veil', e); }); line.set(id, p); return p; };
const okN = x => typeof x === 'string' && /^[0-9a-f]{16}$/.test(x), okP = (b, n) => b instanceof Uint8Array && b.length === n * 32, token = () => hex(rand(6));
function deliver(id, o) { const m = { t: 'v', ...o }; if (!K.gossip().direct(id, m)) K.gossip().compose(id, { ...m, me: K.myLight() }); }

/* ---------- secret yes and hidden answers ---------- */
const veil = id => S.veil[id] || (S.veil[id] = { want: {}, hit: {}, open: {} });
const saying = id => { const y = {}, w = (S.veil[id] || {}).want || {}; SEEK_KEYS.forEach((k, i) => { if (w[k]) y[i] = 'yes'; }); HID.forEach((q, i) => { if (S.me.hidden[q] === 2 && S.me.ans[q]) y[KINDS + i] = q + ':' + S.me.ans[q].a; }); return y; };
export const wants = id => (S.veil[id] || {}).want || {};
export const mutual = id => { const h = (S.veil[id] || {}).hit || {}; return SEEK_KEYS.filter((_, i) => h[i]); };
export const alike = id => { const h = (S.veil[id] || {}).hit || {}; return Object.keys(h).filter(i => i >= KINDS).map(i => h[i].split(':').map(Number)).filter(([q, a]) => S.me.ans[q] && S.me.ans[q].a === a && S.me.hidden[q] === 2); };
export function wish(id, want) { veil(id).want = want; K.persist('veil'); K.bump(); turn(id, () => touch(id)); chaff(id); }
async function fresh(id) { // my hand for this person: new numbers whenever I change my mind, so nobody can see what changed
  const v = veil(id), y = saying(id), sig = JSON.stringify(y); if (v.k && v.sig === sig && Date.now() - v.at < 14 * DAY) return v; const o = await slow(offer('us', K.myId(), id, y, SLOTS)); Object.assign(v, { k: o.k, p: b64(o.p), n: hex(rand(8)), sig, at: Date.now(), done: '', mailed: '' }); K.persist('veil'); return v;
}
async function touch(id, plain = false) {
  const p = S.people.get(id); if (!p || p.fake) return; const near = K.gossip().peers.has(id), quiet = !plain && !Object.keys(saying(id)).length && !(S.veil[id] || {}).k; if (!near && quiet) return; const v = await fresh(id);
  if (v.done === v.n + v.tn && !(v.again && Date.now() > v.again)) return; if (!near) { if (v.mailed === v.n) return; v.mailed = v.n; K.persist('veil'); } deliver(id, { c: 'us', s: 1, n: v.n, p: unb64(v.p) });
}
// Phones that meet compare hands even when both are empty, and a real one sent by mail is sometimes joined by an empty one
// for somebody else. That way the traffic itself gives nothing away.
function chaff(not) { const L = K.real().filter(p => p.id !== not && !K.gossip().peers.has(p.id)); if (L.length > 5 && Math.random() < .6) { const p = L[Math.random() * L.length | 0]; setTimeout(() => turn(p.id, () => touch(p.id, true)), 4000 + Math.random() * 60000); } }
const handOf = o => hex(H('hand', o.n, o.p)).slice(0, 20); // a number and the exact points that came with it. Other points under the same number would be a second guess
async function us(by, o) {
  const v = await fresh(by), t = Date.now(); let q = null; const old = v.done;
  if (o.s === 1 || o.s === 2) {
    if (!okN(o.n) || !okP(o.p, SLOTS)) return; const g = handOf(o); if (v.tg !== g) { if (v.tn === o.n) return; const day = (v.log || []).filter(x => t - x < DAY); if (day.length >= 12) return; v.log = [...day, t]; v.tn = o.n; v.tp = b64(o.p); v.tg = g; }
    if (v.dg !== g) { if (!(t - v.deep < 20 * 36e5)) { v.deep = t; v.dg = g; v.again = 0; } else v.again = v.deep + 20 * 36e5; } // hidden answers: one new guess a day, no more
    q = await slow(reply(v.k, o.p)); if (v.dg !== g) q.set(rand(26 * 32), KINDS * 32);
  }
  if (o.s === 1) deliver(by, { c: 'us', s: 2, n: v.n, p: unb64(v.p), r: o.n, q });
  if (o.s === 2 && o.r === v.n && okP(o.q, SLOTS)) { found(by, v, await slow(agree(v.k, unb64(v.tp), o.q))); deliver(by, { c: 'us', s: 3, n: v.n, r: o.n, q }); v.done = v.n + v.tn; }
  if (o.s === 3 && o.r === v.n && o.n === v.tn && okP(o.q, SLOTS)) { found(by, v, await slow(agree(v.k, unb64(v.tp), o.q))); v.done = v.n + v.tn; }
  if (v.done !== old || o.s < 3) K.persist('veil');
}
function found(by, v, slots) {
  const y = JSON.parse(v.sig || '{}'), now = slots.filter(i => y[i] !== undefined && (i < KINDS || v.dg === v.tg) && v.hit[i] !== y[i]); if (!now.length) return; for (const i of now) v.hit[i] = y[i];
  const kinds = now.filter(i => i < KINDS), hid = now.filter(i => i >= KINDS); if (kinds.length) { const c = K.chat(by); c.state = 'open'; c.msgs.push({ i: 'y' + v.n + kinds.join(''), t: 'yes', ks: kinds, at: Date.now() }); c.unread++; c.at = Date.now(); K.gossip().pinned.add(by); } K.persist('veil', 'chats'); K.fire('bond', by, { kinds: kinds.map(i => SEEK_KEYS[i]), hid }); K.bump();
}
K.on('vis', () => { let i = 0; for (const id of K.gossip().peers.keys()) setTimeout(() => turn(id, () => touch(id)), 1500 * ++i); });
K.on('near', id => { setTimeout(() => { if (K.gossip().peers.has(id)) { turn(id, () => touch(id)); for (const k in S.decks) if (S.decks[k].id === id && S.decks[k].me && !S.decks[k].hit) turn(id, () => lay(k)); } }, 1500 + Math.random() * 5000); });
// Every answer costs this phone a little work, so nobody may have more than a few questions waiting at once.
const load = new Map(), next = (by, f) => { const n = load.get(by) || 0; if (n > 7) return; load.set(by, n + 1); turn(by, f).then(() => load.set(by, load.get(by) - 1)); };
K.on('veil', (by, o) => { if (typeof o.c !== 'string') return; if (o.c === 'us') next(by, () => us(by, o)); else if (/^d:[0-9a-f]{6,16}$/.test(o.c)) next(by, () => game(by, o)); });

/* ---------- secret cards ---------- */
// S.decks[token.person] = { g: token, d: deck, id: person, me: { deal, yes, at }, k, p, n, tn, tp, hit: [cards], open }
// A deck sent as a link has no person yet: it sits under its token, and everyone who plays it gets a table of their own.
export const deckOf = (g, id) => S.decks[g + '.' + id];
export function table(d, id, by = 'me') { const g = token(); S.decks[g + '.' + id] = { g, d, id, by, me: null, at: Date.now() }; return g + '.' + id; }
export function invited(g, d, id) { const k = g + '.' + id; if (!S.decks[k] && DECKS[d]) S.decks[k] = { g, d, id, by: 'them', me: null, at: Date.now() }; return k; }
export function linkDeck(d, deal, yes, to) { const g = token(); S.decks[g] = { g, d, link: 1, to, me: { deal, yes, at: Date.now() }, at: Date.now() }; K.persist('decks'); return g; }
export function played(key, deal, yes) { const D = S.decks[key]; D.me = { deal, yes, at: Date.now() }; if (D.by === 'me' && !D.told) { D.told = 1; K.send(D.id, { t: 'deck', g: D.g, d: D.d }); } K.persist('decks'); K.bump(); turn(D.id, () => lay(key)); }
async function hand(D) { if (D.k) return; const y = {}; for (const c of D.me.yes) y[c] = 'yes'; const o = await slow(offer('cards:' + D.g + ':' + D.d, K.myId(), D.id, y, NCARD)); Object.assign(D, { k: o.k, p: b64(o.p), n: hex(rand(8)) }); }
async function lay(key) { const D = S.decks[key]; if (!D || !D.me || D.hit) return; await hand(D); K.persist('decks'); if (D.tn) deliver(D.id, { c: 'd:' + D.g, s: 2, d: D.d, n: D.n, p: unb64(D.p), r: D.tn, q: await slow(reply(D.k, unb64(D.tp))) }); else deliver(D.id, { c: 'd:' + D.g, s: 1, d: D.d, n: D.n, p: unb64(D.p) }); }
async function game(by, o) {
  const g = o.c.slice(2), key = g + '.' + by; let D = S.decks[key]; if (!D) { const L = S.decks[g]; if (L && L.link) D = S.decks[key] = { g, d: L.d, id: by, by: 'me', told: 1, me: L.me, at: Date.now(), link2: 1 }; else if (S.chats[by] && DECKS[o.d]) D = S.decks[invited(g, o.d, by)]; else return; }
  if (o.s === 1 || o.s === 2) { if (!okN(o.n) || !okP(o.p, NCARD) || (D.tn && (D.tn !== o.n || D.tp !== b64(o.p)))) return; if (!D.tn) { D.tn = o.n; D.tp = b64(o.p); K.persist('decks'); if (!D.me) { K.fire('bond', by, { turn: key }); K.bump(); } } }
  if (!D.me) return; await hand(D); const done = async q => { const y = new Set(D.me.yes), hit = (await slow(agree(D.k, unb64(D.tp), q))).filter(c => y.has(c)); if (D.hit) return; D.hit = hit; const c = K.chat(by); c.state = 'open'; c.msgs.push({ i: 'd' + g, t: 'cards', g, n: hit.length, at: Date.now() }); c.unread++; c.at = Date.now(); K.gossip().pinned.add(by); K.persist('decks', 'chats'); K.fire('bond', by, { deck: key }); K.bump(); };
  if (o.s === 1) deliver(by, { c: o.c, s: 2, d: D.d, n: D.n, p: unb64(D.p), r: o.n, q: await slow(reply(D.k, o.p)) });
  if (o.s === 2 && o.r === D.n && okP(o.q, NCARD)) { deliver(by, { c: o.c, s: 3, n: D.n, r: o.n, q: await slow(reply(D.k, o.p)) }); await done(o.q); }
  if (o.s === 3 && o.r === D.n && D.tn && okP(o.q, NCARD)) await done(o.q); K.persist('decks');
}

/* ---------- what I see in you ---------- */
export function tell(id, x, ask) { const g = token(); K.send(id, { t: 'see', s: ask ? 1 : 0, g, x }); return g; }
export function tellBack(id, g, x) { K.send(id, { t: 'see', s: 2, g, x }); }
export function linkSee(x, to) { const g = token(); S.sent[g] = { x, to, at: Date.now() }; K.persist('sent'); return g; }
// A letter opens when it was a gift, or when both have written.
export const opened = (id, m) => m.me || m.s === 0 || (S.chats[id] ? S.chats[id].msgs : []).some(x => x.t === 'see' && x.g === m.g && x.me);
export function toJar(id, m) { const i = m.g + id.slice(0, 8); if (S.jar.some(x => x.i === i)) return; const p = S.people.get(id); S.jar = [...S.jar, { i, by: id, n: p ? p.u.name : 'Someone', x: m.x, at: m.at }]; K.persist('jar'); K.bump(); }
