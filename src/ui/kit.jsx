import * as L10 from '../lang.js'; import { useState, useEffect, useLayoutEffect, useRef, useMemo, useReducer, useContext } from 'preact/hooks';
import { options, createContext } from 'preact'; import qrcode from 'qrcode-generator';
import { S, subscribe, draft, wearOf, howBig } from '../core.js'; import { cut, len } from '../album.js'; import { bug, potoo, jungle, glowStamp, rhythm } from '../art.js'; import { buzz, call, native } from '../native.js'; import * as snd from '../sound.js';
export { useState, useEffect, useLayoutEffect, useRef, useMemo, useReducer, buzz, call, native, snd };
// What to call the thing Nek.uno is running on.
export const device = native || typeof innerWidth === 'undefined' || innerWidth < 720 ? 'phone' : 'computer';
// Numbers in style objects mean pixels.
const PLAIN = /^(--|opacity|flex|zIndex|lineHeight|fontWeight|order)/, vn = options.vnode; options.vnode = v => { const s = v.props && v.props.style; if (s && typeof s === 'object') for (const k in s) if (typeof s[k] === 'number' && s[k] && !PLAIN.test(k)) s[k] += 'px'; if (vn) vn(v); };

/* ---------- pages stay alive ---------- */
// Every open page lives in a layer of its own. Only the top one is on the screen. The others keep their place, their words and
// their half-finished games, and hold still until you come back.
const Ctx = createContext(null), layers = new Map(), BASE = { on: true, eyes: new Set(), guard: null };
export const useLayer = () => useContext(Ctx) || BASE;
export function Layer({ on, k, draw }) {
  const el = useRef(), r = useRef(null); if (!r.current) r.current = { on, eyes: new Set(), guard: null, at: [] }; const l = r.current, kids = useMemo(draw, []);
  if (l.on !== on) { l.on = on; l.turn = 1; if (!on && el.current) l.at = [...el.current.querySelectorAll('.page,.walk,.keep')].map(e => [e, e.scrollTop]); }
  useLayoutEffect(() => { if (!l.turn) return; l.turn = 0; if (on) for (const [e, y] of l.at) if (e.scrollTop !== y) e.scrollTop = y; for (const f of [...l.eyes]) f(); }, [on]);
  useEffect(() => { layers.set(k, l); return () => layers.delete(k); }, []); return <Ctx.Provider value={l}><div class="layer" ref={el} style={on ? '' : 'display:none'}>{kids}</div></Ctx.Provider>;
}
// True while this page is the one on the screen.
export function useShown() { const L = useLayer(), [, f] = useReducer(x => x + 1, 0); useEffect(() => { L.eyes.add(f); return () => L.eyes.delete(f); }, []); return L.on; }
// What the back gesture does first on this page. Return true if that was enough.
export function useGuard(f) { const L = useLayer(); useEffect(() => { L.guard = f; return () => { if (L.guard === f) L.guard = null; }; }); }
// Something may change between drawing and listening, so the first thing a listener does is check whether it missed anything. Pages out of sight wait.
export function useS() { const [, f] = useReducer(x => x + 1, 0), L = useLayer(), seen = useRef(0); seen.current = S.rev; useEffect(() => { const g = () => { if (L.on && seen.current !== S.rev) f(); }, off = subscribe(g); L.eyes.add(g); g(); return () => { off(); L.eyes.delete(g); }; }, []); return S; }
// Words you were still writing are there when you come back, even if the app was closed in between.
export function useDraft(k, first = '') { const [t, set] = useState(() => first || S.drafts[k] || ''); return [t, v => { set(v); draft(k, v); }]; }
// Leaving a page with changes on it asks once what should happen to them. Returns what the Save button does.
export function useKeep(changed, save, drop) {
  const sure = useRef(false), done = () => { sure.current = true; if (save() === false) sure.current = false; };
  useGuard(() => { if (sure.current || !changed()) return false; sheet(() => <div class="col"><h2>Keep what you changed?</h2><div class="row" style="margin-top:6px"><button class="btn ghost grow" onClick={() => { sure.current = true; drop && drop(); closeSheet(); back(); }}>Throw it away</button><button class="btn grow" onClick={() => { closeSheet(); done(); }}>Keep it</button></div></div>); return true; }); return done;
}
/* ---------- moving around ---------- */
export const N = { tab: 'night', seen: ['night'], stack: [], sheet: null, toast: null }; const nl = new Set(); let key = 0, moves = 0, hArmed = false, hDrop = false;
const hCan = () => !native && typeof history !== 'undefined' && typeof location !== 'undefined' && /^https?:$/.test(location.protocol);
const hNeed = () => !!(N.sheet || N.stack.length || N.tab !== 'night');
const hSync = () => {
  if (!hCan()) return;
  const need = hNeed();
  try {
    if (need && !hArmed && !hDrop) {
      if (!history.state || !history.state.nekuno) history.replaceState({ nekuno: 'root' }, '', location.href);
      history.pushState({ nekuno: 'in' }, '', location.href);
      hArmed = true;
    } else if (!need && hArmed && !hDrop) {
      hDrop = true; hArmed = false; history.back();
    }
  } catch { }
};
const nb = () => { moves++; hSync(); nl.forEach(f => f()); };
if (typeof window !== 'undefined') window.addEventListener('popstate', () => {
  if (!hCan()) return;
  if (hDrop) { hDrop = false; hSync(); return; }
  if (!hArmed) return;
  hArmed = false;
  back();
  hSync();
});
export function useNav() { const [, f] = useReducer(x => x + 1, 0), m = moves; useEffect(() => { nl.add(f); if (moves !== m) f(); return () => nl.delete(f); }, []); return N; }
const calm = () => { if (N.toast && Date.now() - N.toast.at > 900) N.toast = null; }; export const hush = () => { N.toast = null; nb(); };
// A finger that is still lifting from the last page must not press something on the new one, and a double tap counts once.
let turned = 0, mute = 0, tapping = false, last = { t: 0, x: 0, y: 0 }; export const turn = () => { turned = Date.now(); }, quiet = ms => { mute = Date.now() + ms; };
if (typeof document !== 'undefined') document.addEventListener('click', e => { const t = Date.now(), twice = t - turned < 380 && t - last.t < 380 && turned >= last.t && turned - last.t < 240 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 44 && e.detail > 0; if (t < mute || twice) { e.stopPropagation(); e.preventDefault(); } else { last = { t, x: e.clientX, y: e.clientY }; tapping = true; setTimeout(() => { tapping = false; }); } }, true);
// Going to a person from their letters and back again is one step back, not a pile of the same two pages.
const ONE = { person: 'id', chat: 'id', door: 'k' }, same = (x, p, a) => x && x.p === p && ONE[p] && x.a[ONE[p]] === a[ONE[p]];
export const go = (p, a = {}) => { turn(); calm(); N.sheet = null; const s = N.stack, n = s.length; if (same(s[n - 2], p, a)) s.pop(); else if (!same(s[n - 1], p, a)) s.push({ p, a, k: ++key }); nb(); }, swap = (p, a = {}) => { N.stack.pop(); go(p, a); }, tab = t => { turn(); N.stack = []; N.sheet = null; N.tab = t; if (!N.seen.includes(t)) N.seen.push(t); nb(); };
export const back = () => { if (N.sheet) { N.sheet = null; nb(); return true; } const top = N.stack[N.stack.length - 1], l = layers.get(top ? top.k : 't' + N.tab); if (l && l.guard && l.guard()) return true; if (top) { turned = tapping ? Date.now() : 0; N.stack.pop(); nb(); return true; } if (N.tab !== 'night') { const t = tapping; tab('night'); if (!t) turned = 0; return true; } return false; };
export const sheet = f => { N.sheet = f; nb(); }, closeSheet = () => sheet(null); let tt; export const toast = (t, ms = 2600, on = null) => { N.toast = { t, on, k: ++key, at: Date.now() }; nb(); clearTimeout(tt); tt = setTimeout(() => { N.toast = null; nb(); }, ms); };
export const ask = (title, body, yes, f, no = 'Not now') => sheet(() => <div class="col"><h2>{title}</h2>{body && <p class="dim">{body}</p>}<div class="row" style="margin-top:6px"><button class="btn ghost grow" onClick={closeSheet}>{no}</button><button class="btn grow" onClick={() => { closeSheet(); f(); }}>{yes}</button></div></div>);

/* ---------- pieces ---------- */
const P = { pen: 'M4 20l1.2-5L15.6 4.6a2 2 0 012.8 0l1 1a2 2 0 010 2.8L9 18.8 4 20zM13.5 6.7l3.8 3.8', film: 'M4 6h16v12H4zM8 6v12M16 6v12M4 10h4M4 14h4M16 10h4M16 14h4', pic: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01', pause: 'M8 5v14M16 5v14', back: 'M15 5l-7 7 7 7', x: 'M6 6l12 12M18 6L6 18', share: 'M12 15V4m0 0L8 8m4-4l4 4M5 12v7h14v-7', dots: 'M5 12h.01M12 12h.01M19 12h.01', filter: 'M4 7h16M7 12h10M10 17h4', scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M7 12h10', send: 'M5 12l14-7-5 14-3-6z', plus: 'M12 5v14M5 12h14', map: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 9a3 3 0 100 6 3 3 0 000-6z', list: 'M5 7h14M5 12h14M5 17h14', mute: 'M5 10v4h3l5 4V6l-5 4zM16 9l5 6M21 9l-5 6', snd: 'M5 10v4h3l5 4V6l-5 4zM16.5 9a4 4 0 010 6', chev: 'M9 6l6 6-6 6', check: 'M5 12l5 5 9-10', reply: 'M10 6l-6 6 6 6M4 12h9c4 0 7 2 7 6', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', talk: 'M4 6h16v10H11l-4 4v-4H4z', mic: 'M12 4a2.6 2.6 0 00-2.600 2.600v5a2.600 2.600 0 005.200 0v-5A2.600 2.600 0 0012 4zM6 11.500a6 6 0 0012 0M12 17.500V21', playb: 'M8 5.500v13l10.500-6.500z', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3', find: 'M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13zM15.500 15.500L20 20', qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v2M14 20h2M20 20h.01' };
export const Icon = ({ n, s = 26, w = 2.6 }) => <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" stroke-width={n === 'dots' ? 4 : w} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={P[n]} /></svg>;
// A text box that grows with what you write.
export function Grow({ value, max = 5, ...p }) { const r = useRef(); useLayoutEffect(() => { const e = r.current; if (!e || !e.offsetWidth) return; e.style.height = 'auto'; const c = getComputedStyle(e), top = (parseFloat(c.lineHeight) || 24) * max + parseFloat(c.paddingTop) + parseFloat(c.paddingBottom) + 4, h = e.scrollHeight + 4; e.style.height = Math.min(h, top) + 'px'; e.style.overflowY = h > top ? 'auto' : 'hidden'; }, [value]); return <textarea ref={r} rows={1} value={value} {...p} />; }
// A text box that says how much still fits. It counts letters the way people do, in every script.
export function Text({ t, d, v, max, set, rows = 2, ph, one, area, calm }) { const n = len(v), left = max - n, F = one ? 'input' : Grow; return <label class="col gap6 field"><div class="row gap8" style="align-items:flex-end">{t && <h3 class="grow">{t}</h3>}{!t && <span class="grow" />}{(!calm || left < 5) && <span class={'cnt' + (left <= 0 ? ' full' : left < max * .15 ? ' low' : '')}>{n} / {max}</span>}</div>{d && <p class="dim small">{d}</p>}<F {...(one ? { type: 'text' } : { max: 14, style: { minHeight: 24 + rows * 25 } })} value={v} placeholder={ph} aria-label={t || area} onInput={e => { const x = cut(e.currentTarget.value, max); if (x !== e.currentTarget.value) { e.currentTarget.value = x; buzz(12); } set(x); }} /></label>; }
export const Top = ({ t, right, onBack }) => <div class="top"><button class="ic" aria-label="Back" onClick={onBack || back}><Icon n="back" /></button><h3 class="grow">{t}</h3>{right}</div>;
// Whoever is here has hatched, and looks the same on every page: how far somebody has grown is read in one place.
export const Bug = ({ v, id, n: m, size = 120, live, cls = '', wear = wearOf(id) }) => { const n = howBig(id, m), html = useMemo(() => bug(v, { id, n, size, live, wear }), [Array.from(v).map(x => x.toFixed(1)).join(), id, wear ? wear.join() : '', n > 139 ? 5 : n > 79 ? 4 : n > 44 ? 3 : 2, size, live]); return <div class={cls} dangerouslySetInnerHTML={{ __html: html }} />; };
export function Potoo({ mood = 'idle', size = 120, onClick, cls = '' }) {
  const r = useRef(), [blink, setB] = useState(false), L = useLayer();
  useEffect(() => { let t; const f = () => { t = setTimeout(() => { if (L.on) { setB(true); setTimeout(() => setB(false), 130); } f(); }, 2600 + Math.random() * 4200); }; f(); return () => clearTimeout(t); }, []);
  useEffect(() => { const f = e => { const el = r.current; if (!el || !L.on) return; const b = el.getBoundingClientRect(), dx = e.clientX - b.left - b.width / 2, dy = e.clientY - b.top - b.height * .3, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 120) * 9; el.style.setProperty('--lx', dx / d * k + 'px'); el.style.setProperty('--ly', dy / d * k + 'px'); }; addEventListener('pointermove', f, { passive: true }); addEventListener('pointerdown', f, { passive: true }); return () => { removeEventListener('pointermove', f); removeEventListener('pointerdown', f); }; }, []);
  const html = useMemo(() => potoo(blink && mood !== 'shock' ? 'sleepy' : mood, { size }), [mood, size, blink]); return <div ref={r} class={cls} onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />;
}
let cache = {}; // the jungle is painted once per size, then reused
export function Backdrop() { // the bird on its branch, in front of the moon. Painted once, then used as a plain picture: Safari's engine drops a canvas that moves
  const r = useRef(), shown = useShown(); useEffect(() => { const e = r.current, w = e.clientWidth, h = e.clientHeight; if (!w || !h) return; const k = 'b' + w + 'x' + h; if (!cache[k]) { const b = document.createElement('canvas'); jungle(b, w, h, { dpr: Math.min(2, devicePixelRatio || 1), floor: (h - 78) / h, moon: [.27, (h - 158) / h], disc: 74, seed: 23, clear: 92, branch: [.3, (h - 62) / h, .62] }); cache = { ...cache, [k]: b.toDataURL('image/jpeg', .9) }; } e.style.backgroundImage = `url(${cache[k]})`; }, [shown]); return <div ref={r} class="backdrop" aria-hidden="true" />;
}
export function Scene({ fill, height, floor = .72, moon = [.6, .24], flies = 16, children, seed, branch, clear = 50 }) {
  const bg = useRef(), fg = useRef(), was = useRef(''), shown = useShown();
  useEffect(() => { const w = bg.current.clientWidth, h = bg.current.clientHeight; if (!w || !h || was.current === w + 'x' + h) return; was.current = w + 'x' + h; const dpr = Math.min(2, devicePixelRatio || 1), fl = fill ? Math.min(floor, (h - 84) / h) : floor, k = [w, h, fl, seed, branch].join(); let c = cache[k]; if (!c) { c = document.createElement('canvas'); jungle(c, w, h, { dpr, floor: fl, moon, seed, branch, clear }); cache = { ...Object.fromEntries(Object.entries(cache).slice(-3)), [k]: c }; } const x = bg.current; x.width = c.width; x.height = c.height; x.getContext('2d').drawImage(c, 0, 0); }, [height, shown]);
  useEffect(() => {
    if (!shown) return; const c = fg.current, w = c.clientWidth, h = c.clientHeight; c.width = w; c.height = h; const x = c.getContext('2d'), st = glowStamp(); let raf, last = 0; const F = Array.from({ length: flies }, (_, i) => ({ x: Math.random() * w, y: h * (.25 + Math.random() * .6), a: Math.random() * 6.28, s: 5 + Math.random() * 13, p: Math.random() * 6, v: .5 + Math.random() * .9 }));
    const draw = t => { raf = requestAnimationFrame(draw); if (t - last < 33 || document.hidden) return; const dt = Math.min(.05, (t - last) / 1000); last = t; x.clearRect(0, 0, w, h); for (const f of F) { f.a += (Math.random() - .5) * .5; f.x += Math.cos(f.a) * 14 * dt * f.v; f.y += Math.sin(f.a) * 9 * dt * f.v; if (f.x < -20) f.x = w + 20; if (f.x > w + 20) f.x = -20; if (f.y < h * .15) f.a = 1.5; if (f.y > h * .88) f.a = -1.5; const g = Math.pow(Math.max(0, Math.sin(t / 1000 * f.v + f.p)), 3); if (g > .02) { x.globalAlpha = g; const z = f.s * (1.4 + g * 1.4); x.drawImage(st, f.x - z, f.y - z, z * 2, z * 2); } } };
    if (S.set.motion) raf = requestAnimationFrame(draw); else { x.globalAlpha = .7; for (const f of F) x.drawImage(st, f.x, f.y, f.s * 2, f.s * 2); } return () => cancelAnimationFrame(raf);
  }, [height, S.set.motion, shown]);
  return <div class="scene" style={fill ? { flex: '1 1 0', minHeight: 130 } : { height }}><canvas ref={bg} /><canvas ref={fg} />{children}</div>;
}
// A small fire that never repeats itself exactly.
export const Fire = () => <div class="fire" aria-hidden="true"><svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMax meet"><defs><radialGradient id="fg" cx=".5" cy=".82" r=".62"><stop offset="0" stop-color="#FFB52E" stop-opacity=".62" /><stop offset=".5" stop-color="#FF7A3A" stop-opacity=".2" /><stop offset="1" stop-color="#FF7A3A" stop-opacity="0" /></radialGradient></defs><rect width="400" height="260" fill="url(#fg)" /><g transform="translate(200 214)"><path class="fl a" d="M0 0C-62 -6 -66 -62 -34 -92C-36 -66 -18 -62 -16 -78C-14 -112 10 -122 8 -154C40 -122 70 -84 58 -36C52 -12 30 0 0 0Z" fill="#FF5F3A" /><path class="fl b" d="M4 0C-44 -4 -46 -46 -22 -70C-22 -50 -8 -50 -4 -64C0 -86 14 -96 14 -116C38 -88 52 -58 42 -26C36 -8 24 0 4 0Z" fill="#FF9A2E" /><path class="fl c" d="M4 0C-26 -2 -28 -30 -12 -46C-10 -34 0 -36 4 -48C8 -60 14 -66 16 -78C32 -54 34 -34 28 -16C24 -4 16 0 4 0Z" fill="#FFD24A" /></g><path d="M112 226l170 -26 6 18 -170 28zM286 230l-168 -32 -5 18 168 32z" fill="#5A3B2E" /><path d="M112 226l6 20 9 -1 -6 -21zM286 230l-5 18 -9 -2 5 -18z" fill="#8A5C43" /></svg></div>;
// Every little square is a whole number of screen pixels wide. When some come out 7 wide and others 8, cameras misread the code three times out of four.
export function Qr({ text, size: room = 300 }) { const svg = useMemo(() => { const q = qrcode(0, text.length > 250 ? 'L' : 'M'); q.addData(text, 'Byte'); q.make(); const n = q.getModuleCount(), dpr = Math.max(1, devicePixelRatio || 1), size = Math.max(1, Math.floor(room * dpr / (n + 6) + .01)) * (n + 6) / dpr; let d = ''; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) { let e = c; while (e + 1 < n && q.isDark(r, e + 1)) e++; d += `M${c} ${r}h${e - c + 1}v1h${c - e - 1}z`; c = e; } return `<svg viewBox="-3 -3 ${n + 6} ${n + 6}" width="${size}" height="${size}" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect x="-3" y="-3" width="${n + 6}" height="${n + 6}" fill="#fff"/><path d="${d}" fill="#07211F"/></svg>`; }, [text, room]); return <div style="border-radius:22px 6px;overflow:hidden;line-height:0;display:inline-block" dangerouslySetInnerHTML={{ __html: svg }} />; }
export const Toggle = ({ on, set, t, d }) => <button class="item" role="switch" aria-checked={!!on} onClick={() => { buzz(8); set(!on); }}><div class="grow"><b>{t}</b>{d && <div class="dim small">{d}</div>}</div><div class={'toggle' + (on ? ' on' : '')} /></button>;
export const Chips = ({ list, val, set, multi }) => <div class="chips">{list.map(([k, t]) => { const on = multi ? val.includes(k) : val === k; return <button key={k} class={'chip' + (on ? ' on' : '')} aria-pressed={on} onClick={() => { buzz(6); set(multi ? on ? val.filter(x => x !== k) : [...val, k] : k); }}>{t}</button>; })}</div>;
export const blinkTime = v => { const r = rhythm(v); return (r.reduce((a, b) => a + b, 0) + r.length * 190 + 1500) / 1000; };
export const pc = x => Math.round(x) >= 100 ? '99+' : String(Math.max(1, Math.round(x)));
export const ago = m => { const d = Date.now() - m, h = d / 3600000; return d < 90000 ? 'just now' : h < 1 ? Math.round(h * 60) + ' min ago' : h < 24 ? Math.round(h) + ' h ago' : h < 48 ? 'yesterday' : h < 24 * 30 ? Math.round(h / 24) + ' days ago' : L10.date(m); };
export const nf = L10.num;
