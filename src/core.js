// The app's brain: who you are, what you answered, everyone your phone knows, and how you fit together.
import { openDb } from './db.js';
import * as E from './engine.js';
import { K, SEEK_KEYS } from './facets.js';
import { hex, unhex, b64, unb64, b64u, unb64u, rand, enc, dec, cat } from './bytes.js';
import { pub, H, newSecret } from './crypto.js';
import { pack, unpack, lite, mins, toMs } from './light.js';
import { Gossip, packQuestion, questionHash, doorId, doorTag } from './gossip.js';
import { Board, RELAYS } from './board.js'; import * as P from './keep.js'; import { sentences } from './phrase.js';
import { Hub } from './rtc.js';
import { Lan, Home, call, native, on as onNative } from './native.js';
import { WEB } from './web.js';

export const VERSION = 3, RELEASE = '3.0';
const listeners = new Set(); let queued = false;
export const subscribe = f => { listeners.add(f); return () => listeners.delete(f); };
export const bump = () => { S.rev++; if (!queued) { queued = true; setTimeout(() => { queued = false; for (const f of listeners) f(); }, 30); } };

const blankMe = () => ({ name: '', born: 0, gender: 0, wants: 0, seek: [], city: null, langs: [], line: '', prompts: [], ans: {}, hidden: {}, extra: {}, letter: null, created: Date.now(), taste: null, free: 0, plans: [], give: [], need: [], kept: {}, sealed: false });
// A page handed out by somebody's phone over Wi-Fi: it talks back to that phone directly.
export const hosted = typeof location !== 'undefined' && location.protocol === 'http:' && location.pathname.startsWith('/app/');
export const S = {
  rev: 0, ready: false, me: blankMe(), people: new Map(), chats: {}, set: { sound: true, motion: !(typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches), jump: 8, practice: true, lan: true, net: true, hideIp: false, relays: null, notify: false, room: '', web: '' },
  potoo: { right: 0, total: 0, streak: 0, best: 0, log: [] }, nights: {}, skip: {}, nets: [], reads: {}, holds: [], best: null, notes: { read: 0 }, flags: {}, gift: null, peers: 0, boards: 0, awake: 0, lan: 0,
  passed: {}, walk: {}, doors: [], veil: {}, decks: {}, jar: [], sent: {}, hunt: {}, intro: {}, drafts: {}, memory: false, moved: null, safe: { boards: 0, friends: 0, at: 0 }, welcome: false,
};
let db, ent, D, dev, sk, pk, m, X, G, board, hub, lan, home, dirtyMatch = 1, lastCats = [];
export const engine = () => m, self = () => X, gossip = () => G, network = () => ({ board, hub, lan });
export const myId = () => hex(pk); export const forTests = () => sk;
let asleep = false; const save = (k, v) => asleep ? Promise.resolve() : db.put('kv', k, v).catch(e => console.error('save', k, e)); const timers = {};
const lazy = (k, f, ms = 400) => { clearTimeout(timers[k]); timers[k] = setTimeout(() => save(k, f()), ms); };
const SAVED = ['me', 'chats', 'set', 'potoo', 'nights', 'skip', 'nets', 'reads', 'holds', 'notes', 'flags', 'passed', 'walk', 'doors', 'veil', 'decks', 'jar', 'sent', 'hunt', 'intro', 'drafts'];
// Half-written words stay on this phone until they are sent.
export const draft = (k, v) => { if (v) S.drafts[k] = v; else delete S.drafts[k]; lazy('drafts', () => ({ ...S.drafts })); };
export const persist = (...keys) => { changed(); for (const k of keys.length ? keys : SAVED) lazy(k, () => JSON.parse(JSON.stringify(S[k]))); };
// Writes something and reads it back.
export const tryDisk = async () => { try { const x = Date.now(); await db.put('kv', 'try', x); return await db.get('kv', 'try') === x && !S.memory; } catch { return false; } };
export const flush = () => Promise.all(SAVED.map(k => save(k, JSON.parse(JSON.stringify(S[k])))));

export async function start({ dbName, relays, net = true } = {}) {
  db = await openDb(dbName); S.memory = !!db.memory; ent = await db.get('kv', 'ent'); if (!ent && native) await comeback(); if (!ent) { ent = rand(12); await save('ent', ent); } D = P.derive(ent); S.moved = (await db.get('kv', 'moved')) || null; sk = S.moved ? newSecret() : D.sk; pk = pub(sk); const box = call('device'); dev = box ? digest('dev' + box) : await db.get('kv', 'dev'); if (!dev) { dev = hex(rand(8)); await save('dev', dev); } woke = Date.now();
  for (const k of SAVED) { const v = await db.get('kv', k); if (v !== undefined && v !== null && Array.isArray(v) === Array.isArray(S[k])) S[k] = Array.isArray(v) ? v : { ...S[k], ...v }; }
  m = E.newModel(); rebuild();
  G = new Gossip({ sk, pk, version: VERSION, hooks: { accept: grown, vecOf: u => Object.keys(u.ans).length ? Array.from(E.infer(m, u.ans, picks(u)).mu) : new Array(K).fill(0) } }); G.setDoors(keys());
  for (const [id] of Object.entries(S.chats)) G.pinned.add(id); for (const id of S.flags.blocked || []) G.blocked.add(id);
  G.on('light', (r, isNew) => { put(r); if (!r.quiet) db.put('lights', r.u.id, { b: r.bytes, first: r.first, met: r.met, got: r.got, v: r.vec }).catch(() => { }); if (isNew && S.ready) checkNets(r.u.id); });
  for (const e of ['gone', 'forget']) G.on(e, id => { S.people.delete(id); db.del('lights', id).catch(() => { }); bump(); });
  G.on('question', q => { if (!q.quiet) db.put('questions', q.h, q).catch(() => { }); bump(); }); G.on('envelope', (id, e) => { db.put('mail', id, e).catch(() => { }); if (board) board.post(id, e.to, e.b, Math.floor(Date.now() / 1000) + 14 * 86400); });
  G.on('mail', receive); G.on('peer', (p, up) => { if (up && p.version > VERSION && p.version < 1e6) S.newer = { v: p.version, id: p.id }; S.peers = G.peers.size; S.lan = [...G.peers.values()].filter(p => p.link.kind === 'lan').length; bump(); }); G.on('live', (d, p) => fire('live', d, p.id)); G.on('direct', (p, d) => d && d.t === 'v' ? S.people.has(p.id) && fire('veil', p.id, d) : fire('direct', d, p.id)); G.on('peer', (p, up) => up && fire('near', p.id));
  G.on('post', r => { if (r.quiet) return; db.put('posts', r.i, G.wireP(r)).catch(() => { }); if (r.id !== myId()) { const d = S.doors.find(d => idOf(d) === r.d); if (d) { d.fresh = (d.fresh || 0) + 1; persist('doors'); fire('post', d, r); } } bump(); }); G.on('unpost', i => { db.del('posts', i).catch(() => { }); bump(); }); G.on('door', bump);
  for (const [, v] of await db.all('lights')) { const r = G.addLight(v.b, null, { quiet: true, trusted: true, vec: v.v }); if (r && r.u && !r.u.gone) { r.first = v.first; r.met = v.met; } } for (const [, q] of await db.all('questions')) { const r = G.addQuestion(q); if (r) r.ok = !!S.me.extra[r.h] || q.ok; } for (const [id, e] of await db.all('mail')) if (e.x > mins()) G.mail.set(id, { ...e, own: true }); else db.del('mail', id); for (const [i, p] of await db.all('posts')) if (!G.addPost(p, null, true)) db.del('posts', i);
  await keeping(); S.ready = true; relearn(); publish(); rankSoon(0); if (net) connect(relays); bump(); setInterval(() => { G.sweep(); publish(true); }, 600000);
}
export function connect(relays) {
  if (board) board.stop(); if (hub) hub.stop(); const list = relays || (S.set.relays && S.set.relays.length ? [...S.set.relays, ...RELAYS] : RELAYS);
  board = new Board({ relays: S.set.net ? list : [], since: S.flags.mailSince || 0, onPosted: (id, did) => { const e = G.mail.get(id); if (e) { e.did = did; db.put('mail', id, e).catch(() => { }); } }, onChange: b => { S.boards = b.up; S.safe.boards = b.safe(); bump(); }, onMail: (tag, b) => G.addMail({ to: tag, x: mins() + 13 * 1440, b }), onLight: b => G.addLight(b) });
  hub = new Hub({ board, sk, pk, version: VERSION, hideIp: S.set.hideIp, onLink: l => G.attach(l), linked: id => G.peers.has(id), prefer: (id, room) => S.chats[id] || (room && room.startsWith('move:')) ? 3 : room && room.startsWith('door:') ? 2 : S.people.has(id) ? (G.near(S.people.get(id).rec, G.vec) > 1.5 ? 1 : 0) : 1 }); hub.onAround = () => { S.awake = hub.awake(); bump(); };
  board.watch(G.myTags()); hub.start(rooms(), S.moved ? [] : [D.room]); for (const [id, e] of G.mail) if (e.own && e.x > mins()) board.post(id, e.to, e.b, Math.floor(toMs(e.x) / 1000), e.did); if (!S.moved) { board.find(D.pid, s => s && mineSeen(s)); if (own.length) board.keep(D.pid, own); if (S.me.name && !sealed()) board.pubLight(sk, myLight()); } if (S.set.net) board.start(); if (!lan) { lan = new Lan(l => G.attach(l)); } if (S.set.lan) lan.start(); if (hosted && !home) home = new Home(`ws://${location.host}/mesh`, l => G.attach(l)); clearInterval(connect.t); connect.t = setInterval(() => { S.awake = hub.awake(); }, 20000);
}
// Everyone meets in one room; people with enough answers also gather in rooms with others like them.
function rooms() { const r = S.doors.map(d => 'door:' + d.k); if (hunting) r.unshift(hunting.X.room); if (S.moved) return hunting ? [hunting.X.room] : []; if (sealed()) return r; r.push('all'); if (S.set.room) r.push('club:' + S.set.room); if (X && X.post.n >= 25) for (let t = 0; t < 2; t++) { let k = 0; const g = E.rng(900 + t); for (let i = 0; i < 6; i++) { let s = 0; for (let j = 0; j < K; j++) s += X.post.mu[j] * E.gauss(g); k = k * 2 + (s > 0); } r.push(`kin:${t}:${k}`); } return r; }

/* ---------- you ---------- */
const picks = u => u.kept && Object.keys(u.kept).length ? { kept: u.kept } : null;
const events = {}; export const on = (e, f) => { (events[e] = events[e] || new Set()).add(f); return () => events[e].delete(f); }; export const fire = (e, ...a) => { for (const f of events[e] || []) f(...a); };
export function rebuild() { X = E.person(m, S.me.ans, { kept: S.me.kept, passed: S.passed }); X.extra = S.me.extra; dirtyMatch++; oddsCache = {}; if (S.ready) rankSoon(900); }
export const publicAns = () => { const o = {}; for (const q in S.me.ans) if (!S.me.hidden[q]) o[q] = S.me.ans[q]; return o; };
// A light is only signed again when something in it changed, or twice a day as a sign of life. Each new one gets a higher number than the last.
const lit = {}; export function myLight(extra = {}) {
  const p = { ...S.me, ans: publicAns(), letter: !!S.me.letter, lesson: S.me.taste, tags: marks(), sealed: sealed(), ...extra }, { hidden, created, taste, ...pub_ } = p, key = JSON.stringify({ ...pub_, tags: hex(p.tags) }), slot = p.sealed ? 1 : 0, o = lit[slot];
  if (o && o.key === key && Date.now() - o.at < 12 * 36e5) return o.b; const seq = Math.max(mins(), (S.flags.seq || 0) + 1); S.flags.seq = seq; persist('flags'); const b = pack(p, sk, seq); lit[slot] = { key, at: Date.now(), b }; return b;
}
let pubTimer = null, lastPub = 0;
export function publish(quiet) { if (!S.me.name || S.moved) return; clearTimeout(pubTimer); const go = () => { lastPub = Date.now(); call('setName', S.me.name); const b = myLight(); G.setMine(b, Array.from(X.post.mu), sealed()); if (board) board.pubLight(sk, sealed() ? null : b); if (hub) hub.setRooms(rooms()); }; Date.now() - lastPub > 8000 || quiet ? go() : pubTimer = setTimeout(go, 8000); }
export const myQr = () => 'nekuno:' + b64u(cat(Uint8Array.of(1), lite(myLight())));
export function setMe(p) { Object.assign(S.me, p); persist('me'); publish(); bump(); }

export function answer(q, a, w = 1, acc = null) {
  const had = S.me.ans[q]; S.me.ans[q] = { a, acc: acc == null ? E.defaultAccept(m, q, a) : acc | 0, w, t: had && (had.a === a || Date.now() - had.t < 6e5) ? had.t : Date.now() }; if (!had && E.Q[q].priv) S.me.hidden[q] = 1; delete S.skip[q]; lastCats = [E.Q[q].cat, ...lastCats].slice(0, 3); rebuild(); persist('me', 'skip'); publish(); bump();
}
export function answerExtra(h, a, w = 1, acc = null) { S.me.extra[h] = { a, acc: acc == null ? 1 << a : acc, w }; X.extra = S.me.extra; dirtyMatch++; G.endorse(h); const q = G.questions.get(h); if (q) db.put('questions', h, { ...q, ok: true }).catch(() => { }); persist('me'); publish(); bump(); }
export function skip(q) { S.skip[q] = Date.now(); persist('skip'); bump(); }
// Once you have seen what others say, your own answer rests for a while. Nobody should flip an answer to please a number.
// The first ten minutes don't count: thumbs slip.
export const locked = q => { const h = S.me.ans[q], d = h && h.t ? Date.now() - h.t : 9e9; return d < 6e5 ? 0 : Math.max(0, 20 * 36e5 - d); };
export const answered = () => Object.keys(S.me.ans).length;
// Potoo writes down its guess BEFORE you answer; it never sees the answer to the question it is guessing.
export function guess(q) { let ans = S.me.ans, post = X.post; if (q in ans) { ans = { ...ans }; delete ans[q]; post = E.infer(m, ans, { kept: S.me.kept, passed: S.passed }); } const p = Array.from(E.predict(m, post, q)); const a = p.indexOf(Math.max(...p)); return { a, sure: p[a], p }; }
export function judge(q, g, a) { const P = S.potoo, hit = g.a === a; P.total++; if (hit) { P.right++; P.streak = Math.max(1, P.streak + 1); } else P.streak = Math.min(-1, P.streak - 1); P.log = [...P.log, hit ? 1 : 0].slice(-60); persist('potoo'); return hit; }
export const potooKnows = () => S.potoo.log.length >= 5;
export const readable = () => { const l = S.potoo.log; return l.length ? Math.round(100 * l.reduce((a, b) => a + b, 0) / l.length) : 0; };
let demand = null; const reserved = () => { const o = {}; for (let i = 0; i < 10; i++) for (const q of nightly(nightNo() + i)) o[q] = 1; return o; };
export function next(count = 1, { free = false } = {}) { const sk = free ? {} : { ...reserved() }; for (const q in S.skip) sk[q] = 1; let l = E.nextQuestions(m, S.me.ans, X, { count, skip: sk, lastCats, demand }); if (!l.length) l = E.nextQuestions(m, S.me.ans, X, { count, skip: {}, lastCats, demand }); return l; }
export const share = (q, a) => m.P[q * E.M + a];

/* ---------- tonight's five: the same for everyone on Earth, chosen by the date alone ---------- */
export const nightNo = (d = new Date()) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 26)) / 86400000);
const OPEN = E.Q.filter(q => !q.priv).map(q => q.id), perms = {};
export function nightly(n) { const per = Math.floor(OPEN.length / 5), c = Math.floor(n / per); if (!perms[c]) { const r = E.rng(7919 * (c + 3)), a = OPEN.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } perms[c] = a; } const i = (n - c * per) * 5; return perms[c].slice(i, i + 5); }

/* ---------- everyone else ---------- */
function put(rec) { const old = S.people.get(rec.u.id); S.people.set(rec.u.id, { id: rec.u.id, u: rec.u, rec, y: null, c: {}, fake: !!rec.fake, chat: old && old.chat }); if (S.ready) rankSoon(S.people.size < 60 ? 60 : 1500); bump(); }
const card = p => p.y || (p.y = Object.assign(E.person(m, p.u.ans, picks(p.u)), { extra: p.u.extra }));
export function fit(p, seek = 'love') { const c = p.c[seek]; if (c && c.v === dirtyMatch) return c.r; const r = E.match(m, X, card(p), seek, taste()); p.c[seek] = { v: dirtyMatch, r }; return r; }
// The few who probably fit best, without scoring thousands on the spot: what is already worked out counts, the rest is judged by a rough likeness first.
export function promising(list, seek, n = 3) { const known = [], rough = []; for (const p of list) { const c = p.c[seek]; if (c && c.v === dirtyMatch) known.push([c.r.score, p]); else rough.push([G && p.rec && p.rec.vec ? G.near(p.rec, G.vec) : 0, p]); } rough.sort((a, b) => b[0] - a[0]); if (S.best && list.includes(S.best.p)) rough.unshift([0, S.best.p]); for (const [, p] of rough.slice(0, 30)) known.push([fit(p, seek).score, p]); return known.sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]); }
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
export function block(id) { G.blocked.add(id); S.flags.blocked = [...G.blocked]; S.people.delete(id); G.lights.delete(id); db.del('lights', id).catch(() => { }); delete S.chats[id]; const p = G.peers.get(id); if (p) p.drop(); persist('flags', 'chats'); bump(); }
export function unblock(id) { G.blocked.delete(id); S.flags.blocked = [...G.blocked]; persist('flags'); bump(); }

/* ---------- meeting: QR codes, files, gifts ---------- */
export function readCode(s) { // -> { kind: 'light'|'seed'|'gift'|'door', ... } or null. Works for codes and for links that carry one after the #
  try { const t = String(s).trim().match(/(?:nekuno:|cocuyo:|#)([A-Za-z0-9_-]{16,})/); if (!t) return null; const b = unb64u(t[1]); if (b[0] === 1) return { kind: 'light', u: unpack(b.subarray(1)), bytes: b.slice(1) }; if (b[0] === 5) return b.length === 13 ? { kind: 'me', ent: b.slice(1) } : null; const o = dec(b.subarray(1)); if (b[0] === 2) { const r = cleanSeed(o || {}); return r.a.length ? r : null; } if (b[0] === 3) { const r = cleanGift(o || {}); return r && (r.u || r.o || r.s) ? r : null; } if (b[0] === 4) { const d = cleanDoor(o); return d && { kind: 'door', ...d }; } } catch { } return null;
}
const token = x => typeof x === 'string' && /^[0-9a-f]{6,16}$/.test(x);
const nat = (x, max) => Number.isInteger(x) && x >= 0 && x < max, cleanSeed = o => ({ kind: 'seed', n: text(o.n, 24), a: (Array.isArray(o.a) ? o.a : []).filter(x => Array.isArray(x) && nat(x[0], E.NQ) && nat(x[1], 4) && nat(x[2], 16) && nat(x[3], 5)).slice(0, 40) });
const cleanDoor = o => o && o.k instanceof Uint8Array && o.k.length === 16 ? { k: hex(o.k), n: text(o.n, 40) || 'A door', by: text(o.by, 24) } : null;
// Links can come from anywhere, so a gift is rebuilt piece by piece from what we know, and the rest is dropped.
function cleanGift(o) {
  const u = o.l instanceof Uint8Array ? unpack(o.l) : null; if (u && !grown(u)) return null; const q = Array.isArray(o.q) ? o.q.slice(0, 5) : [], g = Array.isArray(o.g) ? o.g.slice(0, 5) : [], fair = q.length === g.length && q.every(x => nat(x, E.NQ)) && g.every(x => nat(x, 4)), tok = token;
  return { kind: 'gift', u, l: u ? o.l : null, n: text(o.n, 400), q: fair ? q : [], g: fair ? g : [], s: o.s && cleanSeed(o.s).a.length ? cleanSeed(o.s) : null, d: o.d && tok(o.d.i) && typeof o.d.k === 'string' && o.d.k.length < 12 ? { k: o.d.k, i: o.d.i } : null, e: o.e && tok(o.e.i) && text(o.e.x, 700).trim() ? { i: o.e.i, x: text(o.e.x, 700) } : null, o: cleanDoor(o.o), b: Array.isArray(o.b) ? o.b.filter(x => nat(x, E.NF)).slice(0, 12) : null };
}
export function meet(bytes, inPerson = true) { const u = unpack(bytes); if (u.id === myId()) return null; if (inPerson) G.pinned.add(u.id); G.addLight(bytes, null, { met: inPerson }); if (inPerson) { S.flags.met = { ...(S.flags.met || {}), [u.id]: mins() }; persist('flags'); } if (hub) hub.knock(u.id); bump(); return S.people.get(u.id) || null; }
export const seedCode = o => 'nekuno:' + b64u(cat(Uint8Array.of(2), enc(o))), giftCode = o => 'nekuno:' + b64u(cat(Uint8Array.of(3), enc(o)));
export const giftBytes = o => cat(Uint8Array.of(3), enc(o)); export const readGift = b => readCode('nekuno:' + b64u(b));
// What can travel inside a copy of the app, a page or a link: { l: my light, n: note, q+g: a dare, d: secret cards, e: what I see in you, o: a door, b: a bouquet, s: someone's campfire answers }
export function makeGift({ note = '', dare = true, short = false, ...more } = {}) {
  const pubA = publicAns(), ids = Object.keys(pubA).map(Number).sort((a, b) => entropy(b) - entropy(a)).slice(0, 14), r = E.rng(Date.now()), q = []; while (dare && q.length < 5 && ids.length) q.push(ids.splice(r() * ids.length | 0, 1)[0]); const l = myLight({ sealed: false }); return { l: short ? lite(l) : l, n: note, q, g: q.map(x => pubA[x].a), at: mins(), ...more };
}
// A link is the web address of Nekuno with everything after the #. Browsers never send that part to the server.
export const webBase = () => !native && !hosted && typeof location !== 'undefined' && /^https?:$/.test(location.protocol) ? location.origin + location.pathname.replace(/index\.html$/, '') : S.set.web || WEB || '';
export const linkTo = code => webBase() ? webBase() + '#' + code.replace(/^(?:nekuno|cocuyo):/, '') : '';
const entropy = q => { let h = 0; for (let j = 0; j < 4; j++) { const p = m.P[q * 4 + j]; h -= p * Math.log(p + 1e-6); } return h; };

/* ---------- letters and conversations ---------- */
// Adults only: phones refuse to store or pass on a light without an adult birth year.
const grown = u => u.born > 1900 && new Date().getFullYear() - u.born >= 18;
// With no server in between, every phone has to be its own doorman. Anything that is not exactly a message we know is dropped.
const five = (l, max) => Array.isArray(l) && l.length === 5 && l.every(x => Number.isInteger(x) && x >= 0 && x < max), text = (x, n) => typeof x === 'string' ? x.replace(/[\u0000-\u0008\u000b-\u001f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, n) : '', int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
export function clean(o, c) {
  if (!o || typeof o !== 'object' || typeof o.i !== 'string' || o.i.length > 24) return null; const m = { i: o.i, t: o.t, at: Number.isFinite(o.at) ? Math.max(1.76e12, Math.min(o.at, Date.now())) : Date.now() }, first = !c.msgs.length;
  if (first && !['flash', 'dare', 'bunch'].includes(o.t) && !(o.t === 'see' && o.s === 2 && S.sent[o.g])) return null; const find = s => c.msgs.find(x => x.t === 'mind' && x.g === o.g && x.s === s), tok = token;
  if (o.t === 'flash') { m.x = text(o.x, 240); return m.x.trim() ? m : null; } if (o.t === 'msg') { m.x = text(o.x, 4000); return m.x.trim() ? m : null; }
  if (o.t === 'letter') { m.x = text(o.x, 4000); m.w = Number.isFinite(o.w) ? Math.max(1.76e12, Math.min(o.w, Date.now())) : Date.now(); return m.x.trim() ? m : null; }
  if (o.t === 'see') { if (!int(o.s, 0, 2) || !tok(o.g)) return null; m.g = o.g; m.s = o.s; m.x = text(o.x, 700); return m.x.trim() ? m : null; }
  if (o.t === 'deck') { if (!tok(o.g) || typeof o.d !== 'string' || o.d.length > 12) return null; m.g = o.g; m.d = o.d; return m; }
  if (o.t === 'bunch') { const f = Array.isArray(o.f) ? [...new Set(o.f.filter(x => nat(x, E.NF)))].slice(0, 12) : []; if (!f.length) return null; m.f = f; m.x = first ? '' : text(o.x, 240); return m; }
  if (o.t === 'dare') { if (!int(o.of, 1, 5) || !int(o.hit, 0, o.of)) return null; return { ...m, hit: o.hit, of: o.of, x: text(o.x, 240) }; }
  if (o.t === 'mind') { if (typeof o.g !== 'string' || o.g.length > 16 || !int(o.s, 1, 3) || find(o.s)) return null; m.g = o.g; m.s = o.s; if (o.s === 1) { if (!five(o.q, E.NQ) || !five(o.a, 4)) return null; m.q = o.q.slice(); m.a = o.a.slice(); return m; } const a = find(o.s - 1); if (!a || !a.me || !five(o.gs, 4)) return null; m.gs = o.gs.slice(); if (o.s === 2) { if (!five(o.a, 4)) return null; m.a = o.a.slice(); } return m; }
  return null;
}
export const chat = id => S.chats[id] || (S.chats[id] = { msgs: [], unread: 0, state: 'new', at: 0 });
export function send(id, body) { // body: {t, ...}
  const c = chat(id), msg = { i: hex(rand(6)), at: Date.now(), ...body }; G.pinned.add(id); const wire = { ...msg }; if (c.state === 'new' || !c.msgs.length) wire.me = myLight(); const { id: env } = G.compose(id, wire); if (body.t !== 'ghost') { c.msgs.push({ ...msg, me: 1, env, ok: G.peers.has(id) ? 2 : board && board.up ? 1 : 0 }); c.at = msg.at; if (c.state === 'new') c.state = 'sent'; else if (c.state === 'got') c.state = 'open'; } if (hub && !G.peers.has(id)) hub.knock(id); persist('chats'); bump(); return msg;
}
function receive(by, o, env) {
  if (!o || typeof o !== 'object') return; if (o.t === 'v') { if (o.me instanceof Uint8Array) G.addLight(o.me); if (S.people.has(by)) fire('veil', by, o); return; }
  const known = S.chats[by] || { msgs: [], state: 'new', unread: 0, at: 0 }, msg = clean(o, known); if (!msg) return; if (o.me instanceof Uint8Array) G.addLight(o.me); if (msg.t === 'see' && msg.s === 2 && S.sent[msg.g] && !known.msgs.some(x => x.t === 'see' && x.g === msg.g)) { const c = chat(by), l = S.sent[msg.g]; c.state = 'open'; c.msgs.push({ i: 'l' + msg.g, t: 'see', s: 1, g: msg.g, x: l.x, at: l.at, me: 1, ok: 1 }); } if (!S.people.has(by)) return; const c = chat(by); if (c.msgs.some(x => x.i === o.i)) return;
  if (c.state === 'got' && c.msgs.filter(x => !x.me).length >= 1 && !c.msgs.some(x => x.me)) return; // one flash until you answer: nobody can flood a stranger
  c.msgs.push(msg); c.msgs.sort((a, b) => a.at - b.at); if (c.msgs.length > 2000) c.msgs = c.msgs.slice(-2000); c.at = Date.now(); c.unread++; if (c.state === 'new') c.state = 'got'; else if (c.state === 'sent') c.state = 'open'; G.pinned.add(by); S.flags.mailSince = Math.floor(Date.now() / 1000) - 3 * 86400; persist('chats', 'flags'); fire('message', by, msg); bump();
}
export function readChat(id) { const c = S.chats[id]; if (c && c.unread) { c.unread = 0; persist('chats'); bump(); } if (hub) hub.knock(id); }
export const unread = () => Object.values(S.chats).reduce((s, c) => s + (c.unread ? 1 : 0), 0);
// Private feedback after a real conversation. It never leaves the phone as a rating of a person:
// only a blurred lesson about which dials mattered travels on.
export function rate(id, stars) { const c = chat(id); c.felt = stars; const p = S.people.get(id); if (p) { const a = X.post.mu, b = card(p).post.mu, t = S.me.taste ? S.me.taste.slice() : new Array(K).fill(0); for (let k = 0; k < K; k++) t[k] = Math.max(-1, Math.min(1, t[k] + .18 * (stars - 3) / 2 * Math.max(-1.5, Math.min(1.5, a[k] * b[k] * 2)))); S.me.taste = t; } dirtyMatch++; persist('me', 'chats'); publish(); bump(); }

// Tells the Android side which mailbox labels to look for while the app is closed. Labels only, never content.
export function syncWatch() { if (!native || !G) return; call('watch', JSON.stringify({ on: !!S.set.notify && !!S.set.net, tags: G.myTags(), relays: [...new Set([...(board ? board.r.filter(r => r.up).map(r => r.kind === 'mqtt' ? 'mqtt+' + r.url : r.url) : []), ...(S.set.relays || []), ...RELAYS])].slice(0, 6), since: Math.floor(Date.now() / 1000) })); }

/* ---------- making questions ---------- */
export function forge(t, a) { const q = packQuestion({ t, a }, sk, pk), r = G.addQuestion(q); if (r) { r.mine = true; G.endorse(r.h); } return r; }
export const forged = () => [...G.questions.values()].filter(q => !isWild(q) && !(S.flags.hiddenQ || {})[q.h]); export function hideQuestion(h) { S.flags.hiddenQ = { ...(S.flags.hiddenQ || {}), [h]: 1 }; G.questions.delete(h); db.del('questions', h).catch(() => { }); persist('flags'); bump(); }
export function tally(h) { const n = [0, 0, 0, 0]; for (const p of S.people.values()) { const e = p.u.extra && p.u.extra[h]; if (e) n[e.a]++; } if (S.me.extra[h]) n[S.me.extra[h].a]++; return n; }

/* ---------- nets: a saved search that watches for new arrivals ---------- */
export let netTest = null; export const setNetTest = f => { netTest = f; }; function checkNets(id) { if (!netTest) return; const p = S.people.get(id); if (!p || p.fake) return; for (const n of S.nets) if (netTest(p, n.f)) { n.hits = [...(n.hits || []), id].slice(-20); persist('nets'); fire('net', n, p); break; } }

/* ---------- practice souls: invented, labelled, never shared with anyone ---------- */
export function practice(make) { for (const [id, p] of S.people) if (p.fake) S.people.delete(id); if (S.set.practice) for (const u of make(m)) S.people.set(u.id, { id: u.id, u, rec: { u, met: 0, first: 0 }, y: null, c: {}, fake: true }); rankSoon(30); bump(); }
export const real = () => [...S.people.values()].filter(p => !p.fake);

// Another tab took over: write everything down, hang up, and touch nothing any more.
export async function sleep() { await flush(); asleep = true; clearTimeout(noteT); if (board) board.stop(); if (hub) hub.stop(); for (const p of [...G.peers.values()]) p.drop(); clearInterval(connect.t); }

/* ---------- never losing it ---------- */
// Two sentences are the key. Whatever changes is written down again after a moment, sealed, and handed to notice boards and to
// every phone this one meets. The newest version says which device it came from, so one light is never in two places at once.
let own = [], sums = {}, noteT = null, lastNote = 0, dirty = false, hunting = null, woke = Date.now();
export const mySentences = () => sentences(ent), myEnt = () => ent, myCode = () => 'nekuno:' + b64u(cat(Uint8Array.of(5), ent)), isMe = e => hex(e) === hex(ent), where = () => native ? 'phone' : typeof innerWidth !== 'undefined' && innerWidth < 720 ? 'phone browser' : 'computer';
const lightOf = id => { const p = S.people.get(id); return p && !p.fake && p.rec ? p.rec.bytes : null; }, friends = () => real().filter(p => S.chats[p.id] || p.rec.met).map(p => p.rec.bytes), clock = () => Math.max(Math.floor(Date.now() / 1000), (S.flags.lead || 0) + 1, ...own.map(s => s.at + 1)), digest = s => hex(H('sum', s)).slice(0, 16);
const steady = f => { const { seq, noted, keepers, lead, mailSince, sp, back, ...rest_ } = f; return rest_; }, coreNow = () => JSON.stringify(P.core({ ...S, flags: steady(S.flags) }));
export const allOfMe = () => P.everything(S, D, friends(), dev);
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
export const hurry = () => { if (dirty && Date.now() - lastNote > 20000) note(true); }, hurryUp = () => { if (dirty) note(); };
// Android keeps one more copy where a reinstall can find it, and the picture in the gallery grows with you.
let outT = null; const outside = () => {
  if (!native) return; clearTimeout(outT); outT = setTimeout(async () => {
    if (asleep) return; const a = allOfMe(); call('keep', b64(P.hide(new Uint8Array(24), ent, a))); const pic = await db.get('kv', 'pic').catch(() => null); if (!pic || !pic.uri || Date.now() - pic.at < 36e5) return;
    if (call('updatePicture', pic.uri, b64(P.hide(pic.jpg, ent, a)))) db.put('kv', 'pic', { ...pic, at: Date.now() }).catch(() => { }); else { db.del('kv', 'pic').catch(() => { }); S.flags.pic = 0; persist('flags'); bump(); } // it was deleted from the gallery
  }, 1200);
};
export const picture = jpg => P.hide(jpg, ent, allOfMe()), pictureSaved = (jpg, uri) => { S.flags.pic = Date.now(); persist('flags'); if (uri) db.put('kv', 'pic', { jpg, uri, at: Date.now() }).catch(() => { }); bump(); };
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
function unfold(list) { let o = null, at = 0; for (const x of list) { const s = x.s ? JSON.parse(x.s) : null, c = x.c ? JSON.parse(x.c) : {}; if (!o) { o = { core: s, chats: c, lights: [...(x.l || [])] }; at = s ? x.at : 0; continue; } if (s) { o.core = o.core ? P.merge(o.core, s, at, x.at) : s; at = Math.max(at, x.at); } for (const id in c) o.chats[id] = P.mergeChat(o.chats[id], c[id]); o.lights.push(...(x.l || [])); } return o || { core: null, chats: {}, lights: [] }; }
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
  asleep = true; Object.values(timers).forEach(clearTimeout); clearTimeout(noteT); const d = await db.get('kv', 'dev'); await db.wipe(); if (d) await db.put('kv', 'dev', d); await db.put('kv', 'ent', e); if (claim) await db.put('kv', 'own', [claim]); const f = o.core.flags || {}; for (const k of P.CORE) if (o.core[k] !== undefined && k !== 'flags') await db.put('kv', k, o.core[k]); await db.put('kv', 'flags', { ...f, on: f.on || Date.now(), lead: at, back: Date.now() }); await db.put('kv', 'chats', o.chats);
  for (const b of o.lights) try { const u = unpack(b); await db.put('lights', u.id, { b, first: mins(), met: (f.met || {})[u.id] || 0, got: mins() }); } catch { }
}
// The light lives on another device now, and this one starts with an empty page.
export async function startOver() { asleep = true; if (board) board.stop(); if (hub) hub.stop(); await db.wipe(); call('keep', ''); }
export function extinguish() {
  const b = pack({ name: '', ans: {}, gone: true }, sk, Math.max(mins(), S.flags.seq || 0) + 1), at = clock(), gone = own.map(s => P.slip(D, s.n, at, null)); G.relay({ k: 'lt', r: [b] }); if (gone.length) G.relay({ k: 'kc', o: 1, c: gone.map(P.wire) }); G.own = []; if (board) { board.pubLight(sk, null); for (const r of board.r) if (r.up && r.kind === 'nostr') for (const s of gone) r.keep(s); board.forget(D); } clearTimeout(noteT); asleep = true;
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
const idOf = d => d.id || (d.id = doorId(unhex(d.k))), keys = () => S.doors.map(d => ({ id: idOf(d), key: unhex(d.k) })), sealed = () => !!(S.me.sealed && S.doors.length);
// Four marks travel in every light: real ones for the doors you hold, steady filler for the rest, so nobody can count your doors.
function marks() { return cat(...[0, 1, 2, 3].map(i => S.doors[i] ? doorTag(unhex(S.doors[i].k), pk) : H('filler', sk, String(i)).slice(0, 6))); }
function redoor() { G.setDoors(keys()); persist('doors', 'me'); publish(true); if (hub) hub.setRooms(rooms()); bump(); }
export function openDoor(n) { return joinDoor({ k: hex(rand(16)), n: text(n, 40).trim(), by: S.me.name, mine: 1 }); }
export function joinDoor(d) { const had = S.doors.find(x => x.k === d.k); if (had) return had; if (S.doors.length >= 4) return null; const x = { k: d.k, n: d.n, by: d.by || '', mine: d.mine, at: Date.now(), fresh: 0 }; S.doors = [...S.doors, x]; redoor(); return x; }
export function leaveDoor(k) { S.doors = S.doors.filter(d => d.k !== k); if (!S.doors.length) S.me.sealed = false; redoor(); } export function seal(v) { S.me.sealed = v; redoor(); }
export const doorCode = d => 'nekuno:' + b64u(cat(Uint8Array.of(4), enc({ k: unhex(d.k), n: d.n, by: S.me.name }))), doorPart = d => ({ k: unhex(d.k), n: d.n, by: S.me.name });
export const inside = (p, d) => !!(p.rec && p.rec.doors && p.rec.doors.includes(idOf(d))), members = d => real().filter(p => inside(p, d)); export const wall = d => [...G.posts.values()].filter(p => p.d === idOf(d)).sort((a, b) => a.at - b.at); export const post = (d, x) => G.say(idOf(d), x);
export { idOf as doorIdOf };

/* ---------- reasons ---------- */
// What two people share that is actually worth mentioning. "We both like music" is a census, not a reason.
export function reasons(p, max = .36) { const o = [], a = S.me.ans, b = p.u.ans; for (const q in b) { const x = a[q]; if (!x || x.a !== b[q].a || S.me.hidden[q]) continue; const r = m.P[q * 4 + x.a]; if (r <= max) o.push({ q: +q, a: x.a, p: r }); } for (const i in p.u.kept || {}) if (S.me.kept[i] && m.F[i] <= max) o.push({ f: +i, p: m.F[i] }); return o.sort((x, y) => x.p - y.p); }
// One introduction a night, and only if there is a reason nobody could call a coincidence.
export function tonight() {
  const n = nightNo(); if (S.intro.n === n) return S.intro.id && S.people.has(S.intro.id) ? S.people.get(S.intro.id) : null; const R = real(); if (!S.ready || !R.length || answered() < 10) return null; const seen = S.flags.intros || {}, seek = S.me.seek[0] || 'love'; let best = null;
  for (const p of R) { if (seen[p.id] || (S.chats[p.id] && S.chats[p.id].msgs.length) || (S.veil[p.id] && Object.keys(S.veil[p.id].want || {}).length)) continue; const w = reasons(p).slice(0, 3); if (!w.length) continue; const one = E.together(w.map(x => x.p)); if (R.length > 12 && one < R.length * 2) continue; const v = Math.log(one) + fit(p, seek).score / 30; if (!best || v > best.v) best = { v, p }; }
  S.intro = { n, id: best ? best.p.id : null, of: R.length }; if (best) { S.flags.intros = Object.fromEntries([...Object.entries(seen).slice(-400), [best.p.id, n]]); persist('flags'); } persist('intro'); return best ? best.p : null;
}
// How the people this phone has really met answered one question, by age and by gender.
export function crowd(q) { const A = [[0, 0, 0, 0], [0, 0, 0, 0]], W = [[0, 0, 0, 0], [0, 0, 0, 0]], all = [0, 0, 0, 0], y = new Date().getFullYear(); for (const p of S.people.values()) { const a = p.u.ans[q]; if (!a || p.fake) continue; all[a.a]++; if (p.u.born) A[y - p.u.born > 30 ? 1 : 0][a.a]++; if (p.u.gender === 1 || p.u.gender === 2) W[p.u.gender - 1][a.a]++; } return { all, groups: [{ k: 'age', names: ['people up to 30', 'people over 30'], c: A }, { k: 'gender', names: ['women', 'men'], c: W }] }; }
export const setVis = (q, v) => { if (v) S.me.hidden[q] = v; else delete S.me.hidden[q]; persist('me'); publish(); fire('vis'); bump(); };
/* ---------- opening what somebody sent ---------- */
// Everything inside a gift becomes part of the conversation with its giver, so nothing gets lost if you close the page.
export function unwrap(g) {
  if (!g || !g.u || g.u.id === myId()) return null; const id = g.u.id, mark = id.slice(0, 12) + (g.at || (g.e && g.e.i) || (g.d && g.d.i) || ''); meet(g.l, false); if (!S.people.has(id)) S.people.set(id, { id, u: g.u, rec: { u: g.u, met: 0, first: mins(), bytes: g.l }, y: null, c: {}, fake: false }); if ((S.flags.unwrapped || []).includes(mark)) return id; S.flags.unwrapped = [...(S.flags.unwrapped || []), mark].slice(-60); const c = chat(id), put = m => { if (!c.msgs.some(x => x.i === m.i)) c.msgs.push({ at: Date.now(), ...m }); }; if (!c.msgs.length) c.gift = 1;
  if (g.n && g.n.trim()) put({ i: 'n' + mark, t: 'msg', x: g.n }); if (g.b && g.b.length) put({ i: 'b' + mark, t: 'bunch', f: g.b, x: '' }); if (g.e) put({ i: 'e' + g.e.i, t: 'see', s: 1, g: g.e.i, x: g.e.x }); if (g.d) put({ i: 'c' + g.d.i, t: 'deck', g: g.d.i, d: g.d.k }); if (c.msgs.length) { if (c.state === 'new') c.state = 'open'; c.at = Date.now(); } else delete S.chats[id]; G.pinned.add(id); persist('chats', 'flags'); bump(); return id;
}
// The first words to someone who only knows you from a link have to be a flash, like any other hello.
export const firstWord = id => { const c = S.chats[id]; return !c || !c.msgs.some(m => !['yes', 'cards'].includes(m.t)) || (c.gift && !c.msgs.some(m => m.me)); };
export { native, call, onNative, E, b64, unb64, hex };