// Practice souls. They are inventions, always labelled as such, and exist so that search, filters and compatibility
// can be explored before real people arrive. They are never sent to anyone, never write, and can be switched off.
import { synth, rng } from './engine.js'; import { SWAPS } from './decks.js'; import { SEEK_KEYS } from './facets.js'; import { CITIES } from './cities.js';
const P = `Iris|34|1|Lisbon|I restore old maps. I get lost constantly.|1:The sound of a kettle in another room|2:you have ever apologised to a chair
Tomasz|29|2|Krakow|Night baker. My mornings are your evenings.|0:who invented lunch|4:sleep when it is dark, like a normal animal
Yuki|41|1|Kyoto|Divorced, delighted, learning the cello badly.|3:you can start again at any age, but not on a Monday|6:the cello. Please don't ask to hear it
Omar|37|2|Amman|Civil engineer. I look at bridges the way others look at sunsets.|1:A bridge doing its job|5:you see me checking the exits and laughing about it
Lucía|26|1|Buenos Aires|Half of my personality is my grandmother.|2:you call your grandmother|0:what my dog thinks I do all day
Ren|31|3|Vancouver|I name every spider in the house. There is a waiting list.|3:small talk is a form of kindness|7:someone to be quiet with on a train
Amara|38|1|Accra|I run a choir for people who can't sing. We are getting worse.|1:Forty people being flat together|2:you have been told you can't sing
Daniel|45|2|Edinburgh|Widower, father of one, owner of too many jumpers.|7:someone who isn't afraid of a sentence with "my late wife" in it|1:My daughter's jokes, which are terrible
Mei|28|1|Chengdu|Software by day, very spicy noodles by night.|0:whether my plants are gossiping|6:my ranking of the city's noodle shops
Jonas|33|2|Oslo|I moved to an island on purpose. Send books.|4:talk to someone who isn't a sheep|5:I say "it's a bit windy" during a storm
Priya|30|1|Bengaluru|Physicist. I cry at adverts for insurance.|3:crying is a perfectly good data point|2:you cried at the advert too
Felix|24|2|Leipzig|Trying to live without a plan. It is taking a lot of planning.|0:every job I didn't apply for|4:finish one single thing
Noor|35|1|Rotterdam|Surgeon hands, clown heart.|1:Taking my shoes off after fourteen hours|7:a friend who answers at strange times
Mateo|39|2|Medellin|Paramedic. I dance on Thursdays. Don't call on Thursdays.|2:you dance badly and without shame|3:most people are braver than they know
Sasha|27|4|Tbilisi|I translate poems nobody asked me to translate.|0:words that only exist in one language|6:the word I am stuck on this week
Grace|52|1|Nairobi|My children left, so I bought a telescope.|1:Saturn. Just being there|7:someone who will come outside at 3 a.m. to look up
Hugo|32|2|Montreal|Beekeeper. Yes, often. No, you don't get used to it.|5:I move slowly and hum|3:honey belongs in everything
Leila|29|1|Marrakesh|I paint signs for shops that will close in a year.|4:paint something for myself|2:you collect anything useless
Kofi|43|2|London|Bus driver, route 12. I have heard every phone call.|3:nobody should break up on a bus|1:A full bus, laughing at the same thing
Ana|36|1|Porto|I teach old people to swim. They teach me everything else.|0:what I'll finally learn at eighty|7:a person with time
Viktor|48|2|Sofia|Retired from anger. Took up woodwork.|4:leave the last word to others|5:there is sawdust on it
Hana|25|1|Seoul|Introvert in a family of eleven.|2:you also eat in the car for the silence|1:An empty lift
Eli|34|3|Chicago|Hospital pianist. Mostly requests for one song.|0:the man who asked for silence and tipped me|6:the one song
Rosa|61|1|Valparaiso|I have started falling in love again. With whom is still open.|3:it doesn't get less, it gets quieter|2:you are not in a hurry`.split('\n');
const PLANS = { 0: [4, 'Walk an old map with me and see what is still there'], 1: [2, 'Bread at 4 a.m., fresh from my oven'], 3: [1, 'Climb the bridge nobody uses any more'], 6: [0, 'Sing badly together on Tuesdays'], 8: [2, 'Rank every noodle shop on my street'], 13: [1, 'Dance on Thursday. No, really'], 15: [5, 'Look at Saturn from a car park'], 16: [4, 'Meet forty thousand bees, politely'], 19: [4, 'Swim before work, once'], 22: [3, 'Play four hands on a hospital piano'] };
export function practiceSouls(m) {
  return P.map((l, i) => { const [name, age, gender, city, line, ...pr] = l.split('|'), r = rng(5000 + i * 131), Z = synth(m, r, { share: .32 + .3 * r() }), a = Z.ans, some = n => { const o = new Set(); while (o.size < n) o.add(r() * SWAPS.length | 0); return [...o]; }, seek = SEEK_KEYS.filter(() => r() < .5); if (!seek.length) seek.push('friend');
    return { id: 'practice' + String(i).padStart(2, '0'), pk: null, fake: true, seq: 0, name, born: 2026 - +age, gender: +gender, wants: 1 + (r() * 15 | 0) << 1, seek, city: CITIES.find(c => c.name === city).id, langs: ['en'], line, prompts: pr.map(x => { const [k, ...t] = x.split(':'); return [+k, t.join(':')]; }), ans: Object.fromEntries(Object.entries(a).map(([q, x]) => [q, x.w === 4 && r() < .8 ? { ...x, w: 3 } : x])), extra: {}, full: true, letter: false, kept: Z.kept, plans: PLANS[i] ? [PLANS[i]] : [], give: some(3 + (r() * 3 | 0)), need: some(2 + (r() * 2 | 0)), free: r() * 2097151 | 0, tags: null }; });
}
