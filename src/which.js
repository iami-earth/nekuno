// Which language the page speaks: what you chose once, then the page you opened (/es/, /zh/), then your browser. Both the first page and the app ask here.
export const NAMES = { en: 'English', es: 'Español', zh: '中文' }, HTML = { en: 'en', es: 'es', zh: 'zh-Hans' }, KEY = 'nekuno-lang';
export const known = x => { const c = String(x || '').slice(0, 2).toLowerCase(); return NAMES[c] ? c : ''; }, web = typeof document !== 'undefined';
const stored = () => { try { return known(localStorage.getItem(KEY)); } catch (e) { return ''; } };
export const which = () => { if (!web) return 'en'; const mine = (navigator.languages || [navigator.language]).map(known).filter(Boolean)[0] || '', page = known(document.documentElement.getAttribute('data-lang')), asked = (/[?&]lang=(\w+)/.exec(location.search) || [])[1]; // a link from a friend comes from the friend's page, so there the reader's browser knows better
  return known((window.__opts || {}).lang) || known(asked) || stored() || (location.hash.length > 10 && mine) || page || mine || 'en'; };
// A page opened inside another program (Instagram, WeChat, WhatsApp ...) lives in a window that may forget it.
export const inOther = ua => /FBAN|FBAV|FB_IAB|Instagram|\bLine\/|MicroMessenger|WhatsApp|Snapchat|musical_ly|Bytedance|TikTok|LinkedInApp|Pinterest/i.test(ua) || (/Android/.test(ua) && /; wv\)/.test(ua)) || (/iPhone|iPad|iPod/.test(ua) && !/Safari\//.test(ua) && !(matchMedia('(display-mode: standalone)').matches || navigator.standalone === true));
