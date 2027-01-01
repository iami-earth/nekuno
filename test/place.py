# Finding people by city or country, with two hundred invented lights on the phone.
import sys, os; sys.path.insert(0, os.path.dirname(__file__)); from walk import *
n, bad, errs = 0, 0, []
def ok(c, t, x=''):
    global n, bad; n += 1; bad += not c; print(('  ok   ' if c else '  FAIL ') + t, str(x)[:300] if not c else '', flush=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8124', '-d', '/tmp/dev'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.8)
try:
    with sync_playwright() as p:
        b = boot(p); g = page(b, errs); onboard(g, name='Maya'); g.evaluate("(()=>{for(let i=0;i<200;i++) window.__make(i,{6:{a:1,acc:2,w:1},48:{a:0,acc:1,w:1}})})()"); g.wait_for_timeout(1500); g.click('nav >> text=People'); g.wait_for_timeout(600)
        real = lambda js: g.evaluate(f"[...window.__K.S.people.values()].filter(p=>!p.fake && ({js})).length"); CH = "['Shanghai','Beijing','Shenzhen','Guangzhou','Chengdu']"
        names = lambda: g.evaluate("[...document.querySelectorAll('.layer .item')].filter(e=>e.offsetWidth).length")
        g.click('.fbtn'); g.wait_for_selector('[placeholder="Search a city or country"]'); ok(g.locator('.sheet .scrollx .chip').count() > 2, 'the countries where most of them live are one tap away')
        g.fill('[placeholder="Search a city or country"]', 'japan'); g.wait_for_timeout(300); l = g.locator('.sheet .item').all_inner_texts(); ok('Japan' in l[0], 'a country by its name', l[:3]); g.locator('.sheet .item').first.click(); g.wait_for_timeout(500); ok('Japan' in g.locator('.sheet .chip.on').all_inner_texts() and g.locator('.sheet >> text="Distance"').count() == 0, 'chosen; a distance makes no sense around a country', g.locator('.sheet .chip.on').all_inner_texts())
        g.locator('.sheet .chip.on', has_text='Japan').click(); g.fill('[placeholder="Search a city or country"]', 'osaka'); g.wait_for_timeout(300); g.locator('.sheet .item', has_text='Osaka').first.click(); g.wait_for_timeout(400); ok(g.locator('.sheet >> text="Distance"').count() == 1, 'a city: how far around it can be chosen'); g.evaluate('window.__back()'); g.wait_for_timeout(700)
        ok('Osaka' in g.locator('body').inner_text(), 'the filter stands above the list'); ok(not errs or all('404' in e for e in errs), 'no errors', errs[:3]); b.close()
finally: srv.kill()
print(f'place {n - bad}/{n}'); sys.exit(1 if bad else 0)
