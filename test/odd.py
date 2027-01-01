# What phones do to a page when nobody is looking: the storage is taken away, the disk is full, the clock is wrong, the network goes and comes back.
import sys, os; sys.path.insert(0, os.path.dirname(__file__)); from walk import *
import datetime
n, bad, errs = 0, 0, []
def ok(c, t, x=''):
    global n, bad; n += 1; bad += not c; print(('  ok   ' if c else '  FAIL ') + t, str(x)[:300] if not c else '', flush=True)
def until(pg, js, s=15):
    for _ in range(int(s * 5)):
        if pg.evaluate(js): return True
        pg.wait_for_timeout(200)
    return False
PATCH = "const t=IDBDatabase.prototype.transaction;IDBDatabase.prototype.transaction=function(...a){window.__db=this;return t.apply(this,a)};const p=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...a){if(window.__full>0){window.__full--;throw new DOMException('no room','QuotaExceededError')}return p.apply(this,a)};"
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8124', '-d', '/tmp/dev'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); two = subprocess.Popen([sys.executable, '-m', 'http.server', '7312', '-d', ROOT + '/dist/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); rel = subprocess.Popen(['node', 'test/relay.mjs', 'run'], cwd=ROOT, stdout=subprocess.DEVNULL); time.sleep(1)
def fresh(b, opts='{net:false}', url='http://localhost:8124/index.html', before='', **k):
    c = b.new_context(viewport={'width': 390, 'height': 800}, has_touch=True, service_workers='block', **k); g = c.new_page(); g.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)[:300])); g.add_init_script(f'window.__opts={opts};{PATCH}{before}'); return c, g
try:
    with sync_playwright() as p:
        b = boot(p)
        # Safari closes the storage of a page that slept
        c, g = fresh(b); g.goto('http://localhost:8124/index.html'); g.wait_for_selector('.ans'); onboard(g, name='Maya'); g.wait_for_timeout(700)
        g.evaluate("window.__db.close()"); g.evaluate("window.__K.setMe({line:'After the storage was gone'})"); g.wait_for_timeout(900); g.evaluate("window.__db.close()"); g.evaluate("Promise.all([1,2,3,4].map(i=>window.__K.flush()))"); g.wait_for_timeout(300); g.reload(); g.wait_for_selector('nav'); ok(g.evaluate("window.__K.S.me.line") == 'After the storage was gone', 'the storage was taken away: it is opened again, and nothing is lost')
        # a full disk
        g.evaluate("window.__full=1"); g.evaluate("window.__K.setMe({line:'one'})"); g.wait_for_timeout(1000); ok(not g.evaluate('window.__K.S.full'), 'a little too full: it makes room and writes again')
        g.evaluate("window.__full=60"); g.evaluate("window.__K.setMe({line:'two'})"); ok(until(g, 'window.__K.S.full'), 'really full: it knows'); g.click('nav >> text=Tonight'); ok('has no room left' in g.locator('body').inner_text(), 'and says so'); g.evaluate("window.__full=0"); g.evaluate("window.__K.setMe({line:'three'})"); ok(until(g, '!window.__K.S.full') and not g.wait_for_timeout(300) and 'has no room left' not in g.locator('body').inner_text(), 'room again: the warning goes'); g.reload(); g.wait_for_selector('nav'); ok(g.evaluate("window.__K.S.me.line") == 'three', 'and what came last is there'); c.close()
        # a clock that is three days ahead (only the website can tell, so this is the finished page)
        for days, says in ((3, 'about 3 days'), (0, '')):
            c, g = fresh(b, url=''); g.clock.install(time=datetime.datetime.now() + datetime.timedelta(days=days)) if days else None; g.goto('http://localhost:7312/'); g.wait_for_selector('.ans'); onboard(g, name='Maya'); (g.clock.run_for(9000) if days else g.wait_for_timeout(6000)); g.wait_for_timeout(900); t = g.locator('body').inner_text(); ok((says in t and 'is wrong' in t) if days else 'is wrong' not in t, 'a clock three days ahead is noticed' if days else 'a clock that is right is left in peace', t[:300]); c.close()
        # the network goes and comes back
        c, g = fresh(b, "{many:1,relays:['ws://localhost:7001','mqtt+ws://localhost:7003/mqtt']}"); g.goto('http://localhost:8124/index.html'); g.wait_for_selector('.ans'); onboard(g, name='Maya'); ok(until(g, 'window.__K.S.boards===2'), 'two boards'); rel.kill(); ok(until(g, 'window.__K.S.boards===0', 20), 'they are gone'); g.wait_for_timeout(9000); rel = subprocess.Popen(['node', 'test/relay.mjs', 'run'], cwd=ROOT, stdout=subprocess.DEVNULL); g.wait_for_timeout(900); g.evaluate("window.__K.network().board.r.forEach(r=>{clearTimeout(r.rt);r.wait=90000;r.retry()})"); g.evaluate("window.dispatchEvent(new Event('online'))"); ok(until(g, 'window.__K.S.boards===2', 4), 'back online: both are called at once'); c.close()
        ok(not errs, 'no errors', errs[:4]); b.close()
finally: srv.kill(); two.kill(); rel.kill()
print(f'odd {n - bad}/{n}'); sys.exit(1 if bad else 0)
