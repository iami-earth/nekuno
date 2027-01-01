// A notice board anybody can run: a small Nostr relay that only knows the four kinds of note Nek.uno puts up.
// It sees sealed noise. It writes down no addresses, keeps notes until their date, and throws the oldest away when it is full.
// It can also ring a phone whose browser is closed: the browser makes up an address for that, the phone leaves it here beside the numbers of its own
// letter boxes, and when a letter for one of them is hung up, the address gets an empty push. No name, no text, and nobody here knows who it is.
//   node board/server.mjs        PORT=3127 HOST=127.0.0.1 STORE=./notes.jsonl MAXMB=80 RING=1 CONTACT=https://nek.uno/
// Put a web server with https in front of it (see README.md in this folder) and add wss://your.address/board in Settings, Your own notice boards.
import http from 'node:http'; import fs from 'node:fs'; import crypto from 'node:crypto'; import path from 'node:path'; import { WebSocketServer } from 'ws'; import { schnorr } from '@noble/curves/secp256k1.js'; import { sha256 } from '@noble/hashes/sha2.js';
const env = process.env, PORT = +env.PORT || 3127, HOST = env.HOST || '127.0.0.1', STORE = env.STORE || './notes.jsonl', MAX = (+env.MAXMB || 80) * 1e6;
const LIVE = 21077, KEPT = 4277, SHELF = 30078, GONE = 5, DAY = 86400, LONGEST = 400 * DAY, BIG = 128 * 1024;
const now = () => Math.floor(Date.now() / 1000), hx = (s, n) => typeof s === 'string' && s.length === n && /^[0-9a-f]+$/.test(s), unhex = s => Uint8Array.from(Buffer.from(s, 'hex')), tag = (e, k) => (e.tags.find(t => t[0] === k) || [])[1], xs = e => e.tags.filter(t => t[0] === 'x').map(t => t[1]);

/* ----- the notes ----- */
const notes = new Map(), byX = new Map(), byWho = new Map(), byPlace = new Map(); let bytes = 0, lines = 0, out = null;
const into = (m, k, e) => { let s = m.get(k); if (!s) m.set(k, s = new Set()); s.add(e); }, from = (m, k, e) => { const s = m.get(k); if (s && s.delete(e) && !s.size) m.delete(k); };
const place = e => `${e.kind}:${e.pubkey}:${tag(e, 'd') || ''}`, size = e => e.content.length + 420, until = e => Math.min(+tag(e, 'expiration') || now() + 30 * DAY, now() + LONGEST);
function put(e) { notes.set(e.id, e); bytes += size(e); for (const x of xs(e)) into(byX, x, e); into(byWho, e.pubkey, e); if (e.kind === SHELF) byPlace.set(place(e), e); }
function drop(e) { if (!notes.delete(e.id)) return; bytes -= size(e); for (const x of xs(e)) from(byX, x, e); from(byWho, e.pubkey, e); if (e.kind === SHELF && byPlace.get(place(e)) === e) byPlace.delete(place(e)); }
const older = (a, b) => a.created_at < b.created_at || (a.created_at === b.created_at && a.id > b.id);
// -> '' when it was taken, or the reason why not
function take(e, fresh = true) {
  if (e.kind === GONE) { for (const t of e.tags) if (t[0] === 'a') { const o = byPlace.get(t[1]); if (o && o.pubkey === e.pubkey && o.created_at <= e.created_at) drop(o); } else if (t[0] === 'e') { const o = notes.get(t[1]); if (o && o.pubkey === e.pubkey) drop(o); } if (fresh) write(e); return ''; }
  if (notes.has(e.id)) return ''; e.till = e.till || until(e); if (e.till <= now()) return 'expired'; if (e.kind === SHELF) { const o = byPlace.get(place(e)); if (o) { if (!older(o, e)) return 'a newer one is here'; drop(o); } }
  put(e); if (fresh) write(e); if (bytes > MAX) for (const o of notes.values()) { if (bytes < MAX * .95) break; drop(o); } return '';
}
const write = e => { lines++; if (out) out.write(JSON.stringify(e) + '\n'); else behind = true; };
// A full disk is no reason to stop: the board goes on from memory and tries to write again every minute.
let behind = false; const pen = () => { const o = out = fs.createWriteStream(STORE, { flags: 'a', mode: 0o600 }); o.on('error', e => { if (out !== o) return; console.error('the notes are not being written:', e.code || e.message); out = null; behind = true; setTimeout(() => { tidy(); if (!out) pen(); }, +env.TIDY || 60000); }); };
function tidy() {
  const t = now(); for (const e of [...notes.values()]) if (e.till <= t) drop(e); if (!behind && lines <= notes.size * 2 + 500) return; const f = STORE + '.new';
  try { fs.writeFileSync(f, [...notes.values()].map(e => JSON.stringify(e) + '\n').join(''), { mode: 0o600 }); fs.renameSync(f, STORE); const o = out; pen(); if (o) o.end(); lines = notes.size; behind = false; } catch (e) { console.error('the notes could not be tidied:', e.code || e.message); try { fs.unlinkSync(f); } catch { } }
}
if (fs.existsSync(STORE)) for (const l of fs.readFileSync(STORE, 'utf8').split('\n')) if (l) try { take(JSON.parse(l), false); lines++; } catch { }
pen(); tidy(); setInterval(tidy, +env.TIDY || 600000);

/* ----- the bell ----- */
// Web Push (RFC 8030, 8292) without a payload. The key pair is made on the first start and stays in the folder of the notes.
const PUSH = /^https:\/\/(fcm\.googleapis\.com|jmt17\.google\.com|updates\.push\.services\.mozilla\.com|[\w-]+\.push\.apple\.com|[\w.-]+\.notify\.windows\.com)\//, TEST = env.PUSHTEST || '', BELLS = path.join(path.dirname(STORE), path.basename(STORE, '.jsonl') + '.bells.json'), KEYS = path.join(path.dirname(STORE), path.basename(STORE, '.jsonl') + '.key.json');
const u64 = b => Buffer.from(b).toString('base64url'), rings = env.RING !== '0', bells = new Map(), atBox = new Map(); let pushKey = null, pushPub = '', bellT = null; const passes = new Map();
if (rings) { try { pushKey = crypto.createPrivateKey({ key: JSON.parse(fs.readFileSync(KEYS, 'utf8')), format: 'jwk' }); } catch { const k = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }); pushKey = k.privateKey; try { fs.writeFileSync(KEYS, JSON.stringify(pushKey.export({ format: 'jwk' })), { mode: 0o600 }); } catch (e) { console.error('the key of the bell could not be kept:', e.code); } } const j = pushKey.export({ format: 'jwk' }); pushPub = u64(Buffer.concat([Buffer.of(4), Buffer.from(j.x, 'base64url'), Buffer.from(j.y, 'base64url')])); try { for (const b of JSON.parse(fs.readFileSync(BELLS, 'utf8'))) hangBell(b); } catch { } }
function hangBell(b) { cutBell(b.e); if (!b.x.length || b.till <= now()) return; bells.set(b.e, b); for (const x of b.x) into(atBox, x, b); }
function cutBell(e) { const b = bells.get(e); if (!b) return; bells.delete(e); for (const x of b.x) from(atBox, x, b); }
function keepBells() { clearTimeout(bellT); bellT = setTimeout(() => { for (const b of [...bells.values()]) if (b.till <= now()) cutBell(b.e); fs.writeFile(BELLS + '.new', JSON.stringify([...bells.values()].map(({ e, x, till }) => ({ e, x, till }))), { mode: 0o600 }, err => { if (!err) fs.rename(BELLS + '.new', BELLS, () => { }); }); }, 1500); }
// Whoever is asked to carry the push wants to know who sends it: a signature that is good for twelve hours.
function pass(aud) { const p = passes.get(aud); if (p && p.till > now() + 3600) return p.t; const till = now() + 12 * 3600, h = u64(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' + u64(JSON.stringify({ aud, exp: till, sub: env.CONTACT || 'https://nek.uno/' })), t = h + '.' + u64(crypto.sign('sha256', Buffer.from(h), { key: pushKey, dsaEncoding: 'ieee-p1363' })); passes.set(aud, { t, till }); return t; }
// A letter for somebody whose page is closed. Once a minute at most, and forty times a day. Three rings that nobody follows are enough: then once a day, until the page is opened again.
async function ringFor(e) {
  for (const x of xs(e)) for (const b of atBox.get(x) || []) {
    if ([...(bell.get('x' + x) || [])].some(s => !s.slow)) continue; const t = Date.now(), d = Math.floor(t / 864e5); if (b.day !== d) { b.day = d; b.n = 0; } if (t - (b.last || 0) < (TEST ? 300 : 60000) || b.n >= 40 || (b.miss >= 3 && t - b.last < (TEST ? 1500 : 20 * 36e5))) continue; b.last = t; b.n++; b.miss = (b.miss || 0) + 1;
    try { const r = await fetch(b.e, { method: 'POST', headers: { TTL: String(3 * DAY), Urgency: 'high', Topic: 'letter', Authorization: `vapid t=${pass(new URL(b.e).origin)}, k=${pushPub}` }, signal: AbortSignal.timeout(15000), redirect: 'error' }); if (r.status === 404 || r.status === 410) { cutBell(b.e); keepBells(); } } catch { }
  }
}
// ['BELL'] asks for the key, ['BELL', key, { e: address, x: my letter boxes }] hangs one up or, with no boxes, takes it down.
function bellFor(s, m) {
  if (!rings) return say(s, ['BELL', '']); const o = m[2]; if (!o) return say(s, ['BELL', pushPub]); const e = o.e, ok = m[1] === pushPub && typeof e === 'string' && e.length < 1200 && (PUSH.test(e) || (TEST && e.startsWith(TEST))) && Array.isArray(o.x) && o.x.length <= 60 && o.x.every(x => hx(x, x && x.length) && x.length >= 16 && x.length <= 64); if (!ok) return say(s, ['BELL', pushPub, false]);
  if (!o.x.length) cutBell(e); else { if (!bells.has(e) && bells.size >= 50000) return say(s, ['BELL', pushPub, false]); const had = bells.get(e); hangBell({ e, x: [...new Set(o.x)], till: now() + 200 * DAY, last: had && had.last, n: had && had.n, day: had && had.day }); } keepBells(); say(s, ['BELL', pushPub, true]);
}

/* ----- who is listening ----- */
const bell = new Map(); // x -> everybody who asked about it
const hit = (f, e) => (!f.kinds || f.kinds.includes(e.kind)) && (!f['#x'] || xs(e).some(x => f['#x'].includes(x))) && (!f.authors || f.authors.includes(e.pubkey)) && (!f.since || e.created_at >= f.since) && (!f.until || e.created_at <= f.until);
const good = f => f && typeof f === 'object' && ['#x', 'authors'].some(k => Array.isArray(f[k]) && f[k].length) && ['#x', 'authors'].every(k => !f[k] || (Array.isArray(f[k]) && f[k].length <= 600 && f[k].every(v => typeof v === 'string' && v.length <= 128))) && (!f.kinds || Array.isArray(f.kinds));
const names = q => new Set(q.flatMap(f => f['#x'] ? f['#x'].map(x => 'x' + x) : f.authors.map(a => 'a' + a)));
const say = (s, m) => { if (s.readyState === 1 && s.bufferedAmount < 8e6) s.send(typeof m === 'string' ? m : JSON.stringify(m)); };
const strip = ({ id, pubkey, created_at, kind, tags, content, sig }) => ({ id, pubkey, created_at, kind, tags, content, sig });
function hush(s, id) { const q = s.asks.get(id); if (!q) return; s.asks.delete(id); for (const n of names(q)) if (![...s.asks.values()].some(o => names(o).has(n))) from(bell, n, s); }
function found(f) { const o = new Set(); for (const v of f['#x'] || f.authors) for (const e of (f['#x'] ? byX : byWho).get(v) || []) if (e.till > now() && hit(f, e)) o.add(e); return [...o].sort((a, b) => b.created_at - a.created_at).slice(0, Math.min(500, f.limit > 0 ? f.limit : 500)); }
function spread(e) { const m = JSON.stringify(strip(e)), who = new Set(); for (const n of [...xs(e).map(x => 'x' + x), 'a' + e.pubkey]) for (const s of bell.get(n) || []) who.add(s); for (const s of who) for (const [id, q] of s.asks) if (q.some(f => hit(f, e))) say(s, `["EVENT",${JSON.stringify(id)},${m}]`); }
function check(e) {
  if (!e || typeof e !== 'object' || !hx(e.id, 64) || !hx(e.pubkey, 64) || !hx(e.sig, 128) || !Number.isInteger(e.created_at) || !Array.isArray(e.tags) || typeof e.content !== 'string') return 'invalid: not a note'; if (![LIVE, KEPT, SHELF, GONE].includes(e.kind)) return 'blocked: this board only takes notes from Nek.uno';
  if (e.tags.length > 80 || !e.tags.every(t => Array.isArray(t) && t.length < 6 && t.every(v => typeof v === 'string' && v.length < 200))) return 'invalid: tags'; if (e.created_at > now() + 1800) return 'invalid: from the future'; if (e.kind === LIVE && e.created_at < now() - 600) return 'invalid: too old'; if (e.kind === KEPT && !(+tag(e, 'expiration') > now())) return 'invalid: needs a date';
  if (Buffer.from(sha256(Buffer.from(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content])))).toString('hex') !== e.id) return 'invalid: id'; try { if (!schnorr.verify(unhex(e.sig), unhex(e.id), unhex(e.pubkey))) return 'invalid: signature'; } catch { return 'invalid: signature'; } return '';
}
const web = http.createServer((q, r) => { const info = /nostr\+json/.test(q.headers.accept || ''); r.writeHead(200, { 'content-type': info ? 'application/nostr+json' : 'text/plain; charset=utf-8', 'access-control-allow-origin': '*' }); r.end(info ? JSON.stringify({ name: 'Nek.uno notice board', description: 'Sealed notes for Nek.uno. Nobody here can read them.', supported_nips: [1, 9, 11, 40], software: 'https://github.com/iami-earth/nekuno' }) : `A notice board for Nek.uno. ${notes.size} sealed notes, ${wss.clients.size} listening. Nobody here can read them.\n`); });
const wss = new WebSocketServer({ server: web, maxPayload: BIG }), homes = new Map(); // how many come from one address, only in memory: a whole club can share one
wss.on('connection', (s, q) => {
  s.on('error', () => { }); // before anything else: a broken frame from somebody who is being sent away must not stop the board
  const home = String(q.headers['x-real-ip'] || q.socket.remoteAddress), n = (homes.get(home) || 0) + 1; if (n > 400 || wss.clients.size > 4000) return s.close(1013, 'full'); homes.set(home, n); s.asks = new Map(); s.awake = true; s.slow = /[?&]ear=1/.test(q.url || ''); s.tick = 0; /* a sleeping phone that only listens for its bell */ let room = 600, last = Date.now(); const cost = c => { const t = Date.now(); room = Math.min(600, room + (t - last) * .04); last = t; return (room -= c) > 0; };
  s.on('pong', () => { s.awake = true; }); s.on('close', () => { for (const id of [...s.asks.keys()]) hush(s, id); const k = homes.get(home) - 1; k > 0 ? homes.set(home, k) : homes.delete(home); });
  s.on('message', d => {
    s.awake = true; let m; try { m = JSON.parse(d); } catch { return; } if (!Array.isArray(m)) return;
    if (m[0] === 'EVENT') { const e = m[1], id = e && e.id; if (!cost(1 + d.length / 16384)) return say(s, ['OK', id, false, 'rate-limited: slow down']); const no = check(e); if (no) return say(s, ['OK', id, false, no]); const note = strip(e), had = notes.has(id), why = e.kind === LIVE ? '' : take(note); say(s, ['OK', id, !why, why && 'duplicate: ' + why]); if (!why && !had && e.kind !== GONE) { spread(note); if (rings && e.kind === KEPT && tag(e, 's') !== '1') ringFor(note); } }
    else if (m[0] === 'REQ') { const id = m[1], q = m.slice(2, 14); if (typeof id !== 'string' || id.length > 64) return; if (!cost(2)) return say(s, ['CLOSED', id, 'rate-limited: slow down']); if (!q.length || !q.every(good)) return say(s, ['CLOSED', id, 'invalid: ask for something by name']); hush(s, id); if (s.asks.size > 40) return say(s, ['CLOSED', id, 'error: too many questions']); s.asks.set(id, q); for (const x of names(q)) { into(bell, x, s); if (x[0] === 'x') for (const b of atBox.get(x.slice(1)) || []) b.miss = 0; } const seen = new Set(); for (const f of q) for (const e of found(f)) if (!seen.has(e.id)) { seen.add(e.id); say(s, ['EVENT', id, strip(e)]); } say(s, ['EOSE', id]); }
    else if (m[0] === 'CLOSE' && typeof m[1] === 'string') hush(s, m[1]); else if (m[0] === 'BELL' && cost(3)) bellFor(s, m);
  });
});
setInterval(() => { for (const s of wss.clients) { if (s.slow && ++s.tick % 8) continue; if (!s.awake) { s.terminate(); continue; } s.awake = false; s.ping(); } }, 30000);
web.listen(PORT, HOST, () => console.log(`board on ${HOST}:${PORT}, ${notes.size} notes`)); for (const k of ['SIGTERM', 'SIGINT']) process.on(k, () => { if (out) out.end(() => process.exit(0)); setTimeout(() => process.exit(0), 1500); });
