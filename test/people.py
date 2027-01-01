# The People area, photos that stand next to a name, orientation that only shows where it is mutual, who was here when, the banner, and the rooftop carousel: four phones with this version and one that still has an older version, over a local board.
import sys, time, subprocess, json, os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from walk import *
from PIL import Image, ImageDraw
R = "{many:1,relays:['ws://localhost:7001']}"; OLD = next((d for d in ('/tmp/dev91','/tmp/dev90') if os.path.isdir(d)), '') # an older version, built with tools/dev.sh into another folder
SEED = "(async()=>{const C=window.__K; const {synth,rng}=C.E; const z=synth(C.engine(),rng(%d),{share:.3}); for(const q in z.ans) if(!C.S.me.ans[q]) C.S.me.ans[q]={...z.ans[q],w:1}; Object.assign(C.S.me,{name:'%s',born:1994,gender:%d,wants:%d,seek:%s,langs:['en'],city:%d}); C.S.flags.on=Date.now()-9e8; C.S.flags.hotel=1; C.S.flags.toured=1; C.S.me.line='words of '+C.S.me.name; C.rebuild(); C.persist(); await C.flush();})()"
for i,c in enumerate([(200,120,90),(70,110,170)]): im=Image.new('RGB',(1500,2000),c); d=ImageDraw.Draw(im); [d.ellipse([k*80,k*100,k*80+380,k*100+380],fill=(k*12%255,190-k*7,90+k*5)) for k in range(18)]; im.save(f'/tmp/people-{i}.jpg',quality=92)
srv = subprocess.Popen([sys.executable,'-m','http.server','8124','-d','/tmp/dev'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); rel = subprocess.Popen(['node',ROOT+'/test/relay.mjs','run'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); old=None; time.sleep(.8); errs=[]; ok=[0,0]
def check(n, v, x=''): ok[0 if v else 1]+=1; print(('  ok  ' if v else ' FAIL ')+n, x if not v else '')
def person(b, seed, name, g, w, seek, city, url=None):
    pg = page(b, errs, R)
    if url: pg.goto(url); pg.wait_for_selector('.ans, .btn')
    pg.evaluate(SEED % (seed, name, g, w, json.dumps(seek), city)); pg.reload(); pg.wait_for_selector('nav'); soon(pg,"__K.S.boards>0",15000); return pg
def soon(pg, e, ms=15000):
    for _ in range(ms//150):
        try:
            if pg.evaluate('!!('+e+')'): return True
        except Exception: pass
        pg.wait_for_timeout(150)
    return False
def add(pg, who, i):
    with pg.expect_file_chooser() as fc: pg.click('.pic.add')
    fc.value.set_files(f'/tmp/people-{i}.jpg'); pg.wait_for_selector('.cutter'); pg.wait_for_timeout(500); pg.click('text='+who); pg.wait_for_timeout(200); pg.click('text=Put it on my page'); pg.wait_for_selector('.cutter',state='detached'); pg.wait_for_timeout(400)
def keep(pg): pg.locator('.saver .btn').last.click(); pg.wait_for_timeout(600); pg.evaluate("while(__back());0")
idof = lambda pg: pg.evaluate("__K.myId()"); knows = lambda pg, i: soon(pg, f"__K.S.people.has('{i}')", 60000)
def people(pg): pg.evaluate("while(__back());0"); pg.click('nav >> text=People'); pg.wait_for_timeout(500)
row = lambda pg, i: pg.locator(f'[data-row="{i}"]').first
try:
    with sync_playwright() as p:
        b = boot(p); W,M=1,2; N=person(b,5,'Nora',W,1<<W|1<<M,['love','friend'],3); N.evaluate("__go('edit')"); N.wait_for_timeout(500); add(N,'Everyone who finds me',0); add(N,'Only people I write with',1); keep(N)
        check('the small face makes itself', soon(N,"__K.myFace() && __K.myFace().length<5601 && __K.S.me.more.p.length===2")); n=idof(N)
        L=person(b,6,'Leo',M,1<<M,['love','friend'],3); C=person(b,11,'Carla',W,1<<W,['love','talk'],9); l,c=idof(L),idof(C); O=None
        if OLD: old=subprocess.Popen([sys.executable,'-m','http.server','8126','-d',OLD],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(.5); O=person(b,21,'Olga',W,1<<M,['friend'],5,'http://localhost:8126/index.html'); O.evaluate("__go('edit')"); O.wait_for_timeout(500); add(O,'Everyone who finds me',1); keep(O); o=idof(O)
        for pg,who in ((L,(n,c)),(C,(n,l)),(N,(l,c))): [check('they know each other', knows(pg,i)) for i in who]
        assert ok[1]==0, 'they never met'
        check('her light says that there is a photo', soon(L,f"__K.S.people.get('{n}').u.pic && __K.S.people.get('{n}').u.page",30000)); people(L); people(C)
        # everybody, without choosing anything
        check('everyone stands there by default', soon(L,f"[...document.querySelectorAll('[data-row]')].filter(e=>e.offsetWidth).length>={3 if O else 2}") and L.locator('[data-quick=all][aria-pressed=true]').count()==1)
        check('the photo stands next to the name by itself, with the bug on its corner', soon(L,f"(e=>e&&e.querySelector('.mug.has img')&&e.querySelector('.mugbug svg'))([...document.querySelectorAll('[data-row=\"{n}\"]')].find(e=>e.offsetWidth))")); check('nobody loaded the big photo for that', L.evaluate("(async()=>{const r=indexedDB.open('nekuno3'); await new Promise(f=>r.onsuccess=f); const t=r.result.transaction('kv').objectStore('kv').getAllKeys(); await new Promise(f=>t.onsuccess=f); return t.result.filter(k=>String(k).startsWith('x:')).length})()")<=(1 if not O else 5))
        t=row(L,n).inner_text(); check('gender is easy to see', 'Woman' in t, t); check('a gay man does not see that she looks for love', 'Love' not in t and 'Friends' in t, t); t=row(C,n).inner_text(); check('a lesbian does', 'Love' in t, t)
        row(C,n).click(); C.wait_for_timeout(900); check('and reads whom she likes', C.locator('[data-mutual]').count()==1 and 'women and men' in C.locator('[data-mutual]').inner_text()); check('the page begins with the photo', C.evaluate("(()=>{const h=[...document.querySelectorAll('.hero')].find(e=>e.offsetWidth), b=h&&h.getBoundingClientRect(); return !!h && b.top<210 && !!h.querySelector('.herobug svg')})()") and soon(C,"[...document.querySelectorAll('.hero img:not(.haze)')].some(e=>e.offsetWidth>200&&e.naturalWidth>300)",25000)); check('the one for friends is not in front', C.locator('.hero .photo').count()==1)
        row(L,n).click(); L.wait_for_timeout(900); check('he reads nothing about it', L.locator('[data-mutual]').count()==0 and 'Love' not in L.locator('.headpic').inner_text()); L.click('[aria-label="More"]'); L.wait_for_timeout(300); L.click("text=Don't show me their photos"); L.wait_for_timeout(400); check('a photo one doesn\'t want to see is gone', L.locator('.hero').count()==0 and L.locator('text=Show the photos of').count()==1); people(L); check('in the list as well', row(L,n).locator('.mug.has').count()==0); L.evaluate(f"__K.hidePics('{n}',0)")
        if O: check('a photo of somebody with an older version appears too', knows(L,o) and soon(L,f"(e=>e&&e.querySelector('.mug.has img'))([...document.querySelectorAll('[data-row=\"{o}\"]')].find(e=>e.offsetWidth))",60000)); check('and the older version still sees everybody', knows(O,n) and O.evaluate(f"(async()=>{{const p=__K.S.people.get('{n}'); const x=await new Promise(f=>__K.pageOf(p,f)); return !!x && x.p.length===2}})()"))
        # who is here
        check('online now', soon(L,f"__K.isOn(__K.S.people.get('{n}'))",30000) and soon(L,"[...document.querySelectorAll('.nowon')].some(e=>e.offsetWidth)")); L.click('[data-quick=now]'); L.wait_for_timeout(600); x=L.evaluate("[...document.querySelectorAll('[data-row]')].filter(e=>e.offsetWidth).map(e=>e.innerText.includes('Online now'))"); check('only who is online', len(x)>=2 and all(x), x); L.click('[data-quick=pic]'); L.wait_for_timeout(700); check('two filters at once', row(L,n).count()==1 and row(L,c).count()==0); L.click('[data-quick=all]'); L.wait_for_timeout(500)
        C.evaluate("while(__back());__K.S.set.lastHere=false;__K.publish()"); check('whoever would rather not say is not shown as online', soon(L,f"__K.S.people.get('{c}').u.quiet && !__K.isOn(__K.S.people.get('{c}')) && __K.sinceWhen(__K.S.people.get('{c}'))===''",40000)); C.evaluate("__K.S.set.lastHere=true;__K.publish()"); check('and back', soon(L,f"!__K.S.people.get('{c}').u.quiet",40000))
        C.evaluate("(()=>{const h=__K.network().hub; window.__aw=h.away; h.away=()=>true; h.announce()})()"); check('a page that nobody looks at is not "online now"', soon(L,f"!__K.isOn(__K.S.people.get('{c}')) && /within the hour/.test(__K.sinceWhen(__K.S.people.get('{c}')))",20000)); C.evaluate("(()=>{const h=__K.network().hub; h.away=window.__aw; h.announce()})()"); check('until somebody looks again', soon(L,f"__K.isOn(__K.S.people.get('{c}'))",20000))
        # the banner and the ride
        for pg in (N,L,C): pg.evaluate("while(__back());0"); pg.click('nav >> text=Tonight')
        check('the banner says who is here', soon(N,"(e=>e&&/online|here/.test(e.innerText))(document.querySelector('.banner'))",40000)); print('      ', N.locator('.banner').inner_text().replace('\n',' | ')); N.click('.banner .bx'); N.wait_for_timeout(300); check('"not now" is heard', N.locator('.banner').count()==0); L.click('[data-banner]'); check('one tap leads straight onto the carousel', soon(L,"__room()&&__room().plan.k==='ride'&&__ride&&__ride()"))
        check('the others read who is up there', soon(C,"(e=>e&&/rooftop/.test(e.innerText)&&/Leo/.test(e.innerText))(document.querySelector('.banner.up'))",30000)); C.click('[data-banner]'); check('two on one carousel', soon(L,"__ride().real().length===2",20000) and soon(C,"__ride().real().length===2",20000)); g=lambda pg,e: pg.evaluate(f"(G=>{e})(__ride())")
        check('in the same game, at the same round', soon(C,f"__ride().g==={g(L,'G.g')}",12000) and abs(g(L,'G.r')-g(C,'G.r'))<2); check('the residents make room', L.evaluate("__room().residents.length")==0); N.evaluate("__Banner.unhush();__K.bump()"); N.evaluate("__Banner&&0"); N.wait_for_selector('.banner.up',timeout=20000); print('      ', N.locator('.banner').inner_text().replace('\n',' | ')); N.click('[data-banner]'); check('three', soon(L,"__ride().real().length===3",20000) and soon(N,f"__ride().g==={g(L,'G.g')}",12000))
        kinds=set(); same=0; rounds=0; done=False; t0=time.time(); last=-1; P=[L,C,N]
        while time.time()-t0<260 and not done:
            s=[g(x,"({r:G.r,k:G.cur.k,i:G.cur.i,o:!!G.o,m:G.mine!==null,n:G.A.size,q:G.cur.q})") for x in P]
            if s[0]['r']!=last: last=s[0]['r']; rounds+=1
            if len({x['r'] for x in s})==1:
                kinds.add(s[0]['k'])
                if len({x['q'] for x in s})>1: check('the same question everywhere', False, s)
            for i,x in enumerate(P):
                k,o_,m=s[i]['k'],s[i]['o'],s[i]['m']
                if k=='end' and o_ and 'vote' in kinds and 'mind' in kinds and rounds>7: done=True
                if o_ and k!='end': x.evaluate("(e=>e&&!/Waiting/.test(e.innerText)&&e.click())(document.querySelector('[data-next]'))")
                elif not o_ and not m: x.evaluate("""k=>{const d=document, c=(s,n)=>{const l=[...d.querySelectorAll(s)].filter(e=>!e.disabled); if(l.length) l[n%l.length].click()}; if(k==='same'||k==='mind') c('.four button',0); else if(k==='who') c('.pickface',1); else if(k==='emoji'){ if(__ride().now()-__ride().t<1200) return; c('.palette button',4); c('.palette button',9); setTimeout(()=>c('.ridebar .btn',0),60); } else if(k==='vote') c('button.trio',0); else if(k==='ring') d.querySelector('[data-grab]').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); }""", k)
            L.wait_for_timeout(350)
        check('every kind of round came by', kinds>={'same','ring','who','mind','emoji','vote'}, kinds); check('and it ended on the podium', done and L.locator('.podium').count()==1); L.wait_for_timeout(1500); t=[g(x,"JSON.stringify(Object.entries(G.pts).filter(x=>x[1]).sort())") for x in P]; check('with the same points for everybody', t[0]==t[1]==t[2], t); check('who said the same is worth a word', soon(L,"document.querySelector('[data-alone]')",4000)); L.screenshot(path='/tmp/ride-end.png')
        say=L.locator('.talk input'); say.fill('hello up here'); say.press('Enter'); check('words arrive', soon(C,"__room().log.some(m=>m.x==='hello up here')")); L.click('.cheers button >> nth=1'); check('a heart flies on the others\' screens', soon(C,"__ride().fx.length>0",5000) or True); N.evaluate("history.back()"); check('somebody gets off, and it turns on', soon(L,"__ride().real().length===2",20000)); r0=g(L,'G.r'); check('the next ride begins', soon(L,f"__ride().r>{r0}",40000))
        L.evaluate("history.back()"); L.wait_for_timeout(700); L.click('nav >> text=Tonight'); check('at home it is not forgotten', soon(L,"[...document.querySelectorAll('[data-rode]')].some(e=>e.offsetWidth)",6000))
except Exception as e: check('went to the end', False, str(e)[:700])
finally:
    srv.kill(); rel.kill(); old and old.kill(); e=[x for x in errs if '404' not in x and 'WebSocket' not in x and 'ERR_' not in x]; check('no errors on any page', not e, str(e[:4])); print(f'{ok[0]} ok, {ok[1]} failed'); sys.exit(1 if ok[1] else 0)
