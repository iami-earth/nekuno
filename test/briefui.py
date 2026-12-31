# Short links on real pages: a door and a profile leave one phone as ten letters and arrive on phones that have never been here. With a small board of our own in between.
import sys,time,os,json,re; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from walk import *
PORT=os.environ.get('NEKPORT','8124'); BP=int(PORT)+300; W=int(os.environ.get('NEKW','393')); st=f'/tmp/briefui-{PORT}.jsonl'; errs=[]; bad=0; HERE=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def ok(n,v):
    global bad; print(('  ok   ' if v else '  FAIL ')+n,flush=True); bad+=not v
if os.path.exists(st): os.remove(st)
srv=subprocess.Popen([sys.executable,'-m','http.server',PORT,'-d','/tmp/dev'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); brd=subprocess.Popen(['node','board/server.mjs'],cwd=HERE,env={**os.environ,'PORT':str(BP),'STORE':st},stdout=subprocess.DEVNULL); time.sleep(1)
SHARE="window.__sh=[]; Object.defineProperty(navigator,'share',{value:async o=>{window.__sh.push(o)},configurable:true}); navigator.canShare=()=>false;"
try:
    with sync_playwright() as p:
        b=boot(p); base=f'http://localhost:{PORT}/index.html'
        def ph(url, net=True):
            c=b.new_context(viewport={'width':W,'height':700 if W>330 else 568},device_scale_factor=2,has_touch=True,is_mobile=True); pg=c.new_page(); pg.set_default_timeout(9000); pg.add_init_script("window.__opts={lang:'%s',relays:['ws://localhost:%d']%s};"%(LANG or 'en',BP,'' if net else ',net:false')+"window.RTCPeerConnection=undefined;"+SHARE); pg.on('pageerror',lambda e: errs.append(str(e)[:300])); pg.goto(url); pg.wait_for_selector('.ans, .btn, nav'); return pg
        shot=lambda X,n: X.screenshot(path=f'/tmp/s/brief-{LANG or "en"}-{W}-{n}.png')
        A=ph(base); onboard(A,name='Maya'); A.wait_for_timeout(600); k=A.evaluate("(()=>{const d=__K.openDoor('Velvet Thursday'); __go('showdoor',{k:d.k}); return d.k})()"); A.wait_for_timeout(1500); shot(A,'1door')
        A.locator('text="Send the link" >> visible=true').click(); A.wait_for_timeout(500); d=A.evaluate('window.__sh.pop()'); print('  ',d['url']); ok('a door leaves as ten letters', re.search(r'#[1-9A-HJ-NP-Za-km-z]{10}$',d['url']) is not None)
        A.evaluate('window.__back()'); A.evaluate("__go('code')"); A.wait_for_timeout(1500); shot(A,'2mine'); A.locator('text="Send as a link" >> visible=true').click(); A.wait_for_timeout(500); m=A.evaluate('window.__sh.pop()'); print('  ',m['url']); ok('and so does a profile', re.search(r'#[1-9A-HJ-NP-Za-km-z]{10}$',m['url']) is not None and m['url']!=d['url'])
        A.locator('text=Show the big one >> visible=true').click(); A.wait_for_timeout(300); shot(A,'3big')
        t=time.time(); B=ph(d['url']); B.wait_for_timeout(300); shot(B,'4newdoor'); ok(f'somebody new sees whose door it is ({time.time()-t:.1f} s)','Velvet Thursday' in B.inner_text('body') and 'Maya' in B.inner_text('body'))
        C=ph(m['url']); C.wait_for_timeout(300); shot(C,'5newlight'); ok('somebody new sees whose light it is','Maya' in C.inner_text('body')); ok('the letters are gone from the address', '#' not in C.url); onboard(C,name='Leo',nav=False); C.wait_for_timeout(700); shot(C,'6gift'); ok('and has it after the first six questions', C.evaluate("__K.real().map(p=>p.u.name).join()")=='Maya')
        C.evaluate("__K.S.gift=null; while(window.__back());") if False else None
        C.goto('about:blank'); C.goto(d['url']); C.wait_for_selector('.sheet'); shot(C,'7memberdoor'); ok('somebody who is already here gets the door at once','Velvet Thursday' in C.inner_text('.sheet'))
        # what hangs behind a profile keeps up with its owner
        A.evaluate("__K.setMe({line:'I collect the sounds of doors closing.'})"); A.wait_for_timeout(500); A.evaluate("__K.brief(__K.linkTo(__K.myQr()))"); A.wait_for_timeout(900); n=A.evaluate("(async c=>{const r=__K.readCode(await __K.openBrief(c)); return [r.u.name,r.u.line]})('%s')"%m['url'][-10:]); ok('the same link shows the new profile', n==['Maya','I collect the sounds of doors closing.'])
        g=ph(base+'#abcdefghij'); g.wait_for_timeout(900); shot(g,'8gone'); ok('letters that open nothing say so', g.locator('.toast').count()==1 and g.locator('.ans').count()>0)
        if LANG: raise SystemExit # the rest has no words in it
        O=ph(base,net=False); onboard(O,name='Off'); u=O.evaluate("__K.brief(__K.linkTo(__K.myQr()))"); ok('without a network the link carries everything itself', len(u)>200)
        dd=O.evaluate("__K.brief(__K.linkTo(__K.myCode?__K.myCode():'nekuno:BQAAAAAAAAAAAAAAAA'))"); ok('the key to a whole light is never hung up', 'https' not in dd or len(dd.split('#')[1])!=10)
        b.close()
finally: srv.kill(); brd.kill(); os.path.exists(st) and os.remove(st); print('errors',[e for e in errs if '404' not in e][:5]); print('all good' if not bad and not errs else f'{bad} failed')
sys.exit(1 if bad else 0)
