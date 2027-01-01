// On an iPhone only what sits on the Home Screen may ring, and only there nothing is forgotten after a week.
import { useState, useEffect, closeSheet, Icon, go, toast } from './kit.jsx'; import * as K from '../core.js'; import * as H from '../handover.js'; import { tidyAddress, ios, installed } from './web.jsx'; import { hearBack } from './say.jsx';
export function HomeScreen({ name, keep }) {
  const [ok, setOk] = useState(null); useEffect(() => {
    const was = location.pathname + location.search, link = document.querySelector('link[rel=manifest]'), spot = link && link.nextSibling, c = H.newKey(), l = K.ownBoards(); let up = false; K.noteNow();
    if (l.length && window.isSecureContext && /^https?:$/.test(location.protocol)) { for (const r of l) r.leaf(H.hangUp(c, K.myEnt())); up = true; try { history.replaceState(history.state, '', was + '#home-' + c); if (link) link.remove(); /* without it, Safari remembers the address as it stands */ } catch { up = false; } } setOk(up);
    return () => { if (link) document.head.insertBefore(link, spot); try { history.replaceState(history.state, '', was); } catch { } };
  }, []);
  return <div class="col" style="gap:14px"><h2>{keep ? 'Put Nek.uno on your Home Screen.' : name ? `Then you hear it when ${name} answers.` : 'Then you hear it when somebody answers.'}</h2><p class="dim">{K.S.bell ? 'On an iPhone only what sits on the Home Screen may ring. It takes three taps:' : 'It takes three taps:'}</p><ol class="steps3"><li><Icon n="share" s={21} /><span>Tap the share button of the browser.</span></li><li><Icon n="plus" s={21} /><span>Choose "Add to Home Screen".</span></li><li><Icon n="talk" s={21} /><span>{K.S.bell ? 'Open Nek.uno from there, and say yes when it asks.' : 'Open Nek.uno from there.'}</span></li></ol><p class="dim small">{ok ? 'Leave this open while you do it: the icon then brings your light along. If it ever starts empty, your two sentences bring it back.' : 'The icon starts empty. Choose "I already have a light" there and type your two sentences.'}</p><button class="btn ghost wide" onClick={closeSheet}>Later</button></div>;
}
// Once it sits there, it asks once whether it may ring.
export function askHome() { if (!ios || !installed() || K.S.set.notify || K.S.flags.homeAsk || !K.S.flags.on || !K.S.bell) return; K.S.flags.homeAsk = Date.now(); K.persist('flags'); setTimeout(() => hearBack(''), 1200); }
// The first time the icon is opened.
export async function comeHome() {
  const c = H.keyIn(location.hash); if (!c) return false; tidyAddress(); if (K.S.flags.on || !(matchMedia('(display-mode: standalone)').matches || navigator.standalone === true)) return false; const ent = await H.fetchHome(c, K.ownAddresses()); if (ent) { K.S.flags.came = Date.now(); go('seek', { ent }); return true; } setTimeout(() => toast('Your light is still in Safari. Type your two sentences here, or start from there once more.', 9000, () => go('return')), 600); return false;
}
