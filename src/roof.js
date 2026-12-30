// The roof: wishes as sky lanterns, and a New Year that arrives once an hour.
import * as K from './core.js'; import { E } from './core.js'; import { cat, te, hex, unhex } from './bytes.js'; import { H, sign, verify } from './crypto.js'; import { unpack, tidy } from './light.js'; import { cut } from './album.js'; import { LINK } from './shelf.js';
const S = K.S, DAY = 864e5, HOUR = 36e5, KEEP = 3; export const WISH = 90;
/* ---------- wishes ---------- */
// One wish per person and day, signed, on a board everybody can read, gone after three days. A little work goes into each, so nobody floods the sky.
export const wishes = new Map(); const dayOf = t => Math.floor(t / DAY), name = d => 'wishes:' + d, body = (id, x, at) => H('wish', id, x, String(at)), hard = (id, x, at, n) => { const h = H('wish-work', id, x, String(at), String(n)); return h[0] === 0 && h[1] < 16; };
export const mine = () => { const w = S.wish; return w && Date.now() - w.at < DAY ? w : null; };
export async function wish(x) { x = cut(tidy(x, 900), WISH).replace(LINK, '…'); if (!x) return; const at = Date.now(), id = K.myId(); let n = 0; for (let i = 0; !hard(id, x, at, n); n++) if (++i % 400 === 0) await new Promise(f => setTimeout(f)); S.wish = { x, at, n, l: K.myLight(), s: sign(body(id, x, at), K.forTests()) }; K.persist('wish'); post(); K.dew(3); K.bump(); }
export const unwish = () => { S.wish = null; K.persist('wish'); K.bump(); };
export const carried = () => mine() && { l: S.wish.l, x: S.wish.x, at: S.wish.at, n: S.wish.n, s: S.wish.s };
let posted = 0; const post = () => { const w = carried(); if (!w) return; posted = Date.now(); K.pin('wish', name(dayOf(w.at)), w, KEEP); K.gossip().live({ t: 'wish', w }); };
export function take(o) { try {
  if (!o || !(o.l instanceof Uint8Array) || typeof o.x !== 'string' || !Number.isInteger(o.at) || !Number.isInteger(o.n) || o.at > Date.now() + HOUR || Date.now() - o.at > KEEP * DAY) return; const u = unpack(o.l), id = u.id; if (!u || id === K.myId() || K.gossip().blocked.has(id) || (S.flags.nowish || {})[id]) return; const x = cut(tidy(o.x, 900), WISH), old = wishes.get(id); if (!x || LINK.test(x) || (old && old.at >= o.at) || !hard(id, o.x, o.at, o.n) || !(o.s instanceof Uint8Array) || !verify(o.s, body(id, o.x, o.at), unhex(id))) return;
  K.gossip().addLight(o.l); if (!S.people.has(id)) return; wishes.set(id, { id, x, at: o.at }); kept.key = ''; if (wishes.size > 300) wishes.delete(wishes.keys().next().value); K.fire('wish', id); K.bump(); } catch { } }
K.on('live', d => { if (d && d.t === 'wish') take(d.w); });
K.hooks.walls = () => Array.from({ length: KEEP + 1 }, (_, i) => [name(dayOf(Date.now()) - i), { f: take, open: 1 }]);
let day = dayOf(Date.now()); setInterval(() => { if (!S.ready) return; if (dayOf(Date.now()) !== day) { day = dayOf(Date.now()); K.reread(); for (const [i, w] of wishes) if (Date.now() - w.at > KEEP * DAY) wishes.delete(i); } const b = K.network().board; if (b && b.up && mine() && !posted) post(); }, 9000);
const fitOf = id => { const p = S.people.get(id); return p ? K.fit(p, S.me.seek[0] || 'friend').score : 0; };
// Those who fit come first, newer ones before older ones.
let kept = { key: '', l: [] }; export const sky = () => { const key = [wishes.size, S.people.size, Math.floor(Date.now() / 3000)].join(); if (kept.key !== key) kept = { key, l: sorted() }; return kept.l; };
const sorted = () => [...wishes.values()].filter(w => S.people.has(w.id) && Date.now() - w.at < KEEP * DAY).map(w => ({ ...w, f: fitOf(w.id) })).sort((a, b) => (b.f - (Date.now() - b.at) / HOUR * .5) - (a.f - (Date.now() - a.at) / HOUR * .5));
export function hush(id) { S.flags.nowish = { ...(S.flags.nowish || {}), [id]: 1 }; wishes.delete(id); kept.key = ''; K.persist('flags'); K.bump(); }

/* ---------- the new year ---------- */
// [hours ahead of UTC on the first of January, who lives there]
export const ZONES = [[14, 'Kiritimati'], [13.75, 'the Chatham Islands'], [13, 'Auckland, Apia and Tonga'], [12, 'Fiji and Tuvalu'], [11, 'Sydney, Melbourne and Nouméa'], [10.5, 'Adelaide'], [10, 'Brisbane, Guam and Port Moresby'], [9.5, 'Darwin'], [9, 'Tokyo, Seoul and Osaka'], [8.75, 'Eucla, population 37'], [8, 'Shanghai, Manila, Singapore and Perth'], [7, 'Bangkok, Jakarta and Hanoi'], [6.5, 'Yangon'], [6, 'Dhaka and Bishkek'], [5.75, 'Kathmandu'], [5.5, 'Delhi, Mumbai and Colombo'], [5, 'Karachi, Tashkent and Almaty'], [4.5, 'Kabul'], [4, 'Dubai, Tbilisi and Mauritius'], [3.5, 'Tehran'], [3, 'Istanbul, Nairobi, Riyadh and Moscow'], [2, 'Athens, Cairo, Kyiv and Cape Town'], [1, 'Berlin, Paris, Madrid and Lagos'], [0, 'London, Lisbon, Accra and Dakar'], [-1, 'the Azores and Cape Verde'], [-2, 'Nuuk'], [-3, 'Buenos Aires, São Paulo and Santiago'], [-3.5, "St. John's"], [-4, 'Caracas, La Paz and Santo Domingo'], [-5, 'New York, Bogotá, Lima and Havana'], [-6, 'Mexico City, Chicago and Guatemala'], [-7, 'Denver and Phoenix'], [-8, 'Los Angeles, Tijuana and Vancouver'], [-9, 'Anchorage'], [-9.5, 'the Marquesas'], [-10, 'Honolulu and Tahiti'], [-11, 'Pago Pago'], [-12, 'Baker Island, where only birds live']];
export const SHOW = 150000; // how long the fireworks of one place last
// null most of the year. Otherwise: which midnight comes next, which was last, and whether the sky is lit.
export function party(t = Date.now()) {
  const d = new Date(t + 14 * HOUR), y = d.getUTCMonth() === 11 ? d.getUTCFullYear() + 1 : d.getUTCFullYear(), o = Date.UTC(y, 0, 1), first = o - 14 * HOUR, end = o + 12 * HOUR + SHOW; if (t < first - 3 * DAY || t > end) return null; let next = null, last = null; for (const [h, who] of ZONES) { const at = o - h * HOUR; if (at > t) { next = next || { h, who, at }; } else last = { h, who, at }; }
  const own = new Date(y, 0, 1).getTime(); return { y, next, last, own, on: t >= first - 6 * HOUR, left: next ? next.at - t : 0, since: last ? t - last.at : -1, lit: !!last && t - last.at < SHOW, mine: t >= own && t < own + SHOW * 2 };
}
// Shells in the sky at this moment: [x, y, age in seconds, colour, seed, size], the same on every phone.
export function shells(t, rich) { const o = [], step = rich ? 420 : 900, k = Math.floor(t / step); for (let i = 0; i < Math.ceil(3400 / step); i++) { const n = k - i, r = E.rng(n * 7919 + 13), age = (t - n * step) / 1000; if (age < 3.4 && r() < .9) o.push([.08 + r() * .84, .08 + r() * .42, age, r() * 7 | 0, n, .7 + r() * .6]); } return o; }
