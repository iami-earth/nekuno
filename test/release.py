# The exact files from inside the signed APK, with their security policy switched on.
import sys, time, subprocess, json, base64, shutil, zipfile; sys.path.insert(0,'/home/claude/cocuyo/test'); from walk import *
shutil.rmtree('/tmp/rel', ignore_errors=True); zipfile.ZipFile('/home/claude/cocuyo/dist/Cocuyo.apk').extractall('/tmp/rel'); srv = subprocess.Popen([sys.executable,'-m','http.server','8124','-d','/tmp/rel/assets/www'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.7); errs=[]
SH="window.__opts={net:false}; window.CocuyoNative={getGift(){return ''},vibrate(){},ready(){window.__rdy=1},version(){return '3.0'},device(){return 'x'},kept(){return ''},keep(){},savePicture(){return ''},lanInfo(){return 'null'},noteState(){return 'default'},shareImage(b,t){window.__img=b;window.__txt=t},shareText(t){window.__txt=t},watch(){},lanStart(){},lanStop(){},notify(){},setName(){},saveFile(n,b){window.__file=[n,b]},openFile(){return 'ok'},askNotify(){},keepOn(){},torch(){}}"
def until(pg, e, ms=15000):
    for _ in range(ms//100):
        if pg.evaluate('!!('+e+')'): return
        pg.wait_for_timeout(100)
    raise Exception('timeout '+e)
try:
    with sync_playwright() as p:
        b=boot(p); c=b.new_context(viewport={'width':W,'height':H}, device_scale_factor=2, has_touch=True, is_mobile=True); pg=c.new_page(); bad=[]; pg.on('console', lambda m: errs.append(m.text[:260]) if m.type=='error' else None); pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)[:260])); pg.add_init_script(SH); pg.goto('http://localhost:8124/index.html'); pg.wait_for_selector('.btn'); onboard(pg)
        pg.wait_for_timeout(900); pg.screenshot(path='/tmp/s/R1.png'); name=pg.locator('h1').first.inner_text(); print('creature:', name, '| test hooks present:', pg.evaluate('!!window.__K || !!window.__B || !!window.__veil'))
        pg.click('text=Let it try')
        for i in range(5): pg.wait_for_selector('.ans:not(.sh)'); pg.locator('.ans').nth(i%4).click(); pg.wait_for_selector('.dock'); nx(pg,350)
        pg.wait_for_timeout(500); pg.screenshot(path='/tmp/s/R2.png'); pg.click('text=Dare someone'); print('daily result text:\n   '+pg.evaluate('window.__txt').replace('\n','\n   ')); pg.evaluate('window.__back()')
        # the new pages, under the strict policy
        for t in ['Swarm','Letters','Play']: pg.click(f'nav >> text={t}'); pg.wait_for_timeout(300)
        pg.click('text=The night walk'); pg.click('text=Pick it'); pg.wait_for_timeout(300); pg.evaluate('window.__back();window.__back()'); pg.click('nav >> text=Play') if pg.locator('nav').count() else None; pg.click('text=The hunt'); pg.click('text=Go looking'); pg.wait_for_timeout(900); pg.evaluate('window.__back()'); pg.evaluate('window.__back()'); pg.wait_for_timeout(200); print('new pages opened without a complaint:', not [e for e in errs if '404' not in e])
        pg.click('nav >> text=You'); pg.wait_for_timeout(300); name=pg.locator('h1').first.inner_text(); pg.click('text=Show it off'); until(pg,'window.__img'); open('/tmp/s/card.jpg','wb').write(base64.b64decode(pg.evaluate('window.__img'))); print('share card made under the strict policy:', len(pg.evaluate('window.__img'))//1365, 'KB'); pg.wait_for_timeout(300)
        pg.locator('.item >> text=Never lose your light').click(); pg.click('text=Save as a picture'); until(pg,'window.__file',25000); f=pg.evaluate('window.__file'); print('keepsake', f[0], len(base64.b64decode(f[1]))//1024, 'KB'); pg.evaluate('window.__back()'); pg.wait_for_timeout(300)
        pg.locator('.item >> text=Settings').click(); pg.locator('.item >> text=Check-up').click(); pg.wait_for_timeout(6500); pg.click('text=Read it first'); print('check-up without a complaint:', 'No errors noted.' in pg.locator('.rep').inner_text()); pg.evaluate('window.__back()'); pg.wait_for_timeout(300)
        pg.click('text="Put it out"'); pg.wait_for_timeout(400); pg.locator('.sheet button.btn:has-text("Put it out")').click(); pg.wait_for_selector('text=Light up', timeout=15000); print('erased: back at the first screen'); pg.evaluate("([n,b])=>{window.__open(n,b)}", f); pg.wait_for_selector('.btn:not([disabled]) >> text=Bring it here', timeout=20000); pg.click('text=Bring it here'); pg.wait_for_selector('nav', timeout=20000); pg.wait_for_timeout(500); pg.click('nav >> text=You'); print('restored from the picture:', name, pg.locator('h1').first.inner_text()==name); pg.screenshot(path='/tmp/s/R3.png'); b.close()
finally: srv.kill(); print('errors:', [e for e in errs if '404' not in e][:6])
from PIL import Image
o=Image.new('RGB',(400*2+530,860),(40,40,40)); [o.paste(Image.open(f'/tmp/s/R{i+1}.png').convert('RGB').resize((390,844)),(i*400+4,6)) for i in range(2)]; o.paste(Image.open('/tmp/s/card.jpg').resize((520,650)),(806,6)); o.save('/tmp/s/rel.jpg',quality=88)
