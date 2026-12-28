// Bridge to the Android shell. In a plain browser (tests, preview) everything here quietly does nothing.
import { b64, unb64 } from './bytes.js';
const N = typeof window !== 'undefined' && (window.NekunoNative || window.CocuyoNative) || null; const L = {};
export const native = !!N;
export const on = (t, f) => { (L[t] = L[t] || []).push(f); };
if (typeof window !== 'undefined') window.__native = (t, ...a) => { for (const f of L[t] || []) try { f(...a); } catch (e) { console.error('native event', t, e); } };
export const call = (name, ...a) => { if (N && typeof N[name] === 'function') try { return N[name](...a); } catch (e) { console.error('native call', name, e); } return undefined; };
export const buzz = p => { if (N) call('vibrate', JSON.stringify([].concat(p))); else if (typeof navigator !== 'undefined' && navigator.vibrate) try { navigator.vibrate(p); } catch { } };
// Phones on the same Wi-Fi or hotspot: no internet needed.
export class Lan {
  constructor(onLink) { this.links = new Map(); on('lan-up', c => { const l = { kind: 'lan', web: c[0] === 'w', send: b => call('lanSend', c, b64(b)), close: () => call('lanClose', c) }; this.links.set(c, l); onLink(l); }); on('lan-msg', (c, d) => { const l = this.links.get(c); if (l && l.onmessage) l.onmessage(unb64(d)); }); on('lan-down', c => { const l = this.links.get(c); this.links.delete(c); if (l && l.onclose) l.onclose(); }); }
  start() { call('lanStart'); } stop() { call('lanStop'); }
}
// A page that was served by a phone nearby keeps one line open to that phone. Everything on it is encrypted by the layer above.
export class Home {
  constructor(url, onLink) { this.url = url; this.onLink = onLink; this.wait = 1500; this.open(); }
  open() { let ws; const again = () => { setTimeout(() => this.open(), this.wait); this.wait = Math.min(15000, this.wait * 1.6); }; try { ws = new WebSocket(this.url); } catch { return again(); } ws.binaryType = 'arraybuffer'; const l = { kind: 'lan', send: b => { if (ws.readyState === 1) ws.send(b); }, close: () => ws.close() }; ws.onopen = () => { this.wait = 1500; this.onLink(l); }; ws.onmessage = e => { if (l.onmessage) l.onmessage(new Uint8Array(e.data)); }; ws.onclose = () => { if (l.onclose) l.onclose(); again(); }; ws.onerror = () => { }; }
}
