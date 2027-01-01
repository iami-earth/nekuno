// Being found while you sleep. A phone that is off can't answer, so its owner's light can also lie on a few public boards for a month.
// Everyone could read all of it if everything lay on one pile, and nobody could once the pile gets big. So there are many small shelves:
// one for everyone, one per country, a few for people who answer alike, and sixteen that lights fall into by chance.
// A phone reads a handful of them, never more than a few hundred lights, no matter how large the swarm gets.
import { sha256 } from '@noble/hashes/sha2.js'; import { H, secretFrom, topic, topicSeal } from './crypto.js'; import { cat, hex, rand } from './bytes.js'; import { rng, gauss } from './engine.js'; import { K } from './facets.js';

export const LIFE = 30 * 86400, WORK = 16, DAY = 86400000, LOTS = 16, NAME = 'shelf';
export const dayNo = (t = Date.now()) => Math.floor(t / DAY);
const side = (mu, t) => { const g = rng(700 + t); let k = 0; for (let i = 0; i < 3; i++) { let s = 0; for (let j = 0; j < K; j++) s += mu[j] * gauss(g); k = k * 2 + (s > 0 ? 1 : 0); } return k; };
const lot = pk => pk[7] % LOTS;
// Where my light lies, and which shelves I read. A light with a lantern in it also lies on the shelf of its city, or of the hotel, so whoever could come finds it.
// The last one changes every day, so the swarm keeps mixing.
export const mine = ({ pk, mu, n, land, lamp }) => ['all', 'lot:' + lot(pk), ...(lamp ? ['lamp:' + lamp] : []), ...(land ? ['land:' + land] : []), ...(n >= 6 ? [0, 1].map(t => `kin:${t}:${side(mu, t)}`) : [])];
export const reads = ({ pk, mu, n, land, near }, day = dayNo()) => [['all', 150], ...(near || []).map(x => ['lamp:' + x, 40]), ['lot:' + (lot(pk) + day) % LOTS, 60], ...(land ? [['land:' + land, 120]] : []), ...(n >= 6 ? [0, 1].map(t => [`kin:${t}:${side(mu, t)}`, 90]) : [])];
export const at = name => topic('shelf:' + name); const ALL = at('all');

// A small piece of work goes with every light, about a second on a phone. One person never notices. Somebody who wants to put up a hundred thousand invented people does.
const zeros = h => { let n = 0; for (const b of h) { if (b) return n + Math.clz32(b) - 24; n += 8; } return n; }, base = (l, d) => H('shelf-work', l, String(d));
export function* work(l, d, need = WORK) { const p = base(l, d), b = cat(p, rand(8)), v = new DataView(b.buffer); for (let i = 0; ; i++) { v.setUint32(36, i); if (zeros(sha256(b)) >= need) return b.slice(32); if (i % 256 === 255) yield i; } }
export const worked = (o, need = WORK, today = dayNo()) => !!o && o.l instanceof Uint8Array && o.l.length < 2001 && o.w instanceof Uint8Array && o.w.length === 8 && Number.isInteger(o.d) && o.d <= today + 1 && o.d > today - 32 && zeros(sha256(cat(base(o.l, o.d), o.w))) >= need;

/* What a board is asked to keep. key: changes when the content does. half: only half of the boards get it, so most boards that hold somebody's sealed copies never see the light that belongs to them. wait: how long it dawdles, so the two don't arrive together. */
export const record = { open: (sk, l, w, d, names, wait, left = []) => ({ ...spot.open(sk, names), left: left.map(at), box: topicSeal(NAME, { l, w, d }), life: LIFE, key: hex(sha256(l)) + names.join(), half: 1, wait }), door: (sk, k, l) => ({ ...spot.door(sk, k), box: topicSeal('inside:' + k, { l }), life: LIFE, key: hex(sha256(l)) }) };
export const spot = { open: (sk, names = ['all']) => ({ id: 'open', sk: secretFrom(H('shelf-key', sk)), d: 'n' + hex(H('shelf-spot', sk)).slice(0, 10), xs: names.map(at), seat: x => { const h = H('shelf-seat', sk, x); return x === ALL ? [h[0], h[1]] : ['s' + h[0] % 64]; } }), door: (sk, k) => { const h = hex(H('inside-spot', sk, k)); return { id: 'door:' + k, sk: secretFrom(H('inside-key', sk, k)), d: 'n' + h.slice(0, 10), xs: [topic('inside:' + k)], seat: () => [h.slice(10, 22)] }; } };

/* ---------- a wary look at strangers ---------- */
// Lights that arrive from open boards are nobody's friends. Web addresses and lines that many "people" share word for word are how advertising looks.
export const LINK = /https?:|www\.|\bt\.me\b|\b[a-z0-9-]{2,}\.(?:com|net|org|io|me|ru|cn|top|xyz|club|site|online|link|shop|app|co|info|biz|vip|cc|live|store)\b/i;
// A text without its addresses. What is left must pass LINK itself, or phones that read it throw the whole text away.
export const unlink = t => { let o = String(t).replace(/(?:https?:\/\/|www\.|t\.me\/)[\w\-.~:/?#@!$&'()*+,;=%]*|(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[\w\-.~/?#=&%]*)?/gi, x => LINK.test(x) ? '…' : x); for (let n = 0; LINK.test(o) && n < 20; n++) o = o.replace(LINK, '…'); return o; };
export function wary(limit = 3) { const lines = new Map(); return u => { const t = [u.line || '', ...(u.prompts || []).map(x => x[1]), ...(u.plans || []).map(x => x[1])].join(' '); if (LINK.test(t) || LINK.test(u.name)) return false; const k = (u.line || '').toLowerCase().replace(/[^\p{L}]/gu, ''); if (k.length < 24) return true; const s = lines.get(k) || new Set(); if (s.size >= limit && !s.has(u.id)) return false; s.add(u.id); if (lines.size > 6000) lines.clear(); lines.set(k, s); return true; }; }
