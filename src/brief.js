// Short links. A link used to carry everything after its #, which works without any server and is 700 letters long.
// A short one ends in ten letters. They are a key: they tell where on the notice boards a sealed note hangs, and they open it.
// Whoever keeps the note sees noise and doesn't learn the letters, because the letters stay behind the #, and trying them all out is made slow.
// The letters are also a print of who signed the note, so nobody who has the link can hang something else in its place.
import { schnorr } from '@noble/curves/secp256k1.js'; import { sha256 } from '@noble/hashes/sha2.js'; import { scryptAsync } from '@noble/hashes/scrypt.js';
import { H, pub, secretFrom, lock, unlock } from './crypto.js'; import { KIND } from './keep.js'; import { b64, unb64, hex, unhex, te, cat } from './bytes.js';

export const LETTERS = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz', SIZE = 10, PLACE = 'brief', LIFE = 365 * 86400; // no 0, O, I or l: somebody may have to read it out loud
const SHAPE = new RegExp(`^\\s*(?:\\S*#|nekuno:)?([${LETTERS}]{${SIZE}})\\s*$`);
export const lettersIn = s => { const t = SHAPE.exec(String(s || '')); return t ? t[1] : ''; };
const letters = (who, salt) => { let n = BigInt('0x' + hex(H('brief', who, salt))), o = ''; for (let i = 0; i < SIZE; i++) { o += LETTERS[Number(n % 58n)]; n /= 58n; } return o; };
const doorsOf = new Map(); // the slow part is only done once per link
const keys = async c => { let k = doorsOf.get(c); if (!k) { k = await scryptAsync(te.encode(c), te.encode('nek.uno/brief/1'), { N: 16384, r: 8, p: 1, dkLen: 48, asyncTick: 12 }); doorsOf.set(c, k); } return { x: hex(k.subarray(0, 16)), key: k.subarray(16) }; };
const digest = e => sha256(te.encode(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content])));

// The same person and the same thing always make the same letters, so a link that is out in the world can be kept up to date.
export const signer = (sk, name) => secretFrom(H('brief-sign', sk, name));
export async function seal(sk, name, bytes, at, life = LIFE) {
  const s = signer(sk, name), who = pub(s), salt = H('brief-salt', sk, name).slice(0, 16), c = letters(who, salt), { x, key } = await keys(c);
  const e = { pubkey: hex(who), created_at: at, kind: KIND, tags: [['d', PLACE], ['x', x], ['expiration', String(at + life)]], content: b64(lock(key, cat(salt, bytes))) }, id = digest(e); return { c, ev: { ...e, id: hex(id), sig: hex(schnorr.sign(id, s)) } };
}
// What a note says, if it really is the one these letters stand for.
export function unseal(c, key, e) {
  try { if (!e || e.kind !== KIND || typeof e.content !== 'string' || e.content.length > 40000) return null; const b = unlock(key, unb64(e.content)); if (!b || b.length < 18) return null; const who = unhex(e.pubkey); if (letters(who, b.slice(0, 16)) !== c) return null; return schnorr.verify(unhex(e.sig), digest(e), who) ? b.slice(16) : null; } catch { return null; }
}
// Goes and gets it. Our own board is asked first; the others only when it doesn't know or doesn't answer.
export async function fetchBrief(c, relays, { patience = 1300, ms = 9000, Socket = globalThis.WebSocket } = {}) {
  const list = [...new Set(relays)].filter(u => !u.startsWith('mqtt+')).slice(0, 9); if (!list.length) return null; const { x, key } = await keys(c);
  return new Promise(done => {
    const open = new Set(); let best = null, over = false, asked = 1, left = 0; const end = () => { if (over) return; over = true; clearTimeout(slow); clearTimeout(last); for (const w of open) try { w.close(); } catch { } done(best && best.b); };
    const ask = u => { left++; let ws, gone = false; const out = () => { if (gone) return; gone = true; left--; open.delete(ws); try { ws && ws.close(); } catch { } if (best) return end(); if (asked < list.length) rest(); else if (!left) end(); };
      try { ws = new Socket(u); } catch { return setTimeout(out, 0); } open.add(ws); ws.onopen = () => ws.send(JSON.stringify(['REQ', 'b', { kinds: [KIND], '#x': [x], limit: 6 }])); ws.onerror = out; ws.onclose = out;
      ws.onmessage = m => { let a; try { a = JSON.parse(m.data); } catch { return; } if (a[0] === 'EVENT') { const b = unseal(c, key, a[2]); if (b && (!best || a[2].created_at > best.at)) best = { b, at: a[2].created_at }; } else if (a[0] === 'EOSE' || a[0] === 'CLOSED') out(); }; };
    const rest = () => { while (asked < list.length) ask(list[asked++]); }, slow = setTimeout(rest, patience), last = setTimeout(end, ms); ask(list[0]);
  });
}
