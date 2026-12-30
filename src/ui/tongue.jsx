// English, Español, 中文: one tap, on the first page and in Settings. The light, the letters and a gift that came with the link stay.
import { LANG, NAMES, speak } from '../lang.js'; import * as K from '../core.js'; import { came } from './web.jsx'; import { buzz } from './kit.jsx';
const SHORT = { en: 'EN', es: 'ES', zh: '中文' };
export async function turn(c) {
  if (c === LANG) return; buzz(10); const kept = speak(c); await K.flush().catch(() => { });
  const hash = came.code && !K.S.flags.on ? '#' + came.code.slice(7) : ''; try { history.replaceState(history.state, '', location.pathname + (kept ? location.search : '?lang=' + c) + hash); } catch { } location.reload();
}
export const Tongues = ({ small }) => <div class={'tongues' + (small ? ' small' : '')} role="group" aria-label="Language">{Object.keys(NAMES).map(c => <button key={c} class={c === LANG ? 'on' : ''} lang={c} aria-label={NAMES[c]} aria-pressed={c === LANG} onClick={() => turn(c)}>{small ? SHORT[c] : NAMES[c]}</button>)}</div>;
