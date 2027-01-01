// The web version is one single file. It keeps an untouched copy of itself, so it can hand out copies with something sealed inside.
let page = ''; const SLOT = /(<script type="text\/plain" id="gift">)[^<]*(<\/script>)/;
// The copy is made once everything has arrived, and from what arrived: whatever the app has drawn or added since is left out.
export function rememberPage() {
  if (typeof document === 'undefined' || !document.getElementById('gift')) return; if (document.readyState === 'loading') return document.addEventListener('DOMContentLoaded', rememberPage, { once: true });
  const d = document.documentElement.cloneNode(true), b = d.querySelector('body'), W = window; for (const e of [...b.children]) if (!/^(SCRIPT|STYLE|NOSCRIPT)$/.test(e.tagName) && e.id !== 'app') e.remove(); for (const e of d.querySelectorAll('[data-late]')) e.remove();
  for (const a of [...b.attributes]) b.removeAttribute(a.name); d.removeAttribute('style'); if (W.__html) { d.lang = W.__html[0]; W.__html[1] ? d.className = W.__html[1] : d.removeAttribute('class'); } b.querySelector('#app').innerHTML = W.__shell || ''; const h = '<!doctype html>' + d.outerHTML; if (SLOT.test(h)) page = h;
}
export const pageWith = b64 => page ? page.replace(SLOT, '$1' + String(b64).replace(/[^A-Za-z0-9+/=]/g, '') + '$2') : null;
export const giftInPage = () => { const e = typeof document !== 'undefined' && document.getElementById('gift'); return e ? e.textContent.trim() : ''; };
