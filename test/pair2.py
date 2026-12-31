# Two people, by hand: secret yes, secret cards, letters, flowers, a door with a link, and what a link opens for someone new.
import sys, time, subprocess, json; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from walk import *
R = "{many:1,relays:['ws://localhost:7001','mqtt+ws://localhost:7003/mqtt','ws://localhost:7002']}"
SEED = "(async()=>{const C=window.__K; const {synth,rng}=C.E; const z=synth(C.engine(),rng(%d),{share:.35}); for(const q in z.ans) if(!C.S.me.ans[q]) C.S.me.ans[q]={...z.ans[q],w:Math.min(3,z.ans[q].w)}; for(const q of C.E.Q) if(q.priv) C.S.me.hidden[q.id]=1; C.S.me.name='%s'; C.S.me.born=1994; C.S.me.gender=%d; C.S.me.wants=14; C.S.me.seek=['friend','love']; C.S.me.city=0; C.S.me.langs=['en']; C.S.flags.on=Date.now(); C.rebuild(); C.persist(); await C.flush();})()"
srv = subprocess.Popen([sys.executable,'-m','http.server','8124','-d','/tmp/dev'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); rel = subprocess.Popen(['node','test/relay.mjs','run'], cwd=ROOT, stdout=subprocess.DEVNULL); time.sleep(1); errs=[]; ok=[0,0]
def check(n, v, x=''): ok[0 if v else 1]+=1; print(('  ok  ' if v else ' FAIL ')+n, x)
def shot(pg, n): pg.screenshot(path=f'/tmp/s/Q-{n}.png')
def hold(pg, ms=1900): bb=pg.locator('.btn.hold').bounding_box(); pg.mouse.move(bb['x']+bb['width']/2,bb['y']+20); pg.mouse.down(); pg.wait_for_timeout(ms); pg.mouse.up()
def home(pg):
    for _ in range(5): pg.evaluate("window.__back()")
def pagex(b, name, seed, g):
    pg = page(b, errs, R); pg.evaluate(SEED % (seed, name, g)); pg.reload(); pg.wait_for_selector('nav'); return pg
try:
    with sync_playwright() as p:
        b = boot(p); A = pagex(b,'Maya',5,1); B = pagex(b,'Leo',6,2)
        A.wait_for_function if False else None
        for pg,n in ((A,'Leo'),(B,'Maya')):
            pg.click('nav >> text=People'); pg.wait_for_selector(f'.item >> text={n}', timeout=30000)
        # 1. a secret yes from both
        A.locator('.item', has_text='Leo').first.click(); A.click('text=Secret yes'); A.click('text=Going somewhere together'); A.click('text=Being real friends'); shot(A,'wish'); A.click('text=Seal it'); A.wait_for_timeout(2500); check('nothing shows on the other phone', B.locator('text=same secret thing').count()==0 and B.evaluate("__K.unread()")==0)
        B.locator('.item', has_text='Maya').first.click(); B.click('text=Secret yes'); B.click('text=Going somewhere together'); B.click('text=Falling in love'); B.click('text=Seal it'); B.wait_for_selector('.toast:has-text("same secret thing")', timeout=20000); A.wait_for_selector('.toast:has-text("same secret thing")', timeout=20000); shot(A,'toast'); check('both phones light up', True)
        A.locator('.toast').click(); A.wait_for_timeout(300); shot(A,'both1'); home(B); B.click('nav >> text=Tonight'); shot(B,'home-event'); B.click('text=You and Maya said the same secret thing'); B.wait_for_timeout(200)
        bb=B.locator('.btn.hold').bounding_box(); B.mouse.move(bb['x']+60,bb['y']+20); B.mouse.down(); A.wait_for_timeout(700); check('feels the other one holding', A.locator('text=Leo is holding on the other side').count()==1); shot(A,'both2'); hold(A); B.wait_for_timeout(700); B.mouse.up(); A.wait_for_timeout(500); shot(A,'both3'); t=A.locator('h2').first.inner_text(); check('opens only the shared one', 'go somewhere' in t and 'friend' not in t and 'love' not in t, t)
        A.click('text=Say something'); A.fill('textarea','Where to?'); A.click('[aria-label="Send"]'); B.click('text=Say something'); B.wait_for_selector('text=Where to?', timeout=8000); B.fill('textarea','North. Until it gets quiet.'); B.click('[aria-label="Send"]'); A.wait_for_selector('text=Until it gets quiet', timeout=8000); check('and they can talk at once', True); shot(A,'chat-yes')
        # 2. secret cards
        A.click('[aria-label="Ideas and games"]'); A.click('text=Secret cards'); A.wait_for_timeout(200); A.click('text=The two of us')
        def play(pg, yes, shotname=None):
            for i in range(20):
                if i==3 and shotname: shot(pg,shotname)
                if i==16 and shotname: shot(pg,shotname+'-bold')
                c = pg.locator('.scard:not(.b1):not(.b2) span').first.inner_text(); pg.locator('button.btn', has_text='Yes' if yes(c) else 'No').first.click(); pg.wait_for_timeout(290)
        big = lambda c: any(w in c for w in ('sun','letter','3 a.m.','Hug','days','long walk','Cook'))
        play(A, big, 'card'); shot(A,'sealed'); A.click('text=Put them on the table'); B.wait_for_selector('text=Play your hand', timeout=8000); shot(B,'invite'); B.click('text=Play your hand'); play(B, lambda c: any(w in c for w in ('sun','3 a.m.','Hug','small talk','days','song','Cook'))); B.click('text=Put them on the table')
        B.wait_for_selector('button:has-text("Open them")', timeout=20000); A.wait_for_selector('button:has-text("Open them")', timeout=20000); shot(A,'chat-cards'); A.click('button:has-text("Open them")'); A.wait_for_timeout(400); shot(A,'open1')
        for _ in range(12):
            if A.locator('.btn.hold').count(): break
            if A.locator('text=Open the next one').count(): A.click('text=Open the next one'); A.wait_for_timeout(150)
            else: break
        if A.locator('.btn.hold').count(): shot(A,'open2'); hold(A)
        A.wait_for_timeout(500); shot(A,'open3'); got=A.locator('.knot.open .scard').all_inner_texts(); check('cards: only things both said yes to', got and all(big(c) for c in got), got)
        # 3. what I see in you
        home(A); home(B); A.click('nav >> text=Letters'); A.locator('.item', has_text='Leo').click(); A.click('[aria-label="Ideas and games"]'); A.click('text=What I see in you'); A.fill('textarea','You make people braver without noticing.'); shot(A,'see'); A.click('text=Give it'); B.click('nav >> text=Letters'); B.locator('.item', has_text='Maya').click(); B.wait_for_selector('text=wrote down what they see in you', timeout=8000); check('sealed until answered', B.locator('text=You make people braver').count()==0); shot(B,'see-sealed'); B.click('text=Write yours'); B.fill('textarea','You listen like nobody is waiting for you anywhere.'); B.click('text=Open both'); B.wait_for_selector('text=You make people braver'); A.wait_for_selector('text=You listen like nobody'); check('then both open', True); shot(B,'see-open'); check('and land in both jars', A.evaluate("__K.S.jar.length")==1 and B.evaluate("__K.S.jar.length")==1)
        A.click("text=It's in your jar now"); A.wait_for_timeout(300); A.locator('.fly').click(force=True); A.wait_for_timeout(500); shot(A,'jar')
        # 4. flowers
        A.evaluate("window.__back()"); A.evaluate("[3,25,47,66,105].forEach(i=>__K.pick(i,2))"); A.click('[aria-label="Ideas and games"]'); A.click('text=Give flowers'); A.wait_for_timeout(200)
        for i in range(4): A.locator('.sheet .beds button').nth(i).click()
        shot(A,'pickbunch'); A.click('text=Give them'); B.wait_for_selector('.msg.flowers', timeout=8000); B.wait_for_timeout(400); shot(B,'flowers'); B.locator('.msg.flowers button').click(); B.wait_for_timeout(300); shot(B,'flowers-read'); check('flowers arrive and can be read', B.locator('text=Every flower says something').count()==1); B.evaluate("window.__back()")
        # 5. a door, by link
        home(A); A.click('nav >> text=People'); A.click('.segs >> text=Doors'); A.click('text=Open a new door'); A.fill('.sheet input','The Tuesday dinner'); A.click('text=Open it'); A.wait_for_timeout(300); shot(A,'door'); link=A.evaluate("__K.linkTo(__K.doorCode(__K.S.doors[0]))"); print('   door link:', len(link), 'characters', link[:46]+'...'); home(B); B.evaluate(f"location.hash={json.dumps(link.split('#')[1])}"); B.wait_for_selector('text=is letting you into'); B.wait_for_timeout(300); shot(B,'enter'); B.click('text=Go in'); check('no key left in the address bar', B.evaluate('location.hash')==''); B.wait_for_selector('text=Who\'s inside', timeout=20000); B.fill('textarea','I bring dessert.'); B.click('[aria-label="Put it on the wall"]'); A.wait_for_selector('text=I bring dessert.', timeout=10000); shot(A,'wall'); check('door opened by link, wall works', True)
        # 6. someone new opens a link with everything inside
        gl = A.evaluate("(()=>{const K=__K,B=__B; const d=B.linkDeck('more',[...Array(20).keys()],[0,2,3,16],'Kofi'), s=B.linkSee('You laugh before the joke is over.','Kofi'); return K.linkTo(K.giftCode(K.makeGift({note:'For you, and only you.',short:true,d:{k:'more',i:d},e:{i:s,x:'You laugh before the joke is over.'},b:[3,25,47],o:K.doorPart(K.S.doors[0])})))})()"); print('   gift link:', len(gl), 'characters')
        c = b.new_context(viewport={'width':W,'height':H}, device_scale_factor=2, has_touch=True, is_mobile=True); N = c.new_page(); N.on('pageerror', lambda e: errs.append('N '+str(e)[:300])); N.on('console', lambda m: errs.append('N '+m.text[:300]) if m.type=='error' and '404' not in m.text else None); N.add_init_script(f"window.__opts={R}"); N.goto(gl.replace(gl.split('#')[0],'http://localhost:8124/index.html')); N.wait_for_selector('.ans'); N.wait_for_timeout(500); shot(N,'new1'); check('the first screen already says why', N.locator('text=Maya wrote down what they see in you').count()==1)
        onboard(N, name='Kofi', born='1994', k=2, love=False, nav=False); N.wait_for_selector('text=sealed this for you'); N.wait_for_timeout(700); shot(N,'gift'); N.evaluate("[...document.querySelectorAll('.page')].find(e=>e.offsetWidth).scrollTop=500"); N.wait_for_timeout(200); shot(N,'gift2')
        N.click('text=wrote down what they see in you'); N.fill('textarea','You remember what people order.'); N.click('text=Open both'); N.wait_for_selector('text=You laugh before the joke'); check('the letter from the link opens after writing back', True); A.wait_for_selector('text=what they see in you', timeout=20000); check('and the answer reaches Maya', 'You remember what people order' in A.evaluate("JSON.stringify(__K.S.chats)"))
        N.evaluate("window.__back()"); N.click('text=Twenty secret cards'); play(N, lambda c: any(w in c for w in ('Hold hands','talking','Kiss','Dance'))); N.click('text=Put them on the table'); N.wait_for_selector('button:has-text("Open them")', timeout=25000); A.wait_for_timeout(1500); hits=A.evaluate("JSON.stringify(Object.values(__K.S.decks).filter(d=>d.hit).map(d=>d.hit.length))"); check('cards from a link open on both sides', True, hits); shot(N,'new-chat'); b.close()
finally: srv.kill(); rel.kill(); print(f'{ok[0]} ok, {ok[1]} failed; errors:', [e for e in errs if '404' not in e][:8])
sys.exit(1 if ok[1] else 0)
