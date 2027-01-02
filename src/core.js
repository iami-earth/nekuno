// The app's brain: who you are, what you answered, everyone your phone knows, and how you fit together.
import { openDb } from './db.js'; import { LANG } from './lang.js';
import * as E from './engine.js';
import { K, SEEK_KEYS } from './facets.js';
import { hex, unhex, b64, unb64, b64u, unb64u, rand, enc, dec, cat } from './bytes.js';
import { pub, H, newSecret, topic, topicSeal, seal as sealBox } from './crypto.js';
import { pack, unpack, lite, mins, toMs, plain, PROMPTS } from './light.js';
import { Gossip, packQuestion, questionHash, doorId, doorTag } from './gossip.js';
import { Board, RELAYS, setSkew } from './board.js'; import * as Crowd from './crowd.js'; import * as Shelf from './shelf.js'; import { CITIES, km } from './cities.js'; import * as P from './keep.js'; import { sentences } from './phrase.js';
import { Hub } from './rtc.js';
import { Lan, Home, call, native, on as onNative } from './native.js';
import { WEB } from './web.js'; import * as Brief from './brief.js'; import { packDuet, readDuet, bitsOn } from './duet.js'; import { packOmen, readOmen } from './omen.js';
import * as First from './first.js'; import * as Here from './here.js'; import * as Echo from './echo.js'; import * as A from './album.js'; import { THING, isThing, hatch, cost } from './things.js'; import { palette } from './art.js'; import { Keys, blank as noKeys } from './ratchet.js';

export const VERSION = 7, RELEASE = '10.1.1', MAKERS = '1b83870af4f166f8ecc7ad57ad41e1a63a89d16089990e19c31748368b9b4e26'; // the key the makers sign releases with, on Zapstore too
const listeners = new Set(); let queued = false;
export const subscribe = f => { listeners.add(f); return () => listeners.delete(f); };
export const bump = () => { S.rev++; if (!queued) { queued = true; setTimeout(() => { queued = false; for (const f of listeners) f(); }, 30); } };

const WAITS = 31; // days a letter hangs on the boards
const blankMe = () => ({ name: '', born: 0, gender: 0, wants: 0, seek: [], city: null, langs: [], line: '', prompts: [], ans: {}, hidden: {}, extra: {}, letter: null, created: Date.now(), taste: null, free: 0, plans: [], give: [], need: [], kept: {}, sealed: false, more: {}, say: null });
// A page handed out by somebody's phone over Wi-Fi: it talks back to that phone directly.
export const hosted = typeof location !== 'undefined' && location.protocol === 'http:' && location.pathname.startsWith('/app/');
export const S = {
  rev: 0, lit: 0, ready: false, me: blankMe(), people: new Map(), chats: {}, set: { sound: true, motion: !(typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches), jump: 0, practice: true, lan: true, net: true, found: true, hideIp: false, direct: '', relays: null, notify: false, ear: null, hotelPing: false, room: '', web: '' },
  potoo: { right: 0, total: 0, streak: 0, best: 0, log: [] }, nights: {}, skip: {}, nets: [], reads: {}, holds: [], best: null, notes: { read: 0 }, flags: {}, gift: null, peers: 0, boards: 0, bell: false, awake: 0, lan: 0,
  passed: {}, walk: {}, doors: [], veil: {}, decks: {}, jar: [], sent: {}, hunt: {}, intro: {}, drafts: {}, duets: {}, things: { dew: 0, used: 0, n: 0, bag: [], spare: [], wear: [], knit: {}, nights: [] }, fresh: null, face: null, lamps: [], short: {}, wish: null, keys: noKeys(), memory: false, full: false, skew: 0, moved: null, safe: { boards: 0, friends: 0, at: 0 }, welcome: false,
};
let db, ent, D, dev, sk, pk, m, X, G, board, hub, lan, home, dirtyMatch = 1, lastCats = [];
// The first time version 5 runs, what you did before counts too.
function welcomeThings() { const T = S.things; if (!T.v) { T.v = 5; T.dew = Math.max(T.dew, Math.min(60, answered() + 3 * Object.keys(S.duets).length + 5 * Object.keys(S.flags.met || {}).length)); persist('things'); } T.told = cocoons(); }
export function tonightHere() { const T = S.things, n = nightNo(); if (T.nights.includes(n)) return; T.nights = [...T.nights, n].slice(-40); persist('things'); dew(1); if (T.nights.length >= 5) earn(11); if (S.flags.pic || S.flags.learned) earn(81); }
export const engine = () => m, self = () => X, gossip = () => G, network = () => ({ board, hub, lan });
export const myId = () => hex(pk), pubKey = () => pk, forTests = () => sk;
// No room left on this device: what belongs to others goes first, their photos and the copies kept for strangers. Only if that doesn't help is the person told.
const tight = e => /quota/i.test(e ? e.name + ' ' + e.message : ''); let making = null; const makeRoom = () => making = making || (async () => { for (const id of (await db.get('kv', 'xs').catch(() => null)) || []) await db.del('kv', 'x:' + id).catch(() => { }); await db.del('kv', 'xs').catch(() => { }); index = []; for (const [k, s] of G ? [...G.slips] : []) if (!G.pinned.has(s.from)) G.dropSlip(k); await new Promise(f => setTimeout(f, 60)); })().finally(() => { setTimeout(() => { making = null; }, 60000); });
let asleep = false; const save = (k, v) => asleep ? Promise.resolve() : db.put('kv', k, v).then(() => { if (S.full) { S.full = false; bump(); } }).catch(async e => { if (tight(e)) { await makeRoom(); try { return await db.put('kv', k, v); } catch { } if (!S.full) { S.full = true; fire('full'); bump(); } } console.error('save', k, e); }); const timers = {};
const lazy = (k, f, ms = 400) => { clearTimeout(timers[k]); timers[k] = setTimeout(() => save(k, f()), ms); };
const SAVED = ['me', 'chats', 'set', 'potoo', 'nights', 'skip', 'nets', 'reads', 'holds', 'notes', 'flags', 'passed', 'walk', 'doors', 'veil', 'decks', 'jar', 'sent', 'hunt', 'intro', 'drafts', 'duets', 'things', 'lamps', 'short', 'wish', 'keys'];
// Half-written words stay on this phone until they are sent.
export const draft = (k, v) => { if (v) S.drafts[k] = v; else delete S.drafts[k]; lazy('drafts', () => ({ ...S.drafts })); };
export const persist = (...keys) => { changed(); for (const k of keys.length ? keys : SAVED) lazy(k, () => JSON.parse(JSON.stringify(S[k]))); };
// Writes something and reads it back.
export const tryDisk = async () => { try { const x = Date.now(); await db.put('kv', 'try', x); return await db.get('kv', 'try') === x && !S.memory; } catch { return false; } };
export const flush = () => Promise.all(SAVED.map(k => save(k, JSON.parse(JSON.stringify(S[k])))));

// A small mark next to the database: somebody lives here. If the database doesn't open one day, nobody is taken for a newcomer.
let shed = ''; const lived = (n, set) => { try { const k = 'nekuno-lit' + (n ? '-' + n : ''); if (set) localStorage.setItem(k, '1'); if (set === 0) localStorage.removeItem(k); return localStorage.getItem(k) === '1'; } catch { return false; } };
export async function start({ dbName, relays, net = true } = {}) {
  shed = dbName; db = await openDb(dbName); if (db.stuck && lived(dbName)) throw new Error('drawer'); /* there is a light here, so don't pretend to be new */ S.memory = !!db.memory; ent = await db.get('kv', 'ent'); if (!ent && native) await comeback(); if (!ent) { ent = rand(12); await save('ent', ent); } D = P.derive(ent); S.moved = (await db.get('kv', 'moved')) || null; S.fresh = (await db.get('kv', 'fresh')) || null; if (S.fresh && !later(S.fresh.v, RELEASE)) S.fresh = null; sk = S.moved ? newSecret() : D.sk; pk = pub(sk); const box = call('device'); dev = box ? digest('dev' + box) : await db.get('kv', 'dev'); if (!dev) { dev = hex(rand(8)); await save('dev', dev); } woke = Date.now();
  for (const k of SAVED) { const v = await db.get('kv', k); if (v !== undefined && v !== null && Array.isArray(v) === Array.isArray(S[k])) S[k] = Array.isArray(v) ? v : { ...S[k], ...v }; }
  if (!S.flags.rest && !S.set.found) { S.set.found = true; persist('set'); }
  if (!S.flags.on) S.flags.l0 = 1; else if (!S.memory) lived(dbName, 1); m = E.newModel(); rebuild();
  G = new Gossip({ sk, pk, version: VERSION, hooks: { accept: u => grown(u) && !TESTS.has(u.id.slice(0, 12)), wary: Shelf.wary(), vecOf: u => Object.keys(u.ans).length ? Array.from(E.infer(m, u.ans, picks(u)).mu) : new Array(K).fill(0) } }); G.setDoors(keys());
  for (const [id] of Object.entries(S.chats)) G.pinned.add(id); for (const id of S.flags.blocked || []) G.blocked.add(id);
  G.on('light', (r, isNew) => { put(r); if (!r.quiet) db.put('lights', r.u.id, { b: r.bytes, first: r.first, met: r.met, got: r.got, v: r.vec }).catch(() => { }); if (isNew && S.ready) checkNets(r.u.id); });
  for (const e of ['gone', 'forget']) G.on(e, id => { S.people.delete(id); db.del('lights', id).catch(() => { }); bump(); });
  G.on('question', q => { if (!q.quiet) db.put('questions', q.h, q).catch(() => { }); bump(); }); G.on('envelope', (id, e) => { db.put('mail', id, e).catch(() => { }); if (board) board.post(id, e.to, e.b, Math.floor(Date.now() / 1000) + WAITS * 86400, [], false, !!e.q); });
  if (!S.moved) G.locks = new Keys(S.keys, { save: () => lazy('keys', () => JSON.parse(JSON.stringify(S.keys))) }); G.on('mail', receive); G.on('lost', lost); G.on('peer', (p, up) => { if (up && p.version > VERSION && p.version < 1e6) S.newer = { v: p.version, id: p.id }; S.peers = G.peers.size; S.lan = [...G.peers.values()].filter(p => p.link.kind === 'lan').length; bump(); }); G.on('live', (d, p) => fire('live', d, p.id)); G.on('direct', (p, d) => d && d.t === 'v' ? S.people.has(p.id) && fire('veil', p.id, d) : d && d.t === 'vk' ? heard(p.id, d.i) : d && d.t === 'ak' ? reached(p.id, d.i) : fire('direct', d, p.id)); G.on('peer', (p, up) => up && fire('near', p.id));
  G.on('post', r => { if (r.quiet) return; if (r.id === myId()) hang(r); db.put('posts', r.i, G.wireP(r)).catch(() => { }); if (r.id !== myId()) { const d = circles().find(d => idOf(d) === r.d); if (d) { d.fresh = (d.fresh || 0) + 1; persist('doors', 'lamps'); fire('post', d, r); } } bump(); }); G.on('unpost', i => { db.del('posts', i).catch(() => { }); bump(); }); G.on('door', bump);
  for (const [k, v] of await db.all('lights')) { if (TESTS.has(k.slice(0, 12))) { db.del('lights', k).catch(() => { }); continue; } const r = G.addLight(v.b, null, { quiet: true, trusted: true, vec: v.v }); if (r && r.u && !r.u.gone) { r.first = v.first; r.met = v.met; } } for (const [, q] of await db.all('questions')) { const r = G.addQuestion(q); if (r) r.ok = !!S.me.extra[r.h] || q.ok; } for (const [id, e] of await db.all('mail')) if (e.x > mins()) G.mail.set(id, { ...e, own: true }); else db.del('mail', id); for (const [i, p] of await db.all('posts')) if (!G.addPost(p, null, true)) db.del('posts', i);
  S.face = (await db.get('kv', 'face').catch(() => null)) || null; for (const [id, t] of (await db.get('kv', 'glimpses').catch(() => null)) || []) glimpses.set(id, t); await facesIn(); lend(); await album(); await unsaid(); welcomeThings(); await keeping(); S.ready = true; relearn(); publish(); rankSoon(0); if (net) connect(relays); bump(); setInterval(() => { G.sweep(); publish(true); }, 600000);
}
// Two phones that talk directly see each other's internet address, as in any call. Unless somebody wants it otherwise, that is for people who write to each other or have met; everybody else is reached through the boards.
export const direct = () => S.set.direct || (S.set.hideIp ? 'none' : 'known'), mayMeet = id => { const d = direct(), c = S.chats[id]; return d === 'all' || (d === 'known' && ((!!c && c.state === 'open') || !!(S.flags.met || {})[id])); }, nearer = id => { const p = G.peers.get(id); if (hub && p && p.ready && p.link.kind === 'relay' && mayMeet(id)) hub.closer(p.link); };
// The app and the page saved as a file can't look at the website for a newer version, so they read the makers' note on the boards.
const alien = () => native || (typeof document !== 'undefined' && !document.documentElement.dataset.home), num = v => String(v).split('.').map(Number), later = (a, b) => { const x = num(a), y = num(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
function heardNews(o) { if (!o || !/^\d+(\.\d+){1,2}$/.test(o.v) || !/^[0-9a-f]{64}$/.test(o.h) || !Array.isArray(o.u) || !later(o.v, RELEASE) || (S.fresh && !later(o.v, S.fresh.v))) return; S.fresh = { v: o.v, h: o.h, u: o.u.filter(u => /^https:\/\/(nek\.uno|github\.com)\/[\w./-]+$/.test(u)).slice(0, 3), t: Object.fromEntries(['en', 'es', 'zh'].map(l => [l, ((o.t || {})[l] || []).filter(x => typeof x === 'string').slice(0, 3).map(x => plain(x).slice(0, 160))])) }; save('fresh', S.fresh); bump(); }
export function connect(relays) {
  if (board) board.stop(); if (hub) hub.stop(); const auto = typeof navigator !== 'undefined' && navigator.webdriver; const list = relays || (auto ? [] : S.set.relays && S.set.relays.length ? [...S.set.relays, ...RELAYS] : RELAYS);
  board = new Board({ relays: S.set.net ? list : [], since: S.flags.mailSince || 0, onPosted: (id, did) => { const e = G.mail.get(id); if (e) { e.did = did; db.put('mail', id, e).catch(() => { }); hungUp(id, did.length); } }, onChange: b => { S.boards = b.up; S.safe.boards = b.safe(); bump(); }, onMail: (tag, b) => G.addMail({ to: tag, x: mins() + 13 * 1440, b }), });
  hub = new Hub({ board, sk, pk, version: VERSION, shy: id => !mayMeet(id), onLink: l => G.attach(l), linked: id => G.peers.has(id), prefer: (id, room) => S.chats[id] || (room && room.startsWith('move:')) ? 3 : room && room.startsWith('door:') ? 2 : S.people.has(id) ? (G.near(S.people.get(id).rec, G.vec) > 1.5 ? 1 : 0) : 1 }); hub.away = () => hidAt > 0 && Date.now() - hidAt > 12e4; hub.onAround = () => { S.awake = hub.awake(); glimpse(); bump(); };
  board.watch(G.myTags()); hub.start(rooms(), S.moved ? [] : [D.room]); for (const [id, e] of G.mail) if (e.own && e.x > mins()) board.post(id, e.to, e.b, Math.floor(toMs(e.x) / 1000) + (WAITS - 14) * 86400, e.did, false, !!e.q); if (alien()) board.news(MAKERS, 'nekuno', heardNews); if (!S.moved) { board.find(D.pid, s => s && mineSeen(s)); if (own.length) board.keep(D.pid, own); shelves(); if (S.me.name && S.flags.on) { shelve(); stow(); } } if (S.set.net) board.start(); if (S.me.name && S.flags.on && !S.flags.l0) setTimeout(() => { if (board && board.up > 1) { board.take({ id: 'l0', sk, d: 'l0', old: hex(pk), xs: [] }); S.flags.l0 = 1; persist('flags'); } }, 20000); /* version 3 left a light there for 400 days */ if (!lan) { lan = new Lan(l => G.attach(l)); } if (S.set.lan) lan.start(); if (hosted && !home) home = new Home(`ws://${location.host}/mesh`, l => G.attach(l)); clearInterval(connect.t); connect.t = setInterval(() => { S.awake = hub.awake(); glimpse(); }, 20000);
}
// The website says what time it is. A phone whose clock is wrong by hours can't be heard: boards refuse what comes from the future or the past.
export const clockSays = t => { const d = t - Date.now() / 1000; setSkew(d); const off = Math.abs(d) > 1800 ? Math.round(d) : 0; if (Math.abs((S.skew || 0) - off) > 600 || !off !== !S.skew) { S.skew = off; bump(); } };
// The network or the phone has come back: call every board again at once instead of waiting for the next try.
export const wake = () => { if (board && !asleep) board.wake(); };
// Everyone meets in one room; people with enough answers also gather in rooms with others like them.
function rooms() { if (!S.flags.on && !hunting) return []; /* nobody is out there before they said they are an adult */ const r = circles().map(d => 'door:' + d.k); if (hunting) r.unshift(hunting.X.room); if (S.moved) return hunting ? [hunting.X.room] : []; if (sealed()) return r; r.push('all'); if (S.set.room) r.push('club:' + S.set.room); if (X && X.post.n >= 25) for (let t = 0; t < 2; t++) { let k = 0; const g = E.rng(900 + t); for (let i = 0; i < 6; i++) { let s = 0; for (let j = 0; j < K; j++) s += X.post.mu[j] * E.gauss(g); k = k * 2 + (s > 0); } r.push(`kin:${t}:${k}`); } return r; }

/* ---------- you ---------- */
const picks = u => u.kept && Object.keys(u.kept).length ? { kept: u.kept } : null;
const events = {}; export const on = (e, f) => { (events[e] = events[e] || new Set()).add(f); return () => events[e].delete(f); }; export const fire = (e, ...a) => { for (const f of events[e] || []) f(...a); };
export function rebuild() { X = E.person(m, S.me.ans, { kept: S.me.kept, passed: S.passed }); X.extra = S.me.extra; dirtyMatch++; oddsCache = {}; if (S.ready) rankSoon(900); }
export const publicAns = () => { const o = {}; for (const q in S.me.ans) if (!S.me.hidden[q]) o[q] = S.me.ans[q]; return o; };
// A light is only signed again when something in it changed, every hour and a half while somebody is looking, or else every day and a half: that is how others know when you were last here. Each new one gets a higher number than the last.
// The day somebody came in stays on their light for a week, so that others can say hello. A light that is brought to another phone isn't new.
const since = () => S.flags.on && Date.now() - S.flags.on < First.WEEK * 864e5 && S.flags.on - (S.me.created || S.flags.on) < First.WEEK * 864e5 ? Math.floor(S.flags.on / 864e5) : 0;
const sayNow = () => { const s = S.me.say, d = s ? nightNo() - s.n : -1; return s && s.x && d >= 0 && d < 4 ? { n: s.n, x: short(s.x), ...(s.q != null ? { q: s.q } : {}) } : null; };
const looking = () => typeof document !== 'undefined' && !document.hidden; let leaving = false, hidAt = 0;
// A page in the background is open, but nobody is there. After two minutes it says so, and as soon as somebody looks again.
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', () => { const was = hub && hub.away && hub.away(); hidAt = document.hidden ? Date.now() : 0; if (document.hidden) setTimeout(() => { if (hidAt && hub && hub.on && hub.away()) hub.announce(); }, 123000); else { if (was && hub.on) hub.announce(); if (S.ready) publish(); } });
// Somebody puts the phone away after a while: their light says so, as far as the phone still lets it.
export function farewell() { if (!S.ready || !S.me.name || !S.flags.on || S.moved) return; leaving = true; try { const o = lit[sealed() ? 1 : 0]; if (o && Date.now() - o.at > 18e5) publish(true); } finally { leaving = false; } }
const lit = {}; export function myLight(extra = {}) {
  const p = { ...S.me, ans: publicAns(), letter: !!S.me.letter, lesson: S.me.taste, tags: marks(), sealed: sealed(), wear: S.things.wear, page: pageOut().id, key: G.locks ? G.locks.open() : null, lamp: lampLight(), line: short(S.me.line), prompts: S.me.prompts.map(([k, t]) => [k, short(t)]), since: since(), say: sayNow(), pic: !!firstOpen(), quiet: S.set.lastHere === false, ...extra }, { hidden, created, taste, more, ...pub_ } = p, key = JSON.stringify({ ...pub_, tags: hex(p.tags) }), slot = p.sealed ? 1 : 0, o = lit[slot]; if (extra.say === null) { const b = pack(p, sk, S.flags.seq || mins()); return b.length > 1990 ? pack({ ...p, extra: {}, lesson: null }, sk, S.flags.seq || mins()) : b; } // for a square that has to stay easy to scan
  if (o && o.key === key && Date.now() - o.at < (looking() ? 54e5 : 36 * 36e5) && !(leaving && Date.now() - o.at > 18e5)) return o.b; const seq = Math.max(mins(), (S.flags.seq || 0) + 1); S.flags.seq = seq; persist('flags'); let b = pack(p, sk, seq); if (b.length > 1990) b = pack({ ...p, extra: {}, lesson: null }, sk, seq); lit[slot] = { key, at: Date.now(), b }; return b;
}
let pubTimer = null, lastPub = 0;
export function publish(quiet) { if (!S.me.name || S.moved) return; clearTimeout(pubTimer); const go = () => { lastPub = Date.now(); call('setName', S.me.name); stow(); renew(); const b = myLight(); G.setMine(b, Array.from(X.post.mu), sealed()); shelveSoon(); if (hub) hub.setRooms(rooms()); }; Date.now() - lastPub > 8000 || quiet ? go() : pubTimer = setTimeout(go, 8000); }
/* ---------- the page behind the light ---------- */
// The light has room for 160 bytes of each text, which is little in Chinese or Arabic. The page carries all of it.
const short = t => { const b = new TextEncoder().encode(t || '').length; if (b < 161) return t; let o = ''; for (const c of t) { if (new TextEncoder().encode(o + c).length > 157) break; o += c; } return o + '…'; };
let pageMemo = { key: null, id: '', b: null }; const mineParts = new Map(), pics = () => S.me.more.p || [];
// My page as strangers get it. The key to a photo is only inside if everyone may see it.
export const shownFrom = l => l.map(p => ({ i: p.i, k: p.o ? unhex(p.k) : null, w: p.w, h: p.h, t: p.t ? unhex(p.t) : null, c: p.c || '' }));
// The first photo everybody may see stands for me in lists, as a tiny picture inside my page.
export const firstOpen = () => pics().find(p => p.o) || null; export const myFace = () => { const p = firstOpen(); return p && S.face && S.face.of === p.i[0] && S.face.b instanceof Uint8Array ? S.face.b : null; };
let beforeFace = null; /* the same page without the small picture: somebody may just be asking for it */ export async function setFace(of, b) { const was = pageOut(); beforeFace = was.id ? { id: was.id, b: was.b } : null; S.face = { of, b }; await db.put('kv', 'face', S.face).catch(() => { }); bump(); publish(); }
function pageOut() { const m = S.me.more, face = myFace(), long = [S.me.line, ...S.me.prompts.map(x => x[1])].some(t => short(t) !== t), o = { l: long ? S.me.line : '', q: long ? S.me.prompts : [], a: m.a || '', b: m.b || [], c: m.c || 0, r: m.r || [], f: m.f || 0, v: m.v || null, p: shownFrom(pics()) }, key = JSON.stringify([m, long && [S.me.line, S.me.prompts], face && S.face.of]); if (pageMemo.key === key) return pageMemo; if (!o.a && !o.b.length && !o.c && !o.p.length && !o.r.length && !o.v && !long) return pageMemo = { key, id: '', b: null }; const x = A.packPage(A.clean({ ...o, s: face, p: o.p.map(q => ({ ...q, i: q.i.map(unhex) })) }), pk); return pageMemo = { key, id: x ? x.id : '', b: x && x.b }; }
// Exactly what others will see: packed and unpacked again, like on their phones.
export const seenAs = me => { const u = unpack(pack({ ...S.me, ...me, line: short(me.line), prompts: me.prompts.map(([k, t]) => [k, short(t)]), ans: publicAns(), wear: S.things.wear, page: '', say: sayNow(), pic: !!firstOpen(), letter: !!S.me.letter }, sk), { check: false }); u.line = me.line; u.prompts = me.prompts.filter(x => x[1].trim()); return u; };
export const cleanMore = m => { const o = A.clean({ ...m, p: [] }); return { ...o, p: (m.p || []).map(p => ({ ...p, c: A.cut(p.c || '', A.LIMIT.caption) })) }; };
export const pageFits = more => { const had = S.me.more; S.me.more = more; pageMemo = { key: null }; const ok = pageOut(); S.me.more = had; pageMemo = { key: null }; return ok.b !== null || !ok.id && !(more.a || (more.b || []).length || (more.p || []).length || more.v); };
const ownPart = id => pageOut().id === id ? pageMemo.b : beforeFace && beforeFace.id === id ? beforeFace.b : mineParts.get(id) || said.get(id) || null;
// My own pieces rest on public boards for a month, sealed, like the light does. Boards that already have them aren't asked again for a week.
function stow() {
  if (!board || !S.flags.on || S.moved) return; const open = S.set.net && (S.set.found && !sealed() || S.doors.length), ids = open ? [...pics().flatMap(p => p.i), ...(S.me.more.v ? S.me.more.v.i : []), ...(pageOut().id ? [pageMemo.id] : [])] : [], F = S.flags.blobs = S.flags.blobs || {}, spot = blobSpot, loud = S.set.net ? unheard() : [], day = Math.floor(Date.now() / 864e5);
  ids.push(...loud); for (const id of Object.keys(F)) if (!ids.includes(id)) { board.take(spot(id)); delete F[id]; persist('flags'); } for (const id of ids) { const box = ownPart(id); if (!box) continue; const f = F[id] = F[id] || {}; board.stand({ ...spot(id), box, life: (loud.includes(id) ? 14 : 30) * 86400, key: id, half: 1, wait: loud.includes(id) ? 20000 : 9000, had: Object.keys(f).filter(u => day - f[u] < 7), told: u => { f[u] = day; persist('flags'); } }); }
}
let ksk_ = null; const blobSpot = id => ({ id: 'b' + id, sk: ksk_ || (ksk_ = P.derive(H('blob-key', sk).slice(0, 12)).ksk), d: 'b' + id.slice(0, 14), xs: [topic('blob:' + id)], seat: () => ['0'] });
// Other people's pieces: from memory, from this phone, from their owner, or from a board. Calls back once, or never. Returns a way to stop asking.
const held = new Map(); let index = null; const hold = (id, b) => { held.delete(id); held.set(id, b); if (held.size > 90) held.delete(held.keys().next().value); };
async function putAway(id, b) { index = index || (await db.get('kv', 'xs')) || []; if (index.includes(id)) return; index.push(id); await db.put('kv', 'x:' + id, b); while (index.length > 150) await db.del('kv', 'x:' + index.shift()); await db.put('kv', 'xs', index); }
// calm: for a list of many people. The boards are asked first, and the owner's phone is only woken if they have nothing and it is awake anyway.
export function part(id, owner, f, calm) {
  if (!A.isId(id)) return () => { }; const have = held.get(id) || (owner === myId() ? ownPart(id) : null); if (have) { f(have); return () => { }; } let over = false, off = [], tm; const x = topic('blob:' + id), end = () => { over = true; clearTimeout(tm); off.forEach(g => g()); off = []; }, take = b => { if (over || !(b instanceof Uint8Array) || b.length > 24000 || A.blobId(b) !== id) return; end(); hold(id, b); putAway(id, b).catch(() => { }); f(b); };
  (async () => { const b = await db.get('kv', 'x:' + id).catch(() => null); if (over) return; if (b) return take(b); const beg = () => { const p = G.peers.get(owner); if (p && p.ready) G.push(p, { k: 'bq', i: id }); return p; }; off.push(G.on('ba', (p, m) => { if (m.i === id) take(m.b); }), on('near', i => { if (i === owner) beg(); })); const near = beg(), knock = () => { if (!near && !over && hub && owner !== myId() && /^[0-9a-f]{64}$/.test(owner) && (!calm || hub.around.has(owner))) hub.knock(owner); }; if (calm) { const late = setTimeout(knock, 4500); off.push(() => clearTimeout(late)); } else knock(); tm = setTimeout(() => { if (board && !over) { board.askFor(x, take); off.push(() => board && board.letGo(x)); } }, near ? 1500 : 0); })(); return end;
}
function lend() { G.on('bq', (p, m) => { const t = Date.now(); p.lent = (p.lent || []).filter(x => t - x < 60000); const b = typeof m.i === 'string' && p.lent.length < 40 && ownPart(m.i); if (!b) return; p.lent.push(t); G.push(p, { k: 'ba', i: m.i, b }); }); }
// The faces of others, one for each person, so that a list stands there at once. { id: [page, bytes] }, no bytes: no photo for everybody.
const faces = new Map(); const facesIn = async () => { for (const [id, f] of (await db.get('kv', 'faces').catch(() => null)) || []) faces.set(id, f); };
export const faceOf = p => { const f = faces.get(p.id); return !p.u.page ? null : f && f[0] === p.u.page ? f[1] : undefined; }; // undefined: not known yet
export function keepFace(p, b) { faces.delete(p.id); faces.set(p.id, [p.u.page, b || null]); while (faces.size > 300) faces.delete(faces.keys().next().value); lazy('faces', () => [...faces], 3000); }
function dropFace(id) { if (faces.delete(id)) lazy('faces', () => [...faces], 3000); }
// Whoever doesn't want to see somebody's photos doesn't, anywhere.
export const noPics = id => !!(S.flags.nopics || {})[id]; export function hidePics(id, on) { const l = S.flags.nopics = S.flags.nopics || {}; if (on) l[id] = 1; else delete l[id]; persist('flags'); bump(); }
// Somebody's page, opened and checked. Kept for as long as they don't change it.
const opened = new Map(); export function pageOf(p, f, calm) { const id = p.u.page; if (!id) { f(null); return () => { }; } if (opened.has(id)) { f(opened.get(id)); return () => { }; } return part(id, p.id, b => { const o = A.openPage(b, unhex(p.id)); if (o) { opened.set(id, o); if (opened.size > 200) opened.delete(opened.keys().next().value); f(o); } }, calm); }
// A photo as bytes. Private ones open with the key their owner sent along with a letter.
export const keyFor = (id, q) => q.k || ((S.chats[id] || {}).ph || {})[q.i[0]] && unhex(S.chats[id].ph[q.i[0]]);
const fresh = new Map(); export function photo(id, q, f, calm) { const own_ = id === myId() && (pics().find(p => p.i[0] === q.i[0]) || fresh.get(q.i[0])), k = own_ ? unhex(own_.k) : keyFor(id, q); if (!k) return () => { }; const got = [], stop = q.i.map((i, n) => part(i, id, b => { got[n] = b; if (q.i.every((_, j) => got[j])) { const o = A.openPic(got, k); f(o); } }, calm)); return () => stop.forEach(s => s()); }
export async function addPhoto({ bytes, w, h, t }, open) { const s = A.sealPic(bytes); for (const id in s.parts) { mineParts.set(id, s.parts[id]); await db.put('kv', 'b:' + id, s.parts[id]); } const p = { i: s.i, k: hex(s.k), w, h, t: hex(t), c: '', o: open ? 1 : 0 }; fresh.set(p.i[0], p); return p; }
export async function sweepPhotos() { const keep = new Set([...pics(), ...draftPics()].flatMap(p => p.i)); for (const id of [...mineParts.keys()]) if (!keep.has(id)) { mineParts.delete(id); await db.del('kv', 'b:' + id).catch(() => { }); } }
// My photos on this device; on a new one they come back from the boards by themselves.
const draftPics = () => { try { return JSON.parse(S.drafts.page || '{}').more.p || []; } catch { return []; } };
async function album() { for (const p of draftPics()) fresh.set(p.i[0], p); for (const id of [...pics(), ...draftPics()].flatMap(p => p.i)) { const b = await db.get('kv', 'b:' + id).catch(() => null); if (b) mineParts.set(id, b); } setTimeout(() => { for (const id of pics().flatMap(p => p.i)) if (!mineParts.has(id)) part(id, myId(), b => { mineParts.set(id, b); db.put('kv', 'b:' + id, b).catch(() => { }); bump(); }); }, 2500); }
/* ---------- voices ---------- */
// A recording travels like a photo: in sealed pieces, whose key is inside the letter. It goes straight to the other phone if that one is awake.
// Otherwise it waits on a few boards for two weeks, and is taken down as soon as it has been heard.
const said = new Map(), FOR = 14 * 864e5, voices = () => Object.entries(S.chats).flatMap(([id, c]) => c.msgs.filter(m => m.t === 'voice').map(m => [id, m]));
const unheard = () => voices().filter(([, m]) => m.me && !m.got && Date.now() - m.at < FOR).flatMap(([, m]) => m.v.i).filter(i => said.has(i));
const wrapVoice = async ({ bytes, secs, wave, kind }) => { const s = A.sealPic(bytes); for (const i in s.parts) { said.set(i, s.parts[i]); await db.put('kv', 'v:' + i, s.parts[i]); } return { i: s.i, k: hex(s.k), d: secs, w: wave, m: kind }; };
export async function sayVoice(id, o) { const m = send(id, { t: 'voice', v: await wrapVoice(o) }); setTimeout(stow, 300); return m; }
// The hello on my page: the same thing, but everybody who finds me may hear it.
export const helloVoice = wrapVoice; export function hearHello(id, v, f) { const got = [], off = [], done = () => { if (v.i.every((_, n) => got[n])) f(A.openRaw(got, unhex(v.k))); }; v.i.forEach((i, n) => { const b = said.get(i); if (b) { got[n] = b; done(); } else off.push(part(i, id, b => { got[n] = b; done(); })); }); return () => off.forEach(g => g()); }
export function hear(id, m, f) { // calls back with the bytes, once they are all here
  const got = [], v = m.v, off = [], done = () => { if (!v.i.every((_, n) => got[n])) return; f(A.openRaw(got, unhex(v.k))); if (!m.me && !m.got) { m.got = 1; persist('chats'); v.i.forEach((i, n) => db.put('kv', 'v:' + i, got[n]).catch(() => { })); const o = { t: 'vk', i: m.i }; if (!G.direct(id, o)) G.compose(id, o); } };
  v.i.forEach((i, n) => db.get('kv', 'v:' + i).catch(() => null).then(b => { if (b) { got[n] = b; done(); } else off.push(part(i, m.me ? myId() : id, b => { got[n] = b; done(); })); })); return () => off.forEach(g => g());
}
const heard = (by, i) => { const m = ((S.chats[by] || {}).msgs || []).find(x => x.me && x.t === 'voice' && x.i === i); if (m && !m.got) { m.got = 1; persist('chats'); stow(); bump(); } };
async function unsaid() { for (const i of (S.me.more.v || { i: [] }).i) { const b = await db.get('kv', 'v:' + i).catch(() => null) || await db.get('kv', 'b:' + i).catch(() => null); if (b) said.set(i, b); else setTimeout(() => part(i, myId(), b => { said.set(i, b); db.put('kv', 'v:' + i, b).catch(() => { }); }), 2500); } for (const [id, m] of voices()) if (m.me && !m.got && Date.now() - m.at < FOR) for (const i of m.v.i) { const b = await db.get('kv', 'v:' + i).catch(() => null); if (b) said.set(i, b); } else if (!m.me && !m.got && Date.now() - m.at < 2 * FOR) setTimeout(() => hear(id, m, () => bump()), 4000); }
const hush = l => { for (const m of l) if (m.t === 'voice') for (const i of m.v.i) { said.delete(i); db.del('kv', 'v:' + i).catch(() => { }); } };
const secretPics = () => pics().filter(p => !p.o).map(p => [unhex(p.i[0]), unhex(p.k)]);
export function saveMore(more) { beforeFace = null; S.me.more = more; persist('me'); pageMemo = { key: null }; publish(true); sweepPhotos(); if (more.a || (more.b || []).length || (more.p || []).length || more.v) earn(62); bump(); }

/* ---------- dew, cocoons and the things inside ---------- */
// Whatever you do here leaves a little dew. Enough of it opens a cocoon, and whatever is inside comes twice: one to keep, one to give away.
export const dew = n => { S.things.dew += n; const had = S.things.told || 0, now = cocoons(); persist('things'); if (now > had) { S.things.told = now; fire('cocoon'); } bump(); };
export const cocoons = () => { const T = S.things; let left = T.dew - T.used, k = 0; while (left >= cost(T.n + k) && k < 9) { left -= cost(T.n + k); k++; } return k; }, dewLeft = () => { const T = S.things; let left = T.dew - T.used, k = 0; while (left >= cost(T.n + k) && k < 9) { left -= cost(T.n + k); k++; } return { has: left, of: cost(T.n + k) }; };
export function openCocoon() { if (!cocoons()) return null; const T = S.things, x = hatch(new Set(T.bag.map(b => b[0]))); T.used += cost(T.n); T.n++; T.told = cocoons(); T.bag.push([x[0], x[1], 0, Date.now()]); T.spare.push([x[0], x[1]]); if (T.spare.length > 80) T.spare.shift(); persist('things'); bump(); return x; }
// Games in the hotel give dew too, up to a point: after forty a night it is simply play.
export const gameDew = n => { const T = S.things, k = nightNo(); if (T.gn !== k) { T.gn = k; T.gd = 0; } const m = Math.min(n, 40 - T.gd); if (m > 0) { T.gd += m; dew(m); } };
// Some things can't be found, only earned.
export function earn(id) { const T = S.things; if (!S.flags.on || T.bag.some(b => b[0] === id)) return; T.bag.push([id, Math.random() * 144 | 0, 0, Date.now()]); persist('things'); fire('earned', id); bump(); }
export const wearing = (i, d) => S.things.wear.some(x => x[0] === i && x[1] === d), wearOf = id => id === myId() ? S.things.wear : (S.people.get(id) || { u: {} }).u.wear || null;
export function wear(i, d) { const T = S.things, s = THING.get(i).slot, on_ = wearing(i, d); T.wear = T.wear.filter(x => THING.get(x[0]).slot !== s); if (!on_) T.wear = [...T.wear, [i, d]]; persist('things'); publish(); fire('dressed'); bump(); }
export const undress = () => { S.things.wear = []; persist('things'); publish(); fire('dressed'); bump(); };
export const canGet = p => !!p && !p.fake && p.u.ver >= 5;
export function giveThing(id, i, d, x = '') { const T = S.things, k = T.spare.findIndex(s => s[0] === i && s[1] === d); if (k < 0) return false; T.spare.splice(k, 1); persist('things'); send(id, { t: 'thing', th: [i, d], x }); return true; }
export const myDye = () => palette(X.post.mu);
export const knitted = id => !!S.things.knit[id]; export function knit(id, x = '') { if (knitted(id)) return; S.things.knit[id] = Date.now(); persist('things'); send(id, { t: 'thing', th: [47, palette(X.post.mu)], x }); }
export function unpackThing(id, m) { if (m.got || m.me) return; m.got = 1; S.things.bag = [...S.things.bag, [m.th[0], m.th[1], id, Date.now()]].slice(-500); persist('chats', 'things'); fire('dressed'); bump(); }
/* ---------- being found while this phone sleeps ---------- */
// My light on the public shelves, and behind every door I hold. Changes are gathered for a minute or so before they go out.
const where_ = () => { const l = lampLight(); return { pk, mu: X.post.mu, n: Object.keys(publicAns()).length, land: S.me.city != null && CITIES[S.me.city] ? CITIES[S.me.city].cc : '', lamp: l && !(l.f & 4) ? l.f & 1 ? 'hotel' : l.c : '', near: ['hotel', ...around(S.me.city)] }; };
// My city and up to five others close enough for an evening.
const around = c => c == null ? [] : [c, ...CITIES.filter(x => x.id !== c && km(c, x.id) < 90).sort((a, b) => km(c, a.id) - km(c, b.id)).slice(0, 5).map(x => x.id)];
let shelfT = null, shelfAt = 0, working = 0; const shelveSoon = () => { if (!shelfT) shelfT = setTimeout(shelve, Math.max(1500, 75000 - (Date.now() - shelfAt))); }; 
export async function shelve() {
  clearTimeout(shelfT); shelfT = null; if (!board || !S.set.net || !S.me.name || !S.flags.on || S.moved) return; shelfAt = Date.now(); const l = myLight(), B = board, turn = ++working; for (const d of S.doors) B.stand(Shelf.record.door(sk, d.k, l)); shelves(); const open = S.set.found && !sealed(); if (!open) { if (S.flags.shelf) { B.take(Shelf.spot.open(sk, S.flags.shelf)); S.flags.shelf = 0; persist('flags'); } return; }
  const names = Shelf.mine(where_()), was = B.stands.get('open'), key = Shelf.record.open(sk, l, new Uint8Array(8), 0, names, 0).key; if (was && was.key === key) return; const d = Shelf.dayNo(), g = Shelf.work(l, d); let r = g.next(); while (!r.done) { const t = Date.now(); while (!r.done && Date.now() - t < (typeof document !== 'undefined' && document.hidden ? 150 : 7)) r = g.next(); await new Promise(f => setTimeout(f, 8)); if (turn !== working || board !== B || asleep) return; }
  const before = S.flags.shelf || []; B.stand(Shelf.record.open(sk, l, r.value, d, names, Date.now() - S.flags.on < 9e5 ? 0 : 45000, before.filter(n => !names.includes(n)))); if (before.join() !== names.join()) { S.flags.shelf = names; persist('flags'); }
}
function shelves() {
  if (!board || S.moved) return; const from = { id: '', stranger: 1 }, known = { id: '' }, l = sealed() ? [] : [...Shelf.reads(where_()).map(([n, limit]) => ({ x: Shelf.at(n), name: Shelf.NAME, limit, f: o => { if (Shelf.worked(o)) G.queue(from, [o.l]); } })), { x: topic('room:all'), name: 'room:all', limit: 20, f: o => { if (o && o.l instanceof Uint8Array) G.queue(from, [o.l]); } }]; for (const d of S.doors) l.push({ x: topic('inside:' + d.k), name: 'inside:' + d.k, limit: 200, f: o => G.queue(known, [o.l]) }); board.read(l);
  board.hear(new Map([...circles().map(d => ['wall:' + d.k, { f: p => G.addPost(p) }]), ...(hooks.walls ? hooks.walls() : [])].map(([name, o]) => [topic(name), { name, ...o }])));
}
// Lanterns (lantern.js) and wishes (roof.js) hook in here, so that this file doesn't have to know them.
export const hooks = {}, reread = () => shelves();
export const lampsLive = () => S.lamps.filter(l => l.k && !l.off && (l.host === myId() || l.st === 'in') && Date.now() < l.w + 3 * 864e5), circles = () => [...S.doors, ...lampsLive()];
const lampLight = () => { const a = S.lamps.filter(l => l.host === myId() && Date.now() < l.w + 6 * 36e5).reverse(), l = a.find(l => !l.off) || a[0]; return l ? { i: l.i, w: mins(l.w), c: l.h ? null : l.c, s: l.s, lo: l.lo, hi: l.hi, g: l.ids.length + 1, f: (l.h ? 1 : 0) | (l.lit ? 2 : 0) | (l.off ? 4 : 0) | (l.h === 2 ? 8 : 0), t: l.n } : null; };
export function relamp() { G.setDoors(keys()); persist('lamps'); publish(true); shelve(); shelves(); if (hub) hub.setRooms(rooms()); bump(); }
// Something that waits on the boards for a few days, for everybody who knows the name it is sealed with.
export const pin = (id, name, o, days = 7) => { if (board) board.post(id, topic(name), topicSeal(name, o), Math.floor(Date.now() / 1000) + days * 86400, [], true); };
// What is written on a wall also waits on the boards for a week, sealed with the door's key.
function hang(r) { const d = circles().find(d => idOf(d) === r.d), name = d && 'wall:' + d.k; if (d && board) board.post('w' + r.i, topic(name), topicSeal(name, G.wireP(r)), Math.floor(toMs(r.at) / 1000) + 7 * 86400, [], true); }
export const setFound = v => { S.set.found = v; persist('set'); shelve(); stow(); bump(); };
const FEEDBACK_PK = unhex('1b83870af4f166f8ecc7ad57ad41e1a63a89d16089990e19c31748368b9b4e26');
export function sendFeedback(msg, by = '') {
  const t = text(msg, 1200).trim(); if (!t || !board || !S.set.net) return false;
  const b = (typeof document !== 'undefined' && (document.querySelector('meta[name="nekuno-build"]') || {}).content) || '';
  const box = sealBox(newSecret(), FEEDBACK_PK, { t, by: text(by, 80).trim(), v: RELEASE, b, at: Date.now() });
  board.post('fb-' + hex(rand(6)), topic('nekuno-feedback-v1'), box, Math.floor(Date.now() / 1000) + 14 * 86400);
  return true;
}
export const myQr = () => 'nekuno:' + b64u(cat(Uint8Array.of(1), lite((myLight(), myLight({ say: null })))));
export function setMe(p) { Object.assign(S.me, p); persist('me'); publish(); bump(); }

export function answer(q, a, w = 1, acc = null) {
  const had = S.me.ans[q]; S.me.ans[q] = { a, acc: acc == null ? E.defaultAccept(m, q, a) : acc | 0, w, t: had && (had.a === a || Date.now() - had.t < 6e5) ? had.t : Date.now() }; if (!had) dew(1); if (!had && E.Q[q].priv) S.me.hidden[q] = 1; delete S.skip[q]; lastCats = [E.Q[q].cat, ...lastCats].slice(0, 3); rebuild(); persist('me', 'skip'); publish(); bump();
}
export function unanswer(q) {
  if (!(q in S.me.ans)) return; delete S.me.ans[q]; delete S.me.hidden[q]; rebuild(); persist('me'); publish(); bump();
}
export function answerExtra(h, a, w = 1, acc = null) { S.me.extra[h] = { a, acc: acc == null ? 1 << a : acc, w }; X.extra = S.me.extra; dirtyMatch++; G.endorse(h); const q = G.questions.get(h); if (q) db.put('questions', h, { ...q, ok: true }).catch(() => { }); persist('me'); publish(); bump(); }
export function skip(q) { S.skip[q] = Date.now(); persist('skip'); bump(); }
// Once you have seen what others say, your own answer rests for a while. Nobody should flip an answer to please a number.
// The first ten minutes don't count: thumbs slip.
export const locked = q => { const h = S.me.ans[q], d = h && h.t ? Date.now() - h.t : 9e9; return d < 6e5 ? 0 : Math.max(0, 20 * 36e5 - d); };
export const answered = () => Object.keys(S.me.ans).length; /* a creature is as big as the answers one can see; six are behind everybody who is in here, also behind those who keep some to themselves */ export const howBig = (id, n = 6) => { const p = S.people.get(id); return Math.max(6, p ? Object.keys(p.u.ans).length : n || 0); };
// Potoo writes down its guess BEFORE you answer; it never sees the answer to the question it is guessing.
export function guess(q) { let ans = S.me.ans, post = X.post; if (q in ans) { ans = { ...ans }; delete ans[q]; post = E.infer(m, ans, { kept: S.me.kept, passed: S.passed }); } const p = Array.from(E.predict(m, post, q)); const a = p.indexOf(Math.max(...p)); return { a, sure: p[a], p }; }
export function judge(q, g, a) { const P = S.potoo, hit = g.a === a; P.total++; if (hit) { P.right++; P.streak = Math.max(1, P.streak + 1); } else P.streak = Math.min(-1, P.streak - 1); P.log = [...P.log, hit ? 1 : 0].slice(-60); persist('potoo'); return hit; }
export const potooKnows = () => S.potoo.log.length >= 5;
export const readable = () => { const l = S.potoo.log; return l.length ? Math.round(100 * l.reduce((a, b) => a + b, 0) / l.length) : 0; };
let demand = null; const reserved = () => { const o = {}; for (let i = 0; i < 10; i++) for (const q of nightly(nightNo() + i)) o[q] = 1; return o; };
function overlapDemand() {
  const r = real(); if (!r.length || answered() >= 45) return demand;
  const top = promising(r, S.me.seek[0] || 'friend', 15); if (!top.length) return demand;
  const base = demand ? Float64Array.from(demand) : Float64Array.from(E.Q, (_, q) => Math.sqrt(m.I[q]));
  const hits = new Float64Array(E.NQ);
  for (const p of top) for (const q in p.u.ans) if (+q < E.NQ && !E.Q[q].priv) hits[+q]++;
  for (let q = 0; q < E.NQ; q++) if (hits[q]) base[q] *= 1 + 1.8 * (hits[q] / top.length);
  return base;
}
export function next(count = 1, { free = false } = {}) {
  const out = [], sk = free ? {} : { ...reserved() }; for (const q in S.skip) sk[q] = 1;
  // Universal Next Six (Q7 to Q12): guarantees shared overlap across newcomers and existing profiles.
  for (const q of NEXT_SIX) if (out.length < count && !(q in S.me.ans) && !(q in S.skip)) out.push(q);
  if (out.length >= count) return out;
  for (const q of out) sk[q] = 1;
  const d = overlapDemand();
  let l = E.nextQuestions(m, S.me.ans, X, { count: count - out.length, skip: sk, lastCats, demand: d });
  if (out.length + l.length < count) l = E.nextQuestions(m, S.me.ans, X, { count: count - out.length, skip: Object.fromEntries(out.map(q => [q, 1])), lastCats, demand: d });
  return [...out, ...l];
}
export function topFocus(n = 10) {
  const r = real(), seek = S.me.seek[0] || 'friend'; if (!r.length) return [];
  return promising(r, seek, n).map(p => { const f = fit(p, aim(p)), c = both(p)[1], rg = E.ringOf(f, c); return { id: p.id, name: p.u.name, cur: rg.cur, cap: rg.cap, n: c, f, p }; });
}
export const share = (q, a) => m.P[q * E.M + a];

/* ---------- tonight's five: the same for everyone on Earth, chosen by the date alone ---------- */
export const nightNo = (d = new Date()) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 26)) / 86400000);
const OPEN = E.Q.filter(q => !q.priv).map(q => q.id), perms = {};
export function nightly(n) { const per = Math.floor(OPEN.length / 5), c = Math.floor(n / per); if (!perms[c]) { const r = E.rng(7919 * (c + 3)), a = OPEN.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } perms[c] = a; } const i = (n - c * per) * 5; return perms[c].slice(i, i + 5); }

/* ---------- everyone else ---------- */
const FEW = 5; // this many real people, and the invented ones have done their work
const alone = () => { let n = 0; for (const p of S.people.values()) if (!p.fake && ++n >= FEW) return false; return true; }, dismiss = () => { for (const [id, p] of S.people) if (p.fake) S.people.delete(id); };
function put(rec) { S.lit++; const old = S.people.get(rec.u.id); S.people.set(rec.u.id, { id: rec.u.id, u: rec.u, rec, y: null, c: {}, fake: !!rec.fake, chat: old && old.chat }); if (!rec.fake && !old && !S.set.troupe && !alone()) dismiss(); if (S.ready) rankSoon(S.people.size < 60 ? 60 : 1500); bump(); }
const card = p => p.y || (p.y = Object.assign(E.person(m, p.u.ans, picks(p.u)), { extra: p.u.extra }));
export function fit(p, seek = 'love') { const c = p.c[seek]; if (c && c.v === dirtyMatch) return c.r; const r = E.match(m, X, card(p), seek, taste()); p.c[seek] = { v: dirtyMatch, r }; return r; }
// The few who probably fit best, without scoring thousands on the spot: what is already worked out counts, the rest is judged by a rough likeness first.
export function promising(list, seek, n = 3) { const known = [], rough = []; for (const p of list) { const c = p.c[seek]; if (c && c.v === dirtyMatch) known.push([c.r.score, p]); else rough.push([G && p.rec && p.rec.vec ? G.near(p.rec, G.vec) : 0, p]); } rough.sort((a, b) => b[0] - a[0]); if (S.best && list.includes(S.best.p)) rough.unshift([0, S.best.p]); for (const [, p] of rough.slice(0, 30)) known.push([fit(p, seek).score, p]); return [...new Set(known.sort((a, b) => b[0] - a[0]).map(x => x[1]))].slice(0, n); }
// Two people who have few answers in common yet: what they said the same is clearer than any score. [the same, both answered]
export const EARLY = 12; export function both(p) { let s = 0, n = 0; for (const q in p.u.ans) { const a = S.me.ans[q]; if (!a || E.Q[q] && E.Q[q].priv) continue; n++; if (a.a === p.u.ans[q].a) s++; } return [s, n]; }
export const early = p => { const [s, n] = both(p); return n < EARLY ? [s, n] : null; };
export const fitWith = (a, b, seek) => E.match(m, card(a), card(b), seek);
export const cardOf = card;
let lesson = null; const taste = () => { if (!S.me.taste && !lesson) return null; const t = new Float32Array(K); for (let k = 0; k < K; k++) t[k] = (S.me.taste ? S.me.taste[k] : 0) + (lesson ? .5 * lesson[k] : 0); if (!taste.c || taste.c.some((x, i) => x !== t[i])) taste.c = t; return taste.c; };
let teaching = 0;
export async function relearn() { // each phone retrains the shared model on whoever it has met, a few milliseconds at a time
  const turn = ++teaching, real = [...S.people.values()].filter(p => !p.fake), ans = real.map(p => p.u.ans).filter(a => Object.keys(a).length > 3); if (Object.keys(S.me.ans).length > 3) ans.push(S.me.ans); const g = E.learnSteps(ans, { picks: [...real.map(p => p.u.kept || {}), S.me.kept].filter(k => Object.keys(k).length) }); let r, t = Date.now(); for (;;) { r = g.next(); if (r.done) break; if (Date.now() - t > 9) { await new Promise(f => setTimeout(f, 6)); if (turn !== teaching) return; t = Date.now(); } } m = r.value; demand = ans.length > 3 ? E.demandOf(m, ans) : null; for (const p of S.people.values()) { p.y = null; p.c = {}; }
  const L = real.map(p => p.u.lesson).filter(Boolean); if (L.length >= 5) { lesson = new Float32Array(K); for (let k = 0; k < K; k++) { const v = L.map(x => x[k]).sort((a, b) => a - b), c = Math.max(1, v.length >> 2), mid = v.slice(c, v.length - c); lesson[k] = mid.reduce((a, b) => a + b, 0) / (mid.length || 1); } } rebuild(); learnedAt = S.people.size; bump();
}
// Who fits best, worked out quietly in the background.
let ranking = null; export function rankSoon(ms = 1200) { clearTimeout(ranking); ranking = setTimeout(() => { const seek = S.me.seek[0] || 'love', real_ = real(), L = real_.length ? real_ : [...S.people.values()]; let i = 0, best = null, last = Date.now(); const bite = () => { const t = Date.now(); while (i < L.length && Date.now() - t < 8) { const p = L[i++]; if (S.people.get(p.id) !== p) continue; try { const f = fit(p, seek); if (!best || f.score > best.f.score) best = { p, f }; } catch (e) { console.error('rank', e); } } if (i < L.length) { if (best && Date.now() - last > 700) { last = Date.now(); S.best = best; bump(); } ranking = setTimeout(bite, 4); } else { S.best = best; bump(); } }; bite(); }, ms); }
let learnedAt = 0; setInterval(() => { if (S.ready && Math.abs(S.people.size - learnedAt) > Math.max(5, learnedAt * .15)) relearn(); }, 60000);
let oddsCache = {}; export const odds = (seek = S.me.seek[0] || 'love') => oddsCache[seek] || (oddsCache[seek] = E.odds(m, X, seek));
export function block(id) { dropFace(id); G.blocked.add(id); S.flags.blocked = [...G.blocked]; S.people.delete(id); G.lights.delete(id); db.del('lights', id).catch(() => { }); hush((S.chats[id] || { msgs: [] }).msgs); delete S.chats[id]; if (G.locks) G.locks.forget(id); const p = G.peers.get(id); if (p) p.drop(); persist('flags', 'chats'); bump(); }
export function unblock(id) { G.blocked.delete(id); S.flags.blocked = [...G.blocked]; persist('flags'); bump(); }

/* ---------- meeting: QR codes, files, gifts ---------- */
export function readCode(s) { // -> { kind: 'light'|'seed'|'gift'|'door', ... } or null. Works for codes and for links that carry one after the #
  try { const t = String(s).trim().match(/(?:nekuno:|cocuyo:|#)([A-Za-z0-9_-]{16,})/); if (!t) return null; const b = unb64u(t[1]); if (b[0] === 1) return { kind: 'light', u: unpack(b.subarray(1)), bytes: b.slice(1) }; if (b[0] === 5) return b.length === 13 ? { kind: 'me', ent: b.slice(1) } : null; if (b[0] === 6) return readDuet(b.subarray(1)); if (b[0] === 7) return readOmen(b); const o = dec(b.subarray(1)); if (b[0] === 2) { const r = cleanSeed(o || {}); return r.a.length ? r : null; } if (b[0] === 3) { const r = cleanGift(o || {}); return r && (r.u || r.o || r.s) ? r : null; } if (b[0] === 4) { const d = cleanDoor(o); return d && { kind: 'door', ...d }; } } catch { } return null;
}
const token = x => typeof x === 'string' && /^[0-9a-f]{6,16}$/.test(x);
const nat = (x, max) => Number.isInteger(x) && x >= 0 && x < max, cleanSeed = o => ({ kind: 'seed', n: text(o.n, 24), a: (Array.isArray(o.a) ? o.a : []).filter(x => Array.isArray(x) && nat(x[0], E.NQ) && nat(x[1], 4) && nat(x[2], 16) && nat(x[3], 5)).slice(0, 40) });
const cleanDoor = o => o && o.k instanceof Uint8Array && o.k.length === 16 ? { k: hex(o.k), n: text(o.n, 40) || 'A door', by: text(o.by, 24) } : null;
// Links can come from anywhere, so a gift is rebuilt piece by piece from what we know, and the rest is dropped.
function cleanGift(o) {
  const u = o.l instanceof Uint8Array ? unpack(o.l) : null; if (u && !grown(u)) return null; const q = Array.isArray(o.q) ? o.q.slice(0, 5) : [], g = Array.isArray(o.g) ? o.g.slice(0, 5) : [], fair = q.length === g.length && q.every(x => nat(x, E.NQ)) && g.every(x => nat(x, 4)), tok = token;
  return { kind: 'gift', u, l: u ? o.l : null, n: text(o.n, 400), q: fair ? q : [], g: fair ? g : [], s: o.s && cleanSeed(o.s).a.length ? cleanSeed(o.s) : null, d: o.d && tok(o.d.i) && typeof o.d.k === 'string' && o.d.k.length < 12 ? { k: o.d.k, i: o.d.i } : null, e: o.e && tok(o.e.i) && text(o.e.x, 700).trim() ? { i: o.e.i, x: text(o.e.x, 700) } : null, o: cleanDoor(o.o), b: Array.isArray(o.b) ? o.b.filter(x => nat(x, E.NF)).slice(0, 12) : null };
}
export function meet(bytes, inPerson = true) { const u = unpack(bytes); if (u.id === myId()) return null; if (inPerson) G.pinned.add(u.id); G.addLight(bytes, null, { met: inPerson }); if (inPerson) { if (!(S.flags.met || {})[u.id]) dew(8); S.flags.met = { ...(S.flags.met || {}), [u.id]: mins() }; persist('flags'); earn(10); } if (hub) hub.knock(u.id); bump(); return S.people.get(u.id) || null; }
export const seedCode = o => 'nekuno:' + b64u(cat(Uint8Array.of(2), enc(o))), giftCode = o => 'nekuno:' + b64u(cat(Uint8Array.of(3), enc(o)));
export const giftBytes = o => cat(Uint8Array.of(3), enc(o)); export const readGift = b => readCode('nekuno:' + b64u(b));
// What can travel inside a copy of the app, a page or a link: { l: my light, n: note, q+g: a dare, d: secret cards, e: what I see in you, o: a door, b: a bouquet, s: someone's campfire answers }
export function makeGift({ note = '', dare = true, short = false, ...more } = {}) {
  const pubA = publicAns(), ids = Object.keys(pubA).map(Number).sort((a, b) => entropy(b) - entropy(a)).slice(0, 14), r = E.rng(Date.now()), q = []; while (dare && q.length < 5 && ids.length) q.push(ids.splice(r() * ids.length | 0, 1)[0]); const l = myLight({ sealed: false }); return { l: short ? lite(l) : l, n: note, q, g: q.map(x => pubA[x].a), at: mins(), ...more };
}
// A link is the web address of Nekuno with everything after the #. Browsers never send that part to the server.
// On a website, and not a file on disk, an app, or a copy that a phone nearby hands out.
export const online = !native && !hosted && typeof location !== 'undefined' && /^https?:$/.test(location.protocol);
// The website has a page per language (/, /es/, /zh/). A link starts at the sender's, because that is where the preview in the chat comes from. Who opens it reads it in their own.
const page = () => { const home = document.documentElement.dataset.home; return home === undefined ? location.origin + location.pathname.replace(/index\.html$/, '') : new URL(home + (LANG === 'en' ? '' : LANG + '/'), location.origin + location.pathname).href; };
export const webBase = () => !native && !hosted && typeof location !== 'undefined' && /^https?:$/.test(location.protocol) ? page() : S.set.web || (WEB ? WEB + (LANG === 'en' ? '' : LANG + '/') : '');
// A link that carries nothing but somebody's light, and the lantern in it.
export const omenLink = (n, i, s) => linkTo('nekuno:' + b64u(packOmen(n, i, s)));
export const lightLink = b => linkTo('nekuno:' + b64u(cat(Uint8Array.of(1), lite(b))));
export const linkTo = code => webBase() ? webBase() + '#' + code.replace(/^(?:nekuno|cocuyo):/, '') : '';
/* ---------- short links (brief.js) ---------- */
// What a long link stands for: a name that stays the same, and everything that fits in when length doesn't matter any more.
function behind(link) {
  const b = unb64u(link.slice(link.indexOf('#') + 1)); if (b[0] === 5) return null; /* the key to a whole light never leaves this way */ if (b[0] === 4) { const o = dec(b.subarray(1)); return { n: 'd' + hex(o.k), b }; }
  if (b[0] === 1) { const u = unpack(b.subarray(1)), own_ = u.id === myId(), p = S.people.get(u.id), full = own_ ? myLight() : p && p.rec && p.rec.bytes; return { n: u.lamp ? 'l' + u.lamp.i : own_ ? 'me' : 'x' + hex(H('brief-of', b)).slice(0, 20), b: full ? cat(Uint8Array.of(1), full) : b }; }
  return { n: 'x' + hex(H('brief-of', b)).slice(0, 20), b };
}
const LONG = /https?:\/\/[^\s#]+#[A-Za-z0-9_-]{24,}/g, print = b => hex(H('brief-of', b)).slice(0, 16), busy = new Map(), withLetters = (link, c) => link.slice(0, link.indexOf('#') + 1) + c, OURS = RELAYS[0];
// Hangs it up and waits until it can be found: on our own board, or on two others. Resolves to the letters, or to nothing.
function hangUp(n, b) {
  const h = print(b), k = n + h; if (busy.has(k)) return busy.get(k); const p = (async () => {
    const { c, ev } = await Brief.seal(sk, n, b, board.later('s' + n)), B = board, near = !B.list.includes(OURS); let yes = 0; return new Promise(f => { const t = setTimeout(() => f(''), 12000); B.leaf(n, ev, u => { if (!near && u !== OURS && ++yes < 2) return; clearTimeout(t); S.short[n] = { c, h, at: Date.now() }; const x = Object.keys(S.short).filter(i => i[0] === 'x'); for (const i of x.slice(0, -40)) delete S.short[i]; persist('short'); bump(); f(c); }); });
  })().catch(e => { console.error('brief', e); return ''; }).finally(() => busy.delete(k)); busy.set(k, p); return p;
}
// The short form if it is already hanging there, or nothing. Never waits.
export function briefNow(link) { if (!link || link.length < 40 || S.moved) return ''; try { const o = behind(link), r = o && S.short[o.n]; return r && Date.now() - r.at < 300 * 864e5 ? withLetters(link, r.c) : ''; } catch { return ''; } }
// The short form, or the long one when no board can be reached in time.
export async function brief(link, ms = 3500) {
  if (!link || link.length < 40 || S.moved) return link; try { const o = behind(link), r = o && S.short[o.n], can = board && S.set.net; if (!o) return link; if (r && can && (r.h !== print(o.b) || Date.now() - r.at > 14 * 864e5)) hangUp(o.n, o.b); if (r) return withLetters(link, r.c); if (!can) return link; const c = await Promise.race([hangUp(o.n, o.b), new Promise(f => setTimeout(f, ms, ''))]); return c ? withLetters(link, c) : link; } catch (e) { console.error('brief', e); return link; }
}
export const briefText = async t => { for (const l of new Set(String(t).match(LONG) || [])) t = t.split(l).join(await brief(l)); return t; };
// My profile and my doors change. Their links stay the same, so what hangs there is brought up to date.
let renewT = null; function renew() { if (renewT || !Object.keys(S.short).length) return; renewT = setTimeout(() => { renewT = null; if (asleep || !board || !S.set.net || !S.me.name) return; const put_ = (n, b) => { const r = S.short[n]; if (r && (r.h !== print(b) || Date.now() - r.at > 14 * 864e5)) hangUp(n, b); }, l = myLight(); if (S.short.me && !unpack(l).lamp) put_('me', cat(Uint8Array.of(1), l)); for (const d of S.doors) if (S.short['d' + d.k]) put_('d' + d.k, unb64u(doorCode(d).slice(7))); }, 20000); }
export const lettersIn = Brief.lettersIn;
// What ten letters stand for, as a code this app can read. Nothing when the note is gone or nobody can be reached.
export async function openBrief(c) { const o = (typeof window !== 'undefined' && window.__opts) || {}; if (o.net === false && !o.relays) return ''; const mineToo = S.set.relays && S.set.relays.length ? S.set.relays : [], b = await Brief.fetchBrief(c, o.relays || [OURS, ...mineToo, ...RELAYS]); return b ? 'nekuno:' + b64u(b) : ''; }
const entropy = q => { let h = 0; for (let j = 0; j < 4; j++) { const p = m.P[q * 4 + j]; h -= p * Math.log(p + 1e-6); } return h; };

/* ---------- duets: two people, the same six questions, one short link ---------- */
// The first six are the same for everybody, so any two people who ever meet already have something to compare.
export const SIX = [6, 48, 0, 74, 62, 22], NEXT_SIX = [36, 90, 106, 200, 231, 238];
export const myDials = () => Array.from(E.infer(m, publicAns(), picks(S.me)).mu);
export const duetReady = () => Object.keys(publicAns()).length >= 6;
// Questions worth daring somebody with: the ones where I said something few people say, from different corners of life.
export function duetPick(again) {
  const A = publicAns(), ids = Object.keys(A).map(Number).filter(q => !E.Q[q].priv), six = SIX.filter(q => A[q]); if (!again && six.length === 6 && ids.length < 14) return six; const cats = {}, o = []; for (const [, q] of ids.map(q => [-Math.log(m.P[q * 4 + A[q].a]) * (.5 + Math.random()), q]).sort((a, b) => b[0] - a[0])) if ((cats[E.Q[q].cat] = (cats[E.Q[q].cat] || 0) + 1) < 3) { o.push(q); if (o.length === 6) break; } for (const q of ids) if (o.length < 6 && !o.includes(q)) o.push(q); return o;
}
export const duetCode = (qs, re) => { const A = publicAns(); return 'nekuno:' + b64u(cat(Uint8Array.of(6), packDuet({ n: S.me.name || 'Someone', pk, v: myDials(), of: Object.keys(A).length, q: qs.filter(q => A[q]).map(q => [q, A[q].a, A[q].acc, A[q].w]), re }))); };
const forMe = re => !!re && re.to.every((x, i) => x === pk[i]);
// How two people fit who know only this much of each other, as a place among a hundred pairs of strangers who know just as much.
const like = (v, of, q) => { const S_ = new Float64Array(K * K), z = 1 / (1 + of * .1); for (let k = 0; k < K; k++) S_[k * K + k] = z; const ans = Object.fromEntries(q.map(([i, a, acc, w]) => [i, { a, acc, w }])), X = E.profile(m, ans, { mu: v, S: S_, n: of }); X.db = {}; X.fl = null; X.ans = ans; return X; };
export function duetScore(d) {
  const A = publicAns(), of = Object.keys(A).length, q = d.q.filter(([i]) => A[i]), me = like(myDials(), of, q.map(([i]) => [i, A[i].a, A[i].acc, Math.min(3, A[i].w)])), you = like(d.v, d.of, q), z = E.match(m, me, you, 'friend').z, r = E.rng(4711), qs = q.map(x => x[0]), g = E.throng(m, qs, 90, r); let c = g.next(); while (!c.done) c = g.next(); c = c.value; let below = 0;
  for (let i = 0; i < 90; i++) { const v = Array.from({ length: K }, () => E.gauss(r) * Math.sqrt(1 - 1 / (1 + d.of * .1))), s = like(v, d.of, qs.map((id, j) => { const a = c.said[i * c.of + j]; return [id, a, E.defaultAccept(m, id, a), 1]; })); below += (E.match(m, me, s, 'friend').z < z ? .5 : 0) + (E.match(m, you, s, 'friend').z < z ? .5 : 0); }
  const near = q.length ? q.reduce((a, [i, b, acc]) => a + (A[i].a === b ? 1 : (A[i].acc >> b & 1) && (acc >> A[i].a & 1) ? .5 : 0), 0) / q.length : .4; return Math.max(2, Math.min(98, Math.round(100 * (.62 * below / 90 + .38 * Math.min(1, near * 1.35)))));
}
const spot = p => hex(p).slice(0, 24); export const duetOf = d => S.duets[spot(d.pk)];
// Opening a link: a reply to me counts towards who knows whom; everything else is a new dare.
export function duetOpen(d) {
  const k = spot(d.pk); if (k === spot(pk)) return null; const old = S.duets[k] || {}, mine = forMe(d.re), same = old.q && old.q.length === d.q.length && old.q.every((x, i) => x[0] === d.q[i][0]), r = S.duets[k] = { n: d.n, pk: hex(d.pk), v: d.v, of: d.of, q: d.q, at: Date.now(), s: mine ? d.re.s : same ? old.s : undefined, they: mine ? d.re.hit : old.they, theyOf: mine ? d.q.length : old.theyOf, me: same ? old.me : undefined, meOf: same ? old.meOf : undefined, back: mine ? 1 : 0 };
  const all = Object.entries(S.duets).sort((a, b) => b[1].at - a[1].at); if (all.length > 60) S.duets = Object.fromEntries(all.slice(0, 60)); persist('duets'); bump(); return r;
}
export function duetDone(d, hit) { const r = S.duets[spot(d.pk)]; if (!r) return null; if (r.me === undefined) dew(3); r.me = hit; r.meOf = d.q.length; if (r.s === undefined) r.s = duetScore(d); persist('duets'); bump(); return r; }
// A rough card for somebody I only know through a duet, and two invented people: the one who'd fit me best, and what they look like.
export const sketch = r => r.card || Object.defineProperty(r, 'card', { value: like(r.v, r.of, r.q), enumerable: false }).card; let dreamt = null;
export function dream() { if (dreamt && dreamt.at === answered()) return dreamt; const r = E.rng(99), seek = S.me.seek[0] || 'love', L = []; for (let i = 0; i < 140; i++) { const v = Array.from({ length: K }, () => E.gauss(r) * .85); L.push([E.match(m, X, like(v, 90, []), seek).z, v]); } L.sort((a, b) => b[0] - a[0]); const v = Array.from({ length: K }, (_, k) => 1.5 * (L[0][1][k] * 2 + L[1][1][k] + L[2][1][k]) / 4); return dreamt = { at: answered(), best: v }; }
export const duetKey = d => hex(d.pk).slice(0, 12) + (d.re ? d.re.hit + '.' + d.re.s : '') + d.q.join();
export const duetReply = (d, r) => duetCode(d.q.map(x => x[0]), { to: d.pk, hit: r.me, s: r.s }); export const duets = () => Object.values(S.duets).filter(r => r.s !== undefined).sort((a, b) => b.s - a.s), forget = r => { delete S.duets[r.pk.slice(0, 24)]; persist('duets'); bump(); }; export { bitsOn };

/* ---------- letters and conversations ---------- */
// Adults only: phones refuse to store or pass on a light without an adult birth year.
// Phones that only ever existed to test this app. They were left on the public boards during earlier tests, and nobody lives in them.
const TESTS = new Set('0165286a0040 403b518a0ca6 25002763d799 e3099416cd38 c1ddf1ee19bb 30e0d73f40ee f37aff732ec9 0e5fce3e3ad3 5c5f67b16a8b a4383092bdda f9cbf3161946 ac71789a8a56 41dee66b3fb5 a53cf1b8b28d a9b0c1a2ab63 437b81ea2bed 7fed72684508 7ade5fcf44a5 e9cf9492e41a 7457918d474c 9a04e7cb8f29 a087c498fc1b 05a8814c1682 4a30c9329fcd 4f09480b9bfb e39447259530 438d99c95076 841556e71663 8987d869288c c8f63eea35c8 6851841f9961 8996f3d1b12e e7359853ddf5 7614ed1ae6d8 a9f306c18cd3 eaf69f4ca78e 464ff169db82 988deeadf109 32c9ce83d74b 1b166d15387b b6d717184923 aaf9d37852aa c6f7993d1ce2'.split(' '));
const grown = u => u.born > 1900 && new Date().getFullYear() - u.born >= 18;
// With no server in between, every phone has to be its own doorman. Anything that is not exactly a message we know is dropped.
const five = (l, max) => Array.isArray(l) && l.length === 5 && l.every(x => Number.isInteger(x) && x >= 0 && x < max), text = (x, n) => typeof x === 'string' ? plain(x.slice(0, 8000).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')).slice(0, n) : '', int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
export function clean(o, c) {
  if (!o || typeof o !== 'object' || typeof o.i !== 'string' || o.i.length > 24) return null; const m = { i: o.i, t: o.t, at: Number.isFinite(o.at) ? Math.max(1.76e12, Math.min(o.at, Date.now())) : Date.now() }, first = !c.msgs.length && c.state !== 'open';
  if (first && !['flash', 'dare', 'bunch', 'thing', 'lj', 'la', 'li', 'lo'].includes(o.t) && !(o.t === 'see' && o.s === 2 && S.sent[o.g])) return null; const find = s => c.msgs.find(x => x.t === 'mind' && x.g === o.g && x.s === s), tok = token;
  if (o.t === 'flash' || o.t === 'msg') { m.x = text(o.x, o.t === 'msg' ? 4000 : 240); const ab = cleanAbout(o.ab), r = o.r; if (ab) m.ab = ab; if (r && typeof r === 'object' && tok(r.i)) m.r = { i: r.i, x: text(r.x, 160), me: r.me ? 0 : 1 }; return m.x.trim() || (ab && o.t === 'msg') ? m : null; }
  if (o.t === 're') { if (!tok(o.to) || !(o.e === '' || isEmoji(o.e))) return null; m.to = o.to; m.e = o.e; return m; }
  if (o.t === 'voice') { m.v = A.cleanVoice(o.v); return m.v ? m : null; }
  if (o.t === 'letter') { m.x = text(o.x, 4000); m.w = Number.isFinite(o.w) ? Math.max(1.76e12, Math.min(o.w, Date.now())) : Date.now(); return m.x.trim() ? m : null; }
  if (o.t === 'see') { if (!int(o.s, 0, 2) || !tok(o.g)) return null; m.g = o.g; m.s = o.s; m.x = text(o.x, 700); return m.x.trim() ? m : null; }
  if (o.t === 'deck') { if (!tok(o.g) || typeof o.d !== 'string' || o.d.length > 12) return null; m.g = o.g; m.d = o.d; return m; }
  if (o.t === 'bunch') { const f = Array.isArray(o.f) ? [...new Set(o.f.filter(x => nat(x, E.NF)))].slice(0, 12) : []; if (!f.length) return null; m.f = f; m.x = first ? '' : text(o.x, 240); return m; }
  if (o.t === 'thing') { if (!Array.isArray(o.th) || !isThing(o.th[0], o.th[1])) return null; m.th = [o.th[0], o.th[1]]; m.x = first ? '' : text(o.x, 240); return m; } if (o.t === 'room') return m;
  // Lanterns. lj: may I come? la: would you come? li: you're in, and this is where. lo: I can't after all.
  if (/^l[jioa]$/.test(o.t)) { if (typeof o.g !== 'string' || !/^[0-9a-f]{8}$/.test(o.g)) return null; m.g = o.g; if (o.t === 'lj') m.x = text(o.x, 140); if (o.t === 'la' || o.t === 'li') { if (!Number.isFinite(o.w) || Math.abs(o.w - Date.now()) > 90 * 864e5 || !int(o.s, 0, SEEK_KEYS.length - 1) || !int(o.lo, 2, 32) || !int(o.hi, o.lo, 32)) return null; Object.assign(m, { w: o.w, c: int(o.c, 0, CITIES.length - 1) ? o.c : null, s: o.s, lo: o.lo, hi: o.hi, h: o.h === 2 ? 2 : o.h ? 1 : 0, n: text(o.n, 120).trim(), d: text(o.d, 240), lit: o.lit ? 1 : 0, off: o.off ? 1 : 0 }); if (!m.n) return null; } if (o.t === 'li') { if (typeof o.k !== 'string' || !/^[0-9a-f]{32}$/.test(o.k)) return null; m.k = o.k; m.p = text(o.p, 160); m.ids = Array.isArray(o.ids) ? o.ids.filter(i => typeof i === 'string' && /^[0-9a-f]{64}$/.test(i)).slice(0, 32) : []; m.ls = Array.isArray(o.ls) ? o.ls.filter(b => b instanceof Uint8Array).slice(0, 12) : []; } return m; }
  if (o.t === 'dare') { if (!int(o.of, 1, 5) || !int(o.hit, 0, o.of)) return null; return { ...m, hit: o.hit, of: o.of, x: text(o.x, 240) }; }
  if (o.t === 'mind') { if (typeof o.g !== 'string' || o.g.length > 16 || !int(o.s, 1, 3) || find(o.s)) return null; m.g = o.g; m.s = o.s; if (o.s === 1) { if (!five(o.q, E.NQ) || !five(o.a, 4)) return null; m.q = o.q.slice(); m.a = o.a.slice(); return m; } const a = find(o.s - 1); if (!a || !a.me || !five(o.gs, 4)) return null; m.gs = o.gs.slice(); if (o.s === 2) { if (!five(o.a, 4)) return null; m.a = o.a.slice(); } return m; }
  return null;
}
// What a letter is about: a question with the answers of the one who gets it and the one who sends it (4: none), a line or a piece of a page, a flower. It is shown in the reader's own language.
const cleanAbout = a => { if (!Array.isArray(a)) return null; const by = a[a.length - 1] ? 1 : 0; if (a[0] === 'q') return nat(a[1], E.NQ) && nat(a[2], 5) && nat(a[3], 5) && a[2] + a[3] < 8 ? ['q', a[1], a[2], a[3], by] : null; if (a[0] === 'i') return A.isId(a[1]) ? ['i', a[1], by] : null; if (a[0] === 'f') return nat(a[1], E.NF) ? ['f', a[1], by] : null; if (a[0] === 'p') return nat(a[1], PROMPTS.length) && text(a[2], 200).trim() ? ['p', a[1], text(a[2], 200), by] : null; if (a[0] === 't') return text(a[2], 240).trim() ? ['t', text(a[1], 80), text(a[2], 240), by] : null; return null; };
export const isEmoji = e => typeof e === 'string' && e.length > 0 && e.length < 24 && /^(?:\p{Extended_Pictographic}|\p{Emoji_Component})+$/u.test(e) && /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(e);
// Phones with an older Nek.uno don't know reactions, voices or answers to one particular letter. They get the same thing in words.
export const modern = id => { const p = S.people.get(id); return !p || (p.u.ver || 0) > 6; };
export const aboutText = a => !a ? '' : a[0] === 'q' ? `"${E.Q[a[1]].text}" "${E.Q[a[1]].a[a[2] < 4 ? a[2] : a[3]]}"` : a[0] === 'i' ? 'A photo' : a[0] === 'f' ? `"${E.FL[a[1]].text}"` : `"${a[0] === 'p' ? PROMPTS[a[1]] + ': ' : a[1] ? a[1] + ': ' : ''}${a[2]}"`;
const plainly = w => { const top = w.r ? w.r.x : aboutText(w.ab); if (!top) return w; const { r, ab, ...rest } = w; return { ...rest, x: (A.cut(top, w.t === 'flash' ? 110 : 300).replace(/^/gm, '> ') + '\n' + (w.x || '')).slice(0, w.t === 'flash' ? 240 : 4000) }; };
export const chat = id => S.chats[id] || (S.chats[id] = { msgs: [], unread: 0, state: 'new', at: 0 });
export function send(id, body) { // body: {t, ...}
  const c = chat(id), msg = { i: hex(rand(6)), at: Date.now(), ...body }; G.pinned.add(id); const wire = { ...msg }; if (c.state === 'new' || !c.msgs.length) { wire.me = myLight(); if (body.t !== 'ghost') dew(2); } const ph = secretPics(), phs = ph.map(x => hex(x[0])).join(); if (ph.length && ['got', 'open'].includes(c.state) && c.shown !== phs) { wire.ph = ph; c.shown = phs; } const { id: env } = G.compose(id, modern(id) ? wire : plainly(wire)); if (body.t !== 'ghost') { c.msgs.push({ ...msg, me: 1, env, ok: G.peers.has(id) ? 2 : 0 }); c.at = msg.at; if (c.state === 'new') c.state = 'sent'; else if (c.state === 'got') c.state = 'open'; } nearer(id); if (hub && !G.peers.has(id)) hub.knock(id); persist('chats'); bump(); return msg;
}
// A board has said that it has this letter.
function hungUp(env, n) { for (const c of Object.values(S.chats)) for (let k = c.msgs.length - 1, z = 0; k >= 0 && z < 40; k--, z++) { const m = c.msgs[k]; if (!m.me || m.env !== env) continue; m.on = n; if (!m.ok) m.ok = 1; persist('chats'); bump(); return; } }
// "Arrived": between two people who talk, a phone says when a letter has reached it. Nobody is told whether it was read, and a stranger's hello is never confirmed.
const came = new Map(); function confirm(by, i) { const l = came.get(by); if (l) return l.push(i); came.set(by, [i]); setTimeout(() => { const o = { t: 'ak', i: (came.get(by) || []).slice(0, 60) }; came.delete(by); const c = S.chats[by]; if (asleep || !c || c.state !== 'open' || !S.people.has(by)) return; if (!G.direct(by, o)) G.compose(by, o); }, 3500); }
function reached(by, l) { const c = S.chats[by]; if (!c || !Array.isArray(l)) return; let any = false; for (const i of l.slice(0, 60)) { const m = c.msgs.find(x => x.me && x.i === i); if (m && (m.ok || 0) < 3) { m.ok = 3; any = true; } } if (any) { persist('chats'); bump(); } }
// A heart on somebody's letter. One per person and letter, and an empty one takes it back.
export function react(id, i, e) {
  const c = chat(id), m = c.msgs.find(x => x.i === i); if (!m) return; const was = (m.re || {}).me || '', now = was === e ? '' : e, at = Date.now(); m.re = { ...m.re, me: now, mt: at }; if (!modern(id)) { persist('chats'); bump(); if (now && ['got', 'open'].includes(c.state)) send(id, { t: 'msg', x: now, r: { i, x: peekOf(m), me: m.me ? 1 : 0 } }); return; }
  if (c.state === 'got') c.state = 'open'; G.compose(id, { i: hex(rand(6)), t: 're', at, to: i, e: now }); nearer(id); if (hub && !G.peers.has(id)) hub.knock(id); persist('chats'); bump();
}
function reacted(by, o) { const c = S.chats[by]; if (!c) return; const m = c.msgs.find(x => x.i === o.to); if (!m) { c.early = [...(c.early || []).filter(x => x.to !== o.to), { to: o.to, e: o.e, at: o.at }].slice(-20); return; } const r = m.re || {}; if (r.tt >= o.at) return; m.re = { ...r, them: o.e, tt: o.at }; if (c.state === 'sent') c.state = 'open'; c.at = Math.max(c.at, Date.now()); if (o.e) { c.hot = { i: m.i, e: o.e, at: o.at }; fire('react', by, m, o.e); } persist('chats'); bump(); }
export const peekOf = m => A.cut(m.x || aboutText(m.ab) || '', 140);
export function dropMsg(id, i) { const c = S.chats[id]; if (!c) return; hush(c.msgs.filter(m => m.i === i)); c.msgs = c.msgs.filter(m => m.i !== i); c.gone = [...(c.gone || []), i].slice(-60); persist('chats'); bump(); }
export function dropChat(id) { const c = S.chats[id]; if (!c) return; hush(c.msgs); c.gone = [...(c.gone || []), ...c.msgs.filter(m => !m.me).map(m => m.i)].slice(-60); c.msgs = []; delete c.hot; c.unread = 0; persist('chats'); note(true); bump(); }
// A letter that came for a key this phone no longer has, or never had: it was on its way while I moved. I ask for it again, with a new key.
const asked = new Map(); function lost(by, env) { if (asked.size > 60) asked.clear(); const l = (asked.get(by) || []).filter(t => Date.now() - t < 864e5); if (l.length > 30 || asked.size > 59) return; asked.set(by, [...l, Date.now()]); whisper(by, { t: 'lk', e: env }); }
const outbox = []; function again(by, env) { const c = S.chats[by], m = c && c.msgs.find(x => x.me && x.env === env), k = outbox.findIndex(x => x[0] === env && x[1] === by); if (m) { if ((m.tries || 0) > 4) return; m.tries = (m.tries || 0) + 1; const { me, env: _, ok, on, tries, re, got, ...wire } = m; m.env = G.compose(by, wire).id; persist('chats'); } else if (k >= 0) { const [, , o] = outbox.splice(k, 1)[0]; G.compose(by, o); } }
// A sealed note between two phones that isn't part of a conversation.
export function whisper(id, body) { const o = { i: hex(rand(6)), at: Date.now(), ...body, me: myLight() }, { id: env } = G.compose(id, o); if (body.t !== 'lk') { outbox.push([env, id, o]); if (outbox.length > 40) outbox.shift(); } if (hub && !G.peers.has(id)) hub.knock(id); }
function receive(by, o, env) {
  if (!o || typeof o !== 'object') return; if (o.t === 'v') { if (o.me instanceof Uint8Array) G.addLight(o.me); if (S.people.has(by)) fire('veil', by, o); return; }
  if (o.t === 'lk') { if (o.me instanceof Uint8Array) G.addLight(o.me); if (typeof o.e === 'string') again(by, o.e); return; } if (o.t === 'vk') return heard(by, o.i); if (o.t === 'ak') return reached(by, o.i); if (o.t === 're') { const msg = clean(o, { msgs: [], state: 'open' }); return msg && reacted(by, msg); }
  if (/^l[jioa]$/.test(o.t)) { const msg = clean(o, { msgs: [] }); if (!msg) return; if (o.me instanceof Uint8Array) G.addLight(o.me); if (hooks.lamp && S.people.has(by)) hooks.lamp(by, msg); return; } // about a lantern: not part of any conversation
  if (o.t === 'nod') { if (o.me instanceof Uint8Array) G.addLight(o.me); if (hooks.nod && S.people.has(by) && Number.isInteger(o.n)) hooks.nod(by, o); return; } // somebody read my line (line.js)
  const known = S.chats[by] || { msgs: [], state: 'new', unread: 0, at: 0 }, msg = clean(o, known); if (!msg) return; if (o.me instanceof Uint8Array) G.addLight(o.me); if (msg.t === 'see' && msg.s === 2 && S.sent[msg.g] && !known.msgs.some(x => x.t === 'see' && x.g === msg.g)) { const c = chat(by), l = S.sent[msg.g]; c.state = 'open'; c.msgs.push({ i: 'l' + msg.g, t: 'see', s: 1, g: msg.g, x: l.x, at: l.at, me: 1, ok: 1 }); } if (!S.people.has(by)) return; const c = chat(by); if (Array.isArray(o.ph)) for (const x of o.ph.slice(0, 3)) if (Array.isArray(x) && x[0] instanceof Uint8Array && x[0].length === 16 && x[1] instanceof Uint8Array && x[1].length === 32) (c.ph = c.ph || {})[hex(x[0])] = hex(x[1]); if (c.msgs.some(x => x.i === o.i) || (c.gone || []).includes(o.i)) return; const e = (c.early || []).find(x => x.to === msg.i); if (e) { msg.re = { them: e.e, tt: e.at }; c.early = c.early.filter(x => x !== e); }
  if (c.state === 'got' && c.msgs.filter(x => !x.me).length >= 1 && !c.msgs.some(x => x.me)) return; // one flash until you answer: nobody can flood a stranger
  c.msgs.push(msg); c.msgs.sort((a, b) => a.at - b.at); if (c.msgs.length > 2000) c.msgs = c.msgs.slice(-2000); c.at = Date.now(); c.unread++; if (c.state === 'new') c.state = 'got'; else if (c.state === 'sent') c.state = 'open'; if (c.state === 'open') confirm(by, msg.i); nearer(by); G.pinned.add(by); S.flags.mailSince = Math.floor(Date.now() / 1000) - 3 * 86400; persist('chats', 'flags'); if (msg.t === 'voice') setTimeout(() => hear(by, msg, () => bump()), 50); fire('message', by, msg); bump();
}
export function readChat(id) { const c = S.chats[id]; if (c && c.unread) { c.unread = 0; persist('chats'); bump(); } if (hub) hub.knock(id); }
export const unread = () => Object.values(S.chats).reduce((s, c) => s + (c.unread ? 1 : 0), 0);
// Private feedback after a real conversation. It never leaves the phone as a rating of a person:
// only a blurred lesson about which dials mattered travels on.
export function rate(id, stars) { const c = chat(id); c.felt = stars; const p = S.people.get(id); if (p) { const a = X.post.mu, b = card(p).post.mu, t = S.me.taste ? S.me.taste.slice() : new Array(K).fill(0); for (let k = 0; k < K; k++) t[k] = Math.max(-1, Math.min(1, t[k] + .18 * (stars - 3) / 2 * Math.max(-1.5, Math.min(1.5, a[k] * b[k] * 2)))); S.me.taste = t; } dirtyMatch++; persist('me', 'chats'); publish(); bump(); }

// Tells the Android side which mailbox labels to look for while the app is closed. Labels only, never content.
export function syncWatch() { if (!native || !G) return; call('watch', JSON.stringify({ on: !!S.set.notify && !!S.set.net, ear: S.set.ear === true, tags: G.tagsAhead(), relays: [...new Set([...(board ? board.r.filter(r => r.up).map(r => r.kind === 'mqtt' ? 'mqtt+' + r.url : r.url) : []), ...(S.set.relays || []), ...RELAYS])].slice(0, 6), since: Math.floor(Date.now() / 1000) })); }

/* ---------- making questions ---------- */
export function forge(t, a) { const q = packQuestion({ t, a }, sk, pk), r = G.addQuestion(q); if (r) { r.mine = true; G.endorse(r.h); } return r; }
export const forged = () => [...G.questions.values()].filter(q => !isWild(q) && !(S.flags.hiddenQ || {})[q.h]); export function hideQuestion(h) { S.flags.hiddenQ = { ...(S.flags.hiddenQ || {}), [h]: 1 }; G.questions.delete(h); db.del('questions', h).catch(() => { }); persist('flags'); bump(); }
export function tally(h) { const n = [0, 0, 0, 0]; for (const p of S.people.values()) { const e = p.u.extra && p.u.extra[h]; if (e) n[e.a]++; } if (S.me.extra[h]) n[S.me.extra[h].a]++; return n; }

/* ---------- nets: a saved search that watches for new arrivals ---------- */
export let netTest = null; export const setNetTest = f => { netTest = f; }; function checkNets(id) { if (!netTest) return; const p = S.people.get(id); if (!p || p.fake) return; for (const n of S.nets) if (netTest(p, n.f)) { n.hits = [...(n.hits || []), id].slice(-20); persist('nets'); fire('net', n, p); break; } }

/* ---------- practice souls: invented, labelled, never shared with anyone ---------- */
export function practice(make) { for (const [id, p] of S.people) if (p.fake) S.people.delete(id); if (S.set.practice && (S.set.troupe || alone())) for (const u of make(m)) S.people.set(u.id, { id: u.id, u, rec: { u, met: 0, first: 0 }, y: null, c: {}, fake: true }); rankSoon(30); bump(); }
export const real = () => [...S.people.values()].filter(p => !p.fake);

// Another tab took over: write everything down, hang up, and touch nothing any more.
export async function sleep() { await flush(); asleep = true; clearTimeout(noteT); if (board) board.stop(); if (hub) hub.stop(); for (const p of [...G.peers.values()]) p.drop(); clearInterval(connect.t); }

/* ---------- never losing it ---------- */
// Two sentences are the key. Whatever changes is written down again after a moment, sealed, and handed to notice boards and to
// every phone this one meets. The newest version says which device it came from, so one light is never in two places at once.
let own = [], sums = {}, noteT = null, lastNote = 0, dirty = false, hunting = null, woke = Date.now();
export const mySentences = () => sentences(ent), myEnt = () => ent, myCode = () => 'nekuno:' + b64u(cat(Uint8Array.of(5), ent)), isMe = e => hex(e) === hex(ent), where = () => native ? 'phone' : typeof innerWidth !== 'undefined' && innerWidth < 720 ? 'phone browser' : 'computer';
const lightOf = id => { const p = S.people.get(id); return p && !p.fake && p.rec ? p.rec.bytes : null; }, friends = () => real().filter(p => S.chats[p.id] || p.rec.met).map(p => p.rec.bytes), clock = () => Math.max(Math.floor(Date.now() / 1000), (S.flags.lead || 0) + 1, ...own.map(s => s.at + 1)), digest = s => hex(H('sum', s)).slice(0, 16);
const steady = f => { const { seq, noted, keepers, lead, mailSince, sp, back, blobs, ...rest_ } = f; return rest_; }, coreNow = () => JSON.stringify(P.core({ ...S, flags: steady(S.flags) }));
export const allOfMe = () => P.everything(S, D, friends(), dev, Object.fromEntries([...mineParts, ...((S.me.more.v || { i: [] }).i.map(i => [i, said.get(i)]).filter(x => x[1]))]));
async function keeping() {
  for (const [k, s] of await db.all('slips')) G.slips.set(k, s); G.on('slip+', (k, s) => db.put('slips', k, s).catch(() => { })); G.on('slip-', k => db.del('slips', k).catch(() => { })); if (S.moved) return;
  own = ((await db.get('kv', 'own')) || []).filter(P.genuine); sums = (await db.get('kv', 'sums')) || {}; for (const id in S.flags.keepers || {}) G.keepers.set(id, S.flags.keepers[id]); S.safe.friends = G.keepers.size; S.safe.at = S.flags.noted || 0; G.setOwn(D, own);
  G.on('mine', mineSeen); G.on('full', p => { G.feed(p, allOfMe()); }); G.on('kept', () => { S.safe.friends = G.keepers.size; S.flags.keepers = Object.fromEntries([...G.keepers].slice(-200)); save('flags', JSON.parse(JSON.stringify(S.flags))); bump(); }); if (S.flags.on) changed(4000);
}
function changed(ms) { if (!db || asleep || !S.flags.on || S.moved) return; dirty = true; if (noteT && ms === undefined) return; clearTimeout(noteT); noteT = setTimeout(note, ms !== undefined ? ms : Math.max(12000, lastNote + 150000 - Date.now())); }
// Writes down what changed. Only the pieces that differ from last time get a new date.
export async function note(quick) {
  clearTimeout(noteT); noteT = null; if (!dirty || asleep || S.moved || !S.flags.on) return; if (board && board.up && Date.now() - woke < 25000 && !board.r.some(r => r.looked === D.pid)) return changed(3000); // first hear whether another device was here
  dirty = false; lastNote = Date.now(); const at = clock(), had = new Map(own.map(s => [s.n, s])); let fresh = false; const put = (n, o, sum) => { if (sums[n] === sum && (had.has(n) || !o)) return; sums[n] = sum; if (!o && !had.has(n)) return; had.set(n, P.slip(D, n, at, o || { v: 3, at: Date.now(), dev, c: '{}', l: [] })); fresh = true; };
  for (let n = 1; n <= P.SHARDS; n++) { const o = P.drawer(S, n, lightOf, D.key); put(n, o && { v: 3, at: Date.now(), dev, ...o }, o ? digest(o.c) : ''); if (quick !== true) await new Promise(f => setTimeout(f)); } const c = coreNow(); put(0, { v: 3, at: Date.now(), dev, on: where(), n: S.me.name, s: c }, dev + digest(c)); if (asleep) return;
  if (fresh) { own = [...had.values()]; S.flags.lead = at; db.put('kv', 'own', own).catch(() => { }); db.put('kv', 'sums', sums).catch(() => { }); G.setOwn(D, own); if (board) board.keep(D.pid, own); outside(); } S.flags.noted = S.safe.at = Date.now(); save('flags', JSON.parse(JSON.stringify(S.flags))); bump();
}
export const hurry = () => { if (dirty && Date.now() - lastNote > 20000) note(true); if (shelfT) shelve(); }, hurryUp = () => { if (dirty) note(); };
// Android keeps one more copy where a reinstall can find it, and the picture in the gallery grows with you.
let outT = null; const outside = () => {
  if (!native) return; clearTimeout(outT); outT = setTimeout(async () => {
    if (asleep) return; const a = allOfMe(); call('keep', b64(P.hide(new Uint8Array(24), ent, a))); const pic = await db.get('kv', 'pic').catch(() => null); if (!pic || !pic.uri || Date.now() - pic.at < 36e5) return;
    if (call('updatePicture', pic.uri, b64(P.hide(pic.jpg, ent, a)))) db.put('kv', 'pic', { ...pic, at: Date.now() }).catch(() => { }); else { db.del('kv', 'pic').catch(() => { }); S.flags.pic = 0; persist('flags'); bump(); } // it was deleted from the gallery
  }, 1200);
};
export const picture = jpg => P.hide(jpg, ent, allOfMe()), pictureSaved = (jpg, uri) => { S.flags.pic = Date.now(); persist('flags'); earn(81); if (uri) db.put('kv', 'pic', { jpg, uri, at: Date.now() }).catch(() => { }); bump(); };
async function comeback() { try { const s = call('kept'), f = s && P.seek(unb64(s)), o = f && P.unpack(P.derive(f.ent).key, f.sealed); if (o && o.s) { await adopt(f.ent, unfold([o]), 0); ent = f.ent; } } catch (e) { console.error('comeback', e); } asleep = false; }

/* ----- the same light, seen somewhere else ----- */
function mineSeen(s) { if (s.n !== 0 || !s.b.length || S.moved) return; const o = P.openSlip(D, s); if (!o) return; const top = Math.max(S.flags.lead || 0, ...own.map(x => x.at)); if (s.at <= top) return; if (o.dev === dev) { S.flags.lead = s.at; persist('flags'); return; } S.moved = { at: s.at, on: o.on || 'phone', when: o.at }; flush().then(() => db.put('kv', 'moved', S.moved)).then(() => { asleep = true; fire('moved'); }); }

/* ----- finding it again ----- */
// Asks every board and every phone in reach. Calls back with everything known so far, again and again, until it is told to stop.
export function look(e, tell, file) {
  const Y = { X: P.derive(e), parts: new Map(), boards: new Set(), hits: new Set(file && file.full ? ['file'] : []), light: null, full: file && file.full || null, rev: 1 }, X_ = Y.X, say = () => tell({ ...gather(Y), boardsUp: board ? board.up : 0, peers: G.peers.size }); hunting = Y;
  const take = (s, from) => { if (!s) { Y.boards.add(from); return say(); } if (hex(s.p) !== X_.pid || !s.b.length) return; const had = Y.parts.get(s.n); Y.hits.add(from); if (!had || s.at > had.at) { const o = P.openSlip(X_, s); if (o) { Y.parts.set(s.n, { at: s.at, o }); Y.rev++; } } say(); };
  const off = [G.on('slip', (s, p) => take(s, p.id)), G.on('light', r => { if (r.u.id === X_.id) { Y.light = r; say(); } }), G.on('whole', b => { const o = P.unpack(X_.key, b); if (o && o.s) { if (!Y.full || o.at >= Y.full.at) Y.full = o; Y.rev++; Y.hits.add('direct'); say(); } }), G.on('peer', () => say()), G.seek(X_)]; if (board) board.find(X_.pid, take); if (hub) { hub.setRooms(rooms()); hub.announce(); } const known = G.lights.get(X_.id); if (known) Y.light = known; const t = setInterval(say, 1000); say();
  return () => { clearInterval(t); off.forEach(f => f()); hunting = null; if (board) board.lose(X_.pid); if (hub) hub.setRooms(rooms()); };
}
// Pieces of one life, put together. The newest wins where only one can be right, and nothing gets lost.
function unfold(list) { let o = null, at = 0; for (const x of list) { const s = x.s ? JSON.parse(x.s) : null, c = x.c ? JSON.parse(x.c) : {}; if (!o) { o = { core: s, chats: c, lights: [...(x.l || [])], parts: x.b || {} }; at = s ? x.at : 0; continue; } if (s) { o.core = o.core ? P.merge(o.core, s, at, x.at) : s; at = Math.max(at, x.at); } for (const id in c) o.chats[id] = P.mergeChat(o.chats[id], c[id]); o.lights.push(...(x.l || [])); Object.assign(o.parts, x.b || {}); } return o || { core: null, chats: {}, lights: [], parts: {} }; }
function gather(Y) {
  if (Y.done !== Y.rev) { Y.done = Y.rev; const first = Y.parts.get(0), all = Y.all = [...(Y.full ? [Y.full] : []), ...[...Y.parts.values()].map(p => p.o)]; let o = null; try { o = Y.full || first ? unfold(all) : null; } catch (e) { console.error('copy', e); } Y.o = o; Y.found = o && o.core && o.core.me ? { id: Y.X.id, name: o.core.me.name, ans: o.core.me.ans || {}, kept: o.core.me.kept || {}, answers: Object.keys(o.core.me.ans || {}).length, talks: Object.values(o.chats).filter(c => c.msgs && c.msgs.length).length, when: Math.max(Y.full ? Y.full.at : 0, first ? first.o.at : 0), on: first ? first.o.on : '', full: !!Y.full } : null; }
  return { Y, found: Y.found, light: Y.light && Y.light.u, asked: Y.boards.size, hits: Y.hits.size };
}
export const readFile = b => { const f = P.seek(b); if (!f) return null; const o = P.unpack(P.derive(f.ent).key, f.sealed); return { ent: f.ent, full: o && o.s ? o : null }; };
// Brings it here: this device becomes the one place where the light lives, and says so to everyone who holds a copy.
export async function bring({ Y }) {
  const e = Y.X.ent, at = Math.max(Math.floor(Date.now() / 1000), (S.moved || {}).at || 0, ...[...Y.parts.values()].map(p => p.at)) + 1; let o; if (isMe(e) && S.me.name) o = unfold([...(Y.all || []), { v: 3, at: S.flags.noted || 1, s: JSON.stringify(P.core(S)), c: JSON.stringify(S.chats), l: friends() }]); else o = Y.o; if ((!o || !o.core) && Y.light) o = { core: publicSelf(Y.light.u), chats: {}, lights: [] }; if (!o || !o.core) return false;
  const claim = P.slip(Y.X, 0, at, { v: 3, at: Date.now(), dev, on: where(), n: o.core.me.name, s: JSON.stringify(o.core) }); if (board) { board.finds.set(Y.X.pid, () => { }); board.keep(Y.X.pid, [claim]); for (const x of board.r) if (x.up) x.keep(claim); } G.relay({ k: 'kc', c: [P.wire(claim)] }); await adopt(e, o, at, claim); await new Promise(f => setTimeout(f, 1200)); return true;
}
// When only strangers remember you: what they know is what you had made public.
const publicSelf = u => ({ me: { ...blankMe(), name: u.name, born: u.born, gender: u.gender, wants: u.wants, seek: u.seek, city: u.city, langs: u.langs, line: u.line, prompts: u.prompts, plans: u.plans, free: u.free, give: u.give, need: u.need, kept: u.kept, extra: u.extra, ans: Object.fromEntries(Object.entries(u.ans).map(([q, a]) => [q, { ...a, t: 0 }])) }, flags: { seq: u.seq } });
async function adopt(e, o, at, claim) {
  asleep = true; Object.values(timers).forEach(clearTimeout); clearTimeout(noteT); const d = await db.get('kv', 'dev'); await db.wipe(); if (d) await db.put('kv', 'dev', d); await db.put('kv', 'ent', e); if (claim) await db.put('kv', 'own', [claim]); const f = o.core.flags || {}; for (const k of P.CORE) if (o.core[k] !== undefined && k !== 'flags') await db.put('kv', k, o.core[k]); await db.put('kv', 'flags', { ...f, on: f.on || Date.now(), lead: at, back: Date.now() }); await db.put('kv', 'chats', o.chats); for (const [id, b] of Object.entries(o.parts || {})) if (A.isId(id) && b instanceof Uint8Array && b.length < 24000 && A.blobId(b) === id) await db.put('kv', 'b:' + id, b);
  for (const b of o.lights) try { const u = unpack(b); await db.put('lights', u.id, { b, first: mins(), met: (f.met || {})[u.id] || 0, got: mins() }); } catch { }
}
// The light lives on another device now, and this one starts with an empty page.
export async function startOver() { asleep = true; if (board) board.stop(); if (hub) hub.stop(); await db.wipe(); lived(shed, 0); call('keep', ''); }
export function extinguish() {
  const b = pack({ name: '', ans: {}, gone: true }, sk, Math.max(mins(), S.flags.seq || 0) + 1), at = clock(), gone = own.map(s => P.slip(D, s.n, at, null)); G.relay({ k: 'lt', r: [b] }); if (gone.length) G.relay({ k: 'kc', o: 1, c: gone.map(P.wire) }); G.own = []; if (board) { board.take(Shelf.spot.open(sk, S.flags.shelf || undefined)); for (const d of S.doors) board.take(Shelf.spot.door(sk, d.k)); for (const id in S.flags.blobs || {}) board.take(blobSpot(id)); for (const n in S.short) board.pluck(n, Brief.signer(sk, n), Brief.PLACE); for (const r of board.r) if (r.up && r.kind === 'nostr') for (const s of gone) r.keep(s); board.forget(D); } clearTimeout(noteT); asleep = true;
  return new Promise(f => setTimeout(async () => { if (board) board.stop(); if (hub) hub.stop(); const pic = await db.get('kv', 'pic').catch(() => null); if (pic && pic.uri) call('dropPicture', pic.uri); call('keep', ''); await db.wipe(); f(); }, 1500));
}

/* ---------- the night walk: a scroll that ends ---------- */
// Picking a flower is a small answer. What you walk past stays on this phone.
export const bloomRate = i => m.F[i], oneIn = i => Math.max(2, Math.round(1 / m.F[i])); export const alsoPicked = i => real().filter(p => p.u.kept && p.u.kept[i]);
export function pick(i, lvl = 2) { S.me.kept[i] = lvl; delete S.passed[i]; walked(i, 1); rebuild(); persist('me', 'passed', 'walk'); publish(); bump(); }
export function unpick(i) { delete S.me.kept[i]; rebuild(); persist('me'); publish(); bump(); } export function pass(i) { if (S.me.kept[i] || S.passed[i]) return; S.passed[i] = Date.now(); walked(i, 0); persist('passed', 'walk'); clearTimeout(pass.t); pass.t = setTimeout(rebuild, 1500); }
function walked(i, yes) { const n = nightNo(); if (S.walk.n !== n) S.walk = { n, got: [], seen: 0, rounds: 0 }; S.walk.seen++; if (yes) S.walk.got = [...S.walk.got.filter(x => x !== i), i]; }
// Every kind gets its turn; inside a kind, the flowers that would tell the phone most come first, with some luck.
export function path(count = 15) { const by = E.KINDS.map(() => []), g = i => { let v = 0; for (let k = 0; k < K; k++) v += (E.FW[i * K + k] ** 2) * X.post.S[k * K + k]; return v * m.F[i] * (1 - m.F[i]); }; for (const f of E.FL) if (!S.me.kept[f.id] && !S.passed[f.id]) by[f.kind].push([g(f.id) * (.5 + Math.random()), f.id]); by.forEach(l => l.sort((a, b) => b[0] - a[0])); const order = by.map((_, i) => i).sort(() => Math.random() - .5), o = []; for (let r = 0; o.length < count && by.some(l => l.length); r++) { const l = by[order[r % order.length]]; if (l.length) o.push(l.shift()[1]); } return o; }

// Flowers planted by people are questions with exactly two answers, so they travel by the same rule: only through those who picked them.
const WILD = ['Pick it', 'Walk past']; export const isWild = q => q.a.length === 2 && q.a[0] === WILD[0] && q.a[1] === WILD[1]; export const plant = t => forge(t, WILD); export const wild = () => [...G.questions.values()].filter(q => isWild(q) && !S.me.extra[q.h] && !S.passed[q.h] && !(S.flags.hiddenQ || {})[q.h]);
export function pickWild(h, yes) { if (yes) answerExtra(h, 0, 1, 1); else { S.passed[h] = Date.now(); persist('passed'); } }

/* ---------- doors ---------- */
const idOf = d => d.id || (d.id = doorId(unhex(d.k))), keys = () => circles().map(d => ({ id: idOf(d), key: unhex(d.k) })), sealed = () => !!S.me.sealed;
// Four marks travel in every light: real ones for the doors you hold, steady filler for the rest, so nobody can count your doors.
function marks() { return cat(...[0, 1, 2, 3].map(i => S.doors[i] ? doorTag(unhex(S.doors[i].k), pk) : H('filler', sk, String(i)).slice(0, 6))); }
function redoor() { G.setDoors(keys()); save('doors', JSON.parse(JSON.stringify(S.doors))); persist('doors', 'me'); publish(true); shelve(); if (hub) hub.setRooms(rooms()); bump(); }
export function openDoor(n) { return joinDoor({ k: hex(rand(16)), n: text(n, 40).trim(), by: S.me.name, mine: 1 }); }
export function joinDoor(d) { const had = S.doors.find(x => x.k === d.k); if (had) return had; if (S.doors.length >= 4) return null; const x = { k: d.k, n: d.n, by: d.by || '', mine: d.mine, at: Date.now(), fresh: 0 }; S.doors = [...S.doors, x]; redoor(); return x; }
export function leaveDoor(k) { if (board) board.take(Shelf.spot.door(sk, k)); S.doors = S.doors.filter(d => d.k !== k); redoor(); } export function seal(v) { S.me.sealed = v; redoor(); }
export const doorCode = d => 'nekuno:' + b64u(cat(Uint8Array.of(4), enc({ k: unhex(d.k), n: d.n, by: S.me.name }))), doorPart = d => ({ k: unhex(d.k), n: d.n, by: S.me.name });
export const inside = (p, d) => !!(p.rec && p.rec.doors && p.rec.doors.includes(idOf(d))), members = d => real().filter(p => inside(p, d)); export const wall = d => [...G.posts.values()].filter(p => p.d === idOf(d)).sort((a, b) => a.at - b.at); export const post = (d, x) => G.say(idOf(d), x);
export { idOf as doorIdOf };
// The people behind a door as one list, me first. Only what everybody can see counts, and the model everybody starts with, so two people read the same number on both phones.
let first_ = null; const rooms_ = new Map(); export const roomModel = () => first_ || (first_ = E.newModel()), CROWD = 60;
export function roomOf(d) { const L = members(d).sort((a, b) => a.id < b.id ? -1 : 1), a = publicAns(), sig = JSON.stringify([a, S.me.name, S.me.seek, S.me.gender, S.me.wants, S.me.kept, L.map(p => [p.id, p.u.seq])]), had = rooms_.get(d.k); if (had && had.sig === sig) return had.P; const old = new Map(had ? had.P.map(p => [p.id, p]) : []), P = [{ id: myId(), me: 1, n: S.me.name, u: S.me, a }, ...L.slice(0, CROWD - 1).map(p => ({ id: p.id, n: p.u.name, u: p.u, a: p.u.ans }))]; for (const p of P) { const o = old.get(p.id), key = JSON.stringify([p.a, p.u.kept]); p.key = key; p.X = o && o.key === key ? o.X : E.person(roomModel(), p.a, picks(p.u)); } rooms_.set(d.k, { sig, P }); return P; }
export const crowdOf = (P, seek) => Crowd.square(roomModel(), P, seek);

/* ---------- reasons ---------- */
// What two people share that is actually worth mentioning. "We both like music" is a census, not a reason.
export function reasons(p, max = .36) { const o = [], a = S.me.ans, b = p.u.ans; for (const q in b) { const x = a[q]; if (!x || x.a !== b[q].a || S.me.hidden[q]) continue; const r = m.P[q * 4 + x.a]; if (r <= max) o.push({ q: +q, a: x.a, p: r }); } for (const i in p.u.kept || {}) if (S.me.kept[i] && m.F[i] <= max) o.push({ f: +i, p: m.F[i] }); return o.sort((x, y) => x.p - y.p); }
/* ---------- nobody comes in alone ---------- */
// What two people wrote about, each in their own words: [[thing, my word, their word]].
export const echoes = (u, mine = Echo.said(S.me)) => Echo.echo(mine, Echo.said(u));
export const echoLine = (u, w) => [u.line, ...(u.prompts || []).map(x => x[1]), ...(u.plans || []).map(x => x[1])].find(t => t && t.toLowerCase().includes(w)) || '';
// Who else has written about what is in this text, most in common first.
export function alike(text, max = 3) { if (!Object.keys(Echo.about(text)).length) return []; return real().map(p => ({ p, e: Echo.echo(text, Echo.said(p.u)) })).filter(x => x.e.length).sort((a, b) => Echo.strong(b.e) - Echo.strong(a.e) || b.p.u.seq - a.p.u.seq).slice(0, max); }
export const awakeNow = id => G.peers.has(id) || !!(hub && hub.around.has(id));
// What this phone saw with its own eyes: when it last met somebody live. Together with the age of their light it says when they were here.
const glimpses = new Map(); let glimpsed = 0; function glimpse() { if (!hub) return; const t = mins(), ids = [...new Set([...G.peers.keys(), ...hub.around.keys()])].filter(i => !(hub.around.get(i) || {}).i); for (const id of ids) { glimpses.delete(id); glimpses.set(id, t); } while (glimpses.size > 900) glimpses.delete(glimpses.keys().next().value); if (ids.length && Date.now() - glimpsed > 6e4) { glimpsed = Date.now(); save('glimpses', [...glimpses]); } }
// { on, ago: minutes, quiet }. Whoever would rather not say is never shown as online either.
export const here = p => ({ on: !p.fake && !p.u.quiet && awakeNow(p.id) && !(hub && (hub.around.get(p.id) || {}).i), ago: Math.max(0, mins() - Math.max(p.u.seq || 0, glimpses.get(p.id) || 0)), quiet: !!p.u.quiet || !!p.fake });
export const sinceWhen = p => Here.since(here(p)), isOn = p => here(p).on;
export const whoIsOn = () => real().filter(p => !p.u.sealed && !p.u.gone && isOn(p));
// Somebody is there, but this phone doesn't have their light yet.
export const unmet = () => !hub ? 0 : [...hub.around].filter(([id, x]) => !x.i && !S.people.has(id) && !G.blocked.has(id) && Date.now() - x.t < 9e4).length;
// What these two would meet for, and how well they fit for it.
export const aim = p => Here.between(S.me, p.u), fits = p => fit(p, aim(p));
export const isNew = u => First.isNew(u); export const lastHere = u => Math.max(0, (mins() - u.seq) / First.DAY);
// base: how well they fit. Somebody to talk to, who was here lately, near and with a word about themselves, comes before a slightly better number.
export function worth(p, base) { const d = km(S.me.city, p.u.city); return First.worth({ base, ...First.between({ langs: S.me.langs, born: S.me.born }, p.u, mins(), { near: d !== null && d <= 60, echo: Echo.strong(echoes(p.u)), awake: awakeNow(p.id), fresh: isNew(p.u) }) }); }
// Before somebody has a name here: who of the real people answered the first six like them.
export function already(n = 3, langs = []) {
  const o = []; for (const p of real()) { if (p.u.sealed || p.u.gone || lastHere(p.u) > 25) continue; let s = 0, k = 0; for (const q of SIX) { const a = p.u.ans[q], b = S.me.ans[q]; if (a && b) { k++; if (a.a === b.a) s++; } } if (s < 2 || k < 5) continue; o.push({ p, s, k, v: First.worth({ base: 100 * s / 6, ...First.between({ langs }, p.u, mins()) }) }); }
  o.sort((a, b) => b.v - a.v); const l = []; for (const x of o) if (l.length < n && (o.length < n + 3 || !l.some(y => y.p.u.city === x.p.u.city))) l.push(x); for (const x of o) if (l.length < n && !l.includes(x)) l.push(x); return l;
}
// Around which hour most of them look in, by my clock: lights carry the minute they were last lit. Nothing is said unless it is clear.
export function rush() { const h = new Array(24).fill(0); let n = 0; for (const p of real()) if (lastHere(p.u) < 7) { h[new Date(toMs(p.u.seq)).getHours()]++; n++; } if (n < 15) return null; let best = 0, at = 0; for (let i = 0; i < 24; i++) { const s = h[i] + h[(i + 1) % 24]; if (s > best) { best = s; at = i; } } return best >= 6 && best / n > .2 ? (at + 1) % 24 : null; }
// Somebody came in and knows nobody. If this phone is one of the five that should open the door, it asks its owner.
let guestMemo = { key: '', l: [] }; export function guests() {
  if (S.flags.rest || !S.ready || !S.flags.on || !S.me.name || S.moved || sealed() || !S.set.net) return []; const key = [S.people.size, Object.keys(S.chats).length, Object.keys(S.flags.hail || {}).length, S.awake, Math.floor(Date.now() / 3e5)].join(); if (guestMemo.key === key) return guestMemo.l; const t = mins(), R = real(), hail = S.flags.hail || {}, me = { id: myId(), langs: S.me.langs, born: S.me.born, ans: publicAns(), seq: t, since: since() }, all = [me, ...R.map(p => p.u)];
  const l = R.filter(p => isNew(p.u) && lastHere(p.u) < 3 && !hail[p.id] && !(S.chats[p.id] && S.chats[p.id].msgs.length)).sort((a, b) => b.u.since - a.u.since || b.u.seq - a.u.seq).slice(0, 60).filter(p => First.hosts(p.u, all, t).includes(me.id)).slice(0, 2); guestMemo = { key, l }; return l;
}
export const ownBoards = () => board ? board.ringers() : [], ownAddresses = () => (board ? board.list : RELAYS).filter(u => /^wss?:/.test(u) && (u === RELAYS[0] || !RELAYS.includes(u))).slice(0, 4), noteNow = () => { dirty = true; lastNote = 0; changed(0); }; // a fresh copy for whoever comes for it
export const boxes = () => G.tagsAhead(24); // the numbers of my letter boxes for the next half year
// Somebody has found a person to talk to and wants it quiet for a while. That is what this place is for. Letters still arrive.
export function rest(v) { const r = S.flags.rest; if (!!r === !!v) return; S.flags.rest = v ? { at: Date.now(), found: 1 } : 0; persist('flags'); setFound(!v); bump(); }
// Whoever was here before me doesn't need me at the door, however new they are.
export function arrived() { const n = nightNo(); S.flags.hail = Object.fromEntries(real().filter(p => isNew(p.u)).slice(0, 200).map(p => [p.id, n])); persist('flags'); }
export function hailed(id) { S.flags.hail = Object.fromEntries([...Object.entries(S.flags.hail || {}).slice(-200), [id, nightNo()]]); persist('flags'); bump(); }
// First hellos that went out today. After three, the day has done its work.
export const helloToday = () => Object.values(S.chats).filter(({ msgs: [m] }) => m && m.me && (m.t === 'flash' || m.t === 'bunch') && nightNo(new Date(m.at)) === nightNo()).length;
// One introduction a night, and only if there is a reason nobody could call a coincidence.
export function tonight() {
  if (S.flags.rest) return null;
  const n = nightNo(); if (S.intro.n === n) return S.intro.id && S.people.has(S.intro.id) ? S.people.get(S.intro.id) : null; const R = real(); if (!S.ready || !R.length || answered() < 10) return null; const seen = S.flags.intros || {}, seek = S.me.seek[0] || 'love'; let best = null;
  for (const p of R) { if (seen[p.id] || (S.chats[p.id] && S.chats[p.id].msgs.length) || (S.veil[p.id] && Object.keys(S.veil[p.id].want || {}).length)) continue; const w = reasons(p).slice(0, 3); if (!w.length) continue; const one = E.together(w.map(x => x.p)); if (R.length > 12 && one < R.length * 2) continue; const v = Math.log(one) + fit(p, seek).score / 30; if (!best || v > best.v) best = { v, p }; }
  S.intro = { n, id: best ? best.p.id : null, of: R.length }; if (best) { S.flags.intros = Object.fromEntries([...Object.entries(seen).slice(-400), [best.p.id, n]]); persist('flags'); } persist('intro'); return best ? best.p : null;
}
// How the people this phone has really met answered one question, by age and by gender.
export function crowd(q) { const A = [[0, 0, 0, 0], [0, 0, 0, 0]], W = [[0, 0, 0, 0], [0, 0, 0, 0]], all = [0, 0, 0, 0], y = new Date().getFullYear(); for (const p of S.people.values()) { const a = p.u.ans[q]; if (!a || p.fake) continue; all[a.a]++; if (p.u.born) A[y - p.u.born > 30 ? 1 : 0][a.a]++; if (p.u.gender === 1 || p.u.gender === 2) W[p.u.gender - 1][a.a]++; } return { all, groups: [{ k: 'age', names: ['people up to 30', 'people over 30'], c: A }, { k: 'gender', names: ['women', 'men'], c: W }] }; }
export const setVis = (q, v) => { if (v) S.me.hidden[q] = v; else delete S.me.hidden[q]; persist('me'); if (S.flags.on) publish(); fire('vis'); bump(); };
/* ---------- opening what somebody sent ---------- */
// Everything inside a gift becomes part of the conversation with its giver, so nothing gets lost if you close the page.
export function unwrap(g) {
  if (!g || !g.u || g.u.id === myId()) return null; const id = g.u.id, mark = id.slice(0, 12) + (g.at || (g.e && g.e.i) || (g.d && g.d.i) || ''); meet(g.l, false); if (!S.people.has(id)) S.people.set(id, { id, u: g.u, rec: { u: g.u, met: 0, first: mins(), bytes: g.l }, y: null, c: {}, fake: false }); if ((S.flags.unwrapped || []).includes(mark)) return id; S.flags.unwrapped = [...(S.flags.unwrapped || []), mark].slice(-60); const c = chat(id), put = m => { if (!c.msgs.some(x => x.i === m.i)) c.msgs.push({ at: Date.now(), ...m }); }; if (!c.msgs.length) c.gift = 1;
  if (g.n && g.n.trim()) put({ i: 'n' + mark, t: 'msg', x: g.n }); if (g.b && g.b.length) put({ i: 'b' + mark, t: 'bunch', f: g.b, x: '' }); if (g.e) put({ i: 'e' + g.e.i, t: 'see', s: 1, g: g.e.i, x: g.e.x }); if (g.d) put({ i: 'c' + g.d.i, t: 'deck', g: g.d.i, d: g.d.k }); if (c.msgs.length) { if (c.state === 'new') c.state = 'open'; c.at = Date.now(); } else delete S.chats[id]; G.pinned.add(id); persist('chats', 'flags'); bump(); return id;
}
// The first words to someone who only knows you from a link have to be a flash, like any other hello.
export const firstWord = id => { const c = S.chats[id]; return !c || (c.state !== 'open' && !c.msgs.some(m => !['yes', 'cards'].includes(m.t))) || (c.gift && !c.msgs.some(m => m.me)); };
export { native, call, onNative, E, b64, unb64, hex, unhex };