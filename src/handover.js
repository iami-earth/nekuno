// From Safari onto the Home Screen. An iPhone gives the icon an empty memory of its own, so somebody who puts Nek.uno there would start from nothing.
// While they do it, the address of the page ends in a key, and the icon remembers that address. The light's secret hangs on our own notice board for a day,
// locked with that key, and nowhere else. The icon fetches it once and takes it down. In an ordinary browser such an address does nothing.
import { schnorr } from '@noble/curves/secp256k1.js'; import { sha256 } from '@noble/hashes/sha2.js'; import { H, pub, secretFrom, lock, unlock } from './crypto.js'; import { KIND } from './keep.js'; import { b64, unb64, b64u, unb64u, hex, rand, te } from './bytes.js';
const LIFE = 86400, PLACE = 'home', parts = c => { const k = unb64u(c); return { key: H('home-key', k), sk: secretFrom(H('home-sign', k)), x: hex(H('home-at', k)).slice(0, 32) }; }, now = () => Math.floor(Date.now() / 1000);
const note = (sk, tags, text, at, kind = KIND) => { const pubkey = hex(pub(sk)), id = sha256(te.encode(JSON.stringify([0, pubkey, at, kind, tags, text]))); return { pubkey, created_at: at, kind, tags, content: text, id: hex(id), sig: hex(schnorr.sign(id, sk)) }; };
export const newKey = () => b64u(rand(18)), keyIn = s => { const m = /^#home-([\w-]{24})$/.exec(String(s || '')); return m ? m[1] : ''; };
export const hangUp = (c, ent, at = now()) => { const { key, sk, x } = parts(c); return note(sk, [['d', PLACE], ['x', x], ['expiration', String(at + LIFE)]], b64(lock(key, ent)), at); };
export const takeDown = (c, at = now() + 1) => { const { sk } = parts(c); return note(sk, [['a', `${KIND}:${hex(pub(sk))}:${PLACE}`]], '', at, 5); };
export function fetchHome(c, relays, { ms = 9000, Socket = globalThis.WebSocket } = {}) {
  const { key, sk, x } = parts(c), who = hex(pub(sk)); return new Promise(done => { let left = relays.length, over = false; const all = [], end = v => { if (over) return; over = true; clearTimeout(t); done(v); setTimeout(() => all.forEach(w => { try { w.close(); } catch { } }), 800); }, t = setTimeout(() => end(null), ms); if (!left) return end(null);
    for (const u of relays) { let ws; const out = () => { if (--left < 1) end(null); }; try { ws = new Socket(u); } catch { out(); continue; } all.push(ws); ws.onopen = () => ws.send(JSON.stringify(['REQ', 'h', { kinds: [KIND], '#x': [x], limit: 2 }])); ws.onerror = () => { }; ws.onclose = out;
      ws.onmessage = m => { let a; try { a = JSON.parse(m.data); } catch { return; } if (a[0] === 'EVENT' && a[2] && a[2].pubkey === who) { const b = unlock(key, unb64(a[2].content)); if (b && b.length === 12) { ws.send(JSON.stringify(['EVENT', takeDown(c)])); end(b); } } else if (a[0] === 'EOSE') { ws.onclose = null; out(); } }; } });
}
