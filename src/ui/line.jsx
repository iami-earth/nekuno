// One line tonight (line.js): the question, my own line, the lines of others, and "I hear you".
import * as L10 from '../lang.js'; import { useS, useEffect, useState, Bug, Potoo, Icon, Top, Text, go, sheet, snd, buzz, toast, useDraft } from './kit.jsx';
import * as K from '../core.js'; import * as N from '../line.js'; import { cityName } from '../cities.js'; import { Say } from './talk.jsx'; import { Tr, TrBar } from './tr.jsx'; import { age } from './swarm.jsx';
const face = (p, size) => <Bug v={K.cardOf(p).post.mu} id={p.id} n={60} size={size} />, name = x => (K.S.people.get(x.id) || { u: { name: 'Someone' } }).u.name;
// "Ben heard you." and "Heard by Ben, Cleo and 3 more."
export const heardBy = h => h.length === 1 ? `${name(h[0])} heard you.` : `Heard by ${L10.list([...h.slice(-2).reverse().map(name), h.length > 2 ? `${h.length - 2} more` : ''].filter(Boolean))}.`;
const whenSaid = n => { const d = N.night() - n; return d < 1 ? 'tonight' : d < 2 ? 'last night' : 'two nights ago'; };
export const Hear = ({ p, wide }) => { const on = N.heardIt(p); return <button class={'hearb' + (on ? ' on' : '') + (wide ? ' wide1' : '')} data-hear={p.id} aria-pressed={on} disabled={on} onClick={() => { if (N.hear(p)) { snd.ping(); buzz([14, 50, 14]); if (N.each(p.id)) toast(`You and ${p.u.name} heard each other.`, 5000, () => talk(p)); } }}><i aria-hidden="true" />{on ? 'Heard' : 'I hear you'}</button>; };
// An answer in words starts from the line itself.
const talk = p => { const s = N.said(p); s ? sheet(() => <Say p={p} a={['t', N.ask(s.n), s.x, 0]} ph="What does it make you think of?" />) : go('person', { id: p.id }); };
export function Said({ p, s, last }) {
  const a = age(p), old = s.n !== N.night(); return <div class="said1" data-said={p.id}><button class="face2" aria-label={p.u.name} onClick={() => go('person', { id: p.id })}>{face(p, 50)}</button><div class="grow"><p class="small"><b>{p.u.name}</b>{a ? ` ${a}` : ''}<span class="dim">{p.u.city != null ? L10.clause + cityName(p.u.city) : ''}</span></p>{old && <p class="dim small">{N.ask(s.n)}</p>}<button class="sayx" onClick={() => talk(p)}>{s.x}</button><Tr t={s.x} by={p.u.langs} k="lines" /><div class="row gap6" style="margin-top:7px"><Hear p={p} /><button class="hearb plain" onClick={() => talk(p)}>Answer</button></div></div></div>;
}
const others = l => l.filter(x => x.s.n === N.night()).length;
// Everybody who heard it, newest first.
const Hearers = ({ h }) => <div class="hears">{h.slice().reverse().map(x => { const p = K.S.people.get(x.id); return <button key={x.id} onClick={() => go('person', { id: x.id })}>{face(p, 62)}<b>{p.u.name}</b>{N.each(x.id) && <span class="small glow">both ways</span>}</button>; })}</div>;
export function LineCard({ full }) {
  const S = useS(), m = N.mine(), l = N.lines(), [t, setT] = useDraft('line'), [ed, setEd] = useState(false), h = m ? N.hearers() : []; if (!S.flags.on || S.flags.rest || !S.me.name) return null;
  const send = () => { if (!N.say(t)) return; setT(''); setEd(false); snd.grow(); buzz([20, 40, 60]); toast('Said. Whoever looks in tonight can hear it.', 3600); };
  return <div class="panel line1" data-line={m ? 'said' : 'open'}><div class="row gap8"><div class="grow"><p class="small mango" style="font-weight:800">One line tonight</p><h2>{N.ask()}</h2></div><div style="margin:-6px -4px -14px 0;height:66px;overflow:hidden;flex:none"><Potoo mood={m ? 'glad' : 'idle'} size={60} /></div></div>
    {!m || ed ? <><Text one v={t} max={N.LONG} set={setT} area="Your line" ph="In your own words" calm /><div class="row gap8 wrap"><button class="btn sm" data-sayit disabled={!t.trim()} onClick={send}>Say it</button>{ed ? <button class="btn ghost sm" onClick={() => { setEd(false); setT(''); }}>Leave it as it is</button> : <p class="dim small grow">{S.set.found && !S.me.sealed ? 'Everybody here can read it, until tomorrow night.' : 'Whoever sees your light can read it, until tomorrow night.'}</p>}</div></>
      : <><p class="their"><b>{m.x}</b></p><div class="row gap8"><p class="small grow" data-heard={h.length}>{h.length ? heardBy(h) : <span class="dim">Somebody who feels it too can tell you so with one tap.</span>}</p><button class="mango small" style="font-weight:800;padding:8px 0" onClick={() => { setT(m.x); setEd(true); }}>Change</button></div>{full && h.length > 0 && <Hearers h={h} />}</>}
    {!full && l.length > 0 && <div class="saids">{l.slice(0, m ? 3 : 1).map(x => <Said key={x.p.id} {...x} />)}{l.length > (m ? 3 : 1) && <button class="item" onClick={() => go('lines')}><b class="grow mango">{others(l) > (m ? 3 : 1) ? `${others(l)} people said something tonight` : 'What the others said'}</b><Icon n="chev" /></button>}</div>}</div>;
}
export function Lines() {
  const S = useS(), l = N.lines(), m = S.me.say, h = N.hearers(), by = [0, 1, 2].map(d => l.filter(x => Math.max(0, N.night() - x.s.n) === d)); useEffect(() => { N.seen(); }, [h.length]);
  return <div class="page"><Top t="One line tonight" /><div class="col" style="gap:20px"><LineCard full />
    {m && m.n !== N.night() && h.length > 0 && <div class="panel line1"><p class="small mango" style="font-weight:800">You said {whenSaid(m.n)}</p><p class="their"><b>{m.x}</b></p><p class="small" style="margin-top:4px">{h.length === 1 ? 'One person heard you:' : `${h.length} people heard you:`}</p><Hearers h={h} /></div>}{l.length > 0 && <TrBar texts={l.map(x => x.s.x)} by={[]} k="lines" stay />}
    {by.map((g, d) => g.length > 0 && <div class="col gap8"><h2>{d === 0 ? 'Tonight' : d === 1 ? 'Last night' : 'Two nights ago'}</h2><div class="saids">{g.map(x => <Said key={x.p.id} {...x} />)}</div></div>)}
    {!l.length && <div class="col mid" style="padding:20px 0"><Potoo mood="sleepy" size={96} /><p class="dim">{N.mine() ? 'Yours is the first. Everybody who comes later will read it.' : 'Nobody has said anything yet. Somebody has to be the first, and everybody who comes later will read it.'}</p></div>}</div></div>;
}
// On somebody's page.
export function TheirLine({ p }) { useS(); const s = N.said(p); if (!s) return null; return <div class="panel line1" data-theirline><p class="small mango" style="font-weight:800">{L10.cap(whenSaid(s.n))}</p><p class="dim">{N.ask(s.n)}</p><button class="sayx" onClick={() => talk(p)}>{s.x}</button><div class="row gap6"><Hear p={p} /><button class="hearb plain" onClick={() => talk(p)}>Answer</button></div></div>; }
