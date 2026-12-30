import { useS, useState, useEffect, useMemo, Icon, Top, Potoo, back, go, swap, snd, buzz, nf, useGuard, native } from './kit.jsx';
import * as K from '../core.js'; import { E } from '../core.js'; import * as W from '../words.js'; import { Stage, Send } from './stage.jsx'; import { pair } from '../pairs.js'; import { city } from './ask.jsx'; import { tenFilm } from './ten.jsx'; import { species } from '../art.js';

/* ---------- Potoo's file on you ---------- */
// Everything the bird has worked out, one page at a time. Each page can be sent on its own.
const AWAY = ['You two would last one lift ride. It would be a very good lift ride.', 'You\'d start arguing at hello. Neither of you would want to stop.', 'Somewhere they\'re reading this about you, and frowning.'];
export function pages() {
  const S = K.S, v = Array.from(K.self().post.mu), n = K.answered(), id = K.myId(), name = S.me.name, base = { v, id, n, name }, url = K.webBase() || 'https://nek.uno/', A = K.publicAns(), sp = species(v).name, o = [];
  o.push({ kind: 'me', d: base, w: `They call me ${sp}. Which one are you? ${url}` }, { kind: 'flags', d: base, w: `My warning label, written by a bird. Get yours: ${url}` });
  const r = Object.keys(A).map(Number).filter(q => !E.Q[q].priv).map(q => [K.share(q, A[q].a), q]).sort((a, b) => a[0] - b[0])[0]; if (r && r[0] < .22) o.push({ kind: 'rare', d: { q: E.Q[r[1]].text, a: E.Q[r[1]].a[A[r[1]].a], one: Math.max(2, Math.round(1 / r[0])) }, w: `${E.Q[r[1]].text} What would you say? ${url}` });
  const N = W.notes(K.self().post, n), note = t => o.push({ kind: 'note', k: t, d: { t, name }, w: `What a bird thinks of me. ${url}` }); if (N[0]) note(N[0].t);
  const D = K.dream(), P = pair(v, D.best); o.push({ kind: 'other', k: 'near', d: { v, id, w: D.best, t: 'If Potoo had to build someone for you', l: P.line, near: 1 }, w: `Looking for: ${species(D.best).name}. Is that you? ${url}` }); if (N[1]) note(N[1].t);
  o.push({ kind: 'other', k: 'far', d: { v, id, w: v.map(x => -x * 1.1), t: 'Your exact opposite', l: AWAY[(n + id.charCodeAt(3)) % AWAY.length] }, w: `My exact opposite: ${species(v.map(x => -x * 1.1)).name}. Do you know one? ${url}` });
  if (n >= 10) { const x = K.odds(); o.push({ kind: 'odds', d: { ...base, one: x.one, say: city(x.one) }, w: `My kind of person is 1 in ${nf(x.one)}. What's yours? ${url}` }); } return o;
}
export function File() {
  const S = useS(), L = useMemo(pages, []), [i, setI] = useState(0), p = L[i], fwd = () => { buzz(6); i + 1 < L.length ? setI(i + 1) : swap('duets'); }, rev = () => { buzz(6); i ? setI(i - 1) : back(); };
  return <div class="page full play file"><div class="slides">{L.map((_, k) => <i class={k <= i ? 'on' : ''} />)}</div><Stage key={i} kind={p.kind} d={p.d} onTap={right => right ? fwd() : rev()} label={p.w}><button class="ic" aria-label="Close" onClick={e => { e.stopPropagation(); back(); }}><Icon n="x" /></button></Stage>
    <div class="col acts on"><div class="row gap8"><button class="btn ghost sm" aria-label="Page before" disabled={!i} onClick={rev}><Icon n="back" s={20} w={3} /></button><Send kind={p.kind} d={p.d} words={p.w} soft /><button class="btn sm" onClick={fwd}>{i + 1 < L.length ? 'Next' : 'Dare'}</button></div></div></div>;
}
