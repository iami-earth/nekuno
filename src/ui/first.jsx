// Nobody comes in alone: the real people behind the game, three to say hello to, and somebody at the door for whoever is new.
import * as L10 from '../lang.js'; import { useS, useState, useRef, useMemo, useEffect, Bug, Potoo, Icon, go, tab, sheet, closeSheet, snd, buzz, pc } from './kit.jsx';
import * as K from '../core.js'; import { E } from '../core.js'; import { cityName, LANGS } from '../cities.js'; import { F, BLANK, ANY, Row, useList, passes, age } from './swarm.jsx'; import { hearBack, canHear } from './say.jsx'; import { days } from '../kid.js';

const face = (p, size) => <Bug v={K.cardOf(p).post.mu} id={p.id} n={Math.max(6, Object.keys(p.u.ans).length)} size={size} />;
export const whenHere = u => { const d = K.lastHere(u); return d < 1.1 ? 'here today' : d < 2.1 ? 'here yesterday' : d < 7 ? 'here this week' : ''; };

/* ---------- before the name ---------- */
// The ten thousand were invented. These aren't. No names and no words yet: that is for people who are in.
function Alike({ p, s, k, on }) { const both = K.SIX.filter(q => p.u.ans[q] && K.S.me.ans[q] && p.u.ans[q].a === K.S.me.ans[q].a), t = p.u.city != null ? `Somebody in ${cityName(p.u.city)}` : 'Somebody out there'; return <div class="col" style="gap:14px"><div class="row" style="gap:14px">{face(p, 84)}<div class="grow"><h2>{t}</h2><p class="dim small">{[whenHere(p.u), p.u.langs.length ? L10.list(p.u.langs.slice(0, 3).map(l => LANGS[l] || l)) : ''].filter(Boolean).join(L10.clause)}</p></div></div><p>Gave {s} of the same {k} answers as you:</p><div class="paper small col gap8">{both.map(q => <p><span>{E.Q[q].text}</span> <b>{E.Q[q].a[p.u.ans[q].a]}</b></p>)}</div><button class="btn wide" onClick={() => { closeSheet(); on(); }}>Create my profile</button><p class="dim small mid">Then you see the name, and can say hello.</p></div>; }
export function Folk({ langs, on }) {
  const S = useS(), l = useMemo(() => K.already(3, langs), [S.people.size, K.answered()]); if (!l.length) return null;
  return <div class="folk hatch3" data-real={l.length}><p>The ten thousand are invented. <b>{l.length === 1 ? 'This one is real:' : `These ${l.length} are real:`}</b></p><div class="row">{l.map(x => <button onClick={() => { snd.tune(K.cardOf(x.p).post.mu); buzz(8); sheet(() => <Alike {...x} on={on} />); }}>{face(x.p, 58)}<b>{x.s} of {x.k} like you</b><span>{x.p.u.city != null ? cityName(x.p.u.city) : 'Somewhere'}</span></button>)}</div></div>;
}

/* ---------- three to say hello to ---------- */
const rare = p => K.reasons(p, .34).find(x => x.q !== undefined); // the rarest thing you both said, if it is rare at all
// Why this one: what you both wrote about, else their own words, and the rarest thing you both said. What half the world says is no reason.
export function Reason({ p }) {
  const e = K.echoes(p.u)[0], w = e ? K.echoLine(p.u, e[2]) : p.u.line || (p.u.prompts[0] || [])[1] || '', r = rare(p);
  return <div class="col why2" style="gap:9px">{w && <p class="their">{e && <span class="small glow">You both wrote about this:</span>}<b>{w}</b></p>}{r && <p class="small">You both said “<b>{E.Q[r.q].a[r.a]}</b>”. <span class="dim">{r.p < .08 ? `Only ${Math.max(1, Math.round(r.p * 100))} in 100 do.` : `${Math.round(r.p * 100)} in 100 do.`}</span></p>}</div>;
}
const Lead = ({ p, r }) => { const a = age(p), e = K.early(p), h = K.awakeNow(p.id) ? 'awake right now' : K.isNew(p.u) ? 'new here' : whenHere(p.u); return <div class="panel lead" data-near={p.id}><button class="row" style="gap:14px" onClick={() => go('person', { id: p.id })}><div class="face big1">{face(p, 80)}</div><div class="grow"><h2>{p.u.name}{a ? <span class="dim"> {a}</span> : null}</h2><p class="small">{[p.u.city != null ? cityName(p.u.city) : '', h].filter(Boolean).join(L10.clause)}</p></div>{e ? e[0] * 2 >= e[1] && <div class="mid"><div class="big">{e[0]}<small>/{e[1]}</small></div><p class="dim" style="font-size:14px;line-height:1.1">the same</p></div> : r.score >= 50 && <div class="mid"><div class="big">{pc(r.score)}</div><p class="dim" style="font-size:14px;line-height:1.1">fit</p></div>}</button><Reason p={p} /><button class="btn wide" data-hello={p.id} onClick={() => { snd.tap(); go('flash', { id: p.id }); }}>Say hello to {p.u.name}</button></div>; };
export function Three() {
  const S = useS(), { list, busy } = useList(ANY) /* read here, not above: these files load each other */, kept = useRef({ at: 0, l: [], n: -1 }), [on, setOn] = useState(false), out = K.helloToday(), wrote = Object.keys(S.chats).length, door = (K.guests()[0] || {}).id; /* whoever stands at the door isn't shown twice */
  const l = useMemo(() => { const c = kept.current; if (c.n === wrote && c.l.length > 2 && !c.l.some(x => x.p.id === door) && (busy || Date.now() - c.at < 40000)) return c.l; /* they hold still under a thumb */ const o = list.filter(x => !x.p.fake && x.p.id !== door && !(S.chats[x.p.id] && S.chats[x.p.id].msgs.length)).map(x => ({ ...x, v: K.worth(x.p, Math.max(0, x.s)) })).sort((a, b) => b.v - a.v).slice(0, 14).map(x => { const w = rare(x.p); return { ...x, v: x.v + (!w ? 0 : w.p <= .2 ? 10 : 6) }; }).sort((a, b) => b.v - a.v).slice(0, 3).filter((x, i) => !i || x.v > 0) /* two good ones are better than three */; kept.current = { at: Date.now(), l: o, n: wrote }; return o; }, [list, wrote, door, S.me.city]);
  if (S.flags.rest) return <div class="panel intro"><div class="row" style="gap:12px"><Potoo mood="sleepy" size={84} /><div class="grow"><h2>You have somebody to talk to.</h2></div></div><p class="dim" style="margin:8px 0 12px">So nobody new is suggested, and nobody new finds you. Letters arrive as always.</p><button class="btn ghost sm" onClick={() => K.rest(0)}>I'd like to meet people again</button></div>;
  if (out > 2 && !on) return <Enough more={() => setOn(true)} />; if (!l.length) return busy || door ? null : <Few />; const names = Object.entries(S.chats).filter(([id, c]) => c.state === 'sent' && S.people.has(id)).sort((a, b) => b[1].at - a[1].at).slice(0, 3).map(([id]) => S.people.get(id).u.name);
  return <div class="col gap8"><div class="row wrap"><h2 class="grow">{out ? 'And these fit you too' : l.length > 1 ? `${l.length} people for you` : 'Somebody for you'}</h2><button class="mango small" style="font-weight:800;padding:8px 0 8px 12px" onClick={() => { F.seg = 'people'; tab('swarm'); }}>See everyone</button></div>{names.length > 0 && <p class="dim small" style="margin-top:-6px">Your hello is on its way to {L10.list(names)}.</p>}
    <Lead p={l[0].p} r={l[0].r} />{l.length > 1 && <div>{l.slice(1).map(({ p, r }) => <div key={p.id} data-near={p.id}><Row p={p} r={r} /></div>)}</div>}</div>;
}
// Somebody looks for love, and among the few who are here nobody looks for the same. That is the loneliest way to come in, so it isn't met with an empty page.
function Few() {
  const S = useS(), [late, setLate] = useState(false); useEffect(() => { const t = setTimeout(() => setLate(true), 6000); return () => clearTimeout(t); }, []); const R = K.real(), L = S.me.seek, n = L.includes('friend') ? 0 : R.filter(p => passes(p, { ...BLANK, seek: 'friend' })).length; if (!late || !R.length || !L.length || S.me.sealed || R.every(p => S.chats[p.id] && S.chats[p.id].msgs.length)) return null;
  return <div class="panel few"><h2>Nobody who looks for the same as you is here yet.</h2><p class="dim" style="margin:6px 0 14px">{n ? (n === 1 ? 'But one person here would like a friend.' : `But ${n} people here would like a friend.`) + ' If you look for friends too, you see them, and they see you.' : 'As soon as somebody comes who does, they stand right here. Until then you can look at everyone.'}</p><div class="row gap8 wrap">{n > 0 && <button class="btn sm" data-too onClick={() => { snd.ping(); K.setMe({ seek: [...L, 'friend'] }); }}>Look for friends too</button>}<button class={'btn sm' + (n ? ' ghost' : '')} onClick={() => { F.wide = 1; F.seg = 'people'; tab('swarm'); }}>See everyone</button></div></div>;
}
// An evening here has an end.
function Enough({ more }) { return <div class="panel intro"><div class="row" style="gap:12px"><Potoo mood="sleepy" size={84} /><div class="grow"><h2>Three hellos are out. That's plenty for one day.</h2></div></div><p class="dim" style="margin:8px 0 12px">Most people look in once a day, so give them until tomorrow. Three new ones will be waiting for you then.</p><div class="row gap8 wrap">{canHear() && !K.S.set.notify && <button class="btn sm" onClick={() => hearBack('')}>Tell me when one answers</button>}<button class="btn ghost sm" onClick={more}>Show me more anyway</button></div></div>; }

// Two people who write to each other on several days have found what they came for. A place against loneliness should say so, and step aside if they like.
export function Found() {
  const S = useS(), hit = S.flags.rest || S.flags.restAsk ? null : Object.entries(S.chats).map(([id, c]) => [id, days(c.msgs)]).filter(x => x[1] >= 3 && S.people.has(x[0])).sort((a, b) => b[1] - a[1])[0]; if (!hit) return null;
  const shut = v => { S.flags.restAsk = 1; K.persist('flags'); if (v) K.rest(1); K.bump(); snd.ping(); }, n = S.people.get(hit[0]).u.name;
  return <div class="panel lit found1"><h2>You and {n} have written to each other on {hit[1]} days.</h2><p class="dim" style="margin:6px 0 14px">That's what all of this is for. If it is enough for now, Potoo stops introducing people and takes your light off the boards. Your letters stay.</p><div class="row gap8 wrap"><button class="btn sm" onClick={() => shut(1)}>Keep it quiet for a while</button><button class="btn ghost sm" onClick={() => shut(0)}>Go on as before</button></div></div>;
}

/* ---------- at the door ---------- */
export function Guests() {
  const S = useS(), l = K.guests(), p = l[0]; if (!p) return null; const d = Math.floor(Date.now() / 864e5) - p.u.since, a = age(p), nope = () => { K.hailed(p.id); buzz(6); };
  return <div class="panel lit guest" data-guest={p.id}><p class="small mango" style="font-weight:800">Somebody came in and knows nobody yet</p><button class="row" style="gap:14px;margin:8px 0 10px" onClick={() => go('person', { id: p.id })}><div class="face big1">{face(p, 80)}</div><div class="grow"><h2>{p.u.name}{a ? <span class="dim"> {a}</span> : null}</h2><p class="small">{[p.u.city != null ? cityName(p.u.city) : '', d < 1 ? 'since today' : d < 2 ? 'since yesterday' : 'for two days now'].filter(Boolean).join(L10.clause)}</p></div><Icon n="chev" /></button><Reason p={p} /><p class="small" style="margin:12px 0">Potoo asks the five who fit best to open the door. You are one of them.</p><div class="row gap8"><button class="btn sm grow" data-welcome={p.id} onClick={() => { snd.tap(); go('flash', { id: p.id }); }}>Say welcome</button><button class="btn ghost sm" onClick={nope}>Not today</button></div></div>;
}
// For the one who is new: who has been told.
export function Announced() { const S = useS(); if (!S.set.net || !S.set.found || S.me.sealed || !S.flags.on || Date.now() - S.flags.on > 2 * 864e5 || K.real().length < 3 || Object.values(S.chats).some(c => c.msgs.some(m => !m.me))) return null; return <p class="dim small announced">You're new, so the five people who fit you best are asked to say hello when they look in. That can take a day.</p>; }

/* ---------- your words find people ---------- */
// While somebody writes a line about themselves: who here has written about the same thing, in any of four languages.
export function Alikes({ t, names }) {
  const S = useS(), l = useMemo(() => t && t.trim().length > 2 ? K.alike(t, 99).filter(x => K.echoLine(x.p.u, x.e[0][2])) : [], [t, S.people.size]); if (!l.length) return null;
  return <div class="alikes pop" role="status"><p class="small glow">{l.length === 1 ? 'Somebody here wrote about that too:' : `${l.length} people here wrote about that too:`}</p>{l.slice(0, 2).map(({ p, e }) => <div class="row gap8" key={p.id}>{face(p, 38)}<p class="small grow"><b>{K.echoLine(p.u, e[0][2])}</b> <span class="dim">{names ? p.u.name : p.u.city != null ? cityName(p.u.city) : ''}</span></p></div>)}</div>;
}

/* ---------- nobody at all ---------- */
// Some networks let no notice board through, and somebody has to be the first. Either way: say so, and say what works anyway.
export function Nobody() {
  const S = useS(), [late, setLate] = useState(false); useEffect(() => { const t = setTimeout(() => setLate(true), Math.max(800, 15000 - performance.now())); /* boards get fifteen seconds from the moment the page opened */ return () => clearTimeout(t); }, []); if (!late || !S.set.net || S.me.sealed || K.real().length || S.peers) return null;
  return <div class="panel nobody"><h2>{S.boards ? 'Nobody is here yet. You are the first.' : "I can't reach anybody from here yet."}</h2><p class="dim" style="margin:6px 0 14px">{S.boards ? 'Your light stays on for whoever comes next. Until then, a friend is the best start.' : "This network lets no notice board through. Your answers are safe, and I'll keep trying. Another network often helps, and a friend's link works even without."}</p><div class="row gap8 wrap"><button class="btn sm" onClick={() => go('duets')}>Dare a friend</button><button class="btn ghost sm" onClick={() => go('scan')}>Scan a light</button></div></div>;
}
