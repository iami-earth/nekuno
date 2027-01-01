import sys, time, subprocess, json; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from walk import *
R = "{many:1,relays:['ws://localhost:7001','mqtt+ws://localhost:7003/mqtt','ws://localhost:7002']}"
SEED = "(async()=>{const C=window.__K; const {synth,rng}=C.E; const a=synth(C.engine(),rng(%d),{share:.35}).ans; for(const q in a) if(!C.S.me.ans[q]) C.S.me.ans[q]={...a[q],w:Math.min(3,a[q].w)}; C.rebuild(); C.persist(); C.publish(true); C.bump(); await C.flush();})()"
srv = subprocess.Popen([sys.executable,'-m','http.server','8124','-d','/tmp/dev'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); rel = subprocess.Popen(['node','test/relay.mjs','run'], cwd=ROOT, stdout=subprocess.DEVNULL); time.sleep(1); errs=[]; out=[]
def shot(pg, n): f=f'/tmp/s/P-{n}.png'; pg.screenshot(path=f); out.append(f)
try:
    with sync_playwright() as p:
        b = boot(p); A = page(b, errs, R); B = page(b, errs, R); onboard(A, name='Maya', born='1994'); onboard(B, name='Leo', born='1994', k=1, man=True); A.evaluate(SEED % 5); B.evaluate(SEED % 6)
        A.click('nav >> text=People'); A.wait_for_selector('text=Leo', timeout=30000); A.wait_for_timeout(400); shot(A,'swarm'); print('Maya sees Leo; link kinds', A.evaluate("[...__K.gossip().peers.values()].map(p=>p.link.kind).join()"))
        A.locator('.item', has_text='Leo').first.click(); A.wait_for_timeout(500); shot(A,'leo'); A.click('text=Say hello to Leo'); A.wait_for_timeout(200); shot(A,'flash'); A.fill('textarea', 'You also answered the lighthouse one. Why?'); A.click('button.btn:has-text("Send it")')
        B.wait_for_selector('text=Somebody says hello.', timeout=10000); shot(B,'toast'); B.locator('.toast').click(); B.wait_for_timeout(400); shot(B,'got'); B.fill('textarea','Because nobody rings the bell at a lighthouse.'); B.click('[aria-label="Send"]'); 
        A.wait_for_timeout(600); A.click('text=Open the conversation'); A.wait_for_selector('text=nobody rings the bell'); 
        # read my mind, both ways
        A.click('[aria-label="Ideas and games"]'); A.wait_for_timeout(300); shot(A,'tools'); A.click('text=Read my mind'); A.wait_for_timeout(200); A.click('text=Send the dare'); B.wait_for_selector('text=Take the dare'); B.click('text=Take the dare'); B.wait_for_timeout(300); shot(B,'mind')
        for i in range(5): B.wait_for_selector('.ans:not([disabled])'); B.locator('.ans').nth(i%4).click(); nx(B)
        for i in range(5): B.wait_for_selector('.ans:not([disabled])'); B.locator('.ans').nth((i+1)%4).click(); nx(B)
        A.wait_for_selector('button:has-text("Guess")', timeout=8000); A.click('button:has-text("Guess")')
        for i in range(5): A.wait_for_selector('.ans:not([disabled])'); A.locator('.ans').nth(i%4).click(); nx(A)
        B.wait_for_selector('text=You read Maya', timeout=8000); A.wait_for_selector('text=You read Leo'); print('mind game:', A.locator('text=You read Leo').inner_text(), '| reads', A.evaluate("JSON.stringify(__K.S.reads)")[:90], B.evaluate("JSON.stringify(__K.S.reads)")[:90])
        # a letter written long ago
        A.evaluate("window.__back()"); A.evaluate("window.__back()"); A.evaluate("window.__K.setMe({letter:{x:'I do not know your name yet, but I hope you also check twice that the door is locked, and laugh about it.',at:Date.now()-86400000*96}})"); A.click('nav >> text=Letters'); A.wait_for_timeout(300); shot(A,'mail'); A.locator('.item', has_text='Leo').click(); A.click('[aria-label="Ideas and games"]'); A.click('text=Give them your letter'); A.wait_for_timeout(200); A.click('text="Give it"'); B.wait_for_selector('text=before knowing you existed'); 
        for i in range(6): A.fill('textarea', f'message {i}: '+['so','tell me','what did','you do','after the','party?'][i]); A.click('[aria-label="Send"]'); B.fill('textarea', ['I left','through the window','(ground floor)','and walked','until','it was light'][i]); B.click('[aria-label="Send"]'); A.wait_for_timeout(80)
        B.wait_for_timeout(500); shot(B,'chat'); B.evaluate("[...document.querySelectorAll('.msg.letter')].find(e=>e.offsetWidth).scrollIntoView({block:'center'})"); B.wait_for_timeout(200); shot(B,'letter'); print('asks how close it feels:', B.locator('text=How close do you two feel').count()); B.locator('input[type=range]').evaluate("e=>{e.value=5;e.dispatchEvent(new Event('input',{bubbles:true}))}"); B.click('button:has-text("That\'s it")'); print('taste learned:', B.evaluate("__K.S.me.taste.filter(x=>x).length"), 'dials')
        # hold the light together
        for x in (A,B): x.evaluate("window.__back();window.__back();window.__back()"); x.click('nav >> text=Tonight')
        for x in (A,B): x.evaluate("(__K.S.flags.more=1,__K.bump())"); x.wait_for_timeout(200); x.locator('[aria-label="Hold your light"]').scroll_into_view_if_needed(); bb=x.locator('[aria-label="Hold your light"]').bounding_box(); x.mouse.move(bb['x']+40,bb['y']+40); x.mouse.down()
        A.wait_for_timeout(2600); shot(A,'hold'); print('hold:', A.locator('text=Someone is holding theirs too').count(), B.locator('text=Someone is holding theirs too').count()); A.mouse.up(); B.mouse.up()
        # in sync
        for x in (A,B): x.click('nav >> text=Play'); (x.click('text=All the games') if not x.locator('text=Lights out').count() else None); x.locator('text=Lights out').click()
        A.wait_for_timeout(26000); print('lights:', A.locator('h2').inner_text(), '|', B.locator('h2').inner_text()); 
        # blocked for good
        B.evaluate("window.__back()"); B.evaluate("__K.block([...__K.S.people.values()].find(p=>!p.fake).id)"); B.wait_for_timeout(300); print('after block, B knows', B.evaluate("__K.real().length")); b.close()
finally: srv.kill(); rel.kill(); print('errors:', [e for e in errs if '404' not in e][:8])
from PIL import Image
o=Image.new('RGB',(5*330,((len(out)+4)//5)*708),(40,40,40))
for i,f in enumerate(out): im=Image.open(f).convert('RGB').resize((324,701)); o.paste(im,((i%5)*330+3,(i//5)*708+3))
o.save('/tmp/s/pair.jpg',quality=86)
