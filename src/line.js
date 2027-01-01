// Tonight's question: one real compatibility question shared by everyone on Earth each night.
// One tap permanently builds your profile and sharpens who fits you, and optionally lets you add a short line of your own so others can tap "I hear you".
import * as K from './core.js'; import { E } from './core.js'; import { cut } from './album.js'; import { tidy } from './light.js'; import { LINK, unlink } from './shelf.js';
const S = K.S, KEEP = 2; export const LONG = 120; // characters
// Legacy 9.0 prompts kept only so lines arriving from older 9.0 phones still show the exact question they answered.
export const ASK = [
  'What was the best minute of today?', 'What can you see from where you are sitting?', 'What did you eat today, and who with?', 'Which sound belongs to your evening?', 'What did you almost say today, and didn\'t?', 'What are you looking forward to, even a little?',
  'What would you cook for somebody who had a bad day?', 'What is in your pocket or your bag right now?', 'Who did you last laugh with, and about what?', 'What did you learn embarrassingly late?', 'Which song belongs to tonight?', 'What do you do when you can\'t sleep?',
  'Which small thing annoys you more than it should?', 'Which smell takes you straight back to being a child?', 'What would you do with one extra hour tonight?', 'What was the last thing you repaired?', 'What did somebody say to you that you still carry around?', 'What are you putting off right now?',
  'What was the weather like inside you today?', 'Which place in your city would you show a stranger?', 'What do you know a lot about that nobody ever asks?', 'What made you smile this week for no good reason?', 'What would your neighbours say about you?', 'What is the kindest thing a stranger ever did for you?',
  'What did you want to become when you were seven?', 'What do you miss that you would never admit?', 'Which word do you like the sound of?', 'What is your most useless talent?', 'What do you always buy and never use?', 'What would you like to be asked more often?',
  'What did you do today for the first time in ages?', 'Which film could you watch again tonight?', 'What is on your table at this moment?', 'What is better alone?', 'What is better with somebody else?', 'What is the last photo you took?',
  'Which advice do you give and never follow?', 'What does a perfect Sunday smell like?', 'What are you a little proud of today?', 'Which thing would you carry out of a fire, once everybody is safe?', 'What did you believe for far too long?', 'What is the longest walk you ever took?',
  'What would you write to whoever lives here in a hundred years?', 'What keeps you company when nobody is there?', 'Which animal did you meet last?', 'What did you lose that still turns up in your thoughts?', 'What have you been meaning to try?', 'What is good about the place where you live?',
  'What do you say to yourself when things go wrong?', 'Which meal tastes of home?', 'What was the last message you were glad to get?', 'What do people get wrong about you?', 'What did today teach you, if anything?', 'When did you last dance, and where?',
  'What is the oldest thing you own?', 'Which season are you?', 'What do you do in the first five minutes of a day?', 'What would you like to hear before you fall asleep?', 'What is the bravest thing you did this year?', 'What is your favourite kind of silence?',
];
const OPEN = E.Q.filter(q => !q.priv && !K.SIX.includes(q.id)).map(q => q.id);
// A night ends at five in the morning, not at midnight, when people are still awake.
export const night = () => K.nightNo(new Date(Date.now() - 5 * 36e5));
export function qOf(n = night()) {
  const five = new Set(K.nightly(n)), i = ((n * 37 + 11) % OPEN.length + OPEN.length) % OPEN.length;
  for (let t = 0; t < OPEN.length; t++) { const id = OPEN[(i + t) % OPEN.length]; if (!five.has(id)) return E.Q[id]; }
  return E.Q[OPEN[0]];
}
export const legacyAsk = (n = night()) => ASK[((n * 23 + 7) % ASK.length + ASK.length) % ASK.length];
export const ask = (n = night()) => qOf(n).text;
export const promptOf = s => s && s.q != null && E.Q[s.q] ? E.Q[s.q].text : s ? legacyAsk(s.n) : qOf().text;
export const choiceOf = (p, s) => { if (!p || !s || s.q == null || !E.Q[s.q]) return null; const a = p.u && p.u.ans && p.u.ans[s.q]; return a && E.Q[s.q].a[a.a] != null ? { q: s.q, a: a.a, text: E.Q[s.q].a[a.a] } : null; };
export const myAnswer = (n = night()) => { const q = qOf(n); return S.me.ans[q.id] || null; };
export const answeredTonight = () => !!myAnswer();
export const mine = () => S.me.say && S.me.say.n === night() ? S.me.say : null;
export function pickTonight(a) { const q = qOf(); K.answer(q.id, a); return q; }
export function say(t) { const x = cut(unlink(tidy(t, 900)), LONG).trim(); if (!x) return false; const first = !mine(); S.me.say = { n: night(), q: qOf().id, x, at: Date.now() }; K.persist('me'); K.publish(true); if (first) K.dew(3); K.bump(); return true; }
export const unsay = () => { S.me.say = null; K.persist('me'); K.publish(true); K.bump(); };
// Real people in the swarm who chose the same answer on tonight's question.
export function sameFolk(n = night()) {
  const q = qOf(n), my = S.me.ans[q.id]; if (!my) return [];
  const k = S.me.seek[0] || 'friend';
  return K.real().filter(p => p.u.ans && p.u.ans[q.id] && p.u.ans[q.id].a === my.a).map(p => ({ p, v: K.worth(p, K.fit(p, k).score) })).sort((a, b) => b.v - a.v).map(x => x.p);
}
// What somebody has said tonight or in the last two nights. Whoever lives further east may be a night ahead.
export const said = p => { const s = p && !p.fake && p.u.say, d = s ? night() - s.n : 9; return s && d <= KEEP && d >= -1 && s.x && !LINK.test(s.x) && !(S.flags.noline || {})[p.id] ? s : null; };
let memo = { key: '', l: [] }; export function lines() {
  const key = [S.people.size, S.lit, night(), Math.floor(Date.now() / 3e5)].join(); if (memo.key === key) return memo.l; const k = S.me.seek[0] || 'friend', n = night();
  return (memo = { key, l: K.real().map(p => ({ p, s: said(p) })).filter(x => x.s).map(x => ({ ...x, v: K.worth(x.p, K.fit(x.p, k).score) - 14 * Math.max(0, n - x.s.n) })).sort((a, b) => b.v - a.v) }).l;
}
export const hush = id => { S.flags.noline = { ...(S.flags.noline || {}), [id]: 1 }; memo.key = ''; K.persist('flags'); K.bump(); };
/* ----- I hear you ----- */
const given = () => S.flags.heard || {}, got = () => S.flags.hears || [];
export const heardIt = p => { const s = said(p); return !!s && given()[p.id] === s.n; };
export function hear(p) { const s = said(p); if (!s || heardIt(p)) return false; S.flags.heard = Object.fromEntries([...Object.entries(given()).filter(x => x[0] !== p.id).slice(-80), [p.id, s.n]]); K.persist('flags'); K.whisper(p.id, { t: 'nod', n: s.n }); K.dew(1); K.bump(); return true; }
// Who heard me, for the line that still stands. Older ones have gone with their night.
export const hearers = () => { const m = S.me.say; return m ? got().filter(x => x.n === m.n && S.people.has(x.id)) : []; };
export const unseen = () => hearers().filter(x => x.at > (S.flags.hearsAt || 0)), seen = () => { if (!unseen().length) return; S.flags.hearsAt = Date.now(); K.persist('flags'); K.bump(); };
export const each = id => got().some(x => x.id === id) && id in given(); // both ways
K.hooks.nod = (by, o) => { const m = S.me.say; if (!m || o.n !== m.n || night() - m.n > KEEP || got().some(x => x.id === by && x.n === o.n)) return; S.flags.hears = [...got().filter(x => night() - x.n <= KEEP), { id: by, n: o.n, at: Date.now() }].slice(-120); K.persist('flags'); K.fire('heard', by); K.bump(); };
