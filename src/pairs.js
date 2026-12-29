// What Potoo says about two people, and the flags it flies over one. Same order as the 24 dials: both low, both high, one of each.
import { FACETS, K } from './facets.js';
const TWO = ['Lighthouses|Bonfires', 'Homebirds|Compasses', 'Jazz Solos|Clockmakers', 'Cacti|Soft Landings', 'Still Lakes|Thunderstorms', 'Diplomats|Arrows', 'Islands|Vines', 'Locked Gardens|Open Windows', 'Microscopes|Moon-readers', 'Loose Cannons|Old Trees', 'Hammocks|Engines', 'Straight Faces|Court Jesters', 'Daisies|Ravens', 'Toolboxes|Daydreamers', 'Monks|Feasts', 'Squirrels|Fountains', 'Kites|Nest-builders', 'Realists|World-fixers', 'Seatbelts|Cliff-divers', 'Roosters|Night Owls', 'Co-pilots|Captains', 'Street Lamps|Rivers', 'White Flags|Sparring Partners', 'Paper Letters|Satellites'].map(x => x.split('|'));
const LINE = [
  ['You could share a silence for three hours and both call it a great evening.', 'Nobody who visits you two ever leaves before two in the morning.', 'One of you gathers the people. The other one is why they stay.'],
  ['Same café, same table, for forty years. Perfect.', 'Somebody should really check on your plants.', 'One keeps asking what\'s over there. The other remembers where home is.'],
  ['You\'ll miss the train and have a better day because of it.', 'There is a shared spreadsheet. There was always going to be a shared spreadsheet.', 'One brings the plan. The other brings the reason it changed.'],
  ['You show love by insulting each other\'s parking.', 'You\'d both cry at the same advert and blame the onions.', 'One of you feels it. The other one fixes it. Swap now and then.'],
  ['The house could be on fire and you\'d finish your tea.', 'Never boring. Ask the neighbours.', 'One of you is the storm. The other is where it goes to calm down.'],
  ['You\'ve both been quietly annoyed since March. Say it.', 'You\'ll never wonder what the other one thinks. Ever.', 'One says it straight. The other says it so it can be heard.'],
  ['Two doors, both closed, both happy. With a bridge.', 'Where does one of you end? Nobody remembers.', 'One needs the door closed. The other knocks anyway. Both are right.'],
  ['It takes a year to get in. After that, nobody gets you out.', 'You told each other everything by the second coffee.', 'One hands over the keys. The other checks them for fingerprints.'],
  ['You\'d both ask the ghost for its sources.', 'You both knew this would happen.', 'One asks how. The other asks what it means. You need both answers.'],
  ['There are places you two can\'t go back to.', 'Your grandmothers would have liked each other.', 'One of you keeps the recipe. The other one keeps changing it.'],
  ['You had plans today. They went well. You did nothing.', 'You two would turn a picnic into a company.', 'One of you builds the thing. The other makes sure somebody eats.'],
  ['You mean every word, and you both hear it.', 'You should not be allowed to sit together at funerals.', 'One of you tells the joke. The other one is why it\'s funny.'],
  ['You make other people a little suspicious. Nobody is this nice.', 'You laughed at the same terrible thing. Nobody else did. That was it.', 'One brings the light. The other makes a joke about the electricity bill.'],
  ['You\'d fix the whole house and never once discuss feelings. It counts.', 'Great conversation. The pasta has been boiling since nine.', 'One has the idea. The other one has the screwdriver.'],
  ['One good chair each. What else does anyone need?', 'You order the whole menu and regret nothing.', 'One tastes everything. The other taught them to slow down.'],
  ['You\'ll retire at fifty and split the bill on your anniversary.', 'You\'ll have the best stories and no furniture.', 'One says "we can\'t". The other one already booked it.'],
  ['You could both leave at any time. That\'s exactly why you stay.', 'There are already too many chairs at your table. You\'d both like more.', 'One is the string. One is the wind.'],
  ['You look after your own. And good luck to whoever touches them.', 'First coffee, then world peace, then lunch.', 'One wants to save the world. The other asks if you\'ve eaten.'],
  ['You\'ve both read the safety card. Twice.', 'There\'s a reason your families have each other\'s number.', 'One of you jumps. The other one packed the parachute.'],
  ['By nine in the morning you\'ve had a whole life together.', 'The best things you\'ll ever say to each other, you\'ll say after 2 a.m.', 'You\'ll meet for breakfast. For one of you it\'ll be dinner.'],
  ['"Where do you want to eat?" "I don\'t mind, you?" This has gone on for six years.', 'One ship. Two captains. Excellent view.', 'One of you drives. The other one quietly knows the way.'],
  ['You\'d both be scared of the silence.', 'No signal for three days. Best three days of the year.', 'One hears the city sing. The other one hears a car alarm.'],
  ['You\'d both apologise to a door.', 'You argue the way other people dance.', 'One starts it. The other one ends it, gently, with soup.'],
  ['You\'d rather wait three weeks for one real page.', 'Four thousand messages. Met twice. Completely real.', 'One sends voice notes. The other sends postcards. It arrives.'],
];
const FLAG = [ // [low: green, red] [high: green, red]
  ['Notices when you\'ve gone quiet.', 'Has left a party through a window.', 'Nobody sits alone at their table.', 'Invited eleven people. It was supposed to be a date.'],
  ['Still has the same friends as at twelve.', 'Orders the same dish and is hurt when it\'s off the menu.', 'Makes a Tuesday feel like a holiday.', 'Checks flights during arguments.'],
  ['Plans fell through? Already having fun.', '"I\'m five minutes away", said from the shower.', 'Remembers your appointment better than you do.', 'Has a folder called "Fun".'],
  ['The one you call when it\'s serious.', 'Answered "I love you" with "noted".', 'Asks how you are, and waits for the answer.', 'Is still thinking about something you said in 2019.'],
  ['Nothing rattles them. Not even your family.', 'Said "it\'s fine" while it was on fire.', 'You\'ll never have to guess whether they care.', 'Has had three moods since you started reading this.'],
  ['Can tell you you\'re wrong, and you\'ll thank them.', '"Interesting" means no.', 'What they say is what they think.', 'Told the bride.'],
  ['Loves you without holding on to your ankle.', 'Took "space" to mean another city.', 'All in. Errands, flu, paperwork.', 'Has already told their mother about you.'],
  ['Once they trust you, it\'s for life.', 'Read your terms and conditions.', 'Believes you the first time.', 'Gave the Wi-Fi password to the delivery man.'],
  ['Will actually look it up.', 'Fact-checked your dream.', 'Finds something to wonder at in a car park.', 'Blames Mercury. Always has.'],
  ['Stands up when something is unfair.', 'Banned from at least one swimming pool.', 'Keeps every promise. Also the old ones.', '"We\'ve always done it this way."'],
  ['Knows how to do nothing, and do it well.', 'Has been about to start since spring.', 'When they say they\'ll do it, it\'s done.', 'Answers emails in the bath.'],
  ['Means it. All of it.', 'You explained the joke. They explained it back.', 'Will make you laugh on the worst day.', 'Did a funny voice during the break-up.'],
  ['Finds the good in people, and it grows.', 'Tells people with a broken leg that everything happens for a reason.', 'Can laugh in the dark. With you, not at you.', 'Has a favourite cemetery.'],
  ['Fixed it before you mentioned it.', 'Gave you a drill for your anniversary.', 'Every walk with them turns into a theory.', 'Put the milk in the wardrobe. Thinking.'],
  ['Needs little, and gives it all their attention.', 'Owns one fork.', 'Food tastes better when they\'re at the table.', 'Made a noise at a peach. In the shop.'],
  ['Has an umbrella, a plan and a bit put by.', 'Washes freezer bags.', 'The bill\'s already paid, and don\'t argue.', 'Bought a boat. Lives in the mountains.'],
  ['Stays because they want to, never because they must.', 'Has never unpacked their toothbrush.', 'There\'s always a plate for you.', 'Has picked names. Plural.'],
  ['Would do anything for their own people.', 'Treats the news like somebody else\'s post.', 'Believes things can get better, and turns up.', 'Made you sign something on the first date.'],
  ['You\'ll get home safe.', 'Has insured the insurance.', 'Says yes, and then you have a story.', '"Hold my drink."'],
  ['The coffee\'s ready before you wake up.', 'Cheerful at six in the morning. On purpose.', 'Picks up at 3 a.m.', 'Has seen more foxes than breakfasts.'],
  ['Makes everyone around them better.', '"Up to you." "No, up to you."', 'In a crisis, stand behind them.', 'Reorganised your kitchen while you slept.'],
  ['Knows the one good place that\'s still open.', 'Thinks a park is nature.', 'Can light a fire and sit by it quietly.', 'Your second date is a tent.'],
  ['Never goes to sleep on a fight.', 'Agreed with both sides. In the same room.', 'Will say it to your face, never behind your back.', 'Argues with the satnav.'],
  ['Looks at you, not at the phone.', 'Their last message to you was a nod.', 'Always there, even four time zones away.', 'Reacted to your message from the next room.'],
];
const noun = (k, hi) => FACETS[k][hi ? 6 : 5];
// The dial that says most about these two: where they are strongly alike, or strongly not.
export function pair(a, b) { let best = [-1, 0]; for (let k = 0; k < K; k++) { const v = Math.sqrt(Math.abs(a[k] * b[k])); if (v > best[0]) best = [v, k]; } const k = best[1], x = a[k] > 0, y = b[k] > 0; return x === y ? { k, name: 'Two ' + TWO[k][x ? 1 : 0], line: LINE[k][x ? 1 : 0] } : { k, name: `The ${noun(k, x)} and the ${noun(k, y)}`, line: LINE[k][2] }; }
// Green flags and red flags, the strongest first. Red ones come from another dial than the green ones, so the two don't repeat each other.
export function flags(v) { const o = Array.from(v, (x, k) => [Math.abs(x), k, x > 0 ? 2 : 0]).sort((p, q) => q[0] - p[0]); return { green: [o[0], o[2], o[4]].map(([, k, h]) => FLAG[k][h]), red: [o[1], o[3], o[5]].map(([, k, h]) => FLAG[k][h + 1]) }; }
export const howClose = s => s >= 93 ? 'Rare. Look up from the phone.' : s >= 80 ? 'You two fit better than most couples do.' : s >= 62 ? 'Better than you had any right to expect.' : s >= 42 ? 'About as much as two strangers. Which you no longer are.' : s >= 22 ? 'You have very little in common. Those are often the best stories.' : 'You\'d disagree about the weather. Somebody should film it.';
export const howWell = (n, of) => n === of ? 'All of them. Unsettling.' : n >= of - 1 ? 'Almost unsettling.' : n >= of / 2 ? 'Not bad. There\'s more in there.' : n ? 'So who have you been talking to all this time?' : 'Not one. You\'ve met, right?';
