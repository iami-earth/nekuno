# A phone that knows 3,000 people, on a processor slowed down six times.
import sys, time, subprocess; sys.path.insert(0,'/home/claude/cocuyo/test'); from walk import *
srv = subprocess.Popen([sys.executable,'-m','http.server','8124','-d','/tmp/dev'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.7); errs=[]
FILL = """(async n=>{const C=__K,{synth,rng}=C.E,r=rng(5),L=__lib.light,X=__lib.crypto; const t=performance.now(); for(let i=0;i<n;i++){ const z=synth(C.engine(),r,{share:.35}); C.gossip().addLight(L.pack({name:'P'+i,born:1970+i%35,seek:['friend','love'],city:i%300,langs:['en'],line:'number '+i,ans:z.ans,kept:Object.fromEntries((z.kept||[]).slice?(z.kept||[]).slice(0,20).map(k=>[k,2]):Object.keys(z.kept).slice(0,20).map(k=>[k,2])),free:i%5?null:{day:i%7,time:i%4,plan:i%6}},X.newSecret())); if(i%40===39) await new Promise(f=>setTimeout(f)); } return [C.S.people.size, performance.now()-t|0] })"""
def freeze(pg, what): l=sorted(pg.evaluate('__long'),reverse=True); print(f'   {what}: longest freezes (ms)', l[:6], 'of', len(l)); pg.evaluate('__long.length=0')
try:
    with sync_playwright() as p:
        b=boot(p); pg=page(b, errs); onboard(pg); print('stored', pg.evaluate(FILL+'(3000)')); pg.wait_for_timeout(1500); pg.evaluate("__K.flush()"); pg.evaluate("(()=>{const {synth,rng}=__K.E; const z=synth(__K.engine(),rng(8),{share:.4}); for(const q in z.ans) if(!__K.S.me.ans[q]) __K.S.me.ans[q]={...z.ans[q],w:2}; __K.rebuild(); __K.persist(); return __K.flush()})()")
        cdp=pg.context.new_cdp_session(pg); cdp.send('Emulation.setCPUThrottlingRate',{'rate':6}); t=time.time(); pg.reload(); pg.wait_for_selector('nav'); print('6x slower processor: usable %.1fs after opening with 3,000 people stored'%(time.time()-t))
        pg.evaluate("(()=>{window.__long=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>__long.push(e.duration|0))).observe({entryTypes:['longtask']})})()"); t=time.time(); pg.wait_for_function('__K.S.best && __K.S.people.size>2900', timeout=120000); print('best person known after %.1fs'%(time.time()-t)); t=time.time(); pg.click('nav >> text=Swarm'); pg.wait_for_selector('.item'); print('first results after %.1fs'%(time.time()-t)); pg.wait_for_timeout(9000); freeze(pg,'learning and ranking in the background')
        t=time.time(); pg.click('text=Invitations'); pg.wait_for_timeout(300); print('invitations in %.1fs'%(time.time()-t)); freeze(pg,'invitations'); t=time.time(); pg.click('nav >> text=Tonight'); pg.wait_for_timeout(1200); freeze(pg,'tonight, with one introduction')
        for name,sel,wait in [("a question","text=Potoo's questions",'.ans'),('the night walk','text=The night walk','text=Pick it'),('the hunt','text=The hunt','text=Go looking')]:
            pg.click('nav >> text=Play') if pg.locator('nav').count() else None; pg.wait_for_timeout(300); pg.evaluate('__long.length=0'); t=time.time(); pg.locator('.page').locator(sel).first.click(); pg.wait_for_selector(wait); print('%s ready in %.2fs'%(name,time.time()-t)); pg.locator(wait).first.click(); pg.wait_for_timeout(3000); freeze(pg,name)
            if name=='a question': t=time.time(); pg.click('text=Who says what?'); pg.wait_for_selector('.sheet'); print('who says what in %.2fs'%(time.time()-t)); pg.wait_for_timeout(1200); freeze(pg,'who says what'); pg.evaluate('window.__back()')
            for _ in range(3):
                if not pg.locator('nav').count(): pg.evaluate('window.__back()'); pg.wait_for_timeout(200)
        b.close()
finally: srv.kill(); print('errors:', [e for e in errs if '404' not in e][:5])
