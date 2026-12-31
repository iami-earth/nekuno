import { hearBack } from './say.jsx';
import * as L10 from '../lang.js'; import { useS, useState, useEffect, useRef, Icon, Text, go, back, sheet, closeSheet, ask, toast, snd, buzz, quiet, Toggle, useShown } from './kit.jsx';
import * as K from '../core.js'; import { E } from '../core.js'; import { PROMPTS } from '../light.js'; import { cut } from '../album.js'; import { Flower } from './walk.jsx'; import { Thumb } from './studio.jsx'; import { Recorder, canRecord, player, quietAll, LONGEST, BARS } from './voice.js';

/* ---------- a finger that stays ---------- */
// Holding something for a moment, or the right button of a mouse. The tap that ends it doesn't count as a tap. Pulling to the right is an answer.
export function useHold(onHold, { pull, double } = {}) {
  const st = useRef({}).current; useEffect(() => () => clearTimeout(st.t), []); const stop = () => { clearTimeout(st.t); st.t = 0; }, home = e => { if (st.pulled) { st.pulled = false; e.style.transition = 'transform .18s'; e.style.transform = ''; setTimeout(() => { e.style.transition = ''; }, 200); } };
  return !onHold ? {} : {
    onPointerDown: e => { if (e.button > 0 || (e.pointerType === 'mouse' && !pull)) return; st.x = e.clientX; st.y = e.clientY; st.held = false; st.pulled = false; st.off = false; st.el = e.currentTarget; stop(); if (e.pointerType !== 'mouse') st.t = setTimeout(() => { st.t = 0; if (st.pulled || st.off) return; st.held = true; buzz(18); onHold(); }, 420); },
    onPointerMove: e => { if (st.x === undefined || e.pointerType === 'mouse') return; const dx = e.clientX - st.x, dy = e.clientY - st.y; if (Math.hypot(dx, dy) > 9) stop(); if (!pull || st.held || st.off) return; if (!st.pulled) { if (Math.abs(dy) > 12) { st.off = true; return; } if (dx < 14) return; st.pulled = true; } const d = Math.max(0, Math.min(78, dx * .8)); st.el.style.transform = `translateX(${d}px)`; if (d > 50 && !st.rang) { st.rang = true; buzz(10); } if (d <= 50) st.rang = false; },
    onPointerUp: e => { stop(); if (st.held) quiet(90); /* the finger lifts over whatever has just opened */ if (st.pulled) { if (st.rang) pull(); st.rang = false; home(st.el); st.held = true; setTimeout(() => { st.held = false; }, 60); } else if (double && !st.held && e.pointerType !== 'mouse') { const t = Date.now(); if (t - (st.last || 0) < 300) { st.last = 0; double(); } else st.last = t; } st.x = undefined; }, onPointerCancel: () => { stop(); st.x = undefined; if (st.el) home(st.el); },
    onContextMenu: e => { if (window.getSelection && String(getSelection())) return; e.preventDefault(); if (!st.held) { stop(); st.held = true; onHold(); setTimeout(() => { st.held = false; }, 60); } }, onClickCapture: e => { if (st.held) { st.held = false; e.stopPropagation(); e.preventDefault(); } },
  };
}

/* ---------- small feelings ---------- */
export const QUICK = ['💜', '😂', '🥹', '👌', '🔥', '🙏'], MORE = '❤️ 🧡 💛 💚 💙 🤍 🫶 🤗 😊 😍 🥰 😘 😉 😎 😅 😭 😢 😮 🤯 🤔 🙃 🫠 😴 😇 👀 👍 👏 🙌 🤝 💪 🤌 ✌️ ✨ 🎉 💯 🌙 ☀️ 🌈 🌱 🌸 🍀 🦉 🐞 ☕ 🍜 🍕 🎶 🎈'.split(' ');
const when = t => L10.moment(t, { weekday: 'long', hour: '2-digit', minute: '2-digit', ...(Date.now() - t > 6 * 864e5 ? { day: 'numeric', month: 'long', weekday: undefined } : {}) });
export function Menu({ id, m, name, what, answer, all: open = false }) {
  const [all, setAll] = useState(open), [own, setOwn] = useState(''), can = /^[0-9a-f]{6,16}$/.test(m.i), mine = (m.re || {}).me, give = e => { closeSheet(); K.react(id, m.i, e); K.S.flags.held = 1; K.persist('flags'); snd.tap(); buzz(10); };
  return <div class="col" style="gap:14px">{can && <div class={'feels ' + (all ? 'all' : 'six')}>{(all ? [...QUICK, ...MORE] : QUICK).map(e => <button class={mine === e ? 'on' : ''} aria-label={`React with ${e}`} aria-pressed={mine === e} onClick={() => give(e)}>{e}</button>)}{!all && <button aria-label="More emoji" onClick={() => setAll(true)}><Icon n="plus" s={22} /></button>}</div>}
    {all && <input type="text" value={own} placeholder="Or any emoji from your keyboard" aria-label="Any emoji" onInput={e => { const v = e.currentTarget.value.trim(); if (K.isEmoji(v)) give(v); else setOwn(e.currentTarget.value); }} />}
    {!all && <div>{can && answer && <button class="item" onClick={() => { closeSheet(); answer(); }}><Icon n="reply" /><b class="grow">Answer this one</b></button>}{(m.x || m.ab) && <button class="item" onClick={() => { const t = m.x || K.aboutText(m.ab); closeSheet(); navigator.clipboard ? navigator.clipboard.writeText(t).then(() => toast('Copied.'), () => toast('This browser does not let me copy.')) : toast('This browser does not let me copy.'); }}><Icon n="copy" /><b class="grow">Copy the words</b></button>}<button class="item" onClick={() => ask('Delete this here?', `It disappears from your ${what || 'phone'}. ${m.me ? `${name} still has it.` : `${name} doesn't find out.`}`, 'Delete', () => { K.dropMsg(id, m.i); buzz(12); })}><Icon n="x" /><b class="grow" style="color:var(--guava)">Delete it here</b></button></div>}
    <p class="dim small" style="text-align:center">{m.me ? 'You' : name}, {when(m.at)}</p></div>;
}

/* ---------- one thing somebody said, wherever it is shown ---------- */
// What a message is about: ['q', question, answer of the one who gets it, of the one who sends it, 0] (4: no answer), ['i', photo, whose], ['p', prompt, text, whose], ['t', title, text, whose], ['f', flower, whose]. whose: 1 if it belongs to the one who sent it.
export function About({ a, me, name, small, onX, id }) {
  const theirs = !!a[a.length - 1] !== !!me, head = a[0] === 'q' ? E.Q[a[1]].text : a[0] === 'p' ? PROMPTS[a[1]] : a[0] === 't' ? a[1] : '', body = a[0] === 'q' ? '' : a[0] === 'i' ? theirs ? `A photo of ${name}` : 'A photo of you' : a[0] === 'f' ? E.FL[a[1]].text : a[2], [they, I] = me ? [a[2], a[3]] : [a[3], a[2]], said = (w, k) => <span class="as"><span class="aw">{w}: </span>{E.Q[a[1]].a[k]}</span>;
  return <div class={'about' + (small ? ' small' : '')}>{a[0] === 'f' && <Flower id={a[1]} size={54} />}{a[0] === 'i' && <Thumb id={theirs ? id : K.myId()} i={a[1]} name={name} />}<div class="grow">{head && <p class="ah">{head}</p>}<p class="ab">{a[0] !== 'q' ? body : they === I ? said('You both', I) : <>{they < 4 && said(name, they)}{I < 4 && said('You', I)}</>}</p></div>{onX && <button class="ic" aria-label="Take this away" onClick={onX}><Icon n="x" s={20} /></button>}</div>;
}
export const Quote = ({ r, me, name, onClick, onX }) => <div class="quote" onClick={onClick}><div class="grow"><b>{!!r.me === !!me ? (me ? 'You' : name) : (me ? name : 'You')}</b><p>{r.x || '...'}</p></div>{onX && <button class="ic" aria-label="Take this away" onClick={onX}><Icon n="x" s={20} /></button>}</div>;
// Wraps something on a person's page so that it can be taken into the conversation. Holding it works, and so does the small bubble in its corner.
export function Ask({ p, a, children, cls = '', style }) {
  const S = K.S, off = !p || p.fake || p.id === K.myId(), f = () => sheet(() => <Say p={p} a={a} />), h = useHold(off ? null : f); if (off) return <div class={cls} style={style}>{children}</div>;
  return <div class={cls + ' askable'} style={style} {...h}>{children}<button class="askb" aria-label={`Talk to ${p.u.name} about this`} onClick={f}><Icon n="talk" s={19} /></button></div>;
}
export function Say({ p, a, ph }) {
  const c = K.S.chats[p.id], hi = K.firstWord(p.id), wait = c && c.state === 'sent', [t, setT] = useState(''), max = hi ? 240 : 600; if (wait) return <div class="col"><h2>{p.u.name} hasn't answered yet.</h2><p class="dim">You can write again once they do. Then hold this again.</p><button class="btn wide" onClick={closeSheet}>All right</button></div>;
  const send = () => { K.send(p.id, { t: hi ? 'flash' : 'msg', x: t.trim(), ab: a }); K.S.flags.asked = 1; K.persist('flags'); closeSheet(); snd.ping(); buzz([20, 40, 60]); hi ? (toast(`Your hello is on its way to ${p.u.name}.`), hearBack(p.u.name)) : go('chat', { id: p.id }); };
  return <div class="col" style="gap:14px"><h2>{hi ? `Say hello to ${p.u.name} with this` : `Talk to ${p.u.name} about this`}</h2><About a={a} me={1} name={p.u.name} id={p.id} /><Text v={t} max={max} set={setT} rows={3} area="Your words" ph={ph || (a[0] === 'q' ? 'Why do you think so?' : 'I have to ask about this...')} /><button class="btn wide" disabled={!t.trim()} onClick={send}>{hi ? 'Flash' : 'Send'}</button>{hi && <p class="dim small">One message until they answer. That keeps the dark quiet.</p>}</div>;
}

/* ---------- voices ---------- */
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export function Voice({ v, get, done, dark }) {
  // get(f): asks for the sound and calls back with its bytes, or nothing. Returns a way to stop asking.
  const [st, setSt] = useState({ at: 0, on: false }), [load, setLoad] = useState(''), [sp, setSp] = useState(1), pl = useRef(null), want = useRef(false), off = useRef(null), shown = useShown(); useEffect(() => () => { off.current && off.current(); pl.current && pl.current.free(); }, []); useEffect(() => { if (!shown && pl.current) pl.current.pause(); }, [shown]);
  const begin = () => { const r = pl.current.play(); if (r && r.catch) r.catch(e => { if (e && e.name === 'NotSupportedError') setLoad('bad'); }); }, tap = () => {
    buzz(8); if (pl.current) return st.on ? pl.current.pause() : begin(); if (load === 'wait') { want.current = false; setLoad(''); return; } want.current = true; setLoad('wait'); let late = setTimeout(() => setLoad(l => l === 'wait' ? 'far' : l), 9000);
    off.current = get(b => { clearTimeout(late); if (!b) return setLoad('bad'); setLoad(''); if (pl.current) return; pl.current = player(b, v.m, s => { if (s.bad) setLoad('bad'); setSt(s.end ? { at: 0, on: false } : s); }); if (sp !== 1) pl.current.speed(sp); if (want.current) begin(); });
  }, bars = (v.w || '').padEnd(BARS, '1').slice(0, BARS), p = Math.min(1, st.at / v.d), jump = e => { if (!pl.current) return; const r = e.currentTarget.getBoundingClientRect(); pl.current.seek(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * v.d); }, fast = () => { const n = sp === 1 ? 1.5 : sp === 1.5 ? 2 : 1; setSp(n); pl.current && pl.current.speed(n); };
  return <div class={'voice' + (dark ? ' dark' : '')}><button class="vplay" aria-label={st.on ? 'Pause' : 'Listen'} onClick={tap}>{load === 'wait' ? <i class="spin" /> : <Icon n={st.on ? 'pause' : 'playb'} s={24} />}</button><div class="grow"><svg class="vwave" viewBox={`0 0 ${BARS * 5} 32`} preserveAspectRatio="none" aria-hidden="true" onClick={jump}>{[...bars].map((c, i) => { const h = 3 + parseInt(c, 16) * 1.85; return <rect x={i * 5 + 1} y={16 - h / 2} width="3" height={h} rx="1.5" fill="currentColor" fill-opacity={(i + .5) / BARS <= p ? 1 : .38} />; })}</svg><div class="vfoot"><span class="num">{clock(st.on || st.at ? st.at : v.d)}</span>{load === 'far' ? <span>It comes as soon as their phone or a board answers.</span> : load === 'bad' ? <span>This phone can't play it.</span> : (st.on || sp !== 1) && <button class="num" aria-label="Speed" onClick={fast}>{sp}x</button>}</div></div></div>;
}
// Recording: one tap starts, one tap sends. Nothing leaves the phone before that.
export function Record({ onDone, onClose, longest = LONGEST, send = 'Send' }) {
  const rec = useRef(null), [s, setS] = useState(0), [l, setL] = useState([]), [busy, setBusy] = useState(false), end = useRef(false), shown = useShown();
  const finish = async () => { if (end.current || !rec.current || !rec.current.t0) return; end.current = true; setBusy(true); const o = await rec.current.stop(); if (!o) { toast('That was too short to hear.'); return onClose(); } if (o.big) { toast('That was too long to send. Try a shorter one.', 4000); return onClose(); } snd.asleep(false); onDone(o); onClose(); }, drop = () => { end.current = true; rec.current && rec.current.cancel(); snd.asleep(false); onClose(); };
  useEffect(() => { quietAll(); snd.asleep(true); const r = rec.current = new Recorder({ longest, onLevel: (v, t) => { setS(t); setL(a => [...a.slice(-34), v]); }, onFull: () => finish() }); r.start().catch(e => { if (end.current) return; end.current = true; r.cancel(); snd.asleep(false); toast(e && e.name === 'NotFoundError' ? "This device has no microphone." : 'Nek.uno may not use the microphone. You can allow it in the settings of your phone or browser.', 5500); onClose(); }); return () => { if (!end.current) { end.current = true; r.cancel(); snd.asleep(false); } }; }, []); useEffect(() => { if (!shown) drop(); }, [shown]);
  return <div class="recbar" role="group" aria-label="Recording"><button class="ic" aria-label="Throw it away" onClick={drop}><Icon n="x" /></button><i class="reddot" /><span class="num" style="min-width:40px">{clock(s)}</span><div class="lv" aria-hidden="true">{l.map(v => <i style={{ height: 3 + Math.round(v * 27) }} />)}</div>{s > longest - 10 && <span class="small mango">{Math.max(0, Math.ceil(longest - s))} s</span>}<button class="btn sm" disabled={busy || s < .6} onClick={finish}>{send}</button></div>;
}
export { canRecord };

/* ---------- how a conversation is kept ---------- */
export function Locks({ id, name }) {
  const S = useS(), p = S.people.get(id), new_ = K.modern(id);
  return <div class="col" style="gap:14px"><h2>Only the two of you</h2><p>Every letter is locked on your phone and opened on theirs. Whoever carries it in between sees noise.</p><p class="dim">{new_ ? "The keys change with every answer, and the old ones are thrown away after two days. After that nobody can open those letters on the boards any more: not with your two sentences, not with either phone." : `${name} still has an older Nek.uno, where one key opens everything. As soon as they have the new one, the keys change with every answer.`}</p><hr />
    <Toggle on={S.set.talks !== false} set={v => { S.set.talks = v; K.persist('set', 'chats'); K.bump(); }} t="Words in my copies" d="Your sealed copies remember what was said, so a new phone does too. Without this they only remember who." />
    <button class="item" onClick={() => ask('Delete what was said?', `The whole conversation disappears from your phone and from your copies. ${name} still has theirs.`, 'Delete', () => { K.dropChat(id); buzz([20, 60, 20]); toast('Gone.'); })}><b style="color:var(--guava)">Delete this conversation here</b></button>
    {p && <button class="item" onClick={() => ask(`Block ${name}?`, 'You disappear from each other on this phone. They are not told.', 'Block', () => { K.block(id); back(); toast('Blocked'); })}><b style="color:var(--guava)">Block {name}</b></button>}</div>;
}
