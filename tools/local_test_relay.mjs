// Ephemeral in-memory Nostr relay on 127.0.0.1 for zero-leak local Nek.uno testing.
// Seeds 6 realistic local-only peers (6q, 12q, 20q, 30q, 45q) and prints READY <port> <peer_pubkeys_json>.
import { WebSocketServer } from 'ws';
import { schnorr } from '@noble/curves/secp256k1.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { newSecret, pub, H, topic } from '../src/crypto.js';
import { hex, b64 } from '../src/bytes.js';
import { pack, mins } from '../src/light.js';
import * as E from '../src/engine.js';
import * as Shelf from '../src/shelf.js';

const m = E.newModel(), r = E.rng(20270102);
const SIX = [6, 48, 0, 74, 62, 22], NEXT6 = [36, 90, 106, 200, 231, 238];
const rest = Array.from({ length: E.NQ }, (_, i) => i).filter(i => !SIX.includes(i) && !NEXT6.includes(i));

// Build coherent answers matching the test persona's Intro Six & Next Six choices (choice 0) using engine posterior!
const baseTwin = {};
for (const q of [...SIX, ...NEXT6]) baseTwin[q] = { a: 0, acc: E.defaultAccept(m, q, 0), w: 2 };
const twinPost = E.infer(m, baseTwin);
function makeAns(count, mode) {
  const ans = {}, qs = [...SIX, ...NEXT6, ...rest].slice(0, count);
  const p = new Float64Array(4);
  for (const q of qs) {
    let a;
    if (mode === 'twin') {
      if (SIX.includes(q) || NEXT6.includes(q)) a = 0;
      else { E.predict(m, twinPost, q, p); a = p.indexOf(Math.max(...p)); }
    } else if (mode === 'clash') {
      a = (q % 2) ? 2 : 3;
    } else {
      a = q % 4;
    }
    const acc = mode === 'clash' ? (1 << a) : (mode === 'twin' ? (E.defaultAccept(m, q, a) | (1 << 0)) : E.defaultAccept(m, q, a));
    ans[q] = { a, acc, w: mode === 'twin' ? 2 : 1 };
  }
  return ans;
}

const specs = [
  { name: 'Maya', born: 1995, city: 151, line: 'Late-night walks and warm tea.', count: 30, mode: 'twin' },
  { name: 'Leo', born: 1993, city: 151, line: 'Always building something small.', count: 12, mode: 'twin' },
  { name: 'Sora', born: 1996, city: 151, line: 'New here, looking for kind minds.', count: 6, mode: 'twin' },
  { name: 'Nadia', born: 1992, city: 155, line: 'Books, bicycles, and honest talks.', count: 45, mode: 'twin' },
  { name: 'Hugo', born: 1990, city: 152, line: 'Loud concerts and bold bets.', count: 20, mode: 'clash' },
  { name: 'Mei', born: 1997, city: 0, line: 'Drawing fireflies at midnight.', count: 30, mode: 'mixed' },
];

const store = [];
const seededPks = [];
const now = Math.floor(Date.now() / 1000);
const today = Shelf.dayNo();

for (const s of specs) {
  const sk = newSecret(), pk = pub(sk), pkh = hex(pk);
  seededPks.push(pkh);
  const ans = makeAns(s.count, s.mode);
  const l = pack({ name: s.name, born: s.born, gender: 1, wants: 30, seek: ['friend', 'love'], city: s.city, langs: ['en', 'es', 'zh'], line: s.line, prompts: [], ans, wear: [], seq: mins() }, sk, mins());
  // Mine real PoW so Shelf.worked() accepts it verbatim
  const g = Shelf.work(l, today, Shelf.WORK);
  let res; do { res = g.next(); } while (!res.done);
  const w = res.value;
  const X = E.person(m, ans);
  const names = Shelf.mine({ pk, mu: X.post.mu, n: s.count, land: 'DE', lamp: '' });
  const rec = Shelf.record.open(sk, l, w, today, names, 0);
  const pubHex = hex(schnorr.getPublicKey(rec.sk));
  const tags = [['d', rec.d], ['expiration', String(now + Shelf.LIFE)], ...rec.xs.map(x => ['x', x])];
  const content = b64(rec.box);
  const id = sha256(new TextEncoder().encode(JSON.stringify([0, pubHex, now, 30078, tags, content])));
  const ev = { id: hex(id), pubkey: pubHex, created_at: now, kind: 30078, tags, content, sig: hex(schnorr.sign(id, rec.sk)) };
  store.push(ev);
}

const wss = new WebSocketServer({ host: '127.0.0.1', port: 0 });
wss.on('listening', () => {
  const { port } = wss.address();
  console.log('READY ' + JSON.stringify({ port, seeded: seededPks.length, pks: seededPks }));
});
wss.on('connection', ws => {
  ws.on('message', raw => {
    let msg; try { msg = JSON.parse(String(raw)); } catch { return; }
    if (msg[0] === 'REQ') {
      const subId = msg[1], filters = msg.slice(2);
      for (const ev of store) {
        const match = filters.some(f => {
          if (f.kinds && !f.kinds.includes(ev.kind)) return false;
          if (f['#x'] && !ev.tags.some(t => t[0] === 'x' && f['#x'].includes(t[1]))) return false;
          return true;
        });
        if (match) ws.send(JSON.stringify(['EVENT', subId, ev]));
      }
      ws.send(JSON.stringify(['EOSE', subId]));
    } else if (msg[0] === 'EVENT') {
      const ev = msg[1];
      store.push(ev);
      ws.send(JSON.stringify(['OK', ev.id, true, '']));
    }
  });
});
