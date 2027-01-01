# The first page before the app is there: nothing may jump when the app takes over, and what was tapped in the meantime counts.
# Needs dist/site (./build.sh, or node tools/web.mjs). Talks to nobody.
import subprocess, sys, os, time
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = 7311; URL = f'http://127.0.0.1:{PORT}/'; bad = []
def ok(n, c, more=''):
    print(('  ok   ' if c else '  FAIL ') + n, '' if c else str(more)[:400], flush=True); c or bad.append(n)
INSTA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 334.0.0'
HOLD = "window.__opts={net:false}; Object.defineProperty(window,'__app',{set(f){window.__held=f},get(){return window.__go?window.__held:undefined}});"
ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36'
WHERE = "[...document.querySelectorAll('.logo,.tongues button,.intro3>h1,.intro3>p,.tenbird>div:first-child,.say,.tenq h2,.ans,.foot0 button,.foot0~p.small:not(.applinks)')].filter(e=>e.offsetWidth).map(e=>{const r=e.getBoundingClientRect();return [e.className.split(' ')[0]||e.tagName,e.textContent.trim().slice(0,30),Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)]})"
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', ROOT + '/dist/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.8)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
        def page(url='', hold=True, size=(390, 760), lang='en-US', before='', **k):
            c = b.new_context(viewport={'width': size[0], 'height': size[1]}, locale=lang, has_touch=True, service_workers='block', **k); c.add_init_script((HOLD if hold else "window.__opts={net:false};") + before); g = c.new_page(); g.errs = []; g.on('pageerror', lambda e: g.errs.append(str(e)[:200])); g.on('console', lambda m: g.errs.append(m.text[:200]) if m.type == 'error' else None); g.goto(URL + url); return g
        go = lambda g: g.evaluate("window.__go=1; __run(1)")
        for lang in ('en-US', 'es-ES', 'zh-CN'):
            for size in ((390, 760), (360, 640), (320, 540), (430, 932), (768, 1024)):
                for ua in (None, ANDROID, INSTA):
                    g = page(size=size, lang=lang, **({'user_agent': ua} if ua else {})); g.wait_for_timeout(350); a = g.evaluate(WHERE); go(g); g.wait_for_selector('canvas.sky'); g.wait_for_timeout(900); z = g.evaluate(WHERE)
                    off = [(x, y) for x, y in zip(a, z) if x[0:2] != y[0:2] or any(abs(i - j) > 3 for i, j in zip(x[2:], y[2:]))]; ok(f'nothing jumps: {lang} {size[0]}x{size[1]}{" Android" if ua == ANDROID else " Instagram" if ua else ""}', len(a) == len(z) > 12 and not off, off or (len(a), len(z))); g.errs and ok('no errors', False, g.errs); g.context.close()
        g = page(); g.locator('.ans').nth(2).tap(); t = g.locator('.ans').nth(2).inner_text(); ok('a tap is seen at once', 'mine' in g.locator('.ans').nth(2).get_attribute('class') and 'lighting' in g.locator('.say').inner_text()); go(g); g.wait_for_selector('.ten.did', timeout=8000); ok('and it counts', t in g.locator('.ans.mine').inner_text()); g.wait_for_timeout(300)
        g.reload(); g.wait_for_timeout(200); ok('halfway in: no question that is already answered', g.locator('.early.plain').count() == 1 or not g.locator('.early').count()); g.context.close()
        g = page(); g.locator('.ans').nth(1).tap(); g.locator('.ans').nth(0).tap(); go(g); g.wait_for_selector('.ten.did', timeout=8000); ok('the last tap wins', "split up" in g.locator('.ans.mine').inner_text()); g.context.close()
        g = page(); g.locator('.foot0 button').nth(1).tap(); go(g); ok('"What is this?" opens when it can', bool(g.wait_for_selector('.sheet', timeout=8000))); g.context.close()
        g = page(); g.locator('.tongues button').nth(1).tap(); go(g); g.wait_for_url('**/*', timeout=8000); g.wait_for_timeout(700); ok('another language, early', 'personas' in g.locator('h1').inner_text(), g.locator('h1').inner_text()); g.context.close()
        g = page('es/', lang='en-US'); ok('/es/ speaks Spanish from the first moment', 'personas' in g.locator('h1').inner_text()); go(g); g.wait_for_selector('canvas.sky'); ok('and so does the app', 'personas' in g.locator('h1').inner_text()); g.context.close()
        g = page('#ABCDEFGHJKMNPQRSTUVW'); ok('a link: something is waiting', g.locator('.pulse p').inner_text().startswith('One moment') and not g.locator('.ans').first.is_visible()); g.screenshot(path='/tmp/s/shell-link.png'); go(g); g.wait_for_selector('.ans', timeout=12000); g.context.close()
        g = page(before="localStorage.setItem('nekuno-lit','1');"); ok('somebody who lives here sees no first page', not g.locator('.ans').first.is_visible() and g.locator('.pulse').is_visible() and not g.locator('.pulse p').inner_text()); g.context.close()
        g = page(hold=False, before="Object.defineProperty(window,'__app',{set(){throw new SyntaxError('Unexpected token')}});"); g.wait_for_timeout(300); ok('a browser that is too old is told so', 'too old' in g.locator('.pulse p').inner_text() and g.locator('[data-again]').is_visible()); g.context.close()
        g = page(); g.wait_for_timeout(12600); ok('nothing comes: it says so', 'long' in g.locator('.pulse p').inner_text() and g.locator('[data-again]').is_visible()); g.screenshot(path='/tmp/s/shell-slow.png'); go(g); g.wait_for_selector('canvas.sky'); ok('and if it comes after all, all is well', g.locator('.ans').first.is_visible()); g.context.close()
        b.close()
finally: srv.kill()
print('shell', len(bad), 'failed', bad[:5]); sys.exit(1 if bad else 0)
