import { useS, useState, Text, Icon, sheet, closeSheet, snd, buzz, toast, native } from './kit.jsx'; import * as K from '../core.js'; import { PROMPTS } from '../light.js'; import { LIMIT } from '../album.js'; import { ring } from './fresh.jsx'; import { ios, installed, inApp } from './web.jsx'; import { canBell } from '../bell.js'; import { Alikes } from './first.jsx'; import { HomeScreen } from './move.jsx';

// One thing about yourself, without opening the whole page editor. Somebody with a sentence on their page gets written to.
export const words = () => { const m = K.S.me; return !!(m.line || m.prompts.length || m.more.a || (m.more.p || []).length || (m.more.b || []).length); };
const FIRST = [6, 1, 0, 2, 5, 4, 3, 7]; // the easiest beginnings first
export function SayOne() {
  const S = useS(), free = FIRST.filter(i => !S.me.prompts.some(x => x[0] === i)), [n, setN] = useState(0), [t, setT] = useState(''), k = free[n % free.length];
  const save = () => { const one = [k, t.trim()]; closeSheet(); K.setMe({ prompts: [...S.me.prompts, one].slice(-3) }); snd.ping(); buzz([12, 40, 12]); toast("It's on your page. Now they have something to ask you about.", 3200); try { const d = JSON.parse(S.drafts.page || ''); if (d && d.me) { d.me.prompts = [...(d.me.prompts || []), one].slice(-3); K.draft('page', JSON.stringify(d)); } } catch { } };
  return <div class="col" style="gap:14px"><h2>Say one thing about yourself</h2><p class="dim">Finish this sentence. It goes on your page, and it's what people will write to you about.</p>
    <div class="row gap8"><h3 class="grow mango">{PROMPTS[k]}</h3><button class="chip" onClick={() => { setN(n + 1); buzz(6); }}>Another one</button></div>
    <Text area={PROMPTS[k]} v={t} max={LIMIT.prompt} rows={3} set={setT} ph="Something only you would say" /><Alikes t={t} names /><button class="btn wide" disabled={!t.trim()} onClick={save}>Put it on my page</button></div>;
}
export const sayOne = () => sheet(() => <SayOne />);

// Right after the first hello is the one moment when everybody wants to hear about the answer.
const onIphone = () => !native && ios && !installed() && !inApp && !K.hosted && K.S.bell; // there only what sits on the Home Screen may ring
export const canHear = () => native || onIphone() || (!inApp && typeof Notification !== 'undefined' && Notification.permission !== 'denied');
export function hearBack(name) {
  const S = K.S; if (S.set.notify || (name && (S.flags.hear || 0) > 1) || !canHear()) return; S.flags.hear = (S.flags.hear || 0) + 1; K.persist('flags');
  setTimeout(() => sheet(() => onIphone() ? <HomeScreen name={name} /> : <div class="col" style="gap:14px"><h2>{name ? `Shall I tell you when ${name} answers?` : 'Shall I tell you when somebody answers?'}</h2><p class="dim">{native ? 'Your phone keeps one quiet line open to a notice board, and a letter rings within moments, even while Nek.uno is closed. Android shows a small silent note for as long as it listens.' : canBell() ? 'Also when Nek.uno is closed. Your browser makes up an address for that, and our notice board rings it when a letter for you hangs there. It learns no name and can read nothing.' : 'You get a sign as long as Nek.uno is open somewhere, even in the background.'}</p><button class="btn wide" onClick={() => { closeSheet(); ring(2); snd.ping(); }}><Icon n="talk" s={21} />Yes, tell me</button>{native && <button class="btn soft wide" onClick={() => { closeSheet(); ring(1); snd.ping(); }}>Every quarter of an hour is enough</button>}<button class="btn ghost wide" onClick={closeSheet}>I'll look myself</button></div>), 500);
}
