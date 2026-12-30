// Never lose your light. Who you are comes from two sentences. What you have is written down again and again, sealed so that
// only those sentences open it, and left in places that don't know what they are holding: friends' phones, notice boards, a picture.
import { schnorr } from '@noble/curves/secp256k1.js'; import { sha256 } from '@noble/hashes/sha2.js'; import { deflateSync, inflateSync } from 'fflate';
import { H, secretFrom, pub, lock, unlock } from './crypto.js'; import { enc, dec, hex, unhex, b64, unb64, cat, te, eq } from './bytes.js';

export const SHARDS = 8, PARTS = SHARDS + 1, KIND = 30078, MAXB = 26000, YEAR = 400 * 86400; const FULL = te.encode('CYBR3');
// Everything that belongs to one pair of sentences. The keeper key signs the copies. Nobody can tell that it is the same person as the light.
export const derive = ent => { const ksk = secretFrom(H('keeper', ent)), sk = secretFrom(H('me', ent)); return { ent, sk, id: hex(pub(sk)), ksk, p: pub(ksk), pid: hex(pub(ksk)), key: H('keeper-seal', ent), room: 'move:' + hex(H('move', ent)).slice(0, 32) }; };

/* ---------- slips: signed, sealed pieces of paper ---------- */
// { p: whose, n: which piece, at: seconds, b: sealed bytes (none: forget it), s: signature }. Signed as an ordinary Nostr event, so any volunteer board can check it.
const body = (p, n, at, b) => ({ pubkey: hex(p), created_at: at, kind: KIND, tags: [['d', 'c' + n], ['expiration', String(at + YEAR)]], content: b64(b) }), idOf = e => sha256(te.encode(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content])));
export function slip(D, n, at, o) { const b = o ? pack(D.key, o) : new Uint8Array(0); return { p: D.p, n, at, b, s: schnorr.sign(idOf(body(D.p, n, at, b)), D.ksk) }; }
export const toEvent = s => { const e = body(s.p, s.n, s.at, s.b); return { ...e, id: hex(idOf(e)), sig: hex(s.s) }; };
const whole = s => s && s.p instanceof Uint8Array && s.p.length === 32 && Number.isInteger(s.n) && s.n >= 0 && s.n < PARTS && Number.isInteger(s.at) && s.at > 1.7e9 && s.at < 4e9 && s.b instanceof Uint8Array && s.b.length <= MAXB && s.s instanceof Uint8Array && s.s.length === 64;
export const genuine = s => { try { return whole(s) && schnorr.verify(s.s, idOf(body(s.p, s.n, s.at, s.b)), s.p); } catch { return false; } };
export function fromEvent(e) { try { const d = (e.tags.find(t => t[0] === 'd') || [])[1]; if (e.kind !== KIND || !/^c\d$/.test(d)) return null; const s = { p: unhex(e.pubkey), n: +d.slice(1), at: e.created_at, b: unb64(e.content), s: unhex(e.sig) }; return genuine(s) ? s : null; } catch { return null; } }
export const wire = s => ({ p: s.p, n: s.n, at: s.at, b: s.b, s: s.s });

/* ---------- sealing ---------- */
const ALG = { level: 9 };
function pack(key, o) { const z = deflateSync(enc(o), ALG), size = Math.ceil((z.length + 4) / 256) * 256, p = new Uint8Array(size); new DataView(p.buffer).setUint32(0, z.length); p.set(z, 4); return lock(key, p); }
export function unpack(key, b, max = 24e6) { try { const p = unlock(key, b); if (!p) return null; const n = new DataView(p.buffer, p.byteOffset).getUint32(0); if (n > p.length - 4) return null; const o = inflateSync(p.subarray(4, 4 + n)); return o.length > max ? null : dec(o); } catch { return null; } }
export const openSlip = (D, s) => eq(s.p, D.p) && s.b.length ? unpack(D.key, s.b) : null;

/* ---------- what gets written down ---------- */
// The first piece: you. Everything small. The secret hands for a secret yes are left out on purpose: a new phone deals new ones.
export const CORE = ['me', 'set', 'potoo', 'nights', 'skip', 'nets', 'reads', 'holds', 'flags', 'passed', 'walk', 'doors', 'veil', 'decks', 'jar', 'sent', 'hunt', 'intro', 'duets', 'things', 'lamps'];
const thin = (k, v) => { if (k === 'veil') { const o = {}; for (const id in v) { const { want, hit, open, log, deep } = v[id]; if ([want, hit, open].some(x => x && Object.values(x).some(Boolean))) o[id] = { want: want || {}, hit: hit || {}, open: open || {}, log, deep }; } return o; } if (k === 'decks') { const o = {}; for (const i in v) { const d = { ...v[i] }; if (d.hit) for (const x of ['k', 'p', 'n', 'tn', 'tp']) delete d[x]; o[i] = d; } return o; } return v; };
export const core = S => Object.fromEntries(CORE.map(k => [k, thin(k, S[k])]));
export const shardOf = id => 1 + parseInt(id.slice(0, 2), 16) % SHARDS;
// Letters go into eight drawers, by person. A drawer that gets too full loses its oldest letters first; the picture and a direct move keep them all.
export function drawer(S, n, lights, key, limit = MAXB - 4000) { const ids = Object.keys(S.chats).filter(id => shardOf(id) === n && S.chats[id].msgs.length).sort((a, b) => S.chats[b].at - S.chats[a].at); if (!ids.length) return null; for (let keep = 400; ; keep = Math.floor(keep * .6)) { const c = {}, l = []; for (const id of ids.slice(0, keep > 20 ? 40 : 12)) { c[id] = { ...S.chats[id], msgs: only(S) ? [] : S.chats[id].msgs.slice(-keep) }; const b = lights(id); if (b) l.push(b); } const o = { c: JSON.stringify(c), l }; if (keep < 3 || pack(key, o).length < limit) return o; } }
// Who doesn't want the words of a conversation in any copy keeps only the people.
const only = S => (S.set || {}).talks === false, talks = S => only(S) ? Object.fromEntries(Object.entries(S.chats).map(([id, c]) => [id, { ...c, msgs: [] }])) : S.chats;
const te_ = o => JSON.stringify(o);
export const everything = (S, D, lights, dev, parts = {}) => { const o = { v: 3, at: Date.now(), dev, s: te_(core(S)), c: te_(talks(S)), l: lights, ...(Object.keys(parts).length ? { b: parts } : {}) }; return pack(D.key, o); };

/* ---------- the picture: a JPEG with the whole light behind its last pixel ---------- */
export const hide = (jpg, ent, sealed) => { const n = new Uint8Array(4); new DataView(n.buffer).setUint32(0, sealed.length); return cat(jpg, ent, sealed, n, FULL); };
export function seek(file) { const e = file.length, m = FULL.length; if (e < 40 || !eq(file.subarray(e - m), FULL)) return null; const n = new DataView(file.buffer, file.byteOffset + e - m - 4).getUint32(0), a = e - m - 4 - n; if (n > e || a < 12) return null; return { ent: file.slice(a - 12, a), sealed: file.slice(a, a + n) }; }

/* ---------- two versions of one life ---------- */
const later = (a, b, f) => (f(b || {}) || 0) > (f(a || {}) || 0) ? b : a, uni = (a, b, f) => { const o = { ...(b || {}) }; for (const k in a || {}) o[k] = k in o && f ? f(a[k], o[k]) : a[k]; return o; };
const RANK = { new: 0, sent: 1, got: 2, open: 3 };
export function mergeChat(a, b) { if (!a) return b; if (!b) return a; const m = new Map(); for (const x of [...a.msgs, ...b.msgs]) { const y = m.get(x.i); m.set(x.i, y ? { ...x, ...y, ok: Math.max(x.ok || 0, y.ok || 0) } : x); } const n = later(a, b, c => c.at), gone = [...new Set([...(a.gone || []), ...(b.gone || [])])]; for (const i of gone) m.delete(i); return { ...a, ...b, ...n, ...(gone.length ? { gone } : {}), msgs: [...m.values()].sort((x, y) => x.at - y.at).slice(-2000), state: RANK[a.state] >= RANK[b.state] ? a.state : b.state, unread: Math.min(a.unread || 0, b.unread || 0) }; }
// The newer version wins wherever only one can be right. Whatever only the older one knows is kept: no answer, letter, flower or door gets lost.
export function merge(a, b, aAt, bAt) {
  const [n, o] = aAt >= bAt ? [a, b] : [b, a], r = { ...o, ...n }, M = n.me || {}, W = o.me || {}, t = x => x && x.t || 0;
  r.me = { ...W, ...M, ans: uni(M.ans, W.ans, (x, y) => t(y) > t(x) ? y : x), extra: uni(M.extra, W.extra), kept: uni(M.kept, W.kept, Math.max), hidden: uni(M.hidden, W.hidden), letter: M.letter || W.letter || null, more: Object.keys(M.more || {}).length ? M.more : W.more || {} };
  for (const k of ['nights', 'skip', 'passed', 'sent', 'reads', 'duets']) r[k] = uni(n[k], o[k]); r.decks = uni(n.decks, o.decks, (x, y) => x.hit || (x.me && !y.hit) ? x : y); r.veil = uni(n.veil, o.veil, (x, y) => ({ ...y, ...x, want: uni(x.want, y.want), hit: uni(x.hit, y.hit), open: uni(x.open, y.open) }));
  r.doors = [...(n.doors || []), ...(o.doors || []).filter(d => !(n.doors || []).some(x => x.k === d.k))].slice(0, 4); r.lamps = [...(n.lamps || []), ...(o.lamps || []).filter(l => !(n.lamps || []).some(x => x.i === l.i && x.host === l.host))].slice(-30); r.jar = [...(n.jar || []), ...(o.jar || []).filter(j => !(n.jar || []).some(x => x.i === j.i))]; r.potoo = later(n.potoo, o.potoo, p => p.total); if (n.things || o.things) { const T = later(o.things || {}, n.things || {}, t => t.dew || 1) || {}, k = b => b.slice(0, 3).join(); r.things = { ...(o.things || {}), ...T, bag: [...(T.bag || []), ...[...((n.things || {}).bag || []), ...((o.things || {}).bag || [])].filter((b, i, l) => !(T.bag || []).some(x => k(x) === k(b)) && l.findIndex(x => k(x) === k(b)) === i)] }; }
  r.flags = { ...(o.flags || {}), ...(n.flags || {}), seq: Math.max((n.flags || {}).seq || 0, (o.flags || {}).seq || 0), blocked: [...new Set([...((n.flags || {}).blocked || []), ...((o.flags || {}).blocked || [])])], met: uni((n.flags || {}).met, (o.flags || {}).met) }; return r;
}
