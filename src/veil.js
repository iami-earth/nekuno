// The veil: two phones find out which secrets they have in common, and learn nothing about the others.
//
// Both sides hold a fixed number of slots. In each slot sits either a real point, made from the exact thing being said
// ("slot 3: yes"), or a random one that means nothing. A phone multiplies all its points by a secret number and sends
// them over; the other multiplies them by ITS secret number and sends them back. Only where both started from the same
// point do the two results agree. A slot that doesn't agree says nothing: not asked yet, never dealt, or no.
// (Diffie-Hellman private equality test on secp256k1. Outsiders and the boards see only noise.)
//
// What it cannot do: a modified app could claim to say yes in order to find out whether you did. Then it has said yes too,
// but it may hide that from you. The app says so wherever it matters.
import { secp256k1, secp256k1_hasher } from '@noble/curves/secp256k1.js';
import { cat, hex, unhex, rand, eq } from './bytes.js';
import { H } from './crypto.js';

const P = secp256k1.Point, N = P.Fn.ORDER, num = b => BigInt('0x' + hex(b));
const scalar = () => { for (;;) { const k = num(rand(32)); if (k > 0n && k < N) return k; } };
const put = p => p.toBytes(true).slice(1), lift = x => P.fromBytes(cat(Uint8Array.of(2), x)); // the x coordinate is enough
const base = (ctx, a, b, slot, what) => secp256k1_hasher.hashToCurve(H('veil', [a, b].sort().join(), '|' + ctx + '|' + slot + '|' + what), { DST: 'cocuyo-veil-v1' });

// Each function is a generator that pauses after every few multiplications, so the screen never stutters.
// yes: { slot: 'what exactly' } -> { k, p }: k stays here, p travels.
export function* offer(ctx, me, peer, yes, slots) { const k = scalar(), out = []; for (let i = 0; i < slots; i++) { out.push(put(i in yes ? base(ctx, me, peer, i, yes[i]).multiply(k) : P.BASE.multiply(scalar()))); if (i % 2) yield; } return { k: hex(k2(k)), p: cat(...out) }; }
const k2 = k => unhex(k.toString(16).padStart(64, '0'));
export function* reply(k, p) { const s = num(unhex(k)), out = []; if (p.length % 32 || p.length > 2048) throw new Error('size'); for (let i = 0; i < p.length; i += 32) { out.push(put(lift(p.subarray(i, i + 32)).multiply(s))); if (i % 64) yield; } return cat(...out); }
// theirs: the points they offered; back: what they answered to mine. Returns the slots where both said the same.
export function* agree(k, theirs, back) { const mine = yield* reply(k, theirs), o = []; if (back.length !== mine.length) throw new Error('size'); for (let i = 0; i < mine.length; i += 32) if (eq(mine.subarray(i, i + 32), back.subarray(i, i + 32))) o.push(i / 32); return o; }
export const run = g => { let r; do r = g.next(); while (!r.done); return r.value; };
// Runs one of the generators above in small bites between two frames.
export async function slow(g) { let t = Date.now(); for (;;) { const r = g.next(); if (r.done) return r.value; if (Date.now() - t > 8) { await new Promise(f => setTimeout(f, 6)); t = Date.now(); } } }
