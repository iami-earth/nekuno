// What Potoo says, and what it notices about you.
import { K, FI } from './facets.js';
const pick = a => a[Math.random() * a.length | 0];
const L = {
  sure: ["I'd bet my branch on this one.", 'Too easy.', "I've had this one written down since Tuesday.", 'Go on. Pretend to think.'],
  mid: ["I've written it down.", 'Sealed.', "Don't rush. I already know.", "I'd bet a moth on it.", 'Mhm. I know your type.', 'I closed my eyes for this one.'],
  foggy: ["You're foggy tonight. I'm guessing.", "I'm guessing. Don't tell the other birds.", "Fine. This one's a coin toss."],
  hit: ['Knew it.', 'I said so. Look.', "You're an open window.", 'Predictable. In a nice way.', "I didn't even open my eyes.", 'One more feather for me.', 'Of course you did.'],
  hits: ['That makes {n} in a row. Shall I just answer for you?', '{n} in a row. This is getting intimate.', "{n} in a row. You're my favourite book."],
  miss: ['...what.', 'No. Really?', 'Who ARE you.', "That's not what I wrote.", 'I felt that in my beak.', "I'm going to need a minute.", 'Interesting. Annoying, but interesting.'],
  misses: ['{n} wrong in a row. I resign.', '{n} in a row. Are you doing this on purpose?', "Nine years as a bird, and never this. That's {n}."],
  heavy: ["That one matters. I'll underline it.", 'Heavy. I can feel the branch bend.', 'Good. Now I know where to look.'], stone: ['Carved into the branch.', 'Noted. In stone.', 'Understood. No mercy on that one.'],
  again: ['Back here? Take your time.', 'This one again.', 'Go on, change it. I saw nothing.'], swap: ['Changed. My guess stays as it was.', 'Oh. That instead?', 'Fine. I had my eyes closed anyway.'],
  late: ["It's late. You too?", 'Everyone sensible is asleep. Hello.'], poke: ['Hey.', 'I was pretending to be a branch.', 'My eyes are closed. Still watching.', "Do that again and I'll sing.", 'What.'],
};
// The bird never says the same thing twice in one sitting, as long as it has anything else to say.
const told = {}; export const say = (k, n) => { const all = L[k], was = told[k] && told[k].length < all.length ? told[k] : (told[k] = told[k] ? told[k].slice(-1) : []), i = pick(all.map((_, i) => i).filter(i => !was.includes(i))); was.push(i); return all[i].replace('{n}', n); };
export const before = sure => say(sure > .56 ? 'sure' : sure < .34 ? 'foggy' : 'mid');
export const after = (hit, streak) => hit ? streak >= 3 ? say('hits', streak) : say('hit') : streak <= -3 ? say('misses', -streak) : say('miss');

const ONE = {
  crw: ["Company costs you something, even good company. The people who notice you've gone quiet, and don't turn it into a problem, are worth more to you than ten invitations.", "You think out loud, with people. A whole evening alone isn't rest for you. It's a waiting room."],
  wan: ['You like knowing where the light switch is. People call that boring until they need somewhere safe to land.', 'Part of you is always reading the departures board. Whoever loves you will need to be fine with that, or come along.'],
  ord: ['You trust the moment more than the plan. It has saved you almost as often as it has got you into trouble.', 'You plan because you care how it turns out for everyone. Few people see it. They just notice that things go well around you.'],
  ten: ["You don't melt easily, and you get called cold for it. But you're the one people call when something has to be done, not felt.", 'You notice the person at the edge of the room. Sometimes you wish someone would do that for you.'],
  sto: ['Very little knocks you over. The risk is that people stop asking how you are.', 'Small things land hard on you: a tone, a pause, a late reply. The same thin skin lets in all the good things too.'],
  blu: ['You can say almost anything without leaving a mark. The true version stays inside more often than people know.', "You'd rather be clear than comfortable. The ones who stay have learned it's a form of respect."],
  mer: ["You love people best with a door you're allowed to close. It isn't distance. It's how you keep the good part good.", "You don't love halfway. You want in: the errands, the silences, the bad Tuesdays."],
  tru: ['You check the exits before you sit down. Something taught you that. Not everyone deserves it, and you know that too.', "You hand people the keys early. It has gone wrong, and you still think it's the better way to live."],
  mys: ["You want to know how the trick is done. The wonder doesn't leave when you find out. That's the part people miss about you.", "You feel there's more going on than the facts admit. You don't say it in every room."],
  roo: ['When someone says "that\'s how it\'s done", something in you stands up.', "Some things you keep because someone kept them for you. You'd like to meet a person who understands that without a speech."],
  dri: ["You've noticed that most races have no finish line, and you got off. Some people admire it. Some are quietly furious.", "There's an engine in you that doesn't idle well. The people who suit you don't ask you to switch it off. They hand you a sandwich."],
  sil: ['You mean what you say, and you say it straight. With this much irony around, that makes you rarer than you think.', "You'd risk your dignity for a good laugh. It's also how you check whether somebody is safe."],
  drk: ['You choose the light on purpose. People mistake it for not having seen the dark.', 'You laugh at the thing nobody else laughs at, then scan the room for the one person who also did.'],
  abs: ["You'd rather fix the gate than discuss gates. Half your love is done with your hands.", 'You live half a metre above the ground, following a thought. You need someone who asks "where did you go?" and wants the answer.'],
  sen: ["You don't need much: less noise, less sauce, fewer hands. What you do let in, you mean.", 'You take the world in through the skin: food, fabric, a hand on your back. Being loved in theory does nothing for you.'],
  spe: ["Money feels quiet to you when it sits still. It was never greed. It's the sound of being safe.", "Money is for turning into evenings. You'd rather have the story than the balance."],
  nes: ["You want a life you could pack in an afternoon. The right person won't hear that as a warning.", "Under everything there's a table with too many chairs, and you know exactly who'd sit where."],
  cau: ["You mind your own garden, and it's a good garden. You don't quite trust people who love humanity and forget to call their mother.", "You take it personally that the world isn't fair. It's tiring. You wouldn't want to lose it."],
  ris: ['You look before you leap, and then you look again. Several people owe their good luck to that.', "You jump first and build the wings in the air. It's magnificent. Somebody who packs a first-aid kit would suit you."],
  owl: ["Your best self is awake before anyone can see it. That's a lovely secret, and a slightly lonely one.", "You're most yourself when the rest of the house is asleep. The best people you've known, you probably knew after midnight."],
  lea: ["You don't need the wheel. You're often the reason the person driving got there.", "When nobody decides, you do. You'd love, just once, to be told: sit down, I've got it."],
  wil: ["You sleep better with traffic. Other people's lit windows keep you company.", "You recharge where there's no signal. A person who can be quiet next to you on a hill is worth a great deal."],
  fig: ["You keep the peace, and you're good at it. Now and then the peace costs you a thing you should have said.", 'You argue with the people you respect. Someone who goes silent on you hurts more than someone who shouts.'],
  scr: ["You'd like to be reached, not notified.", "Some of your truest conversations happened on a screen. That doesn't make them less real, whatever people say."],
};
const TWO = [
  ['sil+sto+', "You're the funny one. Not many people ask what the jokes are standing in front of."], ['blu+ten+', "You say hard things because you care. You've lost people who only heard the first half."],
  ['tru-mer+', "You want someone close, and you check the exits. Both are true. It isn't a contradiction, it's a history."], ['crw+abs+', "You're in the middle of the party, having a completely different conversation in your head."],
  ['crw-ten+', 'You care about people enormously, from slightly further away than they realise.'], ['dri+sto+', "From outside it looks like ambition. From inside it's closer to a smoke alarm."],
  ['wan+nes+', "You want the one-way ticket and the kitchen table. There are people who want exactly both. Fewer than you'd like."], ['wan+roo+', 'You leave often, and you always know the way back.'],
  ['ord+sil+', "You schedule your nonsense. It's one of the best things about you."], ['owl+abs+', "At 2 a.m. you've solved it. By morning it's one strange sentence in your notes. Someone should be there at 2 a.m."],
  ['drk+ten+', 'Wicked jokes, soft hands. People discover these in the wrong order.'], ['mer-ten+', "You'd do anything for the people you love, and then you need them to go home."],
  ['fig-sto+', 'You say "it\'s fine", and then you carry it for a week.'], ['blu-sto+', 'The distance between what you feel and what you say is the longest road you know.'],
  ['lea+ten+', "You look after everyone, so you look like someone who doesn't need looking after. That's a costume."], ['ris+ord+', 'You jump, with a checklist.'],
  ['mys+abs+', 'You collect coincidences and footnotes.'], ['mys-ten+', "You don't believe in signs. You believe in people turning up."], ['roo-nes+', "You want a family, just not the way it was done to you."],
  ['crw+tru-', 'Everyone knows you. You could count on one hand who really knows you.'], ['crw-mer+', "You don't want more people. You want one person, more."],
  ['cau+sto+', "The news goes straight through you. You'd like to sit beside someone who feels it too and can still make dinner."], ['sen+mer-', 'You want the whole evening and none of the paperwork.'],
  ['sil+abs+', "You'll follow a stupid idea further than most people follow a good one."], ['dri-sen+', "You're very good at Sundays. It's a talent. It belongs on your CV."], ['scr-owl+', 'Late, offline, awake. You were built for letters.'],
  ['tru+sto+', 'You open the door quickly and the weather gets in. You still open the door.'], ['wil+crw-', "You're not hiding. You're listening."],
];
// Pages appear once the evidence is there; each keeps the answers it came from.
export function notes(post, n) {
  if (n < 8) return []; const z = k => post.mu[k] / Math.sqrt(post.S[k * K + k]), o = [];
  for (const f in ONE) { const k = FI[f], s = z(k); if (Math.abs(s) > .75 && Math.abs(post.mu[k]) > .42) o.push({ id: f + (s > 0 ? '+' : '-'), t: ONE[f][s > 0 ? 1 : 0], ks: [[k, s > 0 ? 1 : -1]], v: Math.abs(s) }); }
  for (const [c, t] of TWO) { const a = FI[c.slice(0, 3)], x = c[3] === '+' ? 1 : -1, b = FI[c.slice(4, 7)], y = c[7] === '+' ? 1 : -1, s = Math.min(z(a) * x, z(b) * y), u = Math.min(post.mu[a] * x, post.mu[b] * y); if (s > .7 && u > .38 && n >= 16) o.push({ id: c, t, ks: [[a, x], [b, y]], v: s + .55 }); }
  return o.sort((a, b) => b.v - a.v).slice(0, Math.min(26, 1 + Math.floor((n - 4) / 5)));
}
export const DEEPER = [
  ['What did you almost do today?', "What's a small thing you're looking forward to?", 'Which song would embarrass you if I saw how often you play it?', 'What did you want to be, before anyone corrected you?', "What's the best meal you've had for almost no money?", 'What do you do first when a trip begins?', 'What can you talk about for an hour without preparing?', 'Which word do you always misspell?'],
  ['When did you last change your mind about a person?', 'What do people thank you for?', 'What do you do when nobody needs you?', 'What did your family laugh about?', "Which compliment didn't you believe?", 'What are you better at than you let on?', 'What would your last ex say you got right?', 'Which place felt like yours immediately?'],
  ['What are you tired of pretending?', 'What would you like someone to notice without being told?', 'Who do you call first with good news, and who is missing from that list?', "What's a kindness you never forgot?", 'What are you still a bit angry about?', 'When did you last feel completely understood?', 'What would you ask me, if you were sure I would not laugh?', 'What do you hope is true about you?'],
];
