// Small byte helpers: hex, base64url, a minimal CBOR codec and a bit packer.
export const te = new TextEncoder(), td = new TextDecoder();
export const hex = b => { let s = ''; for (const x of b) s += (x < 16 ? '0' : '') + x.toString(16); return s; };
export const unhex = s => Uint8Array.from({ length: s.length >> 1 }, (_, i) => parseInt(s.substr(i * 2, 2), 16));
export const cat = (...a) => { let n = 0; for (const x of a) n += x.length; const o = new Uint8Array(n); n = 0; for (const x of a) { o.set(x, n); n += x.length; } return o; };
export const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s); };
export const unb64 = s => { const t = atob(s), o = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) o[i] = t.charCodeAt(i); return o; };
export const b64u = b => b64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64u = s => unb64(s.replace(/-/g, '+').replace(/_/g, '/'));
export const eq = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return !d; };
export const rand = n => crypto.getRandomValues(new Uint8Array(n));
// Cut a string to at most n UTF-8 bytes without splitting a character.
export const clip = (s, n) => { let o = ''; let l = 0; for (const c of s || '') { const k = te.encode(c).length; if (l + k > n) break; o += c; l += k; } return o; };

export function enc(v) {
  const out = []; const head = (t, n) => { t <<= 5; if (n < 24) out.push(t | n); else if (n < 256) out.push(t | 24, n); else if (n < 65536) out.push(t | 25, n >> 8, n & 255); else if (n < 4294967296) out.push(t | 26, n >>> 24, n >> 16 & 255, n >> 8 & 255, n & 255); else { const h = Math.floor(n / 4294967296), l = n >>> 0; out.push(t | 27, h >>> 24, h >> 16 & 255, h >> 8 & 255, h & 255, l >>> 24, l >> 16 & 255, l >> 8 & 255, l & 255); } };
  const w = v => {
    if (v === null || v === undefined) out.push(0xf6); else if (v === true) out.push(0xf5); else if (v === false) out.push(0xf4);
    else if (typeof v === 'number') { if (Number.isSafeInteger(v)) v >= 0 ? head(0, v) : head(1, -1 - v); else { out.push(0xfb); const d = new DataView(new ArrayBuffer(8)); d.setFloat64(0, v); for (let i = 0; i < 8; i++) out.push(d.getUint8(i)); } }
    else if (typeof v === 'string') { const b = te.encode(v); head(3, b.length); for (const x of b) out.push(x); }
    else if (v instanceof Uint8Array || v instanceof Int8Array) { head(2, v.length); for (const x of v) out.push(x & 255); }
    else if (Array.isArray(v)) { head(4, v.length); v.forEach(w); }
    else { const k = Object.keys(v).filter(k => v[k] !== undefined); head(5, k.length); for (const x of k) { w(x); w(v[x]); } }
  }; w(v); return Uint8Array.from(out);
}
export function dec(b) {
  let p = 0, depth = 0; const need = n => { if (p + n > b.length) throw new Error('short'); };
  const num = a => { if (a < 24) return a; const n = 1 << (a - 24); if (a > 27) throw new Error('bad'); need(n); let v = 0; for (let i = 0; i < n; i++) v = v * 256 + b[p++]; return v; };
  const r = () => {
    if (++depth > 24) throw new Error('deep'); need(1); const c = b[p++], t = c >> 5, a = c & 31; let v;
    if (t === 0) v = num(a); else if (t === 1) v = -1 - num(a);
    else if (t === 2) { const n = num(a); need(n); v = b.slice(p, p += n); } else if (t === 3) { const n = num(a); need(n); v = td.decode(b.subarray(p, p += n)); }
    else if (t === 4) { const n = num(a); need(n); v = []; for (let i = 0; i < n; i++) v.push(r()); }
    else if (t === 5) { const n = num(a); need(n); v = {}; for (let i = 0; i < n; i++) { const k = r(); if (k === '__proto__') throw new Error('bad'); v[k] = r(); } }
    else if (c === 0xf6) v = null; else if (c === 0xf5) v = true; else if (c === 0xf4) v = false; else if (c === 0xfb) { need(8); v = new DataView(b.buffer, b.byteOffset + p, 8).getFloat64(0); p += 8; } else throw new Error('bad');
    depth--; return v;
  }; const v = r(); return v;
}
export class Writer {
  constructor() { this.a = []; }
  u8(v) { this.a.push(v & 255); return this; } u16(v) { return this.u8(v >> 8).u8(v); } u32(v) { return this.u16(v >>> 16).u16(v & 65535); }
  raw(b) { for (const x of b) this.a.push(x & 255); return this; } str(s, max) { const b = te.encode(clip(s, max)); return this.u8(b.length).raw(b); }
  bits(list) { let acc = 0, n = 0; for (const [v, w] of list) { acc = acc << w | v; n += w; while (n >= 8) { n -= 8; this.u8(acc >> n); acc &= (1 << n) - 1; } } if (n) this.u8(acc << (8 - n)); return this; }
  done() { return Uint8Array.from(this.a); }
}
export class Reader {
  constructor(b) { this.b = b; this.p = 0; }
  u8() { if (this.p >= this.b.length) throw new Error('short'); return this.b[this.p++]; } u16() { return this.u8() << 8 | this.u8(); } u32() { return this.u16() * 65536 + this.u16(); }
  raw(n) { if (this.p + n > this.b.length) throw new Error('short'); return this.b.slice(this.p, this.p += n); } str() { return td.decode(this.raw(this.u8())); }
  bits(widths) { let acc = 0, n = 0; const o = []; for (const w of widths) { while (n < w) { acc = acc << 8 | this.u8(); n += 8; } n -= w; o.push(acc >> n & (1 << w) - 1); acc &= (1 << n) - 1; } return o; }
}
