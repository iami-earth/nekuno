// What the app from a file has to do for itself: notice that a newer one is out, and ring when a letter comes while it is closed.
import * as L10 from '../lang.js'; import { useS, Icon, Chips, sheet, closeSheet, snd, buzz, toast, call, native } from './kit.jsx'; import * as K from '../core.js'; import { askNote } from './web.jsx';

/* ---------- a newer one ---------- */
const PAGE = 'https://github.com/iami-earth/nekuno/releases/latest', STORE = /zapstore|fdroid|droidify|obtainium|accrescent|vending/i; let now = { s: '', n: 0 }, from = null;
if (typeof window !== 'undefined') window.__fresh = (s, n) => { now = { s, n: n || 0 }; if (s === 'no' || s === 'ask') now.at = Date.now(); K.bump(); };
const store = () => { if (from === null) from = native ? String(call('from') || '') : ''; return STORE.test(from); };
const get = () => { const f = K.S.fresh; snd.tap(); if (!native || !f.u.length || now.s === 'fail') return open(PAGE, '_blank', 'noopener'); now = { s: 'load', n: 0 }; K.bump(); call('fresh', f.u.join(' '), f.h, f.v); };
export const isFresh = () => !!K.S.fresh && !(store() && K.S.flags.freshOff === K.S.fresh.v);
// always: in Settings it stays, on the first page it can be put away until the next one.
export function Fresh({ always }) {
  const S = useS(), f = S.fresh; if (!f || (!always && S.flags.freshOff === f.v)) return null; const l = (f.t && (f.t[L10.LANG] || f.t.en)) || [], busy = now.s === 'load';
  return <div class="panel lit fresh"><div class="row gap8"><h2 class="grow">Nek.uno {f.v} is here</h2>{!always && !busy && <button class="mini" aria-label="Hide" onClick={() => { S.flags.freshOff = f.v; K.persist('flags'); K.bump(); }}><Icon n="x" s={16} /></button>}</div>
    {l.length > 0 && <ul class="news">{l.map(t => <li>{t}</li>)}</ul>}
    {store() ? <p class="dim small" style="margin-top:8px">The store you got Nek.uno from brings it to you. If you'd rather not wait, take it here.</p> : null}
    {busy ? <div class="col gap6" style="margin-top:12px" role="status"><div class="bar"><i style={{ width: Math.max(4, now.n) + '%' }} /></div><p class="small">{now.n > 99 ? 'Android is putting it in place.' : `Fetching it: ${now.n}%`}</p></div>
      : <button class="btn" style="margin-top:12px" onClick={get}>{now.s === 'fail' ? 'Get it from the download page' : now.s === 'ask' ? 'Go on' : 'Update'}</button>}
    <p class="dim small" style="margin-top:9px">{now.s === 'fail' ? "It didn't come through this time. The download page has the same file, and installing it over this one keeps everything." : now.s === 'ask' ? 'Android asks once whether Nek.uno may update itself: say yes and come back. If it offers to look the app over first, let it. That takes a few seconds.' : now.s === 'no' ? 'Not this time, then. Everything stays as it is.' : native ? 'Your light, your answers and your letters stay exactly where they are.' : 'Save the new file, then bring your light over with your two sentences.'}</p></div>;
}

/* ---------- letters while Nek.uno is closed ---------- */
let then = null; if (typeof window !== 'undefined') window.__noted = () => { const f = then; then = null; if (f) setTimeout(f, 350); };
const stay = () => { if (call('mayStayUp') !== false) return; sheet(() => <div class="col" style="gap:14px"><h2>May it stay awake for you?</h2><p class="dim">When a phone lies still for hours, Android sends its apps to sleep, and a letter would wait until you pick it up. Allow Nek.uno to stay awake and it rings right away. It costs very little battery: it only listens.</p><button class="btn wide" onClick={() => { closeSheet(); call('askStayUp'); }}>Let it stay awake</button><button class="btn ghost wide" onClick={closeSheet}>Not now</button></div>); };
// how: 0 not at all, 1 now and then, 2 at once
export const howLoud = () => !K.S.set.notify ? 0 : native && !K.S.set.ear ? 1 : 2;
export function ring(how) { const s = K.S.set; s.notify = how > 0; s.ear = how > 1; K.persist('set'); if (how) { then = native && how > 1 ? stay : null; askNote(); } K.syncWatch(); K.bump(); }
export function Ring() { useS(); const k = howLoud(); return <div class="col gap8"><h3>When a letter arrives</h3><Chips val={k} set={v => { ring(v); if (v) snd.ping(); }} list={[[2, 'Ring at once'], [1, 'Now and then'], [0, 'Stay quiet']]} /><p class="dim small">{k === 2 ? 'One quiet line to a notice board stays open, and Android shows a small silent note while it does. A letter rings within moments, even while Nek.uno is closed.' : k === 1 ? 'Your phone looks every quarter of an hour or so, a little later when it has been lying still for long.' : 'Letters wait inside until you open Nek.uno.'}</p>{k === 2 && call('mayStayUp') === false && <button class="chip" style="align-self:flex-start" onClick={stay}>Also while the phone sleeps</button>}</div>; }
// For everybody who said yes before letters could ring at once.
export function RingNow() { const S = useS(); if (!native || !S.set.notify || S.set.ear !== null || S.flags.ear) return null; const put = v => { S.flags.ear = 1; K.persist('flags'); ring(v); buzz(8); }; return <div class="panel intro"><h3>Letters can ring at once now</h3><p class="dim small" style="margin:5px 0 12px">Until now your phone looked every half hour. It can also keep one quiet line open, with a small silent note from Android, and ring within moments.</p><div class="row gap8"><button class="btn sm grow" onClick={() => put(2)}>Ring at once</button><button class="btn ghost sm grow" onClick={() => put(1)}>Now and then</button></div></div>; }
