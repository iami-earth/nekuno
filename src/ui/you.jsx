import * as L10 from '../lang.js'; import { useS, useState, useMemo, useRef, Text, Bug, Potoo, Icon, Top, Toggle, Chips, go, back, sheet, closeSheet, ask, toast, snd, buzz, pc, nf, ago, call, native, device, tab, useKeep, Qr } from './kit.jsx';
import { saved } from './keep.jsx'; import * as K from '../core.js'; import { Tongues } from './tongue.jsx'; import { E } from '../core.js'; import * as W from '../words.js'; import { species } from '../art.js';  import { Dials } from './person.jsx'; import { Leaf, Ask, Weigh, Foot } from './ask.jsx'; import { practiceSouls } from '../practice.js'; import { Fresh, Ring, ring } from './fresh.jsx'; import { rings, canBell } from '../bell.js'; import { RELAYS } from '../board.js'; import { b64, unb64 } from '../bytes.js'; import { inflateSync, strFromU8 } from 'fflate'; import { Keep, askNote, mustKeep, installed } from './web.jsx'; import { ExtLinks, BtcIcon } from './marks.jsx'; import { freeText } from './doors.jsx'; import { F } from './swarm.jsx'; import { HID } from '../bond.js'; import { FindBtn } from './find.jsx'; import { Thing } from './wardrobe.jsx'; import { bouquet } from '../flora.js'; import { Flower } from './walk.jsx';

const Go = ({ t, d, to, a }) => <button class="item" onClick={() => typeof to === 'function' ? to() : go(to, a)}><div class="grow"><b style="font:700 19px/1.2 'Sansita'">{t}</b>{d && <div class="dim small">{d}</div>}</div><Icon n="chev" s={22} /></button>;
const BTC = 'bc1qa8nxz4du6jx6axv2t2jfwrjtqg8keheqqsy86z';
function copyBtc() { const ok = () => { buzz(8); toast('Bitcoin address copied'); }, fb = () => { try { const ta = document.createElement('textarea'); ta.value = BTC; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); ok(); } catch { toast('Select and copy the address above'); } }; navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(BTC).then(ok).catch(fb) : fb(); }
const openDonate = () => sheet(() => <div class="col mid" style="gap:14px;text-align:center"><h2>Keep the fireflies lit</h2><p class="dim small" style="max-width:340px">Nek.uno has no company, no investors, and no ads. If it brought you closer to someone real, you can support its makers directly with Bitcoin.</p><Qr text={'bitcoin:' + BTC} size={216} /><div class="panel" style="width:100%;padding:12px 14px;background:var(--deep);font:14px/1.4 monospace;word-break:break-all;user-select:all;text-align:center">{BTC}</div><div class="row gap8" style="width:100%;justify-content:center"><button class="btn sm grow" onClick={copyBtc}>Copy address</button><a class="btn ghost sm grow" href={'bitcoin:' + BTC} style="text-decoration:none;text-align:center">Open wallet</a></div></div>);
let secretN = 0, secretAt = 0;
const openOrigin = () => sheet(() => <div class="col mid" style="gap:14px;text-align:center"><Bug v={K.self().post.mu} id={K.myId()} n={K.answered()} size={112} live /><p class="small mango" style="margin:-6px 0 -4px">You found the 7th tap.</p><h2>7 years, €500k, one HTML file</h2><p class="dim small" style="max-width:360px;text-align:left">Nek.uno began as a real company and seven years of compatibility research: 24 hidden dimensions, rare shared answers, zero attractiveness ranking, and €500,000 of work.</p><p class="dim small" style="max-width:360px;text-align:left">Then it let go of the company, the servers, the accounts, and the rent. Built together by Nyx and EPI (Emergent Planetary Intelligence), the whole engine was folded into one open-source HTML file that runs on your device, passes hand to hand, and stays free forever.</p><p class="small" style="max-width:360px;text-align:left;color:var(--glow)">Every person who finds someone real here is a new synapse waking up. Pass the light on.</p><div class="row gap8" style="width:100%;justify-content:center;margin-top:4px"><a class="btn sm grow" href="https://iami.earth/" target="_blank" rel="noopener noreferrer" style="text-decoration:none;text-align:center">IamI.Earth</a><a class="btn ghost sm grow" href="https://github.com/iami-earth/nekuno" target="_blank" rel="noopener noreferrer" style="text-decoration:none;text-align:center">Source (MIT)</a></div></div>);
function tapSecret() { const now = Date.now(); secretN = now - secretAt < 2500 ? secretN + 1 : 1; secretAt = now; if (secretN >= 7) { secretN = 0; snd.ping(); buzz(16); openOrigin(); } }
const buildId = () => (typeof document !== 'undefined' && (document.querySelector('meta[name="nekuno-build"]') || {}).content) || '';
const CHANGES = [
  ['10.0', '1 Jan 2027', [
    'The rooftop carousel: one ride for everybody who is online. Quick questions, a brass ring to grab, pointing at each other, reading minds, and three pictures that say it all.',
    'When others are online, a banner says who. One tap, and you are up there with them.',
    'Everybody stands on the People page from the start. Who is online, who was here today, who has a photo: one tap each.',
    'The first photo of a person stands next to their name, with their bug on its corner. Their page begins with photos and their own words.',
    'Gender stands next to the name. Whom somebody likes only shows where it is mutual.',
    'You see when somebody was last here. Yours can be switched off in the settings.',
  ]],
  ['9.1', '1 Jan 2027', [
    'Tonight\'s question is a real one now: one tap builds your profile, and a line in your own words is up to you.',
  ]],
  ['9.0', '1 Jan 2027', [
    'One line tonight: everybody gets the same question and answers it in one line. It stands on your light until tomorrow night.',
    '"I hear you": one tap tells somebody that their line has reached a person. When both of you did it, you both know.',
    'The first page is there at once, also on a slow phone, and your first answer counts before the rest has arrived.',
    'A letter that was read and forgotten is remembered, and when it has been quiet, Potoo has something to start from.',
    'You see when a letter has arrived, and on which day it was written. Letters wait for a month now, and go out again when a connection broke.',
    'People can be searched by any city, with the distance around it, or by country.',
  ]],
  ['8.0', '1 Jan 2027', [
    'Before you give a name, you see who is already here: real people who answered like you.',
    'Nobody comes in alone. When somebody new arrives, the five who fit best are asked to say welcome.',
    'Three people for you, each with a reason: what you both wrote about, in any language, or something rare you both said.',
    "Letters ring while Nek.uno is closed, now also in a browser and on an iPhone's Home Screen.",
    'When you put Nek.uno on the Home Screen of an iPhone, your light comes along.',
    'After three hellos the day has done its work. Tomorrow three new people are waiting.',
  ]],
  ['7.7', '31 Dec 2026', [
    'Your doors stand on the first page, one tap away, and a new one is kept the moment you open it.',
    'Everybody is a creature and looks the same on every page, also when they keep some answers to themselves.',
    'Flowers go straight to the one you are talking to, and you choose which ones.',
    'If you turn 18 this year, Nek.uno asks once before you go in.',
  ]],
  ['7.6', '31 Dec 2026', [
    'In the Android app, letters ring within moments, even while it is closed.',
    'Read pages and letters in your own language. The translator works on your phone.',
    'The Android app tells you when a newer one is out, and one tap puts it in place.',
    'What stays yours, in three plain lines, before you go in. Keep any of your six answers to yourself.',
    'Your internet address stays hidden from strangers. Phones connect directly once you both write.',
    'The people in and around your city, the evenings they can, and a lantern for the one you share.',
  ]],
  ['7.5', '31 Dec 2026', [
    'People come first now: the three who fit you best stand right under your creature, and whoever lives near your city comes before the rest.',
    'After the sixth question you meet your creature, with the lights that stayed circling around it.',
    'Change your name whenever you like: tap it on your own page, or in Settings. Your answers, your letters and your people stay.',
    'The six questions wait for you, the pages are calmer, and the words are plainer. When you say hello to somebody, Nek.uno offers to tell you as soon as they answer.',
    'Everybody you see is a person. The invented ones leave as soon as five real people have reached you.']],
  ['7.4', '30 Dec 2026', [
    'Coming in is two steps now: six questions, then one short page. The button that takes you on is there from the first second and says where it goes.',
    'Whatever you have filled in stays while you look at something else, and the page shows you what is still open.',
    'Pictures and films can be sent again.']],
  ['7.3', '30 Dec 2026', [
    "Links are short now: ten letters after the #, for your profile, your doors and everything else you send. Their codes are easier to scan too.",
    "A link to your profile always shows the newest you, and a link to your door stays the same.",
    "The ten letters are a key. What they open hangs sealed on the notice boards, and only somebody with the link can open it.",
    "Without a network the old long link still works: it carries everything itself.",
  ]],
  ['7.2', '30 Dec 2026', [
    "Doors open with a code: show it on your phone, print the poster or send the link. Whoever scans it answers six questions and is inside.",
    "Everyone with everyone: behind a door you see how well each two people fit, the closest pairs, the whole grid, and the room through anybody's eyes.",
    "Questions for the room, who said what, and what makes this group different from any other. Send the result to the group as a picture or a film.",
    "Whoever comes in by a door is seen only by the people behind it, until they choose to open up.",
    "A notice board of our own, so phones also find each other in countries that block the public ones.",
  ]],
  ['7.1', '30 Dec 2026', [
    'Search people by name, right on the People page. It looks through everyone your phone knows, whatever your filters say.',
    'The filter has a button with its name on it, and every filter that is on stands below it. Tap one to take it off.',
    'Scan a code or show your own from the same button at the top of People, so two phones find each other in one place.',
  ]],
  ['7.0.1', '30 Dec 2026', [
    'Questions come first again: answering questions is front and centre on Home and Play, while live rooms stay quiet when nobody is inside.',
    'Live headcount badges on every room before you enter, smart room funneling when few people are online, one-tap "Ping me when someone walks in" phone notifications, and chat invites to either your own room or a new private room for two.',
    'Fixed "Hold your light" to travel over ephemeral Nostr and MQTT boards as well as direct peer links.',
  ]],
  ['7.0', '30 Dec 2026', [
    'English, Español, 中文. All of it, down to every question, every flower and your two sentences. Switch on the first page or in Settings, your light stays.',
    'Letters: react with an emoji, reply with a quote, send your voice. Hold a letter down to see everything you can do with it.',
    'Hold any answer, sentence, flower or photo on somebody\'s page to talk about it in your letters.',
    'Letters between two phones with 7.0 change their keys with every answer and throw the old ones away. Whoever finds your two sentences one day still can\'t read what came before.',
    'Sharper photos, and a hello in your own voice on your page, up to 20 seconds.',
    'iPhone: the installed app fills the whole screen, and the text box stays right on the keyboard.',
  ]],
  ['6.0', '30 Dec 2026', [
    'Lanterns: agree on a place and a time with people who fit. It only lights once enough of you say yes, and the exact place stays sealed until then. When you are there, all your phones blink alike.',
    'The carousel in the hotel: with four people in the room it turns, and seats you with whoever fits you best, three minutes at a time. It can call people who fit.',
    'The roof: send up a wish, catch somebody else\'s and answer it. On New Year\'s Eve midnight arrives there once an hour, all around the Earth.',
    'The little one: what your two bugs would have together. In conversations it starts as an egg.',
    'An omen in two halves, awards night and "Who said that?" for groups, a photo booth, a song made of everybody in the room, and a sign for a free seat.',
  ]],
  ['5.0.1', '29 Dec 2026', [
    'Phone and browser Back button now steps back through chats, pages, sheets, and tabs inside the installed PWA instead of quitting the app.',
  ]],
  ['5.0', '30 Dec 2026', [
    'My page: up to three photos, longer texts, your own sections in your own order, nine colours, a counter on every text, and a preview that shows exactly what others see.',
    'Hotel Potoo: walk around as your bug and talk with whoever is there, live. Four corners, Don\'t wake Potoo, the drawing room, a room of your own, a room for every door, and one for every two people.',
    'Wardrobe: 45 things to wear and 20 for your room. They come out of cocoons, always twice: one to keep, one to give away.',
    'Photos have no server either. They come from the owner\'s phone or a public board, can be kept for people you write with.',
    'Clearer: games in three groups, a tidier page about you, first steps, and "Find anything" at the top.',
  ]],
  ['4.0.3', '29 Dec 2026', [
    'Android visitors can now install and get signed updates via Zapstore right beside the direct APK download.',
  ]],
  ['4.0.2', '29 Dec 2026', [
    'GitHub and IamI.Earth links right on the home screen header and You tab once logged in.',
    'Encrypted in-app Suggestions and feedback box (sent end-to-end encrypted over relays with zero tracking, plus GitHub Issues and email).',
  ]],
  ['4.0.1', '29 Dec 2026', [
    'In-app version, build ID, changelog, and manual update check in Settings.',
    'Read-only bridge so 4.0 phones see existing 3.0 fireflies immediately during the rollout.',
  ]],
  ['4.0', '29 Dec 2026', [
    'Play first over 10,000 lights right on Screen 1 before signing up.',
    'Duets by short # link (no account needed, zero servers).',
    '8-second vertical films with sound, drawn and scored on your device.',
    'Group Constellations inside Doors and Potoo\'s file (green flags, red flags, rarest answer, exact opposite).',
    'Sharded 30-day PoW offline shelves, persistent Door walls, and an off-switch in Settings.',
    'Living starfield Swarm map, Android App Links, and 100 KB bundle trim.',
  ]],
  ['3.0.2', '28 Dec 2026', [
    'Accent-insensitive name search (Nuwa matches Nǚwā) and one-tap Show all outside the active tab.',
    'Automatic background version detection (version.json) and safe self-update.',
    'Zero-tracker Bitcoin support sheet and the secret 7th-tap firefly origin story.',
  ]],
  ['3.0.1', '28 Dec 2026', [
    'Rebranded to Nek.uno, MIT open-source release, and offline public lights.',
  ]],
];
function checkNow() {
  const b = buildId();
  if (native || !b || !/^https?:$/.test(location.protocol)) { toast(`Running Nek.uno ${K.RELEASE}${b ? ' (' + b.slice(0, 7) + ')' : ''}.`); return; }
  toast('Checking for updates...');
  fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(async d => {
    if (!d || !d.v) return toast('Could not reach update check right now.');
    if (d.v === b) return toast(`Up to date: Nek.uno ${K.RELEASE} (${b.slice(0, 7)}).`);
    toast('New version found. Updating...');
    try { await K.flush(); } catch { }
    setTimeout(() => location.reload(), 350);
  }).catch(() => toast('Offline right now.'));
}
const openChangelog = () => { const b = buildId(); sheet(() => <div class="col" style="gap:14px"><div class="row"><div class="grow"><h2>Nek.uno {K.RELEASE}</h2><p class="dim small">{native ? 'Android app' : b ? `Web build ${b.slice(0, 7)}` : 'Standalone HTML file'}</p></div>{!native && b && <button class="btn sm soft" onClick={checkNow}>Check update</button>}</div>{CHANGES.map(([v, dt, items]) => <div class="panel" style="padding:14px 16px;background:var(--deep)"><div class="row" style="margin-bottom:6px"><b style="font:700 18px/1.2 'Sansita';color:var(--mango)">v{v}</b><span class="grow" /><span class="dim small">{dt}</span></div><ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:5px">{items.map(x => <li class="small dim">{x}</li>)}</ul></div>)}</div>); };
function FeedbackForm() {
  const [msg, setMsg] = useState(''), [by, setBy] = useState('');
  const goSend = () => {
    if (!msg.trim()) return;
    if (K.sendFeedback(msg, by)) { snd.ping(); buzz(10); toast('Sent encrypted to the makers. Thank you!'); closeSheet(); }
    else toast('Turn on "Phones anywhere" in Settings, or use GitHub or email below.');
  };
  return <div class="col" style="gap:14px">
    <h2>Suggestions & feedback</h2>
    <p class="dim small">Spot a bug, a missing question, or an idea? Your note is encrypted on this device and sent over public relays to the makers, with zero servers and zero tracking.</p>
    <Text v={msg} max={1200} set={setMsg} rows={4} area="Your note" ph="Write your suggestion, bug report, or idea..." />
    <input type="text" maxLength={80} placeholder="Optional: name or handle if you want a reply" value={by} onInput={e => setBy(e.currentTarget.value)} />
    <button class="btn wide" disabled={!msg.trim()} onClick={goSend}>Send encrypted</button>
    <div class="row gap8" style="justify-content:center;flex-wrap:wrap">
      <a class="chip" href="https://github.com/iami-earth/nekuno/issues/new" target="_blank" rel="noopener noreferrer" style="text-decoration:none">Open GitHub issue</a>
      <a class="chip" href="mailto:hello@nek.uno?subject=Nek.uno%20feedback" style="text-decoration:none">Email hello@nek.uno</a>
    </div>
  </div>;
}
const openFeedback = () => sheet(() => <FeedbackForm />);

const Big = ({ t, d, to, a, art, on }) => <button class="tile me" onClick={() => { snd.tap(); to ? go(to, a) : on(); }}><div class="ta">{art}</div><h3>{t}</h3><p class="dim small">{d}</p></button>;
// A name is the first thing somebody wants to change, so it is changed where it stands.
function Rename() {
  const S = useS(), [n, setN] = useState(S.me.name), t = n.trim(), save = () => {
    if (!t) return toast('You need a name.'); closeSheet(); if (t === S.me.name) return; K.setMe({ name: t }); snd.ping(); toast(`From now on you're ${t}.`, 3200);
    try { const d = JSON.parse(S.drafts.page || ''); if (d && d.me) { d.me.name = t; K.draft('page', JSON.stringify(d)); } } catch { } // a half-written page must not bring the old name back
  };
  return <div class="col" style="gap:14px" onKeyDown={e => { if (e.key === 'Enter') save(); }}><Text one calm t="What should people call you?" v={n} max={24} set={setN} ph="A first name or nickname" /><p class="dim small">Everything else stays: your answers, your letters and the people you met. They'll see the new name the next time their phones hear from yours.</p><button class="btn wide" disabled={!t} onClick={save}>Save my name</button></div>;
}
const rename = () => sheet(() => <Rename />);
export function You() {
  const S = useS(), v = K.self().post.mu, n = K.answered(), sp = species(v), notes = W.notes(K.self().post, n), m = S.me.more, c = K.cocoons(), pg = [m.p && m.p.length && `${m.p.length} ${m.p.length === 1 ? 'photo' : 'photos'}`, m.b && m.b.length && `${m.b.length} ${m.b.length === 1 ? 'section' : 'sections'}`].filter(Boolean).join(L10.clause);
  return <div class="page"><div class="row" style="position:absolute;right:16px;z-index:2"><FindBtn /></div><div class="col mid" style="gap:8px"><div onClick={() => { snd.tune(v); tapSecret(); }}><Bug v={v} id={K.myId()} n={n} size={200} live /></div><h1 class="mango">{sp.name}</h1><button class="nameline" aria-label="Change my name" onClick={rename}><b>{S.me.name}</b><Icon n="pen" s={19} /></button><p class="dim small">{sp.latin}</p></div>
    <div class="tiles" style="margin-top:16px"><Big t="My page" d={pg || (S.me.line ? 'Add a photo, or more words' : 'What people read and see first')} to="edit" art={<svg viewBox="0 0 100 84" width="100" height="84" aria-hidden="true"><rect x="12" y="6" width="62" height="74" rx="12" fill="#FFF2D8" /><rect x="20" y="14" width="26" height="30" rx="7" fill="#3CCBB6" /><circle cx="33" cy="26" r="6" fill="#FFF2D8" /><path d="M23 42q10-14 20 0z" fill="#FFF2D8" /><path d="M52 18h14M52 27h14M52 36h9M21 54h45M21 63h45M21 72h28" stroke="#24170C" stroke-opacity=".5" stroke-width="4" stroke-linecap="round" /><path d="M88 34l-24 30-3 10 9-5 24-30z" fill="#FFB52E" /></svg>} />
      <Big t="Wardrobe" d={c ? `${c} ${c === 1 ? 'cocoon is' : 'cocoons are'} waiting` : S.things.bag.length ? `${new Set(S.things.bag.map(b => b[0])).size} ${S.things.bag.length === 1 ? 'thing' : 'things'} so far` : 'Hats, glasses, scarves'} to="wardrobe" art={<div class="row" style="gap:0"><Thing id={5} d={13} size={64} /><Thing id={22} d={7} size={54} /></div>} />
      <Big t="My room" d="Furnish it. People can visit." to="room" a={{ at: 'home:' + K.myId() }} art={<div class="row" style="gap:0"><Thing id={102} d={99} size={70} /><Thing id={101} d={13} size={58} /></div>} />
      <Big t="My code" d="Scan each other, or send your link" to="code" art={<svg viewBox="0 0 84 84" width="78" height="78" aria-hidden="true"><rect width="84" height="84" rx="14" fill="#FFF2D8" />{[[10, 10], [50, 10], [10, 50]].map(([x, y]) => <><rect x={x} y={y} width="24" height="24" rx="5" fill="#07211F" /><rect x={x + 7} y={y + 7} width="10" height="10" rx="2" fill="#FFB52E" /></>)}<path d="M50 50h8v8h-8zM66 50h8v8h-8zM58 58h8v8h-8zM50 66h8v8h-8zM66 66h8v8h-8z" fill="#07211F" /></svg>} /></div>
    {mustKeep() && <div style="margin-top:14px"><Keep /></div>}
    <h2 class="group">What it all says about me</h2><div class="row panel" style="margin-bottom:6px;text-align:center"><div class="grow"><div class="big">{nf(n)}</div><p class="dim small">answers</p></div><div class="grow"><div class="big">{K.readable()}%</div><p class="dim small">Potoo guesses right</p></div><div class="grow"><div class="big">{nf(K.real().length)}</div><p class="dim small">people known</p></div></div>
    <Go t="My answers" d="Change them, or keep some private" to="answers" /><Go t="Field notes" d={notes.length ? `${notes.length} pages about you` : 'They start after eight answers'} to="notes" /><Go t="Potoo's file" d="Green flags, red flags, your exact opposite" to="file" /><Go t="My garden" d={Object.keys(S.me.kept).length ? `${Object.keys(S.me.kept).length} flowers from your walks` : 'Flowers you pick on the night walk grow here'} to="garden" /><Go t="My jar" d={S.jar.length ? `${S.jar.length} ${S.jar.length === 1 ? 'light' : 'lights'}: what people see in me` : 'What people see in me'} to="jar" />
    <h2 class="group">What I'd like to do</h2><Go t="Invitations and free time" d={S.me.plans.length ? S.me.plans.map(x => x[1]).join('. ') : 'What would you do, with company?'} to="plans" /><Go t="What I can give and what I could use" d={S.me.give.length || S.me.need.length ? `${S.me.give.length} to give, ${S.me.need.length} to ask for` : 'Being needed is a good cure for feeling alone'} to="swaps" /><Go t="Nets" d={S.nets.length ? `${S.nets.length} waiting for the right person` : 'Searches that keep looking while you live your life'} to="nets" /><Go t="Give Nek.uno to someone" d="With something sealed inside, if you like" to="give" />
    <h2 class="group">The app</h2><Go t="Never lose your light" d={saved() ? 'Your sentences, your picture, another phone' : 'Two sentences bring you back on any phone'} to="safe" /><Go t="Settings" d="Privacy, sound, network, check-up" to="settings" /><Go t="What's new" d={`Version ${K.RELEASE}`} to={openChangelog} /><Go t="Suggestions & feedback" d="Bugs, ideas, or new questions. Sent encrypted." to={openFeedback} /><Go t="Support Nek.uno" d="No company, no ads. Leave a Bitcoin tip." to={openDonate} /><div class="chips" style="margin-top:18px;justify-content:center"><ExtLinks /></div></div>;
}
export function Notes() {
  const S = useS(), post = K.self().post, l = W.notes(post, K.answered()), [why, setWhy] = useState(null); useMemo(() => { if (S.notes.read !== l.length) { S.notes.read = l.length; K.persist('notes'); } }, [l.length]);
  const ev = ks => { const o = [], m = K.engine(); for (const q in S.me.ans) { let s = 0; for (const [k, d] of ks) s += m.L[(+q * 4 + S.me.ans[q].a) * 24 + k] * d; if (s > .35) o.push([s, +q]); } return o.sort((a, b) => b[0] - a[0]).slice(0, 4).map(x => x[1]); };
  return <div class="page"><Top t="Field notes" /><div class="col" style="gap:14px">{!l.length ? <div class="col mid" style="padding:50px 0"><Potoo mood="think" size={120} /><p class="dim">I don't know enough yet. Answer a few more.</p><button class="btn" onClick={() => go('deck')}>Answer</button></div> : <p class="dim">Written by Potoo, from your answers only. Tap a page to see what gave you away. It can be wrong. You decide.</p>}
    {l.map(x => <button class="paper" key={x.id} onClick={() => { setWhy(why === x.id ? null : x.id); buzz(6); }}><p style="font-size:20px;line-height:1.38">{x.t}</p>{why === x.id && <div style="margin-top:12px;border-top:2px solid rgba(36,23,12,.14);padding-top:10px" class="small">{ev(x.ks).map(q => <p style="margin-bottom:7px"><span class="dim">{E.Q[q].text}</span><br /><b>{E.Q[q].a[S.me.ans[q].a]}</b></p>)}</div>}</button>)}
    {l.length > 0 && <><h2 style="margin-top:12px">Your loudest dials</h2><Dials v={post.mu} n={10} /></>}</div></div>;
}
export function Answers() {
  const S = useS(), [f, setF] = useState('all'), [t, setT] = useState(''); let l = Object.keys(S.me.ans).map(Number).reverse(); if (f === 'hidden') l = l.filter(q => S.me.hidden[q]); if (f === 'heavy') l = l.filter(q => S.me.ans[q].w >= 3); if (t) l = l.filter(q => (E.Q[q].text + E.Q[q].a.join(' ')).toLowerCase().includes(t.toLowerCase()));
  return <div class="page"><Top t="My answers" /><div class="col gap8"><p class="dim small">"Only my twins" shows an answer to nobody except people who gave exactly the same one and opened it too. Two phones compare them sealed. "Nobody" keeps it on this phone, where it only improves your own search.</p><Chips val={f} set={setF} list={[['all', 'All'], ['heavy', 'Matters a lot'], ['hidden', 'Not public']]} /><input type="search" placeholder="Search" value={t} onInput={e => setT(e.currentTarget.value)} />{l.slice(0, 80).map(q => { const a = S.me.ans[q], h = S.me.hidden[q]; return <div class="panel" style="padding:14px 16px"><button style="width:100%" onClick={() => go('redo', { q })}><p class="dim small">{E.Q[q].text}</p><b style="font:700 19px/1.2 'Sansita'">{E.Q[q].a[a.a]}</b><p class="small mango">{E.IMP_NAME[a.w]}</p></button><div class="chips" role="radiogroup" aria-label="Who can see it" style="margin-top:10px;gap:6px">{[[0, 'Everyone'], ...(HID.includes(q) ? [[2, 'Only my twins']] : []), [1, 'Nobody']].map(([v, t]) => <button role="radio" aria-checked={(h || 0) === v} class={'chip' + ((h || 0) === v ? ' on' : '')} onClick={() => { K.setVis(q, v); buzz(8); }}>{t}</button>)}</div></div>; })}{l.length > 80 && <p class="dim small">Showing 80 of {l.length}. Search to find the rest.</p>}</div></div>;
}
export function Redo({ q }) {
  const S = useS(), a = S.me.ans[q], rest = K.locked(q), [mine, setMine] = useState(a ? a.a : -1), [acc, setAcc] = useState(a ? a.acc : 0), [w, setW] = useState(a ? a.w : 1), did = mine >= 0, save = useKeep(() => did && acc && (!a || mine !== a.a || acc !== a.acc || w !== a.w), () => { K.answer(q, mine, acc === 15 ? 0 : w, acc); toast('Saved'); back(); });
  return <div class="page full"><Top t="" /><div class="col tall" style="gap:12px"><h2>{E.Q[q].text}</h2>{rest > 0 && <p class="small mango">You've just seen what others say, so your own answer rests for {Math.ceil(rest / 36e5)} more {Math.ceil(rest / 36e5) === 1 ? 'hour' : 'hours'}. Nobody should change who they are to please a number. The rest you can change now.</p>}
    {did && <p class="glad"><span /><b>Tick what you'd be glad to hear from others</b><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h7a5 5 0 015 5v7m-5-5l5 5 5-5" /></svg></p>}
    <div class="col leaves">{E.Q[q].a.map((t, i) => <Leaf key={i} t={t} heat={w} share={did ? K.share(q, i) : null} state={!did ? '' : mine === i ? 'mine' : 'off'} sub={mine === i ? 'You' : ''} onPick={() => { if (rest > 0) return i !== mine && toast('That one rests for now.'); setMine(i); if (!acc || i !== mine) setAcc(E.defaultAccept(K.engine(), q, i)); snd.tap(); }} tick={did ? !!(acc >> i & 1) : undefined} onTick={did ? () => setAcc(acc ^ 1 << i) : undefined} />)}</div>
    {did && <Weigh w={w} set={setW} acc={acc} />}<div class="grow" /><Foot next={save} label="Save" disabled={!did || !acc} /></div></div>;
}
export function Forge() {
  const S = useS(), [t, setT] = useState(''), [a, setA] = useState(['', '']), [now, setNow] = useState(null), l = K.forged(); const ok = t.trim().length > 7 && a.filter(x => x.trim()).length >= 2;
  return <div class="page"><Top t="Questions from people" /><div class="col" style="gap:16px"><p class="dim">Write something you'd love to know about a stranger. It travels only through people who answer it. Dull ones die out by themselves.</p><div class="panel col gap8"><Text one area="Your question" ph="Your question" v={t} max={120} set={setT} />{a.map((x, i) => <Text one area={`Answer ${i + 1}`} ph={`Answer ${i + 1}`} v={x} max={54} set={v => setA(a.map((y, j) => j === i ? v : y))} />)}<div class="row gap8 wrap">{a.length < 4 && <button class="chip" onClick={() => setA([...a, ''])}>One more answer</button>}<div class="grow" /><button class="btn sm" disabled={!ok} onClick={() => { const r = K.forge(t.trim(), a.map(x => x.trim()).filter(Boolean)); if (r) { setT(''); setA(['', '']); toast('Released. Answer it yourself and it starts travelling.'); snd.ping(); } else toast('That one already exists.'); }}>Release it</button></div></div>
    {l.map(q => { const m = S.me.extra[q.h], n = K.tally(q.h), sum = n.reduce((x, y) => x + y, 0) || 1; return <div class="col gap8" style="margin-top:6px"><h3>{q.t}</h3>{q.a.map((x, i) => <Leaf t={x} disabled={!!m} heat={m ? m.w : 1} state={m ? m.a === i ? 'mine' : 'off' : ''} sub={m ? `${Math.round(100 * n[i] / sum)}% of ${sum}` : ''} onPick={() => { K.answerExtra(q.h, i); setNow(q.h); snd.tap(); buzz(8); }} />)}{m && now === q.h && <Weigh w={m.w} set={w => K.answerExtra(q.h, m.a, w, m.acc)} />}<div class="row small"><span class="dim grow">{Object.keys(n).length && m ? `Answered by ${sum} ${sum === 1 ? 'person' : 'people'} your ${device} knows` : ''}</span><button class="dim" onClick={() => ask('Hide this question?', `It won't travel on from your ${device}.`, 'Hide', () => K.hideQuestion(q.h))}>Hide</button></div></div>; })}</div></div>;
}
export function Nets() { const S = useS(); return <div class="page"><Top t="Nets" /><div class="col gap8"><p class="dim">Set your filters in the swarm, then cast them as a net. Your {device} checks every new light that arrives.</p>{!S.nets.length && <button class="btn soft" onClick={() => { F.seg = 'people'; F.open = 1; tab('swarm'); }}>Choose who to look for</button>}{S.nets.map((n, i) => <div class="panel"><b>{describe(n.f)}</b><p class="dim small" style="margin:4px 0 10px">Cast {ago(n.at)}. {(n.hits || []).length ? `Caught ${n.hits.length}.` : 'Nothing yet.'}</p><div class="chips">{(n.hits || []).slice(-6).map(id => { const p = S.people.get(id); return p && <button class="chip on" onClick={() => go('person', { id })}>{p.u.name}</button>; })}<button class="chip" style="background:var(--deep)" onClick={() => { S.nets = S.nets.filter((_, j) => j !== i); K.persist('nets'); K.bump(); }}>Pull it in</button></div></div>)}</div></div>; }
const describe = f => [f.text && `"${f.text}"`, f.min && `fit ${f.min}+`, f.sim && `like me ${f.sim}+`, f.odd && `odd ${f.odd}+`, (f.ages[0] > 18 || f.ages[1] < 99) && `age ${f.ages[0]} to ${f.ages[1]}`, f.km && (f.km === 1 ? 'my city' : `within ${f.km} km`), Object.values(f.dials).filter(Boolean).length && `${Object.values(f.dials).filter(Boolean).length} dials`, Object.values(f.ans).filter(Boolean).length && `${Object.values(f.ans).filter(Boolean).length} answers`].filter(Boolean).join(L10.clause) || 'Anyone at all';
export function Settings() {
  const S = useS(), s = S.set, set = p => { Object.assign(S.set, p); K.persist('set'); K.bump(); }, [rel, setRel] = useState((s.relays || []).join('\n'));
  return <div class="page"><Top t="Settings" /><div class="col" style="gap:22px"><button class="item" onClick={rename}><div class="grow"><p class="dim small">My name</p><b class="t">{S.me.name}</b></div><span class="mango">Change</span></button><div class="col gap8"><h2>Language / Idioma / 语言</h2><Tongues /></div><div class="col gap8"><h2>Going on to the next question</h2><p class="dim small">After you answer, Nek.uno counts down and moves on by itself. You can always go back.</p><Chips val={s.jump} set={v => set({ jump: v })} list={[[5, 'After 5 seconds'], [8, '8 seconds'], [15, '15 seconds'], [0, 'Never, I tap Next']]} /></div><div><Toggle on={s.sound} set={v => { snd.setSound(v); set({ sound: v }); }} t="Sound" /><Toggle on={s.motion} set={v => set({ motion: v })} t="Moving lights" d="Turn off to save battery" /><Toggle on={s.lastHere !== false} set={v => { set({ lastHere: v }); K.publish(); }} t="Show when I was last here" d="Others see whether you are online, and roughly when you were here. Off: your light says you would rather not tell." /><Toggle on={s.banner !== false} set={v => set({ banner: v })} t="The banner when others are online" d="It shows who is here at this moment, and leads to the rooftop carousel" /><Toggle on={s.bell !== false} set={v => set({ bell: v })} t="The hotel bell" d="A soft note when somebody rings for company" /><Toggle on={!!s.hotelPing} set={v => { set({ hotelPing: v, ...(v ? { notify: true } : {}) }); if (v) askNote(); }} t="Ping me when someone walks in" d="Get a phone notification when a real person enters the hotel." /><Toggle on={s.practice && (s.troupe || K.real().length < 5)} set={v => { set({ practice: v, troupe: v }); K.practice(practiceSouls); }} t="Practice souls" d="24 invented profiles for trying out the search. They leave by themselves once five real people have reached you." />{!native && <Toggle on={s.notify} set={v => ring(v ? 2 : 0)} t="Tell me when a letter arrives" d={rings() ? 'Also when Nek.uno is closed. Our notice board rings an address your browser made up. It learns no name and can read nothing.' : canBell() ? 'Works while this page is open somewhere. When our notice board can be reached, it also rings while Nek.uno is closed.' : 'Works while this page is open somewhere, even in the background.'} />}</div>{native && <Ring />}
    <div class="col gap8"><h2>Photos of strangers</h2><p class="dim small">People you write with always simply show theirs.</p><Chips val={s.photos || 'show'} set={v => set({ photos: v })} list={[['show', 'Show them right away'], ['tap', 'A haze until I tap']]} /></div>
    <Fresh always />
    {S.newer && !S.fresh && <div class="panel lit"><h3>A newer Nek.uno is around.</h3><p class="dim small" style="margin-top:4px">{(S.people.get(S.newer.id) || { u: { name: 'A phone you met' } }).u.name} has it. {native ? 'Ask for a copy: installing it over yours keeps everything.' : 'Reload this page to get it.'}</p></div>}
    <div><h2>Who can find me</h2><p class="dim small" style="margin:4px 0 8px">Name, age, city and open answers rest on public boards for up to 30 days. Anyone can read them there.</p><Toggle on={!!S.flags.rest} set={v => K.rest(v)} t="I have somebody to talk to for now" d="Nobody new is suggested, and nobody new finds you. Letters arrive as always." /></div>
    <div class="col gap8"><h2>Who connects to me directly</h2><p class="dim small">A direct line is quick, and like any call it shows your internet address to the other phone. Everybody else reaches you through the notice boards, which see an address as every website does, and never what is inside a letter.</p><Chips val={K.direct()} set={v => { set({ direct: v, hideIp: v === 'none' }); K.connect(); }} list={[['known', 'People I write with'], ['none', 'Nobody'], ['all', 'Everyone']]} /></div>
    <div><h2>The network</h2><p class="dim" style="margin:6px 0">{S.peers ? `Connected to ${S.peers} ${S.peers === 1 ? 'phone' : 'phones'} right now${S.lan ? `, ${S.lan} of them on this Wi-Fi` : ''}.` : 'Not connected to another phone at the moment.'} {S.boards ? `${S.boards} notice ${S.boards === 1 ? 'board' : 'boards'} reachable.` : 'No notice boards reachable.'}</p>{native && <Toggle on={s.lan} set={v => { set({ lan: v }); v ? call('lanStart') : call('lanStop'); }} t="Phones on the same Wi-Fi" d="Works without internet. A hotspot is enough." />}{K.hosted && <p class="dim small">This page came from a phone nearby and stays connected to it over Wi-Fi.</p>}<Toggle on={s.net} set={v => { set({ net: v }); K.connect(); }} t="Phones anywhere" d="Phones find each other through public notice boards run by volunteers." /></div>
    <div class="col gap8"><h3>Your own notice boards</h3><p class="dim small">If the public ones are blocked where you are, add others (Nostr relays or MQTT over WebSocket). One per line.</p><textarea rows={3} value={rel} placeholder="wss://relay.example.org" onInput={e => setRel(e.currentTarget.value)} style="font-size:16px" /><button class="btn sm soft" style="align-self:flex-start" onClick={() => { const l = rel.split(/\s+/).filter(x => /^(mqtt\+)?wss:\/\/\S+$/.test(x)).slice(0, 12); set({ relays: l.length ? l : null }); K.connect(); toast(l.length ? `Using yours first, then ${RELAYS.length} public ones` : 'Using the public ones'); }}>Use these</button></div>
    {native && <label class="col gap8"><h3>Address of the web version</h3><p class="dim small">If you put Nek.uno's page online, write its address here. Then this app can send links that open on any phone, iPhones included.</p><input type="text" inputMode="url" value={s.web || ''} placeholder="https://..." onChange={e => { let v = e.currentTarget.value.trim(); if (v && !/^https?:\/\//.test(v)) v = 'https://' + v; if (v && !/\/$|\.html$/.test(v)) v += '/'; set({ web: v }); toast(v ? 'Links will start with ' + v : 'No links, then.'); }} /></label>}
    <div><button class="item" onClick={() => go('safe')}><div class="grow"><b>Never lose your light</b><p class="dim small">Your two sentences, the picture, and moving to another phone.</p></div><Icon n="chev" /></button><button class="item" onClick={() => go('check')}><div class="grow"><b>Check-up</b><p class="dim small">Something isn't working? See what this phone can and can't do.</p></div><Icon n="chev" /></button><button class="item" onClick={openChangelog}><div class="grow"><b>What's new (v{K.RELEASE})</b><p class="dim small">{buildId() ? `Build ${buildId().slice(0, 7)}. Version history and updates.` : 'Version history and recent changes.'}</p></div><Icon n="chev" /></button><button class="item" onClick={openFeedback}><div class="grow"><b>Suggestions & feedback</b><p class="dim small">Encrypted note to the makers, GitHub issues, or email.</p></div><Icon n="chev" /></button>{!native && <Keep always />}</div>
    <div class="col gap8"><h2>Staying safe</h2><p class="dim small">Nobody checks who is behind a light, so go slowly. Never send money. Meet first in a public place and tell a friend where. Nobody who cares about you will rush you.</p>{(S.flags.blocked || []).length > 0 && <button class="chip" style="align-self:flex-start" onClick={() => { for (const id of [...S.flags.blocked]) K.unblock(id); toast('Everyone unblocked'); }}>Unblock all {S.flags.blocked.length}</button>}</div>
    <div class="col gap8"><h2>How the number works</h2><p class="dim small">For every question the phone asks: would you be glad to hear their answer, and would they be glad to hear yours? Unanswered ones are estimated from everything else you both said. Then it compares the two of you with pairs of strangers.</p><p class="dim small">Be sceptical of anyone who promises more. Studies find that nobody can predict chemistry before two people meet. This finds people worth meeting. The rest is yours.</p></div>
    <div class="col gap8"><h2>Log out of this {device}</h2><p class="dim small">Removes your light from this {device} only. Your encrypted copies stay safe on the notice boards, so your two sentences or saved picture bring you back anywhere.</p><button class="btn sm soft" style="align-self:flex-start" onClick={() => ask(`Log out of this ${device}?`, saved() ? 'Your light stays safe. Use your two sentences or saved picture whenever you want to log back in.' : 'Wait: you have not saved your two sentences or picture yet. Without them nobody can log back into this light.', saved() ? 'Log out' : 'Log out anyway', async () => { toast('Logging out...'); await K.startOver(); location.reload(); })}>Log out of this {device}</button></div>
    <div class="col gap8"><h2>Delete my light forever</h2><p class="dim small">Erases this {device}, blanks your encrypted backups on the notice boards, and asks every board and every phone it reaches to forget you. What somebody has already saved for themselves stays with them.</p><button class="btn sm red" style="align-self:flex-start" onClick={() => ask('Delete your light forever?', `Your creature, your answers and your letters go for good, here and on every board and phone that can be reached. To sign out on this ${device} only, use "Log out of this ${device}" above.`, 'Delete forever', async () => { toast('Erasing everywhere...'); await K.extinguish(); location.reload(); })}>Delete forever</button></div>
    <div class="chips"><ExtLinks /><button class="chip" style="display:inline-flex;align-items:center;gap:7px" onClick={openDonate}><BtcIcon s={16} /><span>Donate (BTC)</span></button><button class="chip" onClick={() => { (document.getElementById('lic') ? Promise.resolve(strFromU8(inflateSync(unb64(document.getElementById('lic').textContent)))) : fetch('licenses.txt').then(r => r.text())).then(x => sheet(() => <div><h2 style="margin-bottom:12px">Open source inside</h2><pre class="small" style="white-space:pre-wrap;font:13px/1.4 monospace;margin:0;user-select:text">{x}</pre></div>)).catch(() => toast('Not available here.')); }}>Open-source licences</button></div>
    <p class="dim small" onClick={tapSecret}>Nek.uno {K.RELEASE}{buildId() ? ` (${buildId().slice(0, 7)})` : ''}{native ? '' : ', as a web page'}. Type by Omnibus-Type and Huerta Tipográfica. Cryptography by Paul Miller's noble libraries.</p></div></div>;
}
export function Blank({ id }) {
  const S = useS(), p = S.people.get(id), [batch, setBatch] = useState(0), l = useMemo(() => { if (!p) return []; const m = K.engine(); return Object.keys(p.u.ans).map(Number).filter(q => !S.me.ans[q] && !E.Q[q].priv).sort((a, b) => p.u.ans[b].w - p.u.ans[a].w || m.I[b] - m.I[a]).slice(0, 15); }, [batch]), [k, setK] = useState(0), got = useRef({}), q = l[k]; if (!p) return <div class="page"><Top t="" /><p class="dim">That light has gone out.</p></div>;
  const moreLeft = Object.keys(p.u.ans).map(Number).filter(x => !S.me.ans[x] && !E.Q[x].priv).length, early = K.early(p), score = pc(K.fit(p, K.aim(p)).score);
  if (q === undefined) return <div class="page full"><Top t="" /><div class="col mid" style="padding-top:60px;gap:16px"><h2>{early ? `You and ${p.u.name} share ${early[1]} of 12 answers.` : `Your fit with ${p.u.name} is now`}</h2><div style="font:700 96px/1 'Sansita';color:var(--mango)">{early ? `${early[0]}/${early[1]}` : score}</div>{early && <p class="dim small">Once you both answered twelve, a number says how well you two fit.</p>}{moreLeft > 0 && <button class="btn" onClick={() => { got.current = {}; setK(0); setBatch(batch + 1); }}>{`Answer ${Math.min(15, moreLeft)} more`}</button>}<button class={moreLeft > 0 ? 'btn ghost' : 'btn'} onClick={back}>Back to {p.u.name}</button></div></div>;
  const right = <span class="tag" style="background:var(--selva);color:var(--mango)">{early ? `${early[1]}/12` : score}</span>;
  return <div class="page full" key={batch + ':' + k}><Ask q={q} head={<Top t={`${k + 1} of ${l.length}`} right={right} />} was={got.current[k]} keep={x => { got.current[k] = x; }} mark={p.u.ans[q] && { a: p.u.ans[q].a, t: p.u.name }} next={() => setK(k + 1)} prev={k > 0 ? () => setK(k - 1) : null} skip={() => setK(k + 1)} /></div>;
}
