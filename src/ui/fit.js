// Fits the page into what can really be seen. Phones keep changing that: a keyboard covers half of it, Safari slides the page
// up behind the keyboard without telling anyone, and an iPhone starts web apps from the Home Screen one status bar too short.
const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), root = document.documentElement;
const field = a => !!a && (a.tagName === 'TEXTAREA' || a.isContentEditable || (a.tagName === 'INPUT' && !/^(checkbox|radio|range|button|submit|file|color)$/.test(a.type)));
const standing = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;

// Brings the field into view by scrolling only the list it sits in. scrollIntoView would push the whole page away as well.
export function reveal(a) {
  let e = a.parentElement; while (e && e !== document.body && !(e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement; if (!e || e === document.body) return;
  const r = a.getBoundingClientRect(), b = e.getBoundingClientRect(), low = Math.min(b.bottom, b.top + e.clientHeight) - 18, top = b.top + 60; if (r.bottom > low) e.scrollTop += Math.min(r.bottom - low, r.top - top); else if (r.top < top) e.scrollTop -= top - r.top;
}

export function keyboard() {
  const vv = window.visualViewport; if (!vv) return; const s = root.style; let up = false, tall = 0, wait = 0, frame = 0, guess = 0;
  const off = () => { if (!up) return; up = false; root.classList.remove('typing'); s.removeProperty('--vy'); s.removeProperty('--vh'); scrollTo(0, 0); };
  const put = () => {
    frame = 0; if (vv.scale > 1.02) return off(); const hidden = Math.max(innerHeight, root.clientHeight) - vv.height, a = document.activeElement; if (hidden < 120 || !(field(a) || up)) return guess ? 0 : off(); guess = 0; tall = hidden; const was = up;
    up = true; root.classList.add('typing'); s.setProperty('--vy', Math.max(0, Math.round(vv.pageTop)) + 'px'); s.setProperty('--vh', Math.round(vv.height) + 'px'); if (!was && field(a)) setTimeout(() => field(document.activeElement) && reveal(document.activeElement), 60);
  };
  const soon = () => { if (!frame) frame = requestAnimationFrame(put); }; vv.addEventListener('resize', soon); vv.addEventListener('scroll', soon);
  // The second time a keyboard opens, its height is known. Making room before it arrives leaves Safari no reason to slide the page.
  addEventListener('focusin', e => { clearTimeout(wait); if (!field(e.target)) return; if (ios && tall && !up && vv.scale < 1.02) { guess = 1; up = true; root.classList.add('typing'); s.setProperty('--vy', '0px'); s.setProperty('--vh', Math.round(Math.max(innerHeight, root.clientHeight) - tall) + 'px'); requestAnimationFrame(() => reveal(e.target)); } wait = setTimeout(() => { guess = 0; put(); }, 900); });
  addEventListener('focusout', () => { clearTimeout(wait); wait = setTimeout(() => { guess = 0; if (!field(document.activeElement)) { const hidden = Math.max(innerHeight, root.clientHeight) - vv.height; hidden < 120 ? off() : put(); } }, 350); });
  // While a keyboard is open, a finger on something that doesn't scroll would drag the whole page around.
  addEventListener('touchmove', e => { if (!up || !e.cancelable || e.touches.length > 1) return; let x = e.target; if (field(x) && x.scrollHeight > x.clientHeight + 2) return; for (; x && x !== document.body; x = x.parentElement) if (x.scrollHeight > x.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(x).overflowY)) return; if (!(e.target && e.target.tagName === 'INPUT' && e.target.type === 'range')) e.preventDefault(); }, { passive: false });
}

// Home Screen apps on iPhones: the first view is one status bar too short, and it only grows when the page itself is taller than it (WebKit bug 237961).
export function tallApp() {
  if (!ios || !standing()) return; root.classList.add('app'); let t = 0; const edge = document.createElement('div'); edge.className = 'edge'; document.body.appendChild(edge); // a solid strip tells iOS 26 which colour the status bar has. Without it, the top of the page is blurred
  const look = () => root.classList.toggle('short', innerWidth < innerHeight && innerHeight + 4 < root.offsetHeight), nudge = () => { clearTimeout(t); root.classList.remove('short'); root.classList.add('rise'); requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('nudge'))); root.classList.add('nudge'); t = setTimeout(() => { root.classList.remove('rise'); scrollTo(0, 0); look(); }, 1400); };
  nudge(); addEventListener('pageshow', nudge); addEventListener('orientationchange', () => setTimeout(nudge, 300)); addEventListener('resize', () => { if (!root.classList.contains('typing') && innerHeight + 4 >= root.offsetHeight) root.classList.remove('short'); }); document.addEventListener('visibilitychange', () => { if (!document.hidden && root.classList.contains('short')) nudge(); });
}
