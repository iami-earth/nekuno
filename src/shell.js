// The first page is there before the app is. The app weighs as much as a song, and on a weak connection that is ten seconds of nothing.
// So the page itself brings the first question as plain text, and this small script stands by until the app has arrived: it picks the language, it remembers what was tapped, and it says so if nothing comes.
// Written in plain old JavaScript, so that it still runs where the app doesn't.
import { which, HTML, inOther } from './which.js';
(function () {
  var W = window, D = document, app = D.getElementById('app'), need = which(), root = D.documentElement, page = app.querySelector('.early'), ua = navigator.userAgent, up = false, on = false, tap = null, words = {}, late;
  W.__shell = app.innerHTML; W.__html = [root.lang, root.className];
  try { words = JSON.parse(D.getElementById('w').textContent); } catch (e) { }
  var has = function (k) { try { return localStorage.getItem(k) === '1'; } catch (e) { return false; } }, all = function (q) { return [].slice.call(app.querySelectorAll(q)); }, say = function (q, t) { var e = app.querySelector(q); if (e) e.textContent = t; }, T = words[need] || words.en || {};
  root.lang = HTML[need]; all('[data-w]').forEach(function (e) { var t = (T.w || [])[+e.getAttribute('data-w')]; if (t) e.innerHTML = t; }); all('.tongues button').forEach(function (b) { b.className = b.lang === need ? 'on' : ''; });
  // Somebody who lives here, or is halfway in, isn't shown the first page. Somebody with a link hears that something is waiting.
  var link = location.hash.length > 9, gift = (D.getElementById('gift') || {}).textContent; if (link || gift || has('nekuno-lit') || has('nekuno-half') || /[?&]go=/.test(location.search)) { page.classList.add('plain'); if ((link || gift) && !has('nekuno-lit')) say('.pulse p', T.link); }
  if (/Android/.test(ua) && /^http/.test(location.protocol)) page.classList.add('droid');
  if (inOther(ua)) { var box = app.querySelector('.inapp'); box.hidden = false; box.innerHTML = String(T.in).replace('{1}', /iPhone|iPad|iPod/.test(ua) ? 'Safari' : T.br); }
  app.addEventListener('click', function (e) { var b = !up && e.target.closest && e.target.closest('button'); if (!b || b.hasAttribute('data-again')) return; var q = b.className.indexOf('ans') === 0 ? '.ans' : b.lang ? '.tongues button' : '.foot0 button', l = all(q); tap = l.indexOf(b) < 0 ? null : [q, l.indexOf(b), b.textContent]; if (q === '.ans') { l.forEach(function (x) { x.className = 'ans ' + (x === b ? 'mine' : 'off'); }); say('.say', T.wait); } });
  var stuck = function (t) { if (up || !app.contains(page)) return; page.classList.add('plain', 'stuck'); say('.pulse p', t); var b = app.querySelector('[data-again]'); b.textContent = T.again; b.onclick = function () { location.reload(); }; };
  W.addEventListener('error', function (e) { if (!up && e.message) { clearTimeout(late); stuck(T.old); } }); W.addEventListener('load', function () { late = setTimeout(function () { stuck(T.slow); }, 12000); });
  // The app starts as soon as it has arrived together with its language. last: nothing more is coming.
  W.__run = function (last) { if (on || !W.__app || !(need === 'en' || D.getElementById('l-' + need) || last)) return; on = true; W.__app(); };
  // The app has painted over this page. What was tapped in the meantime is tapped again, for real.
  W.__up = function () { up = true; clearTimeout(late); if (tap) setTimeout(function () { var b = all(tap[0])[tap[1]]; if (b && b.textContent === tap[2]) b.click(); }, 90); };
})();
