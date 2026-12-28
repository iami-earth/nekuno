// The web version is one single file. It keeps an untouched copy of itself, so it can hand out copies with something sealed inside.
let page = ''; const SLOT = /(<script type="text\/plain" id="gift">)[^<]*(<\/script>)/;
export function rememberPage() { if (typeof document === 'undefined' || !document.getElementById('gift')) return; const h = '<!doctype html>' + document.documentElement.outerHTML; if (SLOT.test(h)) page = h; }
export const pageWith = b64 => page ? page.replace(SLOT, '$1' + String(b64).replace(/[^A-Za-z0-9+/=]/g, '') + '$2') : null;
export const giftInPage = () => { const e = typeof document !== 'undefined' && document.getElementById('gift'); return e ? e.textContent.trim() : ''; };
