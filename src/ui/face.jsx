// How somebody looks in a list: their photo in the shape of a leaf, with their bug sitting on its corner. Whoever has no photo is their bug.
import { useS, useEffect, useRef, useReducer, useMemo, Bug } from './kit.jsx';
import * as K from '../core.js'; import { FACE } from '../album.js';

/* ---------- making a photo small ---------- */
const load = (b, type) => new Promise((ok, no) => { const u = URL.createObjectURL(new Blob([b], { type })), i = new Image(), end = f => x => { URL.revokeObjectURL(u); f(x); }; i.onload = end(() => ok(i)); i.onerror = end(no); i.src = u; });
// A square from a photo. In an upright one the face is rarely in the middle, it is a little above.
export async function small({ b, type }) {
  const im = await load(b, type), W = im.naturalWidth, H = im.naturalHeight, s = Math.min(W, H); let from = im, x0 = (W - s) / 2, y0 = (H - s) * .26, k = s;
  for (let n = 560; n > 170; n = n * .58 | 0) if (n < k * .7) { const c = document.createElement('canvas'); c.width = c.height = n; const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(from, x0, y0, k, k, 0, 0, n, n); from = c; x0 = y0 = 0; k = n; } // halved step by step, or it gets grainy
  for (const t of ['image/webp', 'image/jpeg']) for (const n of [160, 132, 108, 88]) { const c = document.createElement('canvas'); c.width = c.height = n; const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(from, x0, y0, k, k, 0, 0, n, n); for (const z of [.74, .6, .48]) { const o = await new Promise(f => c.toBlob(f, t, z)); if (!o || o.type !== t) break; if (o.size <= FACE) return new Uint8Array(await o.arrayBuffer()); } } return null;
}
// My own: made by itself from the first photo everybody may see, also for photos that were there before this existed.
let making = ''; export function tendFace() { const p = K.S.ready && K.firstOpen(); if (!p || K.myFace() || making === p.i[0]) return; making = p.i[0]; K.photo(K.myId(), p, async o => { try { const b = o && await small(o), now = K.firstOpen(); if (b && now && now.i[0] === p.i[0]) await K.setFace(p.i[0], b); } catch (e) { console.error('face', e); } finally { making = ''; } }); }

/* ---------- fetching the others ---------- */
// Six at a time, and only for people on screen or while filtering by photo.
const line = [], ears = new Map(), rest = new Map(), knownPic = new Map(), watchers = new Set(); let busy = 0, fver = 0;
const tell = id => { for (const f of ears.get(id) || []) f(); };
const notify = () => { fver++; for (const f of watchers) f(); };
export function useFaceTick() { const [, up] = useReducer(x => x + 1, 0); useEffect(() => { watchers.add(up); return () => watchers.delete(up); }, []); return fver; }
function next() {
  while (busy < 6 && line.length) {
    const p = line.shift(); if (K.faceOf(p) !== undefined) { tell(p.id); continue; } busy++; let over = false, stop = [], tm;
    const done = b => { if (over) return; over = true; clearTimeout(tm); stop.forEach(f => f && f()); busy--; if (b === null) knownPic.delete(p.id); if (b !== undefined) { K.keepFace(p, b); tell(p.id); } else rest.set(p.id, Date.now() + 18e4); notify(); next(); };
    tm = setTimeout(() => done(), 9000);
    stop.push(K.pageOf(p, o => {
      if (over) return;
      if (!o) return done(null);
      if (o.s) { knownPic.set(p.id, p.u.page); return done(o.s); }
      const q = (o.p || []).find(x => x.k);
      if (!q) return done(null);
      /* a page from before version 10: we already know they have a public photo, now fetch and shrink it */
      knownPic.set(p.id, p.u.page); notify();
      clearTimeout(tm); tm = setTimeout(() => done(), 20000);
      stop.push(K.photo(p.id, q, async pic => { try { done(pic ? await small(pic) : null); } catch { done(null); } }, 1));
    }, 1));
  }
}
const want = p => { if (line.some(x => x.id === p.id) || (rest.get(p.id) || 0) > Date.now()) return; line.push(p); if (line.length > 240) line.shift(); next(); };
// Does this person have a photo for everybody? true, false, or undefined while nobody knows yet.
export const hasPic = p => p.fake || !p.u.page ? false : p.u.ver >= 8 ? p.u.pic : knownPic.get(p.id) === p.u.page ? true : K.faceOf(p) === undefined ? undefined : !!K.faceOf(p);
export const pendingPics = l => l.filter(p => hasPic(p) === undefined && (rest.get(p.id) || 0) <= Date.now()).length;
// Old lights don't say whether there is a photo. Whoever filters by it lets the phone look, a few people at a time.
export const lookUp = l => { let any = false; for (const p of l) if (hasPic(p) === undefined) { want(p); any = true; } if (any) notify(); };
let eye = null; const seen = new WeakMap(), watch = (el, f) => { if (typeof IntersectionObserver === 'undefined') { f(); return () => { }; } eye = eye || new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting && seen.has(x.target)) { const g = seen.get(x.target); seen.delete(x.target); eye.unobserve(x.target); g(); } }, { rootMargin: '240px' }); seen.set(el, f); eye.observe(el); return () => { seen.delete(el); eye.unobserve(el); }; };
const urls = new Map(), urlOf = (k, b) => { let u = urls.get(k); if (!u) { u = URL.createObjectURL(new Blob([b], { type: b[0] === 255 ? 'image/jpeg' : 'image/webp' })); urls.set(k, u); if (urls.size > 260) { const f = urls.keys().next().value; URL.revokeObjectURL(urls.get(f)); urls.delete(f); } } return u; };
export const showPics = id => (K.S.set.photos || 'show') === 'show' && !K.noPics(id) || ((K.S.chats[id] || {}).state === 'open' && !K.noPics(id));

/* ---------- on the page ---------- */
// p: somebody I know. me: myself. dot: say that they are here.
export function Face({ p, me, size = 64, dot = true, live }) {
  const S = useS(), box = useRef(), [, up] = useReducer(x => x + 1, 0), id = me ? K.myId() : p.id, may = me || (!p.fake && p.u.page && showPics(id)), b = me ? K.myFace() : may ? K.faceOf(p) : null, asks = may && b === undefined && (p.u.ver < 8 || p.u.pic), url = b ? urlOf(id + (me ? S.face.of : p.u.page), b) : '', on = dot && !me && K.isOn(p), v = me ? K.self().post.mu : K.cardOf(p).post.mu, n = me ? K.answered() : Object.keys(p.u.ans).length;
  useEffect(() => { if (!asks) return; const l = ears.get(id) || new Set(); ears.set(id, l); l.add(up); const off = watch(box.current, () => want(p)); return () => { off(); l.delete(up); if (!l.size) ears.delete(id); }; }, [id, asks, !me && p.u.page]);
  return <div ref={box} class={'mug' + (url ? ' has' : '') + (on ? ' on' : '')} style={{ width: size, height: size }}>{url && <img src={url} alt="" draggable={false} />}<Bug cls="mugbug" v={v} id={id} n={n} size={Math.round(url ? size * .54 : size * .9)} live={live} /></div>;
}
// A few faces, one over the other.
export const Faces = ({ l, max = 4, size = 46 }) => <div class="mugs">{l.slice(0, max).map(p => <Face key={p.id || 'me'} p={p} size={size} dot={false} />)}</div>;
