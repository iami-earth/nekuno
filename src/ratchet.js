// Keys that are thrown away. The two sentences open your light for ever, so they must not open every old letter as well.
// Each letter therefore also needs a short-lived key of the person it goes to. Every answer brings a new one along, and the
// old one is deleted two days after its replacement has been used. From then on nobody can open those letters from the boards
// any more: not with the sentences, not with the phone in their hands, not the two people themselves.
// For the first letter to a stranger there is a key in their light. It changes every week.
//
// These keys are never part of any copy. After a move to another phone they are gone, so letters that were on their way
// can't be opened. The phone then says so, and the other phone sends them once more, for the new key.
import { hex, unhex } from './bytes.js'; import { newSecret, pub } from './crypto.js';

const H = 36e5, DAY = 24 * H, WEEK = 7 * DAY, LATE = 2 * DAY; export const tagOf = p => hex(p.subarray(0, 4));
export const blank = () => ({ pre: [], my: {}, their: {} });
export class Keys {
  // o: { pre: [key], my: { person: [key] }, their: { person: { p, at } } }, key: { s: secret, p: public, at, used, old }
  constructor(o, { now = () => Date.now(), save = () => { } } = {}) { this.o = o; this.now = now; this.save = save; this.sweep(); }
  make() { const s = newSecret(); return { s: hex(s), p: hex(pub(s)), at: this.now() }; }
  // The key in my light. Old ones stay for a month, because lights travel slowly.
  open() { const l = this.o.pre, last = l[l.length - 1], t = this.now(); if (!last || t - last.at > WEEK) { l.push(this.make()); this.o.pre = l.filter(k => t - k.at < 5 * WEEK).slice(-6); this.save(); } return unhex(this.o.pre[this.o.pre.length - 1].p); }
  // The key I hand to one person with my next letter. A new one as soon as they have used the last one.
  mine(id) { const l = this.o.my[id] = this.o.my[id] || [], last = l[l.length - 1]; if (!last || last.used || this.now() - last.at > WEEK) { l.push(this.make()); if (l.length > 12) l.shift(); this.save(); } return unhex(l[l.length - 1].p); }
  // What to lock a letter with: the newest key they gave me, or the one in their light.
  to(id, light) { const t = this.o.their[id]; return t ? unhex(t.p) : light || null; }
  find(id, tag) { const k = [...(this.o.my[id] || []), ...this.o.pre].find(k => k.p.slice(0, 8) === tag); return k ? unhex(k.s) : null; }
  // A letter was opened with the key `tag`, and brought along their next key.
  heard(id, tag, next, at = this.now()) {
    const t = this.now(), l = this.o.my[id] || [], i = l.findIndex(k => k.p.slice(0, 8) === tag); if (i >= 0) { l[i].used = l[i].used || t; for (let j = 0; j < i; j++) l[j].old = l[j].old || t; }
    if (next instanceof Uint8Array && next.length === 32) { const h = this.o.their[id], w = Math.min(at, t); if (!h || w >= h.at) this.o.their[id] = { p: hex(next), at: w }; } this.sweep(); this.save();
  }
  sweep() { const t = this.now(); for (const id in this.o.my) { const l = this.o.my[id].filter((k, i, a) => !(k.old && t - k.old > LATE) && (i === a.length - 1 || t - k.at < 5 * WEEK)); if (l.length) this.o.my[id] = l; else delete this.o.my[id]; } }
  forget(id) { delete this.o.my[id]; delete this.o.their[id]; this.save(); }
}
