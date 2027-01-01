// The longer page behind a light: photos, your own words in your own order, your colours, your room.
// A light has to stay small enough for a QR code, so it only carries an address: 16 bytes that are the fingerprint of the page itself.
// Whoever has the light can ask its owner, or a public board, for exactly those bytes, and check that nobody changed them on the way.
// Phones never pass on other people's pages or photos. They only ever hand out their own.
import { deflateSync, inflateSync } from 'fflate'; import { chacha20poly1305 } from '@noble/ciphers/chacha.js';
import { enc, dec, hex, unhex, cat, rand } from './bytes.js'; import { H, lock, unlock } from './crypto.js'; import { plain } from './light.js'; import { isThing } from './things.js';

export const LIMIT = { name: 24, line: 150, prompt: 150, about: 1200, title: 60, text: 600, item: 80, items: 8, blocks: 10, ask: 140, caption: 90, pics: 3, room: 24 }, PIECE = 20500, SLICE = 23900, PIC = 71600, LOOKS = 9, FACE = 5600; // FACE: the first photo again, as small as it stands in a list. It travels inside the page, so that a list needs no photo.
export const len = s => [...String(s || '')].length, cut = (s, n) => { const a = [...String(s || '')]; return a.length > n ? a.slice(0, n).join('') : String(s || ''); };
const line = (s, n) => typeof s === 'string' ? cut(plain(s.slice(0, 9000)).replace(/\s+/g, ' ').trim(), n) : '', words = (s, n) => typeof s === 'string' ? cut(plain(s.slice(0, 9000).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')).replace(/\n{3,}/g, '\n\n').trim(), n) : '', arr = x => Array.isArray(x) ? x : [], is = (x, a, b) => Number.isInteger(x) && x >= a && x <= b, bin = (x, n) => x instanceof Uint8Array && x.length === n;
export const blobId = b => hex(H('blob', b)).slice(0, 32), isId = s => typeof s === 'string' && /^[0-9a-f]{32}$/.test(s);

// Pieces a page can be made of. t: a title and some text. l: a list. w: two truths and a lie. q: a question for whoever visits. f: my flowers. r: a window into my room.
const BLOCK = { t: b => { const o = ['t', line(b[1], LIMIT.title), words(b[2], LIMIT.text)]; return o[2] && o; }, l: b => { const o = ['l', line(b[1], LIMIT.title), arr(b[2]).slice(0, LIMIT.items).map(x => line(x, LIMIT.item)).filter(Boolean)]; return o[2].length && o; }, w: b => { const o = arr(b[1]).slice(0, 3).map(x => line(x, LIMIT.item)); return o.length === 3 && o.every(Boolean) && is(b[2], 0, 2) && ['w', o, b[2]]; }, q: b => { const t = line(b[1], LIMIT.ask); return t && ['q', t]; }, f: () => ['f'], r: () => ['r'] };
export const cleanRoom = r => { const at = new Set(); return arr(r).filter(x => Array.isArray(x) && isThing(x[0], x[1]) && x[0] > 99 && is(x[2], 0, 7) && is(x[3], 0, 7) && !at.has(x[2] * 8 + x[3]) && at.add(x[2] * 8 + x[3])).slice(0, LIMIT.room).map(x => [x[0], x[1], x[2], x[3]]); };
// What arrives from outside is rebuilt piece by piece. Anything that isn't exactly a page is dropped.
export function clean(o) {
  if (!o || typeof o !== 'object') return null; const p = arr(o.p).slice(0, LIMIT.pics).filter(x => x && arr(x.i).length && x.i.length < 4 && x.i.every(i => bin(i, 16)) && is(x.w, 40, 2000) && is(x.h, 40, 2000)).map(x => ({ i: x.i.map(hex), k: bin(x.k, 32) ? x.k : null, w: x.w, h: x.h, t: bin(x.t, 60) ? x.t : null, c: line(x.c, LIMIT.caption) }));
  return { l: line(o.l, LIMIT.line), q: arr(o.q).slice(0, 3).filter(x => Array.isArray(x) && is(x[0], 0, 7)).map(x => [x[0], line(x[1], LIMIT.prompt)]), a: words(o.a, LIMIT.about), b: arr(o.b).slice(0, LIMIT.blocks).map(b => Array.isArray(b) && Object.prototype.hasOwnProperty.call(BLOCK, b[0]) ? BLOCK[b[0]](b) : null).filter(Boolean), c: is(o.c, 0, LOOKS - 1) ? o.c : 0, r: cleanRoom(o.r), f: is(o.f, 0, 7) ? o.f : 0, v: cleanVoice(o.v, HELLO + 2, 5), p, ...(goodFace(o.s) ? { s: o.s } : {}) };
}
// A recording: the addresses of its pieces, the key, how long, forty bars to draw, and what kind of sound it is.
export const HELLO = 20, cleanVoice = (v, secs = 90, parts = 12) => !!v && typeof v === 'object' && Array.isArray(v.i) && v.i.length > 0 && v.i.length <= parts && v.i.every(isId) && typeof v.k === 'string' && /^[0-9a-f]{64}$/.test(v.k) && is(v.d, 1, secs) && is(v.m, 0, 3) && typeof v.w === 'string' && /^[0-9a-f]{0,64}$/.test(v.w) ? { i: v.i.slice(), k: v.k, d: v.d, w: v.w, m: v.m } : null;
const Z = new Uint8Array(12), keyOf = pk => H('page-key', pk);
// The same page always gives the same bytes and so the same address: the nonce is a fingerprint of what's inside.
export function packPage(o, pk) { const { s, ...bare } = o, x = packed(o, pk); return x || !s ? x : packed(bare, pk); } // a page that is full does without the small picture
function packed(o, pk) { const z = deflateSync(enc({ v: 1, ...o, p: o.p.map(({ i, k, w, h, t, c }) => ({ i: i.map(unhex), ...(k ? { k } : {}), w, h, ...(t ? { t } : {}), c })) }), { level: 9 }), n = H('page-nonce', pk, z).slice(0, 12), b = cat(n, chacha20poly1305(keyOf(pk), n).encrypt(z)); return b.length > PIECE ? null : { id: blobId(b), b }; }
export function openPage(b, pk) { try { return clean(dec(inflateSync(unlock(keyOf(pk), b), { out: new Uint8Array(65536) }))); } catch { return null; } }

/* ---------- photos ---------- */
// Only real, reasonably sized JPEG or WebP pictures are shown. A tiny file can claim to be a wall-sized picture and choke a phone.
export function measure(b) {
  const u = (i, n = 2) => { let v = 0; for (let j = 0; j < n; j++) v = v * 256 + b[i + j]; return v; }, l = (i, n = 2) => { let v = 0; for (let j = n - 1; j >= 0; j--) v = v * 256 + b[i + j]; return v; }, s = (i, t) => [...t].every((c, j) => b[i + j] === c.charCodeAt(0)); if (b.length < 40) return null;
  if (b[0] === 255 && b[1] === 216) { for (let i = 2; i + 9 < b.length;) { if (b[i] !== 255) return null; const m = b[i + 1]; if (m === 255) { i++; continue; } if (m >= 192 && m <= 207 && ![196, 200, 204].includes(m)) return { w: u(i + 7), h: u(i + 5), t: 'image/jpeg' }; i += 2 + u(i + 2); } return null; }
  if (s(0, 'RIFF') && s(8, 'WEBP')) { if (s(12, 'VP8 ')) return { w: l(26) & 16383, h: l(28) & 16383, t: 'image/webp' }; if (s(12, 'VP8L')) { const v = l(21, 4); return { w: (v & 16383) + 1, h: (Math.floor(v / 16384) & 16383) + 1, t: 'image/webp' }; } if (s(12, 'VP8X')) return { w: l(24, 3) + 1, h: l(27, 3) + 1, t: 'image/webp' }; } return null;
}
export function sealPic(bytes) { const k = rand(32), b = lock(k, bytes), i = [], parts = {}; for (let o = 0; o < b.length; o += SLICE) { const x = b.slice(o, o + SLICE), id = blobId(x); i.push(id); parts[id] = x; } return { i, k, parts }; }
export const goodFace = b => { if (!(b instanceof Uint8Array) || b.length > FACE || b.length < 40) return false; const m = measure(b); return !!m && m.w === m.h && m.w >= 40 && m.w <= 240; };
export const openRaw = (parts, k) => unlock(k, cat(...parts));
export function openPic(parts, k) { const b = k && unlock(k, cat(...parts)), m = b && measure(b); return m && m.w <= 2000 && m.h <= 2000 && m.w > 20 && m.h > 20 ? { b, type: m.t } : null; }
