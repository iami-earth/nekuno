// Identity, signatures and sealed envelopes. Primitives come from the audited "noble" libraries.
import { secp256k1, schnorr } from '@noble/curves/secp256k1.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { chacha20poly1305 } from '@noble/ciphers/chacha.js';
import { te, cat, rand, hex, enc, dec, eq } from './bytes.js';

export const H = (tag, ...parts) => sha256(cat(te.encode('cocuyo:' + tag + ':'), ...parts.map(p => typeof p === 'string' ? te.encode(p) : p)));
export const newSecret = () => { for (;;) { const k = rand(32); if (secp256k1.utils.isValidSecretKey(k)) return k; } };
// A valid secret key made from any 32 bytes: the same bytes always give the same key.
export const secretFrom = b => { for (let k = b; ; k = sha256(k)) if (secp256k1.utils.isValidSecretKey(k)) return k; };
export const pub = sk => schnorr.getPublicKey(sk);
export const sign = (msg32, sk) => schnorr.sign(msg32, sk);
export const verify = (sig, msg32, pk) => { try { return schnorr.verify(sig, msg32, pk); } catch { return false; } };
export const shared = (sk, pk) => secp256k1.getSharedSecret(sk, cat(Uint8Array.of(2), pk)).slice(1);
const kdf = (ikm, info, len = 32, salt) => hkdf(sha256, ikm, salt, te.encode('cocuyo/' + info), len);
const Z = new Uint8Array(12);

// Sealed for one person: outsiders see random bytes; the recipient learns (and can be sure of) who wrote it.
export function seal(sk, to, obj) {
  const e = newSecret(), s1 = shared(e, to), k1 = kdf(s1, 'who'), who = chacha20poly1305(k1, Z).encrypt(pub(sk));
  const body = enc(obj), size = Math.max(160, Math.ceil((body.length + 2) / 128) * 128), pad = new Uint8Array(size); pad[0] = body.length >> 8; pad[1] = body.length & 255; pad.set(body, 2);
  return cat(pub(e), who, chacha20poly1305(kdf(cat(s1, shared(sk, to)), 'body'), Z).encrypt(pad));
}
export function open(sk, box) {
  try {
    const s1 = shared(sk, box.subarray(0, 32)), from = chacha20poly1305(kdf(s1, 'who'), Z).decrypt(box.subarray(32, 80));
    const pad = chacha20poly1305(kdf(cat(s1, shared(sk, from)), 'body'), Z).decrypt(box.subarray(80)); return { from, obj: dec(pad.subarray(2, 2 + (pad[0] << 8 | pad[1]))) };
  } catch { return null; }
}
// The same envelope with one more lock: a key of the recipient that is thrown away later (see ratchet.js). Its first four bytes travel inside, next to the sender's name, so boards can't tell which letters belong together.
export function sealFresh(sk, to, key, obj) {
  const e = newSecret(), s1 = shared(e, to), who = chacha20poly1305(kdf(s1, 'who2'), Z).encrypt(cat(pub(sk), key.subarray(0, 4))), body = enc(obj), size = Math.max(160, Math.ceil((body.length + 2) / 128) * 128), pad = new Uint8Array(size); pad[0] = body.length >> 8; pad[1] = body.length & 255; pad.set(body, 2);
  return cat(pub(e), who, chacha20poly1305(kdf(cat(s1, shared(sk, to), shared(e, key)), 'body2'), Z).encrypt(pad));
}
// find(from, tag) gives the matching secret, or nothing when it has been thrown away already: then we know who wrote, but not what.
export function openFresh(sk, box, find) {
  try {
    const e = box.subarray(0, 32), s1 = shared(sk, e), w = chacha20poly1305(kdf(s1, 'who2'), Z).decrypt(box.subarray(32, 84)), from = w.slice(0, 32), tag = hex(w.subarray(32)), s = find(hex(from), tag); if (!s) return { from, tag, lost: true };
    const pad = chacha20poly1305(kdf(cat(s1, shared(sk, from), shared(s, e)), 'body2'), Z).decrypt(box.subarray(84)); return { from, tag, obj: dec(pad.subarray(2, 2 + (pad[0] << 8 | pad[1]))) };
  } catch { return null; }
}
// Encrypted, mutually authenticated channel between two phones (keys from both identities + both nonces, and two keys made for this one meeting).
export function channel(sk, me, peer, nMe, nPeer, once = new Uint8Array(0)) {
  const first = hex(me) < hex(peer), k = kdf(cat(shared(sk, peer), once), 'link', 64, first ? cat(nMe, nPeer) : cat(nPeer, nMe)), kt = first ? k.slice(0, 32) : k.slice(32), kr = first ? k.slice(32) : k.slice(0, 32); let nt = 0, nr = 0;
  const n = c => { const b = new Uint8Array(12); new DataView(b.buffer).setUint32(8, c); return b; };
  return { seal: obj => chacha20poly1305(kt, n(nt++)).encrypt(enc(obj)), open: b => dec(chacha20poly1305(kr, n(nr++)).decrypt(b)) };
}
// Symmetric box for public notice boards: the key is derived from the topic name, so relays only see noise.
export const topic = name => hex(H('topic3', name)).slice(0, 32);
export const topicSeal = (name, obj) => { const n = rand(12); return cat(n, chacha20poly1305(H('topic-key', name), n).encrypt(enc(obj))); };
export const topicOpen = (name, b) => { try { return dec(chacha20poly1305(H('topic-key', name), b.subarray(0, 12)).decrypt(b.subarray(12))); } catch { return null; } };
export const mailTag = (pk, week) => hex(H('mail3', pk, String(week))).slice(0, 32);
export const lock = (key, bytes) => { const n = rand(12); return cat(n, chacha20poly1305(key, n).encrypt(bytes)); };
export const unlock = (key, b) => { try { return chacha20poly1305(key, b.subarray(0, 12)).decrypt(b.subarray(12)); } catch { return null; } };
export { eq, sha256 };
