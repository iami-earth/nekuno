import * as L10 from '../lang.js'; import { useS, useNav, useShown, useState, useEffect, useRef, useMemo, buzz, snd, Potoo, Bug, Icon, Top, Backdrop, back, go, swap, pc, nf, toast, N, sheet, turn, quiet } from './kit.jsx';
import * as K from '../core.js'; import { E } from '../core.js'; import * as W from '../words.js'; import { species } from '../art.js'; import { shareNight, shareMe } from './cards.js'; import { Crowd, lines, say as saying } from './rings.jsx'; import { HID } from '../bond.js'; import { useCrowd } from './ten.jsx'; import { CompatRing } from './compat.jsx';

/* ---------- moving on by itself, in plain sight ---------- */
// Counts whole seconds down and then calls done. It waits while the page is covered, a sheet is open or the phone is asleep.
export function useCount(total, done) {
  const [left, setLeft] = useState(null), [halt, setHalt] = useState(false), f = useRef(done), shown = useShown(), n = useNav(), [dark, setDark] = useState(typeof document !== 'undefined' && document.hidden), held = !shown || !!n.sheet || dark; f.current = done;
  useEffect(() => { const g = () => setDark(document.hidden); document.addEventListener('visibilitychange', g); return () => document.removeEventListener('visibilitychange', g); }, []);
  const away = useRef(false); useEffect(() => { if (held) { away.current = true; return; } if (away.current) { away.current = false; if (left !== null && left !== total) return setLeft(total); } if (left === null) return; const t = setTimeout(() => { if (left > 1) setLeft(left - 1); else { setLeft(null); quiet(400); f.current(); } }, 1000); /* a finger that was on its way must not land on the next question */ return () => clearTimeout(t); }, [left, held]);
  return { left, total, halt, start: () => { setHalt(false); setLeft(total > 0 ? total : null); }, stop: () => { setHalt(true); setLeft(null); }, off: () => setLeft(null), touch: () => { if (left !== null) setLeft(total); } };
}
export const pace = (max = 99) => Math.min(max, K.S.set.jump);
const Ring = ({ left, total }) => { const L = 2 * Math.PI * 15.5; return <span class="ring"><svg viewBox="0 0 38 38" width="38" height="38" aria-hidden="true"><circle cx="19" cy="19" r="15.500" fill="none" stroke="rgba(255,242,216,.2)" stroke-width="4" /><circle cx="19" cy="19" r="15.500" fill="none" stroke="var(--glow)" stroke-width="4" stroke-linecap="round" stroke-dasharray={L} style={{ strokeDashoffset: L * (1 - (left - 1) / total) + '' }} transform="rotate(-90 19 19)" /></svg><b>{left}</b></span>; };
// Back, the seconds that are left (tap to stop them), and on.
export function Foot({ prev, next, ct, label = 'Next', disabled, skip, cls = 'stick' }) {
  const n = ct && ct.left; return <div class={'foot3 ' + cls}>
    {prev ? <button class="btn ghost sm bk" onClick={prev}><Icon n="back" s={20} w={3} /><span>Back</span></button> : <span class="bk" />}
    {n ? <button class="count" onClick={() => { ct.stop(); buzz(8); }} aria-label={`Next question in ${n} seconds. Stop.`}><Ring left={n} total={ct.total} /><span>Stop</span></button> : ct && ct.halt && K.S.set.jump > 0 ? <button class="count quiet" onClick={() => { K.S.set.jump = 0; K.persist('set'); K.bump(); toast("It won't move on by itself any more. You can change that in Settings."); }}>Never count down</button> : <span />}
    {skip ? <button class="btn ghost sm nx" onClick={skip}>Skip</button> : <button class="btn sm nx" disabled={disabled} onClick={next}>{label}</button>}</div>;
}

/* ---------- how much it matters ---------- */
export const HEAT = ['#9DB8A6', '#FFD27A', '#FFB52E', '#FF8F3A', '#FF5F6D'];
const LAMP = ['Not at all', 'A little', 'It matters', 'A lot', 'A must'], SAYS = ["It won't count at all.", 'A gentle nudge.', 'Counts clearly in your fit.', 'Weighs heavily in your fit.', "An answer you didn't tick marks someone as a no for you."];
const LAMP4 = [[1, 'Not much'], [2, 'Matters'], [3, 'A lot'], [4, 'A must']];
export function Weigh({ w, set, acc = 1, ask = 'How much does this matter in a friend or partner?', lit, simple = false }) {
  if (simple) {
    const cur = w >= 4 ? 4 : w >= 3 ? 3 : w >= 2 ? 2 : 1;
    return <div class={'weigh simple' + (lit ? ' lit' : '')}><b>{ask}</b><div class="lamps" role="radiogroup" aria-label={ask}>{LAMP4.map(([i, t]) => <button key={i} role="radio" aria-checked={cur === i} class={cur === i ? 'on' : ''} style={{ '--c': HEAT[i], '--z': (14 + i * 4.2) + 'px' }} onClick={() => { snd.charge(i); buzz([6, 10, 16, 24, [30, 30, 50]][i]); set(i); }}><i /><span>{t}</span></button>)}</div>{cur === 4 && <p class="small" role="status">{SAYS[4]}</p>}</div>;
  }
  return <div class={'weigh' + (lit ? ' lit' : '')}><b>{ask}</b><div class="lamps" role="radiogroup" aria-label={ask}>{LAMP.map((t, i) => <button key={i} role="radio" aria-checked={w === i} class={w === i ? 'on' : ''} style={{ '--c': HEAT[i], '--z': 15 + i * 4.500 + 'px' }} onClick={() => { snd.charge(i); buzz([6, 10, 16, 24, [30, 30, 50]][i]); set(i); }}><i /><span>{t}</span></button>)}</div><p class="small" role="status">{acc === 15 ? 'All four are ticked, so it cannot count.' : acc === 0 ? 'Tick at least one answer.' : w < 0 ? 'Tap one. You can change it any time.' : SAYS[w]}</p></div>;
}

// One answer. After you have chosen, it also shows how many people would say it, and a tick: would you be glad to hear it from someone?
export function Leaf({ t, state = '', onPick, sub, tick, onTick, disabled, heat = 1, share = null }) {
  const b = <button class={'ans ' + state + (share != null ? ' sh' : '')} style={{ '--hc': HEAT[heat], '--f': share || 0 }} disabled={disabled} aria-pressed={onTick ? state === 'mine' : tick} onClick={() => onPick && onPick(1)}><i />{tick !== undefined && !onTick && <div class="tick">{tick && <Icon n="check" s={17} w={4} />}</div>}<span>{t}{sub && share == null && <em>{sub}</em>}</span>{share != null && <b class="pct">{Math.round(100 * share)}%{sub && <small>{sub}</small>}</b>}</button>;
  return onTick ? <div class="two">{b}<button class={'okay' + (tick ? ' on' : '')} role="checkbox" aria-checked={!!tick} aria-label={`Glad to hear: ${t}`} onClick={() => { buzz(8); snd.tap(); onTick(); }}><span>{tick && <Icon n="check" s={19} w={4} />}</span></button></div> : b;
}

/* ---------- one question ---------- */
// was: what happened here earlier tonight, so going back shows it as you left it. mark: what somebody else said.
export function Ask({ q, head, was, keep, next, prev, skip, mark }) {
  const S = useS(), Q = E.Q[q], g = useMemo(() => was ? was.g : K.guess(q), [q]), r = useRef(was || null), initN = useMemo(() => K.answered(), []), simpleStage = initN < 12, [showTicks, setShowTicks] = useState(false), teach = useMemo(() => was || mark || (S.flags.taught || 0) > 1 || initN > 12 ? 0 : (S.flags.taught || 0) + 1, []), [mine, setMine] = useState(was ? was.a : null), [w, setW] = useState(was ? was.w : 1), [acc, setAcc] = useState(was ? was.acc : 0), [mood, setMood] = useState(was ? 'idle' : 'think'), [line, setLine] = useState(() => was ? W.say('again') : W.before(g.sure)), ct = useCount(pace(), next), top = useMemo(() => lines(q).l[0], [q]), box = useRef(), twin = S.me.hidden[q] === 2, twins = Q.priv && HID.includes(q), rest = mine !== null && K.locked(q) > 0;
  useEffect(() => { turn(); const x = setTimeout(() => setMood(m => m === 'think' ? 'smug' : m), 900); return () => clearTimeout(x); }, []);
  const save = (a, lv, ac) => { K.answer(q, a, ac === 15 ? 0 : lv < 0 ? 1 : lv, ac); r.current = { ...r.current, g, a, w: lv, acc: ac }; keep && keep(r.current); };
  const pick = a => {
    if (a === mine || rest) return; const ac = E.defaultAccept(K.engine(), q, a), first = !r.current; setMine(a); setAcc(ac); if (first) { const ok = K.judge(q, g, a); r.current = { hit: ok }; setMood(ok ? S.potoo.streak > 2 ? 'glad' : 'smug' : Math.random() < .75 ? 'shock' : 'sulk'); setLine(W.after(ok, S.potoo.streak)); ok ? snd.hit() : snd.miss(); buzz(ok ? 12 : [18, 50, 30]); } else { setMood('smug'); setLine(W.say('swap')); snd.tap(); buzz(8); }
    save(a, w, ac); if (!teach && !Q.priv && !was && !ct.halt) ct.start(); if (box.current) { const p = box.current.closest('.page'); if (p) p.scrollTop = 0; }
  };
  const weigh = i => { setW(i); save(mine, i, acc); if (i > 2 && i !== w) { setLine(W.say(i > 3 ? 'stone' : 'heavy')); setMood('smug'); } }, flip = i => { const x = acc ^ 1 << i; setAcc(x); if (x) save(mine, w, x); }, did = mine !== null, on = () => { ct.off(); if (teach) { S.flags.taught = teach; K.persist('flags'); } next(); }, ticksOn = did && !simpleStage && showTicks;
  return <div class={'col asking' + (did ? ' did' : '')} data-qid={q} ref={box} onPointerDown={ct.touch}>
    <div style="z-index:3">{head}</div>
    <div class="bird"><Backdrop /><Potoo mood={mood} size={104} cls={mood === 'shock' ? 'shake' : ''} onClick={() => { setLine(W.say('poke')); buzz(8); }} />{did && !Q.priv && !mark ? <button class="say pop more" key={line} onClick={() => sheet(() => <Crowd q={q} a={mine} />)}>{line} <small><span>{top ? saying(top, mine) : `${Math.round(100 * K.share(q, mine))} in 100 people would say that.`} </span><u>Who says what?</u></small></button> : <div class="say pop" key={line}>{line}</div>}</div>
    <h2 class="qq">{Q.text}</h2>
    {did && !simpleStage && <div class="row gap8" style="align-items:center;justify-content:space-between">{rest ? <span class="dim small">Your answer rests now.</span> : <span />}<button class="toggleticks small" data-testid="ticks-toggle" aria-expanded={showTicks} onClick={() => { setShowTicks(!showTicks); buzz(6); }}>{showTicks ? 'Hide acceptable answers' : 'Answers you accept from others · Edit'}</button></div>}
    {ticksOn && <p class="glad"><span /><b>Tick what you'd be glad to hear from others</b><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h7a5 5 0 015 5v7m-5-5l5 5 5-5" /></svg></p>}
    <div class="col leaves">{Q.a.map((x, i) => <Leaf key={i} t={x} heat={did ? Math.max(0, w) : 1} state={!did ? '' : mine === i ? 'mine' : mark && mark.a === i ? 'theirs' : 'off'} onPick={() => pick(i)} share={did ? K.share(q, i) : null} sub={!did ? '' : mark && mark.a === i ? mark.t : i === g.a ? 'Potoo' : ''} tick={ticksOn ? !!(acc >> i & 1) : undefined} onTick={ticksOn ? () => flip(i) : undefined} />)}</div>
    {did ? <div class={'dock stick' + (teach ? ' t' : '')}><Weigh w={w} set={weigh} acc={acc} simple />{twins ? <button class="priv" aria-pressed={twin} onClick={() => { K.setVis(q, twin ? 1 : 2); buzz(8); }}><span class={'toggle' + (twin ? ' on' : '')} /><span><b>{twin ? 'Your twins can find this.' : 'Nobody sees this answer.'}</b> {twin ? 'Only somebody who said exactly the same, and opened it too. Someone could lie to find out, so keep the dangerous ones to yourself.' : 'It only sharpens your own search. Tap to let your twins find it.'}</span></button> : Q.priv ? <p class="lesson">Nobody sees this answer. It only sharpens your own search.</p> : teach === 1 ? <p class="lesson">Every answer opens your match circles further and adds 1 drop of dew for clothes and room furniture.</p> : null}<Foot cls="" prev={prev} next={on} ct={ct} disabled={!acc} /></div> : <div class="foot3 stick">{prev ? <button class="btn ghost sm bk" onClick={prev}><Icon n="back" s={20} w={3} /><span>Back</span></button> : <span class="bk" />}<span />{skip ? <button class="btn ghost sm nx" onClick={skip}>Skip</button> : <span class="nx" />}</div>}
  </div>;
}

const STAGE = [6, 12, 20, 45, 80, 140]; const toNext = n => STAGE.find(x => x > n);
export function Deck() {
  const S = useS(), [h, setH] = useState(() => [K.next(1)[0]]), [i, setI] = useState(0), [card, setCard] = useState(null), got = useRef({}), seen = useRef(null), spec = useRef(species(K.self().post.mu).name), since = useRef(K.answered()), snap = useRef(K.topFocus(10)), burst = useRef(0); if (!seen.current) seen.current = new Set(W.notes(K.self().post, K.answered()).map(x => x.id)); const q = h[i];
  const next = skipped => {
    const n = K.answered(), last = i + 1 >= h.length; let c = null;
    if (last && !skipped && !(got.current[q] || {}).told) {
      if (got.current[q]) got.current[q].told = 1;
      burst.current++;
      const name = species(K.self().post.mu).name;
      if (n === 12 || (burst.current >= 5 && n !== 11)) {
        const after = K.topFocus(10), prevMap = new Map(snap.current.map(x => [x.id, x]));
        let best = null;
        for (const a of after) {
          const b = prevMap.get(a.id), dCur = b && b.cur != null && a.cur != null ? a.cur - b.cur : 0, dCap = b ? a.cap - b.cap : 0, score = Math.abs(dCur) + dCap * 1.4;
          if (!best || score > best.score) best = { a, b, dCur, dCap, score };
        }
        snap.current = after; burst.current = 0;
        c = { k: 'focus', best, n, cap: E.ceiling(n) }; snd.grow();
      } else if (STAGE.includes(n)) { c = { k: 'grow' }; snd.grow(); }
      else if (n > 24 && name !== spec.current && n - since.current > 7) { c = { k: 'shift', was: spec.current, now: name }; spec.current = name; since.current = n; snd.grow(); }
      else { const f = W.notes(K.self().post, n).find(x => !seen.current.has(x.id)); if (f && n % 4 === 0) { c = { k: 'note', f }; seen.current.add(f.id); snd.ping(); } else if ([32, 64, 128].includes(n)) { c = { k: 'odds' }; snd.ping(); } }
    }
    if (last) setH([...h, K.next(1)[0]]); setI(i + 1); setCard(c);
  };
  const n = K.answered(), nx = toNext(n), showNx = card && card.k === 'focus' && card.n === 12 ? 12 : (nx || E.NQ), v = K.self().post.mu, prev = i > 0 ? () => { setCard(null); setI(i - 1); } : null, { has, of } = K.dewLeft(), coc = K.cocoons(), rem = Math.max(1, of - has);
  const head = <div class="top" style="margin:0;gap:8px"><button class="ic" aria-label="Close" onClick={back}><Icon n="x" /></button><div class="grow"><div class="meter"><div style={{ width: Math.min(100, 100 * n / showNx) + '%', transition: 'width .4s' }} /></div></div><span class="num small" style="white-space:nowrap">{`${n} of ${showNx}`}</span>{coc > 0 ? <button class="dewchip" onClick={() => go('cocoon')}>Cocoon</button> : <span class="dewchip" aria-label={`${has} of ${of} drops of dew`}>{`${has}/${of} dew`}</span>}</div>;
  if (q === undefined) return <div class="page full"><Top t="" /><div class="col mid" style="padding-top:60px"><Potoo mood="shock" size={150} /><h2>You answered all of it.</h2><p class="dim">Every question I have. I have nothing left. Write me new ones.</p><button class="btn" onClick={() => swap('forge')}>Write a question</button>{prev && <button class="btn ghost sm" onClick={prev}>Back</button>}</div></div>;
  if (card) return <div class="page full" key={'c' + i}>{head}<div class="col mid pop" style="padding-top:20px;gap:16px" data-testid="focus-moment">
    {card.k === 'focus' ? <>
      {card.best ? <CompatRing f={card.best.a.f} n={card.best.a.n} hero onClick={() => go('person', { id: card.best.a.id })} /> : <Bug v={v} id={K.myId()} n={n} size={180} live />}
      <h2>{card.n === 12 ? `Twelve answered. Match circles open to ${card.cap}%.` : card.best && card.best.b && card.best.b.cur != null && card.best.a.cur != null && card.best.a.cur !== card.best.b.cur ? (card.best.a.cur > card.best.b.cur ? `Your circle with ${card.best.a.name} opened.` : `Your circle with ${card.best.a.name} got clearer.`) : `Match circles now open up to ${card.cap}%.`}</h2>
      <p class="dim" style="max-width:330px">{card.best && card.best.b && card.best.b.cur != null && card.best.a.cur != null && card.best.a.cur !== card.best.b.cur ? `With ${card.best.a.name}: ${card.best.b.cur}% to ${card.best.a.cur}% (max ${card.best.a.cap}% with ${card.best.a.n} shared).` : card.best ? `${card.best.a.name} is at ${card.best.a.cur == null ? '?' : card.best.a.cur + '%'} (max ${card.best.a.cap}% with ${card.best.a.n} shared).` : `${nf(n)} of ${E.NQ} questions answered.`}</p>
      <div class="panel lit" style="width:100%;max-width:340px;padding:12px 14px"><div class="meter dewbar" style="margin-bottom:8px"><div style={{ width: Math.min(100, coc ? 100 : 100 * has / of) + '%' }} /></div><p class="small">{coc > 0 ? 'A cocoon is ready to open for bug clothes or room furniture.' : `${rem} more ${rem === 1 ? 'answer' : 'answers'} to hatch clothes or room furniture.`}</p></div>
      <div class="row gap8 wrap" style="justify-content:center"><button class="btn" onClick={() => setCard(null)}>Keep answering</button>{coc > 0 && <button class="btn soft" onClick={() => go('cocoon')}>Open cocoon</button>}</div></>
      : card.k === 'grow' ? <><Bug v={v} id={K.myId()} n={n} size={230} live /><h2>Your firefly grew.</h2><p class="dim">{nx ? `${nx - n} more answers until it changes again.` : 'Fully grown. It keeps shifting as you do.'}</p><button class="btn" onClick={() => setCard(null)}>Keep going</button><button class="btn ghost sm" onClick={() => shareMe('me')}>Show someone</button></>
      : card.k === 'shift' ? <><Bug v={v} id={K.myId()} n={n} size={220} live /><p class="dim">You were {L10.kind(card.was)}.</p><h1 class="mango">{card.now}</h1><p class="dim">Your last answers moved something. This fits better now.</p><button class="btn" onClick={() => setCard(null)}>Keep going</button><button class="btn ghost sm" onClick={() => shareMe('me')}>Show someone</button></>
      : card.k === 'note' ? <><Potoo mood="glad" size={120} /><h2>New page in your field notes</h2><div class="paper" style="text-align:left;font-size:20px;line-height:1.38">{card.f.t}</div><button class="btn" onClick={() => setCard(null)}>Keep going</button></>
        : <><Odds /><button class="btn" onClick={() => setCard(null)}>Keep going</button></>}
    </div></div>;
  return <div class="page full" key={i}><Ask q={q} head={head} was={got.current[q]} keep={x => { got.current[q] = { ...got.current[q], ...x }; }} next={() => next()} prev={prev} skip={() => { K.skip(q); next(true); }} /></div>;
}
export const city = n => { const k = Math.round(1e6 / n); return k >= 1000 ? `In a city of a million, that's ${nf(Math.round(k / 100) * 100)} people.` : `In a city of a million, that's still ${nf(k)} ${k === 1 ? 'person' : 'people'} walking around right now.`; };
export function Odds() { const o = K.odds(); return <><p class="dim">Someone who fits you better than 99 out of 100 people is</p><div style="font:700 62px/1 'Sansita';color:var(--mango)">1 in {nf(o.one)}</div><p class="dim" style="max-width:330px">That's an estimate from what you've answered so far. {city(o.one)}</p><button class="btn soft sm" onClick={() => shareMe('odds')}>What's yours? Ask a friend</button></>; }

/* ---------- tonight's five ---------- */
export function Night() {
  const S = useS(), [n] = useState(K.nightNo), qs = K.nightly(n), done = S.nights[n] || [], [k, setK] = useState(Math.min(4, done.length)), [fin, setFin] = useState(done.length >= 5), got = useRef({}), mark = (i, v) => { const l = [...(S.nights[n] || [])]; if (l[i] === undefined || v) l[i] = v; S.nights[n] = l; K.persist('nights'); }, step = i => { if (i >= 5) { setFin(true); snd.grow(); } else setK(i); }, c = useCrowd(qs);
  const head = <div class="top" style="margin:0"><button class="ic" aria-label="Close" onClick={back}><Icon n="x" /></button><div class="row grow gap6" style="justify-content:center">{qs.map((_, i) => <div key={i} style={{ width: 26, height: 12, borderRadius: '8px 2px 8px 2px', background: i < done.length ? done[i] ? 'var(--mango)' : 'var(--glow)' : i === k ? 'rgba(255,242,216,.5)' : 'var(--selva)' }} />)}</div><span style="width:34px" /></div>;
  if (fin) { const read = done.filter(x => x).length, all = qs.every(q => S.me.ans[q]), stay = c && all ? E.left(c, qs.map(q => S.me.ans[q].a)).count : null; return <div class="page full"><Top t="" /><div class="col mid" style="gap:16px;padding-top:8px"><Potoo mood={read >= 4 ? 'glad' : read <= 1 ? 'shock' : 'smug'} size={150} /><h2>{read === 0 ? "It couldn't read you at all." : read === 5 ? 'It read all five. Awkward.' : read === 1 ? 'Potoo read you once in five.' : `Potoo read you ${read} times out of 5.`}</h2><div class="row gap8">{done.map((x, i) => <div key={i} class="pop" style={{ width: 46, height: 46, borderRadius: '18px 5px 18px 5px', background: x ? 'var(--mango)' : 'var(--glow)', color: 'var(--ink)', display: 'grid', placeItems: 'center', animationDelay: i * .08 + 's' }}><Icon n={x ? 'check' : 'x'} s={22} w={3.6} /></div>)}</div>{stay !== null && <div class="panel lit" style="width:100%"><div style="font:700 54px/1 'Sansita';color:var(--mango)">{nf(stay)}</div><p style="margin-top:4px">of 10,000 people would have said all five like you.</p></div>}<p class="dim">Everyone on Earth got these same five tonight. Compare with a friend. New ones tomorrow.</p><button class="btn" onClick={() => shareNight(n, done, stay)}>Dare someone</button><button class="btn ghost" onClick={() => swap('deck')}>More questions</button></div></div>; }
  return <div class="page full" key={k}><Ask q={qs[k]} head={head} was={got.current[k]} keep={x => { got.current[k] = x; if ((S.nights[n] || [])[k] === undefined || x.hit) mark(k, x.hit ? 1 : 0); }} next={() => step(k + 1)} prev={k > 0 && got.current[k - 1] ? () => setK(k - 1) : null} skip={() => { K.skip(qs[k]); mark(k, 0); step(k + 1); }} /></div>;
}
