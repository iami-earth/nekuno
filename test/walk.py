import sys, time, subprocess, json, os
from playwright.sync_api import sync_playwright, Page, Locator
# Pages stay alive under the one you see, so every selector means: the one that is on the screen.
_see = lambda s: s if 'visible=' in s or s.startswith('nav') and '>>' not in s else s + ' >> visible=true'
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
W,H = 390, 844
def boot(p, opts="{net:false}", w=W, h=H, **kw):
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--no-first-run','--disable-background-networking','--disable-sync','--disable-component-update','--autoplay-policy=no-user-gesture-required','--disable-features=WebRtcHideLocalIpsWithMdns']+kw.get('args',[]))
    return b
def page(b, errs, opts="{net:false}", w=W, h=H, extra=''):
    c = b.new_context(viewport={'width':w,'height':h}, device_scale_factor=2, has_touch=True, is_mobile=True, permissions=['camera'] if extra=='cam' else [])
    pg = c.new_page(); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type=='error' else None); pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)[:400]))
    pg.add_init_script(f"window.__opts={opts}"); pg.goto('http://localhost:8124/index.html'); pg.wait_for_selector('.btn'); return pg
def hold(pg, sel, ms):
    bb = pg.locator(sel).first.bounding_box(); pg.mouse.move(bb['x']+bb['width']*.6, bb['y']+bb['height']/2); pg.mouse.down(); pg.wait_for_timeout(ms); 
def nx(pg, wait=250): pg.click('.foot3 .nx'); pg.wait_for_timeout(wait)
def onboard(pg, shots=None, name='Maya', born='1995', k=0, man=False, love=True, nav=True):
    s = (lambda n: pg.screenshot(path=f'/tmp/s/{n}.png')) if shots else (lambda n: None)
    pg.wait_for_timeout(500); s('01-start'); pg.click('text=Light up'); pg.wait_for_timeout(200); pg.click(f'text="{born}"'); s('02-born'); pg.click('text=Continue'); pg.wait_for_timeout(200); s('03-potoo'); pg.click('text=Let it try'); pg.wait_for_timeout(1100); s('04-ask')
    for i in range(6):
        pg.wait_for_selector('.ans:not(.sh)'); pg.locator('.ans').nth((i + k) % 4).click(); pg.wait_for_selector('.dock')
        if i == 0: s('05-weigh'); pg.locator('.lamps button').nth(2).click()
        if i == 2: pg.wait_for_timeout(1500); s('06-count')
        pg.locator('.foot3 >> text=Next').click()
    pg.wait_for_selector("text=It's mine"); pg.wait_for_timeout(500); s('08-hatch'); pg.click("text=It's mine"); pg.fill('input[type=text]', name); pg.click('text=A real friend')
    if love: pg.click('text=Someone to love'); pg.click('text="Man"' if man else 'text="Woman"'); pg.click('text="Women"' if man else 'text="Men"')
    s('09-profile'); pg.click('text=English'); pg.click('text=Join the swarm'); pg.wait_for_selector('.lines2'); pg.wait_for_timeout(250); s('10-lines'); pg.click('text=Later')
    if nav: pg.wait_for_selector('nav')
    pg.wait_for_timeout(500)
if __name__ == '__main__':
    srv = subprocess.Popen([sys.executable,'-m','http.server','8124','-d','/home/claude/cocuyo/www'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.7); errs=[]
    try:
        with sync_playwright() as p:
            b = boot(p); pg = page(b, errs); onboard(pg, True); pg.screenshot(path='/tmp/s/10-home.png'); b.close()
    finally: srv.kill(); print('errors:', errs[:8])
