// Ringing while the page is closed, in browsers and on an iPhone's Home Screen. The browser makes up an address for this device. Our notice board keeps it beside
// the numbers of this person's letter boxes and rings it when a letter is hung up there. It never learns who that is or what the letter says.
import * as K from './core.js'; import { native } from './native.js'; import { unb64u } from './bytes.js';
const S = K.S, worker = () => { try { return navigator.serviceWorker || null; } catch { return null; } };
const page = () => !native && !K.hosted && typeof window !== 'undefined' && window.isSecureContext && /^https?:$/.test(location.protocol) && !!worker(), able = () => page() && 'PushManager' in window && typeof Notification !== 'undefined';
// Both sides have to be able to: this browser, and a board that has a bell. Nobody is promised anything before the board has said so.
export const canBell = () => able() && S.bell;
const ringers = () => { const b = K.network().board; return b ? b.ringers() : []; };
export const rings = () => canBell() && !!(S.flags.bell && S.set.notify && Notification.permission === 'granted');
const same = (a, b) => a && a.byteLength === b.length && new Uint8Array(a).every((x, i) => x === b[i]);
let busy = null;
// Hangs the bell up, or again when the numbers of the letter boxes have moved on. Needs the permission to notify, which is asked for elsewhere.
export function hang() { return busy = busy || (async () => {
  S.flags.wantBell = 1; K.persist('flags'); if (!able() || !S.set.net || Notification.permission !== 'granted') return false; const reg = await Promise.race([worker().ready, new Promise(f => setTimeout(f, 8000, null))]); if (!reg || !reg.pushManager) return false; let done = 0;
  for (const r of ringers()) { const a = await r.asks(['BELL']); if (!a || !a[1]) continue; const key = unb64u(a[1]); if (done) continue; /* a browser has one address, made for one board */ let s = await reg.pushManager.getSubscription(); if (s && !same(s.options && s.options.applicationServerKey, key)) { await s.unsubscribe().catch(() => { }); s = null; } s = s || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }); const ok = await r.asks(['BELL', a[1], { e: s.endpoint, x: K.boxes() }]); if (ok && ok[2]) done++; }
  S.flags.bell = done ? Date.now() : 0; K.persist('flags'); K.bump(); return done > 0;
})().catch(e => { console.warn('bell', e && e.message); return false; }).finally(() => { busy = null; }); }
export async function takeDown() { S.flags.wantBell = 0; K.persist('flags'); if (!able() || !S.flags.bell) return; S.flags.bell = 0; K.persist('flags'); K.bump(); try { const reg = await worker().ready, s = await reg.pushManager.getSubscription(); if (!s) return; for (const r of ringers()) { const a = await r.asks(['BELL']); if (a && a[1]) await r.asks(['BELL', a[1], { e: s.endpoint, x: [] }]); } await s.unsubscribe(); } catch { } }
// Asks the board once whether it has a bell, and hangs ours up anew every few days, because the numbers of the letter boxes change every week.
export function tend() { if (!page()) return; let n = 0; const go = async () => { const l = S.set.net ? ringers() : []; for (const r of l) { const a = await r.asks(['BELL']); if (a && a[1]) { S.bell = true; K.bump(); break; } } if (!S.bell) { if (n++ < 30) setTimeout(go, n < 6 ? 2500 : 60000); return; } if (S.flags.wantBell && S.set.notify && able() && Notification.permission === 'granted' && Date.now() - (S.flags.bell || 0) > 3 * 864e5) hang(); }; setTimeout(go, 1500); }
