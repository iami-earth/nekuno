import { useS, useState, toast, call, native, sheet, closeSheet, snd, Potoo, device } from './kit.jsx'; import * as K from '../core.js'; import { jungle } from '../art.js'; import { openChosenFile } from './keep.jsx';
// Everything that is different when Nek.uno runs as a web page instead of an installed app.
const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
export const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && typeof document !== 'undefined' && navigator.maxTouchPoints > 1), android = /Android/.test(ua), installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
// The small browsers inside chat and photo apps keep their own storage and throw it away. A link opened there should move to the real browser, with its gift.
export const inApp = !native && (/FBAN|FBAV|FB_IAB|Instagram|\bLine\/|MicroMessenger|WhatsApp|Snapchat|musical_ly|Bytedance|TikTok|LinkedInApp|Pinterest/i.test(ua) || (/Android/.test(ua) && /; wv\)/.test(ua)) || (/iPhone|iPad|iPod/.test(ua) && !/Safari\//.test(ua) && !installed()));
// Previews inside other programs run the page in a locked box: no memory, no connections, and some questions even throw an error.
const worker = () => { try { return navigator.serviceWorker || null; } catch { return null; } }, boxed = !native && typeof window !== 'undefined' && window.origin === 'null' && !/^(file|content):/.test(location.protocol); let shut = false;
if (!native && typeof document !== 'undefined') document.addEventListener('securitypolicyviolation', e => { if (!shut && /connect-src/.test(e.effectiveDirective || e.violatedDirective || '')) { shut = true; K.bump(); } });
export const fenced = () => !native && (boxed || shut);
export const Fenced = () => { useS(); return boxed || shut ? <div class="paper small" style="margin-bottom:14px"><b>This window is only for looking around.</b> It isn't allowed to connect to anyone{K.S.memory ? ', and it forgets you when it closes' : ''}. Open Nek.uno in your normal browser to meet people.</div> : null; };
export const tidyAddress = () => { try { if (location.hash) history.replaceState(null, '', location.pathname + location.search); } catch { } };
const copyLink = () => { const u = location.href.split('#')[0] + (came.code ? '#' + came.code.slice(7) : ''), box = () => sheet(() => <div class="col"><h2>Copy this link</h2><textarea rows={5} readOnly value={u} style="font-size:15px" onFocus={e => e.currentTarget.select()} /></div>); navigator.clipboard ? navigator.clipboard.writeText(u).then(() => toast(`Copied. Paste it into ${ios ? 'Safari' : 'your browser'}.`, 4000), box) : box(); };
export const Inside = () => inApp ? <p class="small" style="text-align:center"><b>This window belongs to another app and may forget you.</b> Better: tap its menu and choose "Open in {ios ? 'Safari' : 'browser'}", or <button style="color:var(--mango);font-weight:800;padding:6px 2px" onClick={copyLink}>copy the link</button>.</p> : boxed || shut || K.S.memory ? <p class="small" style="text-align:center"><b>This window is only for looking around.</b> {boxed || shut ? "It can't connect to anyone" : 'It forgets you when it closes'}. Open Nek.uno in your normal browser for the real thing.</p> : null;
// On a website that also keeps the Android app beside the page, Android visitors are offered it. What came in the link can be opened there too.
export const came = { code: '' }; let apk = false; const findApk = () => { if (!android || K.hosted || !/^https?:$/.test(location.protocol)) return; fetch('Nekuno.apk', { method: 'HEAD' }).then(r => { if (r.ok && !/html/.test(r.headers.get('content-type') || '')) { apk = true; K.bump(); } }).catch(() => { }); };
export function AppLine() { useS(); if (native || !android || K.hosted || (!apk && !came.code)) return null; return <p class="small applinks">{apk && <a href="Nekuno.apk" download>Get the Android app</a>}{came.code && <a href={came.code}>{apk ? 'Open this in the app' : 'Have the Android app? Open this there'}</a>}</p>; }
let ask = null; if (typeof addEventListener !== 'undefined') addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; K.bump(); });
export function note(t, d) { if (native) return call('notify', t, d); if (!K.S.set.notify || typeof Notification === 'undefined' || Notification.permission !== 'granted') return; const o = { body: d, icon: 'icon-192.png', tag: 'nekuno' }; worker() && worker().controller ? worker().ready.then(r => r.showNotification(t, o)).catch(() => { }) : (() => { try { new Notification(t, o); } catch { } })(); }
export async function askNote() { if (native) return call('askNotify'); if (typeof Notification === 'undefined') { toast('This browser has no notifications here.'); return; } const r = await Notification.requestPermission(); if (r !== 'granted') toast('Your browser said no. You can change that in its settings.'); }
export function webStart() {
  if (native) return; const s = document.documentElement.style, vv = window.visualViewport; if (vv) vv.addEventListener('resize', () => { const k = Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)); s.setProperty('--kb', (k > 80 ? k : 0) + 'px'); if (k > 80) setTimeout(() => { scrollTo(0, 0); const a = document.activeElement; if (a && a.scrollIntoView) a.scrollIntoView({ block: 'nearest' }); }, 60); });
  const wild = () => { if (innerWidth < 720) return; let c = document.querySelector('.wild'); if (!c) { c = document.createElement('canvas'); c.className = 'wild'; c.setAttribute('aria-hidden', 'true'); document.body.prepend(c); } jungle(c, innerWidth, innerHeight, { floor: .8, moon: [.84, .2], disc: 70, seed: 5, dpr: 1 }); }; let wt; wild(); addEventListener('resize', () => { clearTimeout(wt); wt = setTimeout(wild, 250); });
  try {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
    const sw = worker(), build = (document.querySelector('meta[name="nekuno-build"]') || {}).content || '';
    if (window.isSecureContext && /^https?:$/.test(location.protocol) && !K.hosted) {
      let reg = null, updating = false, pending = '', lastCheck = 0;
      const busyTyping = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable); };
      const applyUpdate = async v => {
        if (updating) return;
        let prev = '', at = 0; try { prev = sessionStorage.getItem('nekuno_upd') || ''; at = +(sessionStorage.getItem('nekuno_upd_at') || 0); } catch { }
        if ((v && prev === v) || Date.now() - at < 30000) return;
        if (busyTyping()) { pending = v || 'sw'; toast('New Nek.uno ready. Tap to update.', 12000, () => { pending = ''; applyNow(v); }); return; }
        await applyNow(v);
      };
      const applyNow = async v => {
        if (updating) return; updating = true;
        try { if (v) sessionStorage.setItem('nekuno_upd', v); sessionStorage.setItem('nekuno_upd_at', String(Date.now())); } catch { }
        toast('Updating Nek.uno...', 2500);
        try { if (reg) reg.update().catch(() => { }); await K.flush(); } catch { }
        setTimeout(() => location.reload(), 350);
      };
      const checkUpdate = async (force = false) => {
        if (updating || !navigator.onLine) return;
        if (!force && Date.now() - lastCheck < 90000) return;
        lastCheck = Date.now();
        if (reg) reg.update().catch(() => { });
        if (!build) return;
        try {
          const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
          if (!r.ok) return;
          const d = await r.json();
          if (d && d.v && d.v !== build) applyUpdate(d.v);
        } catch { }
      };
      if (sw) {
        const had = !!sw.controller;
        sw.addEventListener('controllerchange', () => { if (had) applyUpdate('sw:' + Date.now()); });
        sw.register('sw.js', { updateViaCache: 'none' }).then(r => { reg = r; }).catch(() => { });
      }
      setTimeout(() => checkUpdate(true), 4000);
      setInterval(() => { if (document.visibilityState === 'visible') checkUpdate(); }, 600000);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (pending && !busyTyping()) { const v = pending; pending = ''; applyNow(v); } else checkUpdate(); } });
      addEventListener('online', () => checkUpdate(true));
      addEventListener('focusout', () => { if (pending) setTimeout(() => { if (pending && !busyTyping()) { const v = pending; pending = ''; applyNow(v); } }, 800); });
    }
  } catch { } addEventListener('pagehide', () => K.flush());
  addEventListener('dragover', e => { if (e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files')) e.preventDefault(); });
  addEventListener('drop', e => { const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) { e.preventDefault(); openChosenFile(f); } });
  findApk();
}
// One light, one tab. The newest tab takes over, and the old one goes to sleep instead of fighting over the same letters.
export function alone() {
  if (native || typeof BroadcastChannel === 'undefined' || (window.__opts && window.__opts.many)) return Promise.resolve(true); const c = new BroadcastChannel('nekuno-' + ((window.__opts || {}).dbName || '')), me = Math.random().toString(36).slice(2); let up = false;
  c.onmessage = async e => { const m = e.data || {}; if (m.t === 'here' && m.id !== me && up) { up = false; await K.sleep(); c.postMessage({ t: 'bye' }); const d = document.createElement('div'); d.className = 'moved'; d.innerHTML = '<div><h2>Nek.uno moved to your other tab.</h2><p>One light, one place at a time.</p><button class="btn">Bring it back here</button></div>'; d.querySelector('button').onclick = () => location.reload(); document.body.appendChild(d); } };
  return new Promise(ok => { const go = () => { if (!up) { up = true; ok(true); } }, t = setTimeout(go, 260), f = c.onmessage; c.addEventListener('message', e => { if (e.data && e.data.t === 'bye' && !up) { clearTimeout(t); setTimeout(go, 60); } }); c.postMessage({ t: 'here', id: me }); });
}
// A gentle reminder until the two sentences are somewhere safe, and louder where a browser forgets.
export const mustKeep = () => K.S.memory || K.hosted || inApp || !(K.S.flags.pic || K.S.flags.learned) || (ios && !installed()) || !!ask;
export function Keep({ always }) {
  const S = useS(), done = !!(S.flags.pic || S.flags.learned), loud = S.memory || K.hosted || inApp, wait = !!S.flags.keepLater && Date.now() - S.flags.keepLater < (done ? 14 : 3) * 864e5; if (always ? native : (wait && !loud) || (!loud && K.answered() < 9)) return null; if (loud && done && !S.memory && !always) return null;
  const save = () => K.fire('backup'), later = () => { S.flags.keepLater = Date.now(); K.persist('flags'); K.bump(); }, see = t => <button class="btn sm" onClick={save}>{t}</button>, [t, d, b] = S.memory || inApp ? ['This browser forgets you when you close the page.', 'It opened Nek.uno in a place without storage, like a private window or a preview inside another app. Your two sentences bring you back anywhere.', see('Show me')]
    : K.hosted ? ["You're here through somebody's phone.", 'When you leave this Wi-Fi, this address stops working. Take your two sentences with you: they open your light in any Nek.uno.', see('Take my light with me')]
      : !done ? [`If this ${device} fell into a lake tonight...`, '...you would be back in a minute with two sentences. Save them now, it takes ten seconds.', see('Save my light')]
        : ios && !installed() ? ['Put Nek.uno on your Home Screen.', 'Tap the share button, then "Add to Home Screen". Otherwise Safari may forget you after a week without a visit. The icon starts empty: choose "I already have a light" there and type your sentences.', null]
          : ask ? ['Keep Nek.uno on this device.', 'It opens like an app, also without internet.', <button class="btn sm" onClick={async () => { const a = ask; ask = null; a.prompt(); await a.userChoice.catch(() => { }); K.bump(); }}>Install</button>] : [];
  if (!t) return null; return <div class="panel" style="background:#4b3210"><h3>{t}</h3><p class="dim small" style="margin:5px 0 12px">{d}{apk && ' There is an Android app too: it also finds people nearby without internet, and your sentences work there.'}</p><div class="row gap8 wrap">{b}{apk && <a class="btn ghost sm" href="Nekuno.apk" download>Get the app</a>}{!always && <button class="btn ghost sm" onClick={later}>Later</button>}</div></div>;
}
