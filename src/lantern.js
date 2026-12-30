// Lanterns: a day, a place, and a handful of people who get along. Whoever calls a lantern says how many it takes.
// Until that many have said yes it stays dark, and nobody has to go. So nobody ever stands there alone.
// The light of the host carries the title, the day and the city. The exact place travels only in sealed letters, only to those who
// were let in, and only once it is lit. The host's phone keeps the list, nobody else does.
import * as K from './core.js'; import { E } from './core.js'; import { hex, rand } from './bytes.js'; import { SEEK_KEYS } from './facets.js'; import { km, CITIES } from './cities.js'; import { toMs, tidy } from './light.js'; import { sha256 } from './crypto.js'; import { MINLAMP } from './version.js'; import { cut } from './album.js';
const S = K.S, MIN = 6e4, HOUR = 36e5; export const HERE = "I'm here.", NEAR = 90;
export const due = l => l.h ? l.w : l.w - HOUR, over = l => Date.now() > l.w + (l.h ? 2 : 5) * HOUR, isHost = l => l.host === K.myId();
// What became of it: 'open' still waits for people, 'lit' takes place, 'off' doesn't, 'over' was.
// While I'm not in yet, the light of the host is the newest I know.
export const state = l => { const t = !isHost(l) && l.st !== 'in' && theirs(l), lit = t ? t.f & 2 : l.lit, off = t ? t.f & 4 : l.off; return off || (!lit && Date.now() > due(l)) ? 'off' : over(l) ? 'over' : lit ? 'lit' : 'open'; };
export const count = l => { const o = isHost(l) || l.st === 'in' ? null : theirs(l); return o ? o.g : l.ids.length + 1; };
export const find = (i, host) => S.lamps.find(l => l.i === i && (!host || l.host === host)), mine = () => S.lamps.find(l => isHost(l) && !over(l) && !l.off);
const theirs = l => { const p = S.people.get(l.host); return p && p.u.lamp && p.u.lamp.i === l.i ? p.u.lamp : null; };
// Everybody in the circle: the host first.
export const circle = l => [l.host, ...l.ids.filter(i => i !== l.host)], others = l => circle(l).filter(i => i !== K.myId());

/* ---------- calling one ---------- */
const short = (s, n) => cut(tidy(s, 4000), n);
export function call({ n, d = '', p = '', w, c, s, lo, hi, h = 0, gate = 50, inv = [] }) {
  const old = mine(); if (old) return null; const l = { i: hex(rand(4)), k: hex(rand(16)), host: K.myId(), n: short(n, 48), d: short(d, 240), p: short(p, 120), w, c: h ? null : c, s, lo, hi, h, gate, ids: [], asks: [], inv, had: {}, made: Date.now(), at: Date.now(), lit: 0, off: 0 };
  S.lamps = [...S.lamps.filter(x => Date.now() < x.w + 40 * 864e5), l].slice(-40); K.relamp(); for (const id of inv) K.whisper(id, { t: 'la', ...face(l) }); return l;
}
const face = l => ({ g: l.i, w: l.w, c: l.c, s: l.s, lo: l.lo, hi: l.hi, h: l.h, n: l.n, d: l.d, lit: l.lit, off: l.off });
export function invite(l, id) { if (l.inv.includes(id) || l.ids.includes(id)) return; l.inv.push(id); K.whisper(id, { t: 'la', ...face(l) }); K.persist('lamps'); K.bump(); }
export function change(l, o) { Object.assign(l, o); l.at = Date.now(); weigh(l); tell(l, true); K.relamp(); }
export const callOff = l => { l.off = 1; tell(l, true); K.relamp(); };
export function letIn(l, id) { l.asks = l.asks.filter(a => a.id !== id); if (!l.ids.includes(id) && l.ids.length + 1 < l.hi) { l.ids.push(id); weigh(l); } tell(l, true); K.relamp(); }
export function pass(l, id) { l.asks = l.asks.filter(a => a.id !== id); (l.no = l.no || []).push(id); K.persist('lamps'); K.bump(); }
export function remove(l, id) { l.ids = l.ids.filter(i => i !== id); (l.no = l.no || []).push(id); l.k = hex(rand(16)); l.id = ''; K.whisper(id, { t: 'lo', g: l.i }); weigh(l); tell(l, true); K.relamp(); } // a new key, so whoever left can't read on
function weigh(l) { const n = l.ids.length + 1; if (!l.lit && n >= l.lo && Date.now() < due(l)) { l.lit = 1; setTimeout(() => K.fire('lamp', 'lit', l)); } else if (l.lit && n < l.lo && (Date.now() < due(l) || n < 2)) l.lit = 0; }
// News for everybody on the list. Several in a row are gathered into one letter each.
let waiting = new Map(); function tell(l, soon) { l.at = Date.now(); K.persist('lamps'); K.bump(); clearTimeout(waiting.get(l.i)); waiting.set(l.i, setTimeout(() => { waiting.delete(l.i); for (const id of l.ids) letter(l, id); }, soon ? 400 : 8000)); }
function letter(l, id) { // the first letter also brings the lights of those who are coming, so nobody is a stranger to your phone
  const b = { t: 'li', ...face(l), k: l.k, p: l.lit || l.h ? l.p : '', ids: l.ids, at: l.at }, had = l.had[id] = l.had[id] || []; let ls = [], size = 0; const out = () => { K.whisper(id, { ...b, ls }); ls = []; size = 0; };
  for (const i of l.ids) if (i !== id && !had.includes(i)) { const p = S.people.get(i), x = p && p.rec && p.rec.bytes; if (!x) continue; if (size + x.length > 4600) out(); ls.push(x); size += x.length; had.push(i); } out(); K.persist('lamps');
}

/* ---------- going to one ---------- */
export function ask(p, x = '') { const o = p.u.lamp; if (!o) return; let l = find(o.i, p.id); if (!l) S.lamps = [...S.lamps, l = { i: o.i, host: p.id, n: o.t, d: '', p: '', w: toMs(o.w), c: o.c, s: o.s, lo: o.lo, hi: o.hi, h: o.f & 8 ? 2 : o.f & 1, ids: [], at: 0, lit: o.f & 2 ? 1 : 0 }].slice(-40); yes(l, x); return l; }
export function yes(l, x = '') { l.st = 'ask'; l.asked = Date.now(); K.whisper(l.host, { t: 'lj', g: l.i, x }); K.persist('lamps'); K.bump(); }
export function leave(l) { const was = l.st; l.st = 'out'; if (was !== 'inv') K.whisper(l.host, { t: 'lo', g: l.i }); K.relamp(); }
export const forget = l => { S.lamps = S.lamps.filter(x => x !== l); K.relamp(); };

/* ---------- letters ---------- */
K.hooks.lamp = (by, m) => {
  const p = S.people.get(by); if (!p || p.fake) return; const l = find(m.g, m.t === 'lj' || (m.t === 'lo' && find(m.g, K.myId())) ? K.myId() : by);
  if (m.t === 'lj') { if (!l || l.off || Date.now() > l.w + HOUR) return; if (l.ids.includes(by)) return letter(l, by); if (l.asks.some(a => a.id === by) || (l.no || []).includes(by)) return; const f = K.fit(p, SEEK_KEYS[l.s]); if (l.ids.length + 1 < l.hi && (l.inv.includes(by) || f.score >= l.gate)) { letIn(l, by); K.fire('lamp', 'came', l, by); } else { l.asks = [...l.asks, { id: by, x: m.x, at: m.at }].slice(-60); K.persist('lamps'); K.fire('lamp', 'ask', l, by); K.bump(); } return; }
  if (m.t === 'lo') { if (!l) return; if (isHost(l)) { const had = l.ids.includes(by), lit = l.lit; l.asks = l.asks.filter(a => a.id !== by); if (!had) { K.persist('lamps'); return K.bump(); } l.ids = l.ids.filter(i => i !== by); weigh(l); tell(l, true); K.relamp(); K.fire('lamp', lit && !l.lit ? 'dim' : 'went', l, by); } else if (l.st === 'in' || l.st === 'ask') { l.st = 'cut'; K.relamp(); } return; }
  if (m.t === 'la') { if (l || m.off || Date.now() > due(m) || S.lamps.filter(x => x.st === 'inv' && !over(x)).length > 11 || S.lamps.some(x => x.host === by && x.st === 'inv' && !over(x))) return; const { t, i, ls, g, ...o } = m; S.lamps = [...S.lamps, { ...o, i: m.g, host: by, st: 'inv', p: '', ids: [] }].slice(-40); K.persist('lamps'); K.fire('lamp', 'inv', find(m.g, by), by); return K.bump(); }
  for (const b of m.ls) K.gossip().addLight(b); if (!l || !['ask', 'in'].includes(l.st) || !m.ids.includes(K.myId()) || m.at < l.at) return;
  const was = { ...l }, first = l.st !== 'in'; Object.assign(l, { k: m.k, w: m.w, c: m.c, s: m.s, lo: m.lo, hi: m.hi, h: m.h, n: m.n, d: m.d, p: m.p || (m.lit ? l.p : ''), ids: m.ids, lit: m.lit, off: m.off, at: m.at, st: 'in' }); if (l.k !== was.k) l.id = ''; if (first || l.k !== was.k || l.off) K.relamp(); else { K.persist('lamps'); K.bump(); }
  K.fire('lamp', l.off ? was.off ? '' : 'off' : first ? 'in' : l.lit && !was.lit ? 'lit' : !l.lit && was.lit ? 'dim' : l.w !== was.w || (was.p && l.p !== was.p) ? 'moved' : '', l, by);
};

/* ---------- the clock ---------- */
// A host whose lantern found too few people calls it off by itself. Guests don't depend on that: a lantern they never saw lit is dark.
export function watch() {
  const t = Date.now(); for (const l of S.lamps) { if (l.off) continue; const on = isHost(l) || l.st === 'in';
    if (isHost(l) && !l.lit && t > due(l) && t < l.w + 864e5) { l.few = 1; callOff(l); K.fire('lamp', 'few', l); continue; } if (!on || !l.lit) { if (on && !l.dark && t > due(l) && t < l.w + HOUR) { l.dark = 1; K.persist('lamps'); K.fire('lamp', 'few', l); } continue; }
    const say = (k, a, b, e) => { if (!((l.told || 0) & k) && t > a && t < b) { l.told = (l.told || 0) | k; K.persist('lamps'); K.fire('lamp', e, l); K.bump(); } }; say(1, l.w - (l.h ? 10 * MIN : 3 * HOUR), l.w - MIN, 'soon'); say(2, l.w - MIN, l.w + 45 * MIN, 'now'); say(4, l.w + (l.h ? HOUR : 3 * HOUR), l.w + 3 * 864e5, 'after'); }
}
setInterval(() => { if (S.ready) watch(); }, 15000);

/* ---------- finding one ---------- */
const real = l => l && !(l.f & 4) && toMs(l.w) + 30 * MIN > Date.now() && ((l.f & 2) || due({ h: l.f & 1, w: toMs(l.w) }) > Date.now());
// Lanterns of others I could still go to: { p: host, l: from their light, f: how well the host fits me, km }.
export function around() { const o = []; for (const p of S.people.values()) { const l = p.u.lamp; if (p.fake || !real(l) || l.g >= l.hi) continue; const mine = find(l.i, p.id); if (mine) continue; const d = l.f & 1 ? 0 : km(S.me.city, l.c); if (!(l.f & 1) && (d === null || d > NEAR)) continue; o.push({ p, l, km: d, f: K.fit(p, SEEK_KEYS[l.s]).score }); } return o.sort((a, b) => b.f + b.l.g * 4 - a.f - a.l.g * 4); }
// Everything I have to do with, the next one first.
export const list = () => S.lamps.filter(l => l.st !== 'out' && !(isHost(l) && l.off && !l.few) && Date.now() < l.w + 2 * 864e5 && !(l.st === 'inv' && state(l) === 'off')).sort((a, b) => a.w - b.w);
// Potoo's idea: an hour in the next week when I and people near me are usually free, and who of them would get along. Everybody with everybody, not only with me.
export function idea(size = 4) {
  if (!S.me.free || S.me.city == null) return null; const L = K.promising(K.real().filter(p => p.u.ver >= MINLAMP && p.u.free & S.me.free && (km(S.me.city, p.u.city) ?? 1e6) <= NEAR), 'friend', 24); if (L.length < 2) return null; let best = null; const now = Date.now();
  for (let d = 0; d < 7; d++) for (let t = 0; t < 3; t++) { const D = new Date(now + (d + 1) * 864e5), bit = 1 << (((D.getDay() + 6) % 7) * 3 + t); if (!(S.me.free & bit)) continue; const can = L.filter(p => p.u.free & bit), G = []; while (G.length < size - 1 && can.length) { let b = null; for (const p of can) { const s = K.fit(p, 'friend').score * 1.2 + G.reduce((a, q) => a + K.fitWith(p, q, 'friend').score, 0), v = s / (1.2 + G.length); if (!b || v > b[0]) b = [v, p]; } if (b[0] < 45) break; G.push(b[1]); can.splice(can.indexOf(b[1]), 1); }
    if (G.length < 2) continue; let v = 0, n = 0; for (const [i, p] of G.entries()) { v += K.fit(p, 'friend').score; n++; for (const q of G.slice(i + 1)) { v += K.fitWith(p, q, 'friend').score; n++; } } v = v / n + G.length * 5; if (!best || v > best.v) { D.setHours([10, 15, 19][t], 0, 0, 0); best = { v, w: D.getTime(), who: G, t }; } } return best;
}

/* ---------- when you are there ---------- */
const byte = (k, i) => parseInt(k.slice(i * 2, i * 2 + 2), 16), HUES = ['#FFB52E', '#FF5F6D', '#3CCBB6', '#B9A1FF', '#6FA8FF', '#F1FF8C', '#FF9ABC', '#FFF2D8'];
// Every phone of a circle blinks the same colour in the same rhythm, by the clock.
export const beacon = (k, t = Date.now()) => { const p = [280, 280, 620].map((x, i) => x + byte(k, 3 + i) % 4 * 90), T = p.reduce((a, b) => a + b + 170, 0) + 500; let m = t % T, on = 0; for (const x of p) { if (m < x) { on = 1; break; } m -= x + 170; if (m < 0) break; } return { on, c: HUES[byte(k, 0) % 8], c2: HUES[(byte(k, 0) + 3 + byte(k, 1) % 3) % 8], shape: byte(k, 2) % 5 }; };
export const wall = l => K.wall(l).filter(p => p.x !== HERE), arrived = l => new Set(K.wall(l).filter(p => p.x === HERE && toMs(p.at) > l.w - 3 * HOUR).map(p => p.id)); export function arrive(l) { if (arrived(l).has(K.myId())) return; K.post(l, HERE); if (!l.was) { l.was = 1; K.persist('lamps'); K.dew(12); K.earn(90); } }
// Who said that? One rare public answer from everybody else, in the same order on every phone.
export function clues(ids, key = '') {
  const m = K.engine(), P = ids.map(id => ({ id, p: S.people.get(id) })).filter(x => x.p), o = []; for (const { id, p } of P) { let best = null; for (const q in p.u.ans) { if (E.Q[q].priv) continue; const a = p.u.ans[q].a, same = P.filter(x => x.id !== id && x.p.u.ans[q] && x.p.u.ans[q].a === a).length + (S.me.ans[q] && S.me.ans[q].a === a ? .5 : 0), v = -Math.log(m.P[q * 4 + a]) - same * 3; if (!best || v > best.v) best = { v, q: +q, a, id }; } if (best) o.push(best); }
  return o.map(x => [sha256(new TextEncoder().encode(key + x.id))[0], x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
}
const z = x => new Date(x).toISOString().replace(/[-:]|\.\d+/g, ''), esc = s => String(s).replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
export const ics = l => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nek.uno//EN', 'BEGIN:VEVENT', `UID:${l.i}@nek.uno`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(l.w)}`, `DTEND:${z(l.w + 2 * HOUR)}`, `SUMMARY:${esc(l.n)}`, `LOCATION:${esc(l.h ? 'Hotel Potoo, nek.uno' : l.p || (CITIES[l.c] || {}).name || '')}`, ...(l.d ? [`DESCRIPTION:${esc(l.d)}`] : []), 'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:Nek.uno', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
