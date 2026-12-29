# A finger instead of a mouse: real touch events with the small wobble every thumb has, sent through the browser's own input pipeline.
import random, math, time
class Finger:
    def __init__(s, pg, seed=1): s.pg = pg; s.c = pg.context.new_cdp_session(pg); s.r = random.Random(seed)
    def _send(s, t, pts): s.c.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [{'x': x, 'y': y, 'radiusX': 11, 'radiusY': 13, 'force': .5, 'id': 1} for x, y in pts]})
    def at(s, loc, fx=.5, fy=.5):
        if isinstance(loc, tuple): return loc
        l = s.pg.locator(loc).first if isinstance(loc, str) else loc; l.evaluate("e => { const b = e.getBoundingClientRect(); const m = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); if (b.top < 0 || b.bottom > innerHeight || b.left < 0 || b.right > innerWidth || !m || !(e.contains(m) || m.contains(e))) e.scrollIntoView({ block: 'center', inline: 'center' }); }"); s.pg.wait_for_timeout(60); b = l.bounding_box(); assert b, f'not on screen: {loc}'
        return b['x'] + b['width'] * fx, b['y'] + b['height'] * fy
    def tap(s, loc, ms=None, wobble=3, fx=None, fy=None):
        x, y = s.at(loc, fx if fx is not None else s.r.uniform(.35, .65), fy if fy is not None else s.r.uniform(.35, .65)); s._send('touchStart', [(x, y)]); s.pg.wait_for_timeout((ms or s.r.randint(50, 130)) // 2)
        if wobble: s._send('touchMove', [(x + s.r.uniform(-wobble, wobble), y + s.r.uniform(-wobble, wobble))])
        s.pg.wait_for_timeout((ms or 80) // 2); s._send('touchEnd', [])
    def hold(s, loc, ms, wobble=4, fx=.5, fy=.5, keep=False):
        x, y = s.at(loc, fx, fy); s._send('touchStart', [(x, y)]); t = time.time()
        while (time.time() - t) * 1000 < ms: s.pg.wait_for_timeout(60); s._send('touchMove', [(x + s.r.uniform(-wobble, wobble), y + s.r.uniform(-wobble, wobble))])
        if not keep: s._send('touchEnd', [])
    def up(s): s._send('touchEnd', [])
    def drag(s, a, b, ms=260, steps=12, keep=False):
        s._send('touchStart', [a])
        for i in range(1, steps + 1): s.pg.wait_for_timeout(ms // steps); k = i / steps; s._send('touchMove', [(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)])
        if not keep: s._send('touchEnd', [])
    def swipe_up(s, d=420, ms=200): v = s.pg.viewport_size; s.drag((v['width'] / 2, v['height'] * .72), (v['width'] / 2, v['height'] * .72 - d), ms)
UA = 'Mozilla/5.0 (Linux; Android 14; 23013RK75C Build/UKQ1.230804.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.6478.71 Mobile Safari/537.36'
def phone(b, errs, opts="{net:false}", w=393, h=851, url='http://localhost:8124/index.html', native=True):
    c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True, is_mobile=True, user_agent=UA); pg = c.new_page(); pg.set_default_timeout(8000)
    pg.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' and '404' not in m.text else None); pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)[:400]))
    fake = "window.__calls=[];window.NekunoNative=new Proxy({},{get:(o,k)=>{if(typeof k!=='string'||k==='then')return undefined;return (...a)=>{window.__calls.push([k,...a.map(x=>typeof x==='string'&&x.length>200?x.slice(0,200)+'...':x)]);return k==='getGift'||k==='kept'?'':k==='version'?'3.0':k==='serving'?false:k==='serveApk'?'null':undefined}}});" if native else ''
    pg.add_init_script(f"window.__opts={opts};{fake}"); pg.goto(url); pg.wait_for_selector('.ans, .btn'); return pg, Finger(pg)
