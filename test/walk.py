import sys, time, subprocess, json, os
from playwright.sync_api import sync_playwright, Page, Locator
# Pages stay alive under the one you see, so every selector means: the one that is on the screen.
import re as _re
# NEK=zh python3 test/small.py runs the same walk in Chinese: the English texts in the selectors are looked up in lang/zh.txt first.
LANG = os.environ.get('NEK', ''); _words = {}
if LANG:
    _l = [x for x in open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'lang', LANG + '.txt'), encoding='utf-8').read().split('\n') if x and not x.startswith('#')]; _bare = lambda x: _re.sub(r'</?\d+>|^\s*\{\d+\}\s*|\s*\{\d+\}\s*$', '', x); _words = {_bare(a): _bare(b) for a, b in zip(_l[::2], _l[1::2])}
def said(x):
    if not LANG or x in _words: return _words.get(x, x)
    near = sorted((k for k in _words if x.lower() in k.lower() and '{' not in k), key=len); return _words[near[0]] if near else x
def _say(s): return s if not LANG else _re.sub(r'text="([^"]+)"|text=(?!["/])([^>\[]+?)(?=\s*(?:>>|$))|(aria-label|placeholder|has-text)(=|\()"([^"]+)"', lambda m: f'text="{said(m[1])}"' if m[1] else f'text={said(m[2])}' if m[2] else f'{m[3]}{m[4]}"{said(m[5])}"', s)
_sees = lambda s: s if 'visible=' in s or s.startswith('nav') and '>>' not in s else s + ' >> visible=true'
def _see(s): return _sees(_say(s))
def _patch(n):
    f = getattr(Page, n)
    if not getattr(f, 'sees', 0): g = lambda self, sel, *a, **k: f(self, _see(sel), *a, **k); g.sees = 1; setattr(Page, n, g)
for _n in ('click','fill','wait_for_selector','locator','press','check'): _patch(_n)
# Nobody taps twice within 0.4 seconds and means two different things: the app takes that for one tap.
def _pace(cls):
    f = cls.click
    if not getattr(f, 'slow', 0):
        def g(self, *a, **k):
            pg = getattr(self, 'page', self); d = .42 - (time.time() - getattr(pg, '_tap', 0)); (pg.wait_for_timeout(int(d * 1000)) if d > 0 else None); r = f(self, *a, **k); pg._tap = time.time(); return r
        g.slow = 1; cls.click = g
_pace(Page); _pace(Locator)
W,H = 390, 844; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def boot(p, opts="{net:false}", w=W, h=H, **kw):
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--no-first-run','--disable-background-networking','--disable-sync','--disable-component-update','--autoplay-policy=no-user-gesture-required','--disable-features=WebRtcHideLocalIpsWithMdns']+kw.get('args',[]))
    return b
def page(b, errs, opts="{net:false}", w=W, h=H, extra=''):
    if LANG: opts = opts.rstrip()[:-1] + f",lang:'{LANG}'}}"
    c = b.new_context(viewport={'width':w,'height':h}, device_scale_factor=2, has_touch=True, is_mobile=True, permissions=['camera'] if extra=='cam' else [])
    pg = c.new_page(); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type=='error' else None); pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)[:400]))
    pg.add_init_script(f"window.__opts={opts}"); pg.goto(f'http://localhost:{os.environ.get("NEKPORT","8124")}/index.html'); pg.wait_for_selector('.ans, .btn'); return pg
def hold(pg, sel, ms):
    bb = pg.locator(sel).first.bounding_box(); pg.mouse.move(bb['x']+bb['width']*.6, bb['y']+bb['height']/2); pg.mouse.down(); pg.wait_for_timeout(ms); 
def nx(pg, wait=250): (pg.locator('.lamps button').nth(1).click() if pg.locator('.weigh.lit').count() else None); pg.click('.foot3 .nx'); pg.wait_for_timeout(wait)
def six(q, wait, k=0):
    """The first six questions, on a page or inside a frame."""
    for i in range(6):
        q.locator('.ten:not(.did) >> visible=true').wait_for(); wait(80); q.locator('.ans >> visible=true').nth((i + k) % 4).click(); q.locator('.ten.did').wait_for(); wait(420); q.locator('.foot3 .nx >> visible=true').click()
def profile(q, wait, born='1995', name=None, seek='A real friend'):
    """The last page of the way in, filled in. The button that ends it is always the wide one at the bottom."""
    q.locator('.join >> visible=true').wait_for(timeout=9000); wait(250); f = q.locator('.join input[type=text] >> visible=true')
    if name: f.first.fill(name)
    q.locator('.join input.year >> visible=true').fill(born)
    if seek: q.locator(f'.join .chip:has-text("{seek}") >> visible=true').first.click()
def light(q, wait, born='1995', name=None, k=0):
    """From the first page to the last button."""
    six(q, wait, k); q.locator('.acts.on >> text=Create my profile >> visible=true').click(timeout=25000); profile(q, wait, born, name)
FIN = '.endbar .btn.wide >> visible=true'
def onboard(pg, shots=None, name='Maya', born='1995', k=0, man=False, love=True, nav=True):
    s = (lambda n: pg.screenshot(path=f'/tmp/s/{n}.png')) if shots else (lambda n: None)
    pg.wait_for_timeout(500); s('01-start')
    for i in range(6):
        pg.wait_for_selector('.ten:not(.did)'); pg.wait_for_timeout(60); pg.locator('.ans').nth((i + k) % 4).click(); pg.wait_for_selector('.ten.did')
        if i in (0, 3): pg.wait_for_timeout(1500); s(f'0{2 + i}-ten')
        pg.locator('.foot3 .nx').click()
    pg.wait_for_selector('.acts.on', timeout=20000)
    if shots: pg.wait_for_selector('.acts.hit', timeout=20000); s('07-left')
    pg.click('text=Create my profile'); pg.wait_for_selector('.join'); pg.wait_for_timeout(300); s('08-profile'); profile(pg, pg.wait_for_timeout, born, name, None if love else 'A real friend')
    if love: pg.click('text=Someone to love'); pg.click('text="Man"' if man else 'text="Woman"'); pg.click('text="Women"' if man else 'text="Men"')
    s('10-profile'); pg.click(FIN)
    if nav: pg.wait_for_selector('nav')
    pg.wait_for_timeout(500)
