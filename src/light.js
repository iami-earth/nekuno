// A "light": one person's signed public profile, packed into a few hundred bytes so it fits in a QR code.
import { Writer, Reader, cat, hex, unhex, clip, te, td } from './bytes.js';
import { H, sign, verify, pub } from './crypto.js';
import { NQ, NF } from './engine.js';
import { SEEK_KEYS } from './facets.js';

export const EPOCH = Date.UTC(2026, 0, 1) / 60000;
export const mins = (t = Date.now()) => Math.max(0, Math.floor(t / 60000 - EPOCH));
export const toMs = m => (m + EPOCH) * 60000;
export const GENDERS = ['Rather not say', 'Woman', 'Man', 'Non-binary', 'Another word'];
export const PROMPTS = ['I think too much about', 'The most ordinary thing that makes me happy', 'Message me if', 'A thing I believe that my friends don\'t', 'Lately I\'ve been trying to', 'You\'d know you know me when', 'Ask me about', 'I\'m still looking for'];
const BM = 32; // bitmap room for 256 built-in questions
export const MAX = 2000, DOORS = 4, TAG = 6, NSWAP = 48;
const bits = (ids, n) => { const b = new Uint8Array(n); for (const i of ids || []) if (i >= 0 && i < n * 8) b[i >> 3] |= 1 << (i & 7); return b; }, ones = b => { const o = []; for (let i = 0; i < b.length * 8; i++) if (b[i >> 3] >> (i & 7) & 1) o.push(i); return o; }, trim = b => { let n = b.length; while (n && !b[n - 1]) n--; return b.subarray(0, n); };

// A lantern in a light: when and where people could meet. Flags: 1 in the hotel, 2 lit, 4 called off, 8 on the carousel.
const lampOut = l => cat(unhex(l.i), new Writer().u32(l.w).u16(l.c == null ? 65535 : l.c).u8(l.s).u8(l.lo).u8(l.hi).u8(l.g).u8(l.f).done(), te.encode(clip(l.t, 190)));
const lampIn = b => { const r = new Reader(b), l = { i: hex(r.raw(4)), w: r.u32(), c: r.u16(), s: r.u8(), lo: r.u8(), hi: r.u8(), g: r.u8(), f: r.u8() }; l.t = tidy(td.decode(b.subarray(r.p)), 190); if (l.c === 65535) l.c = null; return l.t && l.s < SEEK_KEYS.length && l.lo > 1 && l.hi >= l.lo && l.hi < 33 ? l : null; };

// p: {name, born, gender, wants (bitmask of genders), seek [keys], city, langs [], line, prompts [[id, text]], ans {q:{a,acc,w}}, extra {hash:{a,acc,w}}, letter, gone, lesson,
//     free (21 bits: morning, afternoon, evening of seven days), give [], need [], kept {flower: 2|3}, tags (door marks), sealed, plans [[kind, text]],
//     wear [[thing, dye]], page (32 hex digits: where to find the longer page with the photos, see album.js),
//     key (32 bytes: locks the first letter to this person, see ratchet.js), lamp { i, w: minutes, c: city, s: what for, lo, hi, g: how many so far, f: flags, t: title } (a gathering this person has called, see lantern.js),
//     since (the day somebody came in, for their first week), say { n: which night, x: their line for it } (see line.js),
//     pic (there is a photo everybody may see), quiet (would rather not say when they were here)}
export function pack(p, sk, seq = mins()) {
  const text = new Writer(); text.str(p.line || '', 160); const pr = (p.prompts || []).filter(x => x[1]).slice(0, 3); text.u8(pr.length); for (const [i, t] of pr) text.u8(i).str(t, 160); const pl = (p.plans || []).filter(x => x[1]).slice(0, 2); if (pl.length && !p.gone) { text.u8(pl.length); for (const [k, t] of pl) text.u8(k).str(t, 100); }
  const texts = text.done(), c = new Writer(), les = p.lesson && p.lesson.some(x => x);
  c.u8(1).raw(pub(sk)).u32(seq).u8((p.letter ? 1 : 0) | (p.gone ? 2 : 0) | (les ? 4 : 0) | (p.sealed ? 8 : 0)).u8(p.born ? p.born - 1900 : 0).u8(p.gender || 0).u8(p.wants || 0).u8(SEEK_KEYS.reduce((m, k, i) => m | ((p.seek || []).includes(k) ? 1 << i : 0), 0)).u16(p.city == null ? 65535 : p.city);
  c.str(p.name || '', 32); const la = (p.langs || []).slice(0, 5); c.u8(la.length); for (const l of la) c.raw(te.encode((l + '  ').slice(0, 2)));
  const ids = Object.keys(p.ans || {}).map(Number).filter(q => q < NQ && !p.gone).sort((a, b) => a - b), bm = new Uint8Array(BM); for (const q of ids) bm[q >> 3] |= 1 << (q & 7);
  c.raw(bm).bits(ids.flatMap(q => [[p.ans[q].a, 2], [p.ans[q].acc, 4], [p.ans[q].w, 3]]));
  const ex = Object.entries(p.extra || {}).slice(0, 24); c.u8(ex.length); for (const [h, x] of ex) c.raw(Uint8Array.from({ length: 6 }, (_, i) => parseInt(h.substr(i * 2, 2), 16))).u8(x.a << 4 | x.acc).u8(x.w);
  if (les) c.raw(Int8Array.from(p.lesson, x => Math.max(-100, Math.min(100, Math.round(x * 100)))));
  // Everything newer comes last as [kind, length, bytes]. Copies that don't know a kind skip it, and the signature still covers it.
  const more = (k, b) => { if (b && b.length && !p.gone) c.u8(k).u8(b.length).raw(b); }; if (p.free) more(1, Uint8Array.of(p.free >> 16 & 31, p.free >> 8 & 255, p.free & 255)); if ((p.give || []).length || (p.need || []).length) more(2, cat(bits(p.give, 6), bits(p.need, 6))); more(3, p.tags); const kp = Object.keys(p.kept || {}).map(Number); more(4, trim(bits(kp, 32))); more(5, trim(bits(kp.filter(i => p.kept[i] > 2), 32))); more(6, Uint8Array.from((p.wear || []).slice(0, 6).flatMap(([i, d]) => [i, d >> 8 & 255, d & 255]))); if (/^[0-9a-f]{32}$/.test(p.page || '')) more(7, unhex(p.page)); more(8, Uint8Array.of(8)); more(10, p.key); if (p.since) more(11, Uint8Array.of(p.since >> 8 & 255, p.since & 255)); if (p.lamp) more(9, lampOut(p.lamp)); if (p.say && p.say.x) { more(12, cat(Uint8Array.of(p.say.n >> 8 & 255, p.say.n & 255), te.encode(clip(p.say.x, 160)))); if (p.say.q != null && p.say.q >= 0 && p.say.q < NQ) more(13, Uint8Array.of(p.say.q)); } if (p.pic || p.quiet) more(14, Uint8Array.of((p.pic ? 1 : 0) | (p.quiet ? 2 : 0)));
  const core = c.done(), th = H('text', texts), sig = sign(H('light', core, th), sk), n = Uint8Array.of(core.length >> 8, core.length & 255);
  return cat(n, core, sig, Uint8Array.of(1), texts);
}
// The short version for QR codes: same signature, free texts replaced by their hash.
export function lite(b) { const n = b[0] << 8 | b[1], o = 2 + n + 64; if (b[o] === 0) return b; return cat(b.subarray(0, o), Uint8Array.of(0), H('text', b.subarray(o + 1))); }

export function unpack(b, { check = true } = {}) {
  if (b.length > MAX || b.length < 90) throw new Error('size');
  const n = b[0] << 8 | b[1], core = b.subarray(2, 2 + n), sig = b.subarray(2 + n, 66 + n), full = b[66 + n] === 1, rest = b.subarray(67 + n), th = full ? H('text', rest) : rest;
  const r = new Reader(core), p = {}; if (r.u8() !== 1) throw new Error('version'); p.pk = r.raw(32); if (check && !verify(sig, H('light', core, th), p.pk)) throw new Error('signature');
  p.id = hex(p.pk); p.seq = r.u32(); const f = r.u8(); p.letter = !!(f & 1); p.gone = !!(f & 2); p.sealed = !!(f & 8); const y = r.u8(); p.born = y ? 1900 + y : 0; p.gender = r.u8(); p.wants = r.u8(); const s = r.u8(); p.seek = SEEK_KEYS.filter((_, i) => s >> i & 1); const c = r.u16(); p.city = c === 65535 ? null : c;
  p.name = tidy(r.str(), 32); p.langs = []; for (let i = r.u8(); i > 0; i--) p.langs.push(String.fromCharCode(...r.raw(2)));
  const bm = r.raw(BM), ids = []; for (let q = 0; q < BM * 8; q++) if (bm[q >> 3] >> (q & 7) & 1) ids.push(q); const v = r.bits(ids.flatMap(() => [2, 4, 3])); p.ans = {}; ids.forEach((q, i) => { if (q < NQ) p.ans[q] = { a: v[i * 3], acc: v[i * 3 + 1], w: Math.min(4, v[i * 3 + 2]) }; });
  p.extra = {}; for (let i = r.u8(); i > 0; i--) { const h = hex(r.raw(6)), z = r.u8(); p.extra[h] = { a: z >> 4 & 3, acc: z & 15, w: Math.min(4, r.u8()) }; }
  if (f & 4) p.lesson = Array.from(new Int8Array(r.raw(24).buffer), x => x / 100);
  p.free = 0; p.give = []; p.need = []; p.kept = {}; p.tags = null; p.wear = []; p.page = ''; p.ver = 4; p.lamp = null; p.key = null; p.since = 0; p.say = null; p.pic = false; p.quiet = false; let sayQ = null; while (r.p + 2 <= core.length) { const k = r.u8(), v = r.raw(r.u8()); if (k === 1 && v.length === 3) p.free = (v[0] & 31) << 16 | v[1] << 8 | v[2]; else if (k === 2 && v.length === 12) { p.give = ones(v.subarray(0, 6)); p.need = ones(v.subarray(6)); } else if (k === 3 && v.length === DOORS * TAG) p.tags = v; else if (k === 4) for (const i of ones(v)) { if (i < NF) p.kept[i] = 2; } else if (k === 5) { for (const i of ones(v)) if (p.kept[i]) p.kept[i] = 3; } else if (k === 6) for (let i = 0; i + 2 < Math.min(v.length, 18); i += 3) p.wear.push([v[i], v[i + 1] << 8 | v[i + 2]]); else if (k === 7 && v.length === 16) p.page = hex(v); else if (k === 8) p.ver = v[0]; else if (k === 9 && v.length > 15) p.lamp = lampIn(v); else if (k === 10 && v.length === 32) p.key = v; else if (k === 11 && v.length === 2) p.since = v[0] << 8 | v[1]; else if (k === 12 && v.length > 2) { const x = tidy(td.decode(v.subarray(2)), 160); if (x) p.say = { n: v[0] << 8 | v[1], x }; } else if (k === 13 && v.length === 1 && v[0] < NQ) sayQ = v[0]; else if (k === 14 && v.length) { p.pic = !!(v[0] & 1); p.quiet = !!(v[0] & 2); } } if (p.say && sayQ != null) p.say.q = sayQ;
  p.line = ''; p.prompts = []; p.plans = []; p.full = full; if (full) { const t = new Reader(rest); p.line = tidy(t.str(), 160); for (let i = t.u8(); i > 0; i--) { const k = t.u8(), x = tidy(t.str(), 160); if (k < PROMPTS.length && x) p.prompts.push([k, x]); } if (t.p < rest.length) for (let i = Math.min(2, t.u8()); i > 0; i--) { const k = t.u8(); p.plans.push([k % 6, tidy(t.str(), 100)]); } p.plans = p.plans.filter(x => x[1]); }
  return p;
}
// Text from strangers: nothing invisible, nothing that turns the writing direction around, and no towers of accents that spill over the line.
export const plain = s => s.replace(/[\u200b\u200e\u200f\u061c\u202a-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb\u{e0000}-\u{e007f}]/gu, '').replace(/(\p{M}{4})\p{M}+/gu, '$1');
export const tidy = (s, n) => clip(plain(String(s).slice(0, 4000)).replace(/[\u0000-\u001f\u007f\u0085\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim(), n);
