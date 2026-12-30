# A hello in somebody's own voice on their page, and a big, busy photo in three pieces: both reach another phone, from the boards too, while the owner sleeps.
# If /tmp/dev50 holds a 5.0 build, somebody with that version is there as well and has to get the photo.   python3 test/hello.py [nostr|mqtt]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); KIND = sys.argv[1] if len(sys.argv) > 1 else 'nostr'
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'page.py')).read(); exec(src[:src.index("im = Image.new")]); import random
random.seed(4); im = Image.effect_noise((1920, 2400), 90).convert('RGB'); d = ImageDraw.Draw(im); [d.ellipse([i * 90, i * 110, i * 90 + 500, i * 110 + 500], fill=(i * 12 % 255, 200 - i * 7, 90 + i * 5)) for i in range(18)]; im.save('/tmp/page-test.jpg', quality=95)
exec(src[src.index("srv = subprocess"):src.index("try:\n    with sync_playwright")])
soon = lambda pg, js, s=40: any(pg.evaluate(js) or pg.wait_for_timeout(200) for _ in range(s * 5))
try:
    with sync_playwright() as p:
        b = boot(p, args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']); A = person(b, 'Maya', 5, 1); A.context.grant_permissions(['microphone']); A.evaluate("__go('edit')"); add(A, 'Everyone who finds me')
        A.click('text=Say hello out loud'); A.wait_for_selector('.recbar'); A.wait_for_timeout(3200); A.screenshot(path='/tmp/s/hello-1.png'); A.click('.recbar .btn'); A.wait_for_selector('.hello .voice'); A.wait_for_timeout(300); A.locator('.hello').scroll_into_view_if_needed(); A.screenshot(path='/tmp/s/hello-2.png'); A.locator('.saver .btn').last.click(); A.wait_for_timeout(600)
        m = A.evaluate("__K.S.me.more"); check('the page keeps a hello', bool(m.get('v')) and 2 <= m['v']['d'] <= 5, str(m.get('v') and [m['v']['d'], len(m['v']['i'])])); check('and a photo in up to three pieces', len(m['p'][0]['i']) <= 3, str([len(m['p'][0]['i']), m['p'][0]['w'], m['p'][0]['h']]))
        a = idof(A); B = person(b, 'Leo', 6, 2); B.wait_for_function(f"__K.S.people.has('{a}') && __K.S.people.get('{a}').u.page", timeout=60000); GET = f"(()=>{{const p=__K.S.people.get('{a}'); __K.pageOf(p,x=>{{if(x){{window.__pg=x; if(x.p[0]) __K.photo(p.id,x.p[0],b=>window.__ph=b&&b.b.length); if(x.v) __K.hearHello(p.id,x.v,b=>window.__hi=b&&b.length)}}}})}})()"
        B.evaluate(GET); check('Leo gets the photo', soon(B, 'window.__ph>20000'), str(B.evaluate('window.__ph'))); check('and hears the hello', soon(B, 'window.__hi>1000'), str(B.evaluate('window.__hi')))
        B.evaluate(f"__go('person',{{id:'{a}'}})"); B.wait_for_selector('.voice .vplay'); B.locator('.voice .vplay').first.click(); check('with one tap on her page', soon(B, "document.querySelector('.vplay').getAttribute('aria-label')==='Pause'", 9)); B.screenshot(path='/tmp/s/hello-3.png')
        check('everything rests on a board', soon(A, "Object.keys(__K.S.flags.album||__K.S.flags.blobs||{}).length>0||__K.S.boards>0", 20)); A.wait_for_timeout(9000); A.context.close()
        C = person(b, 'Tom', 8, 2); lt = B.evaluate(f"Array.from(__K.S.people.get('{a}').rec.bytes)"); B.context.close(); C.evaluate(f"__K.meet(Uint8Array.from({lt}),false)"); check('Tom, with nobody else awake', soon(C, f"__K.S.people.has('{a}')", 20)); C.evaluate(GET); check('gets the photo from the board', soon(C, 'window.__ph>20000', 60), str(C.evaluate('window.__ph'))); check('and the hello', soon(C, 'window.__hi>1000', 60), str(C.evaluate('window.__hi'))); C.context.close()
        if os.path.isdir('/tmp/dev50'):
            old = subprocess.Popen([sys.executable, '-m', 'http.server', '8125', '-d', '/tmp/dev50'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.6); O = person(b, 'Olga', 9, 1, 'http://localhost:8125/index.html'); O.evaluate(f"__K.meet(Uint8Array.from({lt}),false)"); O.wait_for_timeout(500); O.evaluate(GET.replace("if(x.v) __K.hearHello(p.id,x.v,b=>window.__hi=b&&b.length)", "")); check('somebody with 5.0 gets the big photo too', soon(O, 'window.__ph>20000', 60), str(O.evaluate('window.__ph'))); O.context.close()
        check('no errors', not [e for e in errs if '404' not in e], str([e for e in errs if '404' not in e][:3])); b.close()
finally: srv.kill(); rel.kill(); old and old.kill()
print(f'{ok[0]} ok, {ok[1]} failed'); sys.exit(1 if ok[1] else 0)
