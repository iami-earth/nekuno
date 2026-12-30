# English, Español, 中文: the right language for whoever opens a page, one light for all of them, and nothing lost when switching.
# Uses the built site (npm run build:web), on a port of its own.
import sys, os, shutil; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from walk import *
PORT = 8131; AT = f'http://localhost:{PORT}/'; SITE = '/tmp/tongue-site'; shutil.rmtree(SITE, ignore_errors=True); shutil.copytree(os.path.join(ROOT, 'dist/site'), SITE)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', SITE], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.6); bad = []
def ok(c, t): print(('  ok  ' if c else ' FAIL ') + t); (bad.append(t) if not c else None)
FIRST = {'en': 'people. Six questions.', 'es': 'personas. Seis preguntas.', 'zh': '个人，六个问题。'}
def tongue(pg): t = pg.inner_text('.intro3'); return next((l for l, x in FIRST.items() if x in t.replace('\n', ' ')), t[:60])
def now(pg, l):
    for _ in range(100):
        try:
            if pg.evaluate('document.documentElement.lang') == l and pg.evaluate('document.readyState') == 'complete': return
        except Exception: pass
        pg.wait_for_timeout(100)
    raise Exception('still not ' + l)
def ctx(b, locale): 
    c = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, locale=locale); c.add_init_script("window.__opts={net:false}; navigator.share=d=>{window.__sh=d; return Promise.resolve()}"); return c
def open_(c, path, errs): 
    pg = c.new_page(); pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' else None); pg.on('pageerror', lambda e: errs.append('PAGE ' + str(e)[:200])); pg.goto(AT + path); pg.wait_for_selector('.ans, nav'); return pg
try:
    with sync_playwright() as p:
        b = boot(p); errs = []
        for locale, path, want in [('en-US', '', 'en'), ('es-MX', '', 'es'), ('zh-CN', '', 'zh'), ('zh-TW', '', 'zh'), ('de-DE', '', 'en'), ('en-US', 'es/', 'es'), ('en-US', 'zh/', 'zh'), ('zh-CN', 'es/', 'es')]:
            c = ctx(b, locale); pg = open_(c, path, errs); ok(tongue(pg) == want, f'a browser in {locale} opens /{path} in {want}' + ('' if tongue(pg) == want else f' (was {tongue(pg)})')); ok(pg.evaluate('document.documentElement.lang')[:2] == want, '   and says so to the browser') if path else None; c.close()
        # somebody lights up in English, switches, and is the same person everywhere
        c = ctx(b, 'en-US'); pg = open_(c, '', errs); pg.click('.tongues >> text=中文'); now(pg, 'zh-Hans'); pg.wait_for_selector('.ans'); ok(tongue(pg) == 'zh', 'one tap on the first page changes the language'); pg.click('.tongues >> text=EN'); now(pg, 'en'); pg.wait_for_selector('.ans')
        onboard(pg, name='Maya'); lat = lambda: pg.locator('.latin, .page p').first.inner_text(); pg.click('nav >> text=Me'); pg.wait_for_timeout(500); en = pg.inner_text('.page:visible'); latin = __import__('re').search(r'Pyrophorus \w+ var\. \w+', en); ok(bool(latin), 'a light, with a name in Latin: ' + (latin[0] if latin else en[:80])); pg.wait_for_timeout(1500)
        def settings(word): pg.wait_for_timeout(400); pg.click(f'nav >> text={word[0]}'); pg.locator(f'.page >> text={word[1]}').last.scroll_into_view_if_needed(); pg.locator(f'.page >> text={word[1]}').last.click(); pg.wait_for_selector('.tongues')
        settings(['Me', 'Settings']); pg.click('.tongues >> text=Español'); now(pg, 'es'); pg.wait_for_selector('nav'); pg.click('nav >> text=Yo'); pg.wait_for_timeout(500); t = pg.inner_text('.page:visible'); ok(latin and latin[0] in t and 'Maya' in t, 'in Settings: Español, and still the same firefly'); pg.click('nav >> text=Esta noche'); pg.wait_for_timeout(700); ok('Hasta tus últimas respuestas' not in pg.inner_text('.page:visible'), 'its name in another language is not taken for a change')
        settings(['Yo', 'Ajustes']); pg.click('.tongues >> text=中文'); now(pg, 'zh-Hans'); pg.wait_for_selector('nav'); pg.click('nav >> text=我'); pg.wait_for_timeout(500); ok(latin and latin[0] in pg.inner_text('.page:visible'), '中文, and still the same firefly'); pg.close()
        pg = open_(c, 'es/', errs); ok(pg.locator('nav').count() == 1 and pg.evaluate('document.documentElement.lang') == 'zh-Hans', 'the choice also counts on /es/, and the light is there too'); pg.wait_for_timeout(2500)
        sw = pg.evaluate("navigator.serviceWorker.getRegistrations().then(l=>l.map(r=>new URL(r.scope).pathname).sort())"); ok(sw == ['/', '/es/'], f'a worker for each folder {sw}'); k = pg.evaluate("caches.keys()"); ok(sorted(x[:10] for x in k) == ['nekuno-en-', 'nekuno-es-'], f'and each keeps its own cache {[x[:10] for x in k]}'); pg.close()
        pg = open_(c, 'zh/', errs); pg.wait_for_timeout(2500); k = pg.evaluate("caches.keys()"); ok(len(k) == 3, f'three folders, three caches'); pg.goto(AT + 'zh/?go=hotel'); pg.click('text=邀请朋友过来'); pg.wait_for_timeout(400); sh = pg.evaluate('JSON.stringify(window.__sh)'); ok(AT + 'zh/?go=hotel' in (sh or ''), 'what a Chinese page hands on leads to the Chinese page: ' + str(sh)); pg.reload(); pg.wait_for_selector('nav, .page'); c.set_offline(True)
        for path in ('', 'es/', 'zh/'): pg.goto(AT + path); pg.wait_for_selector('nav', timeout=15000); ok(True, f'/{path} opens without internet')
        c.set_offline(False); pg.close(); c.close()
        # links start at the sender's page and open in the reader's language
        for locale, want in (('en-US', 'en'), ('es-ES', 'es')):
            c = ctx(b, locale); pg = c.new_page(); pg.goto(AT + 'zh/#' + 'A' * 40); pg.wait_for_selector('.ans'); ok(tongue(pg) == want, f'a link from a Chinese page opens in {want} for somebody who reads {want}'); c.close()
        ok(not [e for e in errs if '404' not in e], 'no errors, and nothing refused by the security policy ' + str([e for e in errs if '404' not in e][:3])); b.close()
finally: srv.kill()
print(('\nall good' if not bad else f'\n{len(bad)} wrong')); sys.exit(1 if bad else 0)
