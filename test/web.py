# The web version exactly as delivered: a page opened from disk and a page on a website meet, talk, hand themselves on,
# survive without internet, and never run twice.
import sys, time, subprocess, json, shutil, os, re; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from walk import *
shutil.rmtree('/tmp/web', ignore_errors=True); shutil.copytree(ROOT+'/dist/site','/tmp/web/site'); shutil.copy(ROOT+'/dist/Nekuno.html','/tmp/web/')
R = "{relays:['ws://localhost:7001','mqtt+ws://localhost:7003/mqtt','ws://localhost:7002']}"
srv = subprocess.Popen([sys.executable,'-m','http.server','8140','-d','/tmp/web/site'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); rel = subprocess.Popen(['node','test/relay.mjs','run'], cwd=ROOT, stdout=subprocess.DEVNULL); time.sleep(1); errs=[]; ok=[0,0]
def check(n, v, x=''): ok[0 if v else 1]+=1; print(('  ok  ' if v else ' FAIL ')+n, x)
def ctx(b, w=390, h=800, **k): return b.new_context(viewport={'width':w,'height':h}, device_scale_factor=1.5, has_touch=True, **k)
def tab(c, url, name): pg=c.new_page(); pg.on('console', lambda m: errs.append(name+': '+m.text[:200]) if m.type=='error' and 'ERR_INTERNET' not in m.text and 'Failed to load resource' not in m.text else None); pg.on('pageerror', lambda e: errs.append(name+' PAGE '+str(e)[:250])); pg.add_init_script("window.__opts="+R+";window.__shared=[];navigator.share=async o=>{window.__shared.push(o)};navigator.canShare=o=>!(o&&o.files)"); pg.goto(url); return pg
def join(pg, name, k, nav=True): onboard(pg, name=name, born='1991', k=k, love=False, nav=nav)
def back(pg, n=1):
    for _ in range(n): pg.keyboard.press('Escape'); pg.wait_for_timeout(60)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns'])
        c1, c2 = ctx(b, accept_downloads=True), ctx(b); A = tab(c1,'file:///tmp/web/Nekuno.html','file'); B = tab(c2,'http://localhost:8140/','site'); join(A,'Maya',0); join(B,'Leo',1)
        t=time.time(); A.click('nav >> text=People'); B.click('nav >> text=People'); A.wait_for_selector('.item >> text=Leo', timeout=30000); B.wait_for_selector('.item >> text=Maya', timeout=30000); check('a page from disk and a page on a website find each other', True, 'in %.1fs'%(time.time()-t))
        A.locator('.item', has_text='Leo').first.click(); A.click('text=Say hello to Leo'); A.fill('textarea','Hello from a file.'); A.click('button.btn:has-text("Send it")'); A.click("text=I'll look myself"); B.wait_for_selector('.toast'); B.locator('.toast').click(); B.wait_for_selector('text=Hello from a file.'); B.fill('textarea','Hello from a website.'); B.click('[aria-label="Send"]'); A.click('text=Open the conversation'); A.wait_for_selector('text=Hello from a website.', timeout=8000); t=time.time(); A.wait_for_selector('text=Online now, connected directly', timeout=20000); check('they talk, directly', True, 'after %.1fs'%(time.time()-t)); A.screenshot(path='/tmp/s/W-chat.png')
        # the page hands itself on as a file
        back(A,4); A.click('nav >> text=Me'); A.click('text=Give Nek.uno to someone'); A.wait_for_timeout(200); A.screenshot(path='/tmp/s/W-give.png'); A.click('text=Nek.uno, with a note'); A.fill('textarea','You were right about the lighthouse.'); A.wait_for_timeout(100); A.screenshot(path='/tmp/s/W-hand.png')
        with A.expect_download() as d: A.click('text=Send the page itself, as a file')
        f='/tmp/web/from-maya.html'; d.value.save_as(f); size=os.path.getsize(f); check('the page makes a copy of itself', size>800000, f'{size//1024} KB'); c3=ctx(b); C=tab(c3,'file://'+f,'copy'); C.wait_for_selector('.ans'); C.wait_for_timeout(500); C.screenshot(path='/tmp/s/W-copy.png'); check('and the copy knows who it came from', C.locator('h1', has_text='Maya gave you this').count()==1)
        join(C,'Noor',2,False); C.wait_for_selector('text=sealed this for you'); check('with the note inside', C.locator('text=You were right about the lighthouse.').count()==1); C.click('text=A dare')
        for i in range(5): C.wait_for_selector('.ans:not([disabled])'); C.locator('.ans').nth(i%4).click(); nx(C)
        C.fill('textarea','I know you by heart.'); C.click('text=Send the result to Maya'); A.wait_for_selector('.toast', timeout=20000); check('and the answer to the dare finds its way back', True)
        # a link
        B.keyboard.press('Escape'); back(B,4); B.click('nav >> text=Me'); B.click('text=Give Nek.uno to someone'); B.click('text=Nek.uno, with a note'); B.fill('textarea','Open me.'); B.click('text=Send a link'); url=B.evaluate("window.__shared[0].url"); check('a link carries the same thing', url.startswith('http://localhost:8140/#') , f'{len(url)} characters'); B.click("text=They're right here"); B.wait_for_timeout(500); B.screenshot(path='/tmp/s/W-qr.png')
        c4=ctx(b); D=tab(c4,url,'link'); D.wait_for_selector('text=Leo gave you this'); check('and leaves no trace in the address bar', D.evaluate('location.hash')=='' and D.evaluate('history.length')<=2)
        # one light, one tab
        B2=tab(c2,'http://localhost:8140/','site2'); B2.wait_for_selector('nav'); B.wait_for_selector('text=moved to your other tab', timeout=5000); check('a second tab takes over, the first one rests', True); B2.click('nav >> text=Letters'); check('with everything in it', B2.locator('.item', has_text='Maya').count()==1)
        # no internet
        B2.wait_for_timeout(800); B2.evaluate("navigator.serviceWorker.ready.then(()=>1)"); B2.wait_for_timeout(500); srv.kill(); srv.wait(); B2.reload(); B2.wait_for_selector('nav', timeout=9000); check('opens again although the website is gone', True)
        # the browser is erased; another one, on another computer, gets two sentences
        n=B2.evaluate("document.querySelectorAll('.layer').length"); B2.click('nav >> text=Me'); B2.locator('.item >> text=Never lose your light').click(); B2.click('text=Tap to see them'); say=' '.join(B2.locator('.lines2 p').all_inner_texts()); B2.wait_for_timeout(9000)
        with B2.expect_download() as d: B2.click('text=Save as a picture')
        d.value.save_as('/tmp/web/leo.jpg'); c2.close(); c5=ctx(b); E=tab(c5,'file:///tmp/web/Nekuno.html','new'); E.click('text=I already have a light'); E.fill('textarea', say); E.click('text=Look for my light'); E.wait_for_selector('.btn:not([disabled]) >> text=Bring it here', timeout=30000); E.click('text=Bring it here'); E.wait_for_selector('nav', timeout=20000); E.click('nav >> text=Me'); check('two sentences bring Leo to another browser', E.locator('text=Leo.').count()>=1); E.click('nav >> text=Letters'); check('with his letters', E.locator('.item', has_text='Maya').count()==1); c5.close()
        c6=ctx(b, accept_downloads=True); F=tab(c6,'file:///tmp/web/Nekuno.html','picture'); F.click('text=I already have a light')
        with F.expect_file_chooser() as fc: F.click('.way input[type=file]')
        fc.value.set_files('/tmp/web/leo.jpg'); F.wait_for_selector('.btn:not([disabled]) >> text=Bring it here', timeout=30000); F.click('text=Bring it here'); F.wait_for_selector('nav', timeout=20000); F.click('nav >> text=Letters'); check('the picture alone does it, too', F.locator('.item', has_text='Maya').count()==1); b.close()
except Exception as e: print('STOPPED', str(e)[:300]); ok[1]+=1
finally: srv.kill(); rel.kill(); print(f'{ok[0]} ok, {ok[1]} failed; errors:', errs[:8])
sys.exit(1 if ok[1] else 0)
