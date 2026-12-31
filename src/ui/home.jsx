import * as L10 from '../lang.js'; import { useS, useState, useEffect, useRef, useMemo, Scene, Potoo, Bug, Icon, go, tab, snd, buzz, pc, nf, ago, sheet, closeSheet, device } from './kit.jsx';
import * as K from '../core.js'; import * as W from '../words.js'; import { species } from '../art.js'; import { shareMe } from './cards.js'; import { city } from './ask.jsx'; import { mutual, wants } from '../bond.js'; import { SEEK_KEYS } from '../facets.js'; import { Wish } from './bond.jsx'; import { Why } from './hunt.jsx'; import { Flower } from './walk.jsx'; import { DECKS } from '../decks.js'; import { E } from '../core.js'; import { Keep, mustKeep } from './web.jsx'; import { ExtLinks } from './marks.jsx'; import { FindBtn } from './find.jsx'; import { CocoonCard } from './wardrobe.jsx'; import { HotelTile } from './play.jsx'; import { saved } from './keep.jsx'; import { LampCard, Lamp } from './lamps.jsx'; import { F, BLANK, Row, useList } from './swarm.jsx'; import { km } from '../cities.js'; import { sayOne, words } from './say.jsx'; import { YearCard, WishCard } from './sky.jsx'; import { TurnCard } from './hotel.jsx'; import { guestsAll } from '../hotel.js';

// Press and hold. If anyone else in the swarm is holding at the same moment, both phones beat together. No words needed.
export function Hold() {
  const S = useS(), [on, setOn] = useState(false), [w, setW] = useState(0), others = useRef(new Map()), holding = useRef(false), secRef = useRef(0), tm = useRef(), sub = useRef(null), [felt, setFelt] = useState(0);
  const sid = useRef(Math.random().toString(36).slice(2, 9));
  const count = () => { const n = Date.now(); for (const [k, t] of others.current) if (n - t > 4200) others.current.delete(k); return others.current.size; };
  const hear = useRef();
  hear.current = d => {
    if (!d || typeof d.s !== 'string' || d.s === sid.current) return;
    if (d.t === 'hold') {
      const had = others.current.size;
      others.current.set(d.s, Date.now());
      if (!(S.holds[0] && Date.now() - S.holds[0].at < 60000)) { S.holds = [{ at: Date.now() }, ...S.holds].slice(0, 12); K.persist('holds'); }
      if (holding.current) { const c = count(); setW(c); if (!had && c) { buzz([28, 90, 28]); snd.hum(7); } }
    } else if (d.t === 'drop') {
      others.current.delete(d.s);
      if (holding.current) setW(count());
    }
  };
  useEffect(() => K.on('live', d => hear.current(d)), []);
  useEffect(() => { const b = K.network().board; if (b && sub.current !== b) { sub.current = b; b.sub('live:hold', d => hear.current(d)); } }, [S.boards]);
  const send = t => { const m = { t, s: sid.current }; K.gossip().live(m); const b = K.network().board; if (b && b.up) b.pub('live:hold', m); };
  const up = () => { clearInterval(tm.current); tm.current = null; if (holding.current) { holding.current = false; send('drop'); } setOn(false); setW(0); };
  const down = e => {
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { }
    clearInterval(tm.current);
    holding.current = true; secRef.current = 0; setOn(true); setFelt(0); snd.hum(0);
    const beat = () => {
      if (!holding.current) return;
      send('hold');
      const c = count(); setW(c);
      if (c) { secRef.current++; setFelt(secRef.current); buzz([28, 90, 28]); snd.hum(7); } else buzz(12);
    };
    beat(); tm.current = setInterval(beat, 1000);
  };
  useEffect(() => { const off = () => up(); addEventListener('blur', off); return () => { removeEventListener('blur', off); up(); if (sub.current) sub.current.unsub('live:hold'); }; }, []);
  const last = S.holds[0];
  return <div class="row panel" style="gap:16px"><button aria-label="Hold your light" onPointerDown={down} onPointerUp={up} onPointerCancel={up} onContextMenu={e => e.preventDefault()} style={{ width: 86, height: 86, flex: 'none', borderRadius: '40px 14px 40px 14px', touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', background: on ? w ? 'var(--glow)' : 'var(--mango)' : 'var(--leaf)', boxShadow: on ? `0 0 ${w ? 60 : 28}px ${w ? 22 : 6}px rgba(241,255,140,.45)` : 'none', transition: 'box-shadow .4s,background .3s', display: 'grid', placeItems: 'center' }}><span class={on ? '' : 'ember'} style={{ width: 30, height: 30, borderRadius: '50%', background: on ? 'transparent' : 'radial-gradient(circle,#FFFBD0 0,#F1FF8C 32%,rgba(255,181,46,.5) 60%,rgba(255,181,46,0) 72%)', transform: 'scale(1.5)' }} /></button><div class="grow"><h3>{on ? w ? w === 1 ? 'Someone is holding theirs too.' : `${w} others are holding theirs.` : 'You are holding your light.' : 'Hold your light'}</h3><p class="dim small">{on ? w ? `${felt} ${felt === 1 ? 'second' : 'seconds'} together. You can feel the beat.` : 'If anyone else holds now, you will both feel it.' : felt ? `You held on together for ${felt} seconds.` : last ? `Someone held theirs here ${ago(last.at)}.` : 'Press it when you want to know if anybody is out there.'}</p></div></div>;
}
// Whatever is waiting for you, most personal first.
function waiting(S) {
  const o = [], nm = id => (S.people.get(id) || { u: { name: 'Someone' } }).u.name; for (const id in S.veil) { const v = S.veil[id]; if (mutual(id).some(k => !v.open[SEEK_KEYS.indexOf(k)])) o.push({ t: `You and ${nm(id)} said the same secret thing.`, d: 'Neither of you knew. Open it.', to: ['both', { id }], v: 9 }); }
  for (const k in S.decks) { const D = S.decks[k]; if (D.hit && !D.open) o.push({ t: `Your secret cards with ${nm(D.id)} are open.`, d: 'Both hands are in. See what you both said yes to.', to: ['opened', { k }], v: 8 }); else if (D.tn && !D.me && D.id) o.push({ t: `${nm(D.id)} has played a hand about you two.`, d: `Secret cards: ${DECKS[D.d].name}. Your turn.`, to: ['cards', { d: D.d, id: D.id, k }], v: 7 }); }
  for (const [id, c] of Object.entries(S.chats)) if (c.unread) { const m = c.msgs[c.msgs.length - 1]; if (['yes', 'cards', 'deck'].includes(m.t)) continue; o.push({ t: m.t === 'see' && !m.me ? `${nm(id)} wrote down what they see in you.` : m.t === 'bunch' ? `${nm(id)} picked flowers for you.` : c.state === 'got' ? 'Somebody says hello.' : `${nm(id)} wrote back.`, d: 'Open it when you have a quiet minute.', to: ['chat', { id }], v: 6 + c.at / 1e14 }); }
  for (const d of S.doors) if (d.fresh) o.push({ t: `${d.fresh === 1 ? 'Something new' : `${d.fresh} new notes`} on the wall of ${d.n}.`, d: '', to: ['door', { k: d.k }], v: 3 }); return o.sort((a, b) => b.v - a.v);
}
// One introduction a night, and only for a reason. The answer is a secret yes, so nobody ever gets turned down.
function Tonight() {
  const S = useS(), p = K.tonight(), [gone, setGone] = useState(!!S.intro.done); if (!p || gone) { return !p && K.real().length > 0 && S.intro.n === K.nightNo() && !S.intro.id && K.answered() >= 10 ? <p class="dim small">No introduction tonight. Nobody new shares something rare enough with you, and Potoo won't waste your evening.</p> : null; } const why = K.reasons(p).slice(0, 2), said = Object.values(wants(p.id)).some(Boolean), v = K.cardOf(p).post.mu;
  return <div class="panel intro"><p class="small mango" style="font-weight:800">Tonight Potoo wants you to meet someone</p><button class="row" style="gap:14px;margin:8px 0 12px" onClick={() => go('person', { id: p.id })}><Bug v={v} id={p.id} n={60} size={84} live /><div class="grow"><h2>{p.u.name}</h2><p class="dim small" style="overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical">{p.u.line || species(v).name}</p></div><Icon n="chev" /></button><div class="col" style="gap:11px">{why.map(r => <Why r={r} />)}</div><p class="small" style="margin:10px 0 14px">About 1 in {nf(E.together(why.map(x => x.p)))} people share {why.length === 1 ? 'that' : 'both'} with you.</p>{said ? <p class="dim small">Your secret yes is sealed. If {p.u.name} says it too, you'll both know.</p> : <div class="row gap8"><button class="btn sm grow" onClick={() => sheet(() => <Wish id={p.id} />)}>Secret yes</button><button class="btn ghost sm grow" onClick={() => { S.intro.done = 1; K.persist('intro'); setGone(true); }}>Not tonight</button></div>}</div>;
}
// The first three things worth doing, one at a time.
const steps = S => { const did = (S.nights[K.nightNo()] || []).length; return S.flags.first ? [] : [['Let Potoo guess five answers', 'The same five for everyone on Earth tonight. After them, the numbers start to mean something.', () => go(did < 5 ? 'night' : 'deck'), K.answered() >= 10], ['Say one thing about yourself', 'One sentence, and people have something to write to you about.', sayOne, words()], ['Make sure you never lose your light', 'Two sentences bring you back on any phone.', () => go('safe'), saved()]]; };
const next1 = S => steps(S).findIndex(x => !x[3]);
function First() {
  const S = useS(), l = steps(S), k = next1(S), n = l.filter(x => x[3]).length; if (k < 0) return null;
  return <div class="panel lit firsts"><div class="row gap8"><p class="small mango grow" style="font-weight:800">{n ? 'Next' : 'Start here'}</p><div class="beads" style="width:66px">{l.map(x => <i class={x[3] ? 'on' : ''} />)}</div><button class="mini" aria-label="Hide the first steps" onClick={() => { S.flags.first = 1; K.persist('flags'); K.bump(); }}><Icon n="x" s={16} /></button></div><h2 style="margin-top:4px">{l[k][0]}</h2><p class="dim" style="margin:4px 0 12px">{l[k][1]}</p><button class="btn" onClick={l[k][2]}>{['Let it try', 'Say it', 'Do it now'][k]}</button></div>;
}
// The three people who fit best, and one of them from nearby when there is somebody.
const ANY = { ...BLANK };
function Closest() {
  const S = useS(), { list } = useList(ANY), l = useMemo(() => { const r = list.filter(x => !x.p.fake), o = r.slice(0, 3), here = S.me.city == null ? null : r.find(x => { const d = km(S.me.city, x.p.u.city); return d !== null && d <= 60; }); if (here && !o.includes(here)) o[2] = here; return o; }, [list, S.me.city]); if (!l.length) return null;
  return <div class="col gap6"><div class="row"><h2 class="grow">Closest to you</h2><button class="mango small" style="font-weight:800;padding:8px 0 8px 12px" onClick={() => { F.seg = 'people'; tab('swarm'); }}>See everyone</button></div><div>{l.map(({ p, r }) => <Row key={p.id} p={p} r={r} />)}</div></div>;
}
export const Halves = () => <svg viewBox="0 0 110 78" width="106" height="75" aria-hidden="true"><path d="M10 6h90v26l-9 7-9-7-9 7-9-7-9 7-9-7-9 7-9-7-9 7-9-7-9 7V6z" fill="#FFF2D8" transform="rotate(-3 55 20)" /><path d="M10 72h90V48l-9 7-9-7-9 7-9-7-9 7-9-7-9 7-9-7-9 7-9-7-9 7z" fill="#FFB52E" transform="rotate(2 55 60)" /><path d="M24 16h60M24 25h38" stroke="#24170C" stroke-width="4" stroke-linecap="round" transform="rotate(-3 55 20)" /></svg>;
export const Pairing = ({ v, size = 78 }) => { const r = K.duets()[0]; return <div class="row" style="gap:0"><Bug v={v} id={K.myId()} n={K.answered()} size={size} /><Bug v={r ? r.v : Array.from(v, x => -x)} id={r ? r.pk : 'friend'} n={60} size={size} /></div>; };
export function Home() {
  const S = useS(), v = K.self().post.mu, n = K.answered(), sp = species(v), night = K.nightNo(), did = (S.nights[night] || []).length, [line, setLine] = useState(null), [mood, setMood] = useState('idle'), h = new Date().getHours(); const seek = S.me.seek[0] || 'love';
  const real = K.real(), best = S.best && S.people.has(S.best.p.id) ? S.best : null, o = K.odds(), un = K.unread(), wait = waiting(S).slice(0, 3), notes = W.notes(K.self().post, n), fresh = notes.length > (S.notes.read || 0);
  const sp0 = S.flags.sp, same = sp0 && (sp0.k ? sp0.k === sp.latin : sp0.now === sp.name), was = same ? !sp0.l || sp0.l === L10.LANG ? sp0.was : '' : sp0 && sp0.l === L10.LANG ? sp0.now : ''; /* the same name in another language is no change */ useEffect(() => { if (!same || sp0.k !== sp.latin || sp0.l !== L10.LANG) { S.flags.sp = { k: sp.latin, now: sp.name, was, l: L10.LANG }; K.persist('flags'); } }, [sp.name]);
  const poke = () => { setLine(h < 5 && Math.random() < .5 ? W.say('late') : W.say('poke')); setMood(['smug', 'shock', 'sleepy', 'glad'][Math.random() * 4 | 0]); buzz(10); snd.tap(); setTimeout(() => setMood('idle'), 1500); };
  return <div class="page" style="padding-bottom:30px"><Scene height={330} floor={.76} moon={[.62, .27]} branch={[.24, .905, .42, 1]}><div style="position:absolute;left:20px;bottom:22px" onClick={() => { snd.tune(v); buzz(8); }}><Bug v={v} id={K.myId()} n={n} size={196} live /></div><div style="position:absolute;right:26px;bottom:32px" onClick={poke}><Potoo mood={mood} size={92} /></div>{line && <div class="say r pop" key={line} style="position:absolute;right:14px;bottom:160px;max-width:210px">{line}</div>}<div style="position:absolute;left:18px;top:calc(var(--sat) + 14px)"><b style="font:700 27px/1 'Swash'">Nek.uno</b></div><div class="row" style="position:absolute;right:12px;top:calc(var(--sat) + 4px);gap:6px"><ExtLinks small /><FindBtn /></div></Scene>
    <div class="col" style="margin-top:2px;gap:16px"><div><h1 class="mango">{sp.name}</h1><p class="dim small" style="margin-top:5px">{sp.latin}{was ? `. Until your latest answers: ${was}.` : ''}</p></div>
      {wait.map(w => <button class="panel row waits" onClick={() => go(...w.to)}><span class="ping" aria-hidden="true" /><div class="grow"><h3>{w.t}</h3>{w.d && <p class="dim small">{w.d}</p>}</div><Icon n="chev" /></button>)}
      <Closest /><First />
      {next1(S) === 0 ? null : did < 5 ? <div class="panel lit"><h2>{did ? 'You left Potoo halfway.' : 'Tonight, Potoo has five guesses.'}</h2><p class="dim" style="margin:6px 0 14px">The same five questions for everyone on Earth. {did ? `${5 - did} to go.` : 'Can it read you?'}</p><button class="btn" onClick={() => go('night')}>{did ? 'Finish it' : 'Let it try'}</button></div>
        : !(S.walk.n === night && S.walk.rounds) ? <div class="panel lit row" style="align-items:flex-end"><div class="grow"><h2>The path is lit.</h2><p class="dim" style="margin:6px 0 14px">A scroll that ends. Pick what feels like yours, walk past the rest.</p><button class="btn" onClick={() => go('walk')}>Take a walk</button></div><div style="margin:-10px -8px -6px -20px"><Flower id={(night * 23 + 25) % 160} size={118} /></div></div>
          : !(S.hunt.n === night && S.hunt.found && S.hunt.found.length) ? <div class="panel lit"><h2>Lights are hiding in the dark.</h2><p class="dim" style="margin:6px 0 14px">You can't see who they are, only how warm it gets.</p><button class="btn" onClick={() => go('hunt')}>Go looking</button></div>
            : <div class="panel lit"><h2>Potoo wants a rematch.</h2><p class="dim" style="margin:6px 0 14px">{nf(n)} answers so far. Lately it guesses you right {K.readable()}% of the time.</p><button class="btn" onClick={() => go('deck')}>Keep answering</button></div>}
      <Tonight /><LampCard />
      {mustKeep() && n > 9 && <Keep />}
      {best && !real.length && <button class="row" onClick={() => go('person', { id: best.p.id })} style="gap:14px"><div class="face" style="width:84px;height:86px"><Bug v={K.cardOf(best.p).post.mu} id={best.p.id} n={Object.keys(best.p.u.ans).length} size={76} /></div><div class="grow"><p class="dim small">Closest practice soul</p><h3 style="font-size:23px">{best.p.u.name}</h3><p class="small">{best.f.score >= 50 ? <>Fits you better than <b class="mango">{pc(best.f.score)}</b> of 100 strangers</> : 'Very unlike you. See where, and why that can be good.'}</p></div><Icon n="chev" /></button>}
      <button class="panel row" onClick={() => go('duets')}><div style="margin:-8px -6px -10px -8px"><Pairing v={v} size={58} /></div><div class="grow"><h3>Dare a friend</h3><p class="dim small">{K.duets().length ? `${K.duets().length} in your circle. Who knows you best?` : 'Do they know you? Do you two fit? One link, no account.'}</p></div><Icon n="chev" /></button>
      <YearCard />{guestsAll() > 0 && <div class="tiles"><HotelTile /></div>}
      <button class="row" aria-expanded={!!S.flags.more} style="padding:8px 2px" onClick={() => { S.flags.more = S.flags.more ? 0 : 1; K.persist('flags'); K.bump(); buzz(6); }}><div class="grow"><h3>More for tonight</h3><p class="dim small">Your file, an omen in two halves, something to wear, a wish.</p></div><span style={{ display: 'block', transform: S.flags.more ? 'rotate(-90deg)' : 'rotate(90deg)' }}><Icon n="chev" /></span></button>
      {S.flags.more ? <><div class="tiles"><button class="tile duo" onClick={() => { snd.tap(); go('deck'); }}><div class="ta"><Potoo mood="smug" size={62} /></div><h3>Keep answering questions</h3><p class="dim small">{nf(n)} answers so far. Every one sharpens who you find.</p></button><button class="tile duo" onClick={() => go('file')}><div class="ta"><Potoo mood="shock" size={62} /></div><h3>Potoo's file on you</h3><p class="dim small">Green flags, red flags, and who it would build for you.</p></button><button class="tile duo" onClick={() => { F.seg = 'plans'; tab('swarm'); }}><div class="ta"><Lamp lit size={78} /></div><h3>Meet up</h3><p class="dim small">Lanterns that light once enough of you say yes. In a real place, or in the hotel.</p></button><button class="tile duo" onClick={() => go('omen')}><div class="ta"><Halves /></div><h3>Tonight's omen</h3><p class="dim small">You get one half. A friend holds the other.</p></button></div>
      <CocoonCard /><WishCard /><TurnCard />
      <Hold />
      {notes.length > 0 && <button class="paper" onClick={() => go('notes')}><p class="small dim" style="font-weight:800">{fresh ? 'New in your field notes' : 'From your field notes'}</p><p style="font-size:19.5px;margin-top:5px">{notes[fresh ? notes.length - 1 : (night + notes.length) % notes.length].t}</p></button>}
      {n >= 10 && <button class="row panel" onClick={() => shareMe('odds')}><div class="grow"><p class="dim small">Your kind of person is</p><div class="big" style="font-size:40px">1 in {nf(o.one)}</div><p class="small dim" style="margin-top:5px">{city(o.one)} {real.length ? `Your ${device} knows ${nf(real.length)} so far.` : `Your ${device} knows none of them yet.`}</p></div><Icon n="share" /></button>}</> : null}
      {S.jar.length > 0 && (h >= 21 || h < 6) && <button class="panel row" onClick={() => go('jar')}><span class="jarico" aria-hidden="true" /><div class="grow"><h3>{h < 6 && h >= 0 ? 'Still awake?' : 'Before you sleep'}</h3><p class="dim small">{S.jar.length === 1 ? 'There is a light in your jar.' : `There are ${S.jar.length} lights in your jar.`} People meant what they wrote.</p></div><Icon n="chev" /></button>}
    </div></div>;
}
