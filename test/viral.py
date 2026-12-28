import sys, time, subprocess, json, base64; sys.path.insert(0,'/home/claude/cocuyo/test'); from walk import *
from PIL import Image; import io
srv = subprocess.Popen([sys.executable,'-m','http.server','8124','-d','/tmp/dev'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.7); errs=[]; out=[]
SEED = "(async()=>{const C=window.__K; const {synth,rng}=C.E; const a=synth(C.engine(),rng(%d),{share:.4}).ans; for(const q in a) if(!C.S.me.ans[q]) C.S.me.ans[q]={...a[q],w:Math.min(3,a[q].w)}; C.rebuild(); C.persist(); C.publish(true); C.bump(); await C.flush();})()"
def shot(pg, n): f=f'/tmp/s/V-{n}.png'; pg.screenshot(path=f); out.append(f)
try:
    with sync_playwright() as p:
        b = boot(p); A = page(b, errs); onboard(A); A.evaluate(SEED % 5)
        # campfire with four people
        A.click('nav >> text=Play'); A.click('.tile:has-text("Campfire")'); A.wait_for_timeout(200); 
        for k,n in enumerate(['Leo','Ines']): A.locator('input').nth(k+1).fill(n)
        A.click('text=Add someone'); A.locator('input').nth(3).fill('Sam'); shot(A,'camp1'); A.click('text=Light the fire')
        import random; random.seed(3)
        for i in range(4):
            if i==1: shot(A,'camp2')
            A.wait_for_timeout(150); A.locator('button.btn').first.click()
            for q in range(7): A.wait_for_timeout(200); (shot(A,'camp3') if i==1 and q==2 else None); A.locator('.ans').nth(random.choice([0,0,1,1,2,3])).click(); nx(A,60)
        A.wait_for_timeout(400); seen=0
        for k in range(12):
            t = A.locator('.page').first.inner_text()
            if 'What the fire saw' in t: break
            if k in (0,1,3): shot(A,f'fire{k}')
            for lab in ['Tell us','Hm','Same word!']:
                if A.locator(f'button.btn:has-text("{lab}")').count(): A.locator(f'button.btn:has-text("{lab}")').first.click(); break
            A.wait_for_timeout(250); (shot(A,f'fire{k}b') if k in (0,3) else None); A.locator('button.btn:has-text("Next")').first.click(); A.wait_for_timeout(200)
        A.wait_for_timeout(300); shot(A,'end'); A.locator('.item', has_text='Ines').click(); A.wait_for_timeout(300); shot(A,'take')
        seed = A.evaluate("(()=>{const q=document.querySelector('svg[role=img]');return !!q})()"); print('campfire finished; take-home code shown:', seed)
        # a copy with a note, a dare and Ines's creature sealed inside
        g = A.evaluate("(()=>{const K=window.__K; const s={n:'Ines',a:[[0,1,3,2],[5,2,4,1],[9,0,1,1]]}; return K.b64(K.giftBytes({...K.makeGift({note:'You were right about the lighthouse.',dare:true}),s}))})()"); print('gift payload bytes', len(base64.b64decode(g)))
        code = A.evaluate("window.__K.myQr()")
        c = b.new_context(viewport={'width':W,'height':H}, device_scale_factor=2, has_touch=True, is_mobile=True); I = c.new_page(); I.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)[:300])); I.add_init_script(f"window.__opts={{net:false}}; window.CocuyoNative={{getGift(){{return '{g}'}},vibrate(){{}},ready(){{}},version(){{return '3.0'}},device(){{return ''}},kept(){{return ''}},keep(){{}},shareImage(b,t){{window.__img=b;window.__txt=t}},shareText(t){{window.__txt=t}},watch(){{}},lanStart(){{}},notify(){{}}}}"); I.goto('http://localhost:8124/index.html'); I.wait_for_selector('.btn'); I.wait_for_timeout(500); shot(I,'gift0')
        I.click('button:has-text("Light up")'); I.click('text="1994"'); I.click('text=Continue'); I.click('text=Let it try')
        for i in range(8):
            if I.locator("text=It's mine").count(): break
            I.wait_for_selector('.ans:not(.sh)'); I.locator('.ans').nth(i%4).click(); I.wait_for_selector('.dock')
            if I.locator('.weigh.lit').count(): I.locator('.lamps button').nth(1).click()
            nx(I,300)
        I.click("text=It's mine"); print('name already filled from the campfire:', I.locator('input[type=text]').first.input_value()); I.click('text=A real friend'); I.click('text=Join the swarm'); I.click('text=Later'); I.wait_for_timeout(700); shot(I,'gift1'); I.click('text=A dare')
        for i in range(5): I.wait_for_selector('.ans:not([disabled])'); I.locator('.ans').nth(i%4).click(); nx(I)
        I.wait_for_timeout(300); shot(I,'gift2'); I.fill('textarea','I knew it!'); I.click('text=Send the result to'); I.wait_for_timeout(300); print('inviter known on new phone:', I.evaluate("__K.real().map(p=>p.u.name).join()"), '| outgoing mail', I.evaluate("__K.gossip().mail.size"))
        # share cards as real images
        for kind in ['me','odds']:
            I.evaluate("window.__img=null")
        for kind,sel in [('me','You'),]:
            I.evaluate("window.__back();window.__back()"); I.wait_for_timeout(300); I.click('nav >> text=You'); I.click('text=Show it off'); I.wait_for_function('window.__img', timeout=8000); open('/tmp/s/card-me.jpg','wb').write(base64.b64decode(I.evaluate('window.__img')))
        A.evaluate("window.CocuyoNative={shareImage(b,t){window.__img=b;window.__txt=t}}"); b.close()
        # camera scan: a fake camera shows Maya's code
        im = None; b2 = boot(p); pg = page(b2, errs); onboard(pg); pg.evaluate(SEED % 9); pg.click('nav >> text=You'); pg.click('text=My code'); pg.wait_for_timeout(500); pg.locator('svg[role=img]').screenshot(path='/tmp/s/qr.png'); b2.close()
        q = Image.open('/tmp/s/qr.png').convert('RGB'); q = q.resize((430,430)).rotate(4, expand=True, fillcolor=(30,60,50)); fr = Image.new('RGB',(1280,720),(30,60,50)); fr.paste(q,(420,130)); fr.save('/tmp/s/cam.png'); subprocess.run(['ffmpeg','-y','-loglevel','error','-loop','1','-i','/tmp/s/cam.png','-t','2','-r','10','-pix_fmt','yuv420p','/tmp/s/cam.y4m'],check=True)
        b3 = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--no-first-run','--disable-background-networking','--disable-sync','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/s/cam.y4m']); S = page(b3, errs, extra='cam'); onboard(S, name='Leo'); S.evaluate(SEED % 21); S.click('nav >> text=Swarm'); S.click('[aria-label="Scan someone\'s light"]'); S.wait_for_selector('text=You and Maya', timeout=15000); S.wait_for_timeout(3500); shot(S,'met'); print('camera scanned a full profile, no network:', S.evaluate("JSON.stringify(__K.real().map(p=>[p.u.name,Object.keys(p.u.ans).length,p.rec.met>0]))")); b3.close()
finally: srv.kill(); print('errors:', [e for e in errs if '404' not in e][:8])
o=Image.new('RGB',(6*330,((len(out)+5)//6)*708),(40,40,40))
for i,f in enumerate(out): im=Image.open(f).convert('RGB').resize((324,701)); o.paste(im,((i%6)*330+3,(i//6)*708+3))
o.save('/tmp/s/viral.jpg',quality=86)
