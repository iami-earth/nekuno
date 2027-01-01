// Whom somebody should meet first, and who opens the door when somebody new comes in. Only sums, so tests and the app use the same ones.
// A number alone is no reason to write. Somebody you can talk to, who was here lately and has said something, is.
export const DAY = 1440, HOSTS = 5, NEW = 3 * DAY, WEEK = 7;
// base: how well two people fit, 0 to 100. langs: do they share a language (null: nobody said). gap: years between them. days: since the light was last lit.
export const worth = ({ base = 50, langs = null, gap = 0, days = 0, near = false, said = false, echo = 0, awake = false, fresh = false }) =>
  base * .6 + (langs === false ? -45 : langs ? 8 : 0) - Math.min(30, Math.max(0, gap - 7) * 1.3) + (days <= 1.2 ? 16 : days <= 3 ? 11 : days <= 7 ? 0 : days <= 14 ? -16 : -28) + (near ? 12 : 0) + (said ? 9 : 0) + Math.min(18, echo * 9) + (awake ? 22 : 0) + (fresh ? 6 : 0);
const share = (a, b) => !a.langs || !b.langs || !a.langs.length || !b.langs.length ? null : a.langs.some(l => b.langs.includes(l));
export const between = (me, p, now, more = {}) => ({ langs: share(me, p), gap: me.born && p.born ? Math.abs(me.born - p.born) : 0, days: Math.max(0, now - p.seq) / DAY, said: !!(p.line || (p.prompts || []).length), ...more });
// The hosts of a newcomer. There is no server that could pick them, so every phone does the same sum and comes to nearly the same five:
// people who were here in the last days, speak the same language and gave the same answers. Whoever finds itself among them is asked, nobody else.
const bit = (a, b) => { let h = 2166136261; for (const c of a + b) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
export function hosts(guest, people, now, n = HOSTS) {
  const v = p => { let s = 0, k = 0; for (const q in guest.ans) if (p.ans[q]) { k++; if (p.ans[q].a === guest.ans[q].a) s++; } const l = share(guest, p); return (l === false ? -3 : 0) + (k ? s / k * 2 : 0) + bit(guest.id, p.id) * 1.4 - Math.max(0, (guest.born && p.born ? Math.abs(guest.born - p.born) : 0) - 12) * .05; };
  return people.filter(p => p.id !== guest.id && !p.gone && !p.sealed && now - p.seq < 4 * DAY && !(p.since && p.since === guest.since && people.length > 2 * n)).map(p => [v(p), p.id]).sort((a, b) => b[0] - a[0] || (a[1] < b[1] ? -1 : 1)).slice(0, n).map(x => x[1]);
}
// since: the day somebody came in, counted from 1970. Lights carry it for their first week only.
export const isNew = (u, now = Date.now()) => !!u.since && Math.floor(now / 864e5) - u.since < 3;
