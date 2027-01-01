// Who is around, and what two people could be to each other. Only rules, no network: everything here can be checked without a phone.
import { SEEK_KEYS } from './facets.js';

/* ---------- who could fall for whom ---------- */
// What somebody is drawn to is nobody's business, unless it is mutual. It only counts as mutual when both have said it themselves:
// a lesbian sees it on a bisexual woman who likes women, never on a gay man, and he never sees it on her.
const HEART = ['love', 'light'], likes = (a, b) => !!(a.wants && b.gender && (a.wants >> b.gender & 1));
export const mutual = (a, b) => likes(a, b) && likes(b, a);
// Nobody has said no. Used for sums nobody sees, never to show something.
export const open = (a, b) => (!a.wants || !b.gender || likes(a, b)) && (!b.wants || !a.gender || likes(b, a));
// What somebody is hoping for, as far as it is this reader's business. Love and lightness only where it is mutual, and only if the reader hopes for them too.
export const labels = (me, u) => (u.seek || []).filter(k => !HEART.includes(k) || (mutual(me, u) && (me.seek || []).some(x => HEART.includes(x))));
// Shared ones first.
export const tags = (me, u) => { const mine = me.seek || [], l = labels(me, u); return [...l.filter(k => mine.includes(k)), ...l.filter(k => !mine.includes(k))]; };
// What these two would meet for: the first thing I hope for that they hope for as well, or else a friend.
export function between(me, u) { for (const k of me.seek || []) if (HEART.includes(k) ? open(me, u) && (u.seek || []).includes(k) : !(u.seek || []).length || u.seek.includes(k)) return k; return 'friend'; }
// Which of the four genders they are drawn to, for the one reader it concerns.
export const drawn = (me, u) => mutual(me, u) ? [1, 2, 3, 4].filter(g => u.wants >> g & 1) : [];
export const isSeek = k => SEEK_KEYS.includes(k);

/* ---------- when somebody was here ---------- */
// Hours, not minutes: enough to know whether a hello will be read tonight, and too little to follow somebody around.
export const HOUR = 60, DAY = 1440;
export const WHEN = ['now', 'day', 'week'];
// ago: minutes since the last sign of life. quiet: they'd rather not say.
export const within = (when, { on, ago, quiet }) => !when ? true : quiet ? false : when === 'now' ? !!on : when === 'day' ? !!on || ago <= DAY : !!on || ago <= 7 * DAY;
export const since = ({ on, ago, quiet }) => quiet ? '' : on ? 'Online now' : ago < 75 ? 'Here within the hour' : ago < DAY ? `Here ${Math.round(ago / HOUR)} h ago` : ago < 2 * DAY ? 'Here yesterday' : ago < 30 * DAY ? `Here ${Math.round(ago / DAY)} days ago` : 'Not here for a while';
