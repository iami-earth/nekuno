# Every page on a small, old phone (360 x 592) and on a tiny window: nothing sticks out sideways, nothing you need to press is out of reach.
# With "big": the same with the phone's text size at 130 %, the most this app follows.
import sys, time, subprocess, json, re, shutil; sys.path.insert(0,'/home/claude/cocuyo/test'); from walk import *
BIG='big' in sys.argv; ROOT='/tmp/dev'
if BIG: # the way Android's text zoom works: every font grows, nothing else does
    ROOT='/tmp/devbig'; shutil.rmtree(ROOT, ignore_errors=True); shutil.copytree('/tmp/dev', ROOT)
    for f in ('style.css','app.js','index.html'): s=open(f'{ROOT}/{f}').read(); open(f'{ROOT}/{f}','w').write(re.sub(r'(font(?:-size)?:\s*[^;}"\'`]*?)(\d+(?:\.\d+)?)px', lambda m: m[1]+f'{float(m[2])*1.3:.2f}px', s))
srv = subprocess.Popen([sys.executable,'-m','http.server','8124','-d',ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.7); errs=[]; bad=[]; seen=0
FILL = """(async()=>{const C=__K,{synth,rng}=C.E,r=rng(5),L=__lib.light,X=__lib.crypto; const me=synth(C.engine(),rng(77),{share:.45}); for(const q in me.ans) if(!C.S.me.ans[q]) C.S.me.ans[q]={...me.ans[q],w:Math.min(3,me.ans[q].w)}; for(let i=0;i<14;i++) C.S.me.kept[i*7]=i%4?2:3; C.setMe({line:'I collect the sounds of doors closing in old hotels.',free:7,give:[1,4],need:[2],plans:[[0,'Ramen at the place with no sign, Thursday']]}); C.rebuild(); const d=C.openDoor('Festival de la Luz del Fin del Mundo'),key=Uint8Array.from(d.k.match(/../g).map(x=>parseInt(x,16))); const N=['Leonardo Maximiliano','Zoë','Ines','Anastasia-Katharina','Bo','Tomo','Mireille','Aarav'];
 for(let i=0;i<8;i++){ const z=synth(C.engine(),r,{share:.4}),sk=X.newSecret(),t=crypto.getRandomValues(new Uint8Array(24)); t.set(__gos.doorTag(key,X.pub(sk)),0); C.gossip().addLight(L.pack({name:N[i],born:1970+i*4,gender:1+i%2,seek:['friend','love'],city:i*9,langs:['en','es'],line:i%2?'Introvert in a family of eleven, professional apologiser to houseplants.':'Hi.',ans:z.ans,kept:{0:2,7:2,14:3},tags:t,free:7,give:[2],need:[1],prompts:[[1,'A very long reply that goes on for a while, to see what happens when people actually write something.']],plans:[[i%6,'Something with a rather long title that needs two lines at least']]},sk)); }
 await new Promise(f=>setTimeout(f,1200)); const id=C.real()[0].id; C.S.chats[id]={msgs:[{i:'1',t:'flash',x:'Hello there',at:Date.now()-9e5},{i:'2',t:'msg',me:1,x:'Hi! '.repeat(30),at:Date.now()-8e5,ok:2},{i:'3',t:'see',s:1,g:'aabbccdd',x:'You listen as if it cost nothing.',at:Date.now()-7e5},{i:'4',t:'bunch',f:[3,7,12,20],x:'for you',at:Date.now()-6e5},{i:'5',t:'yes',ks:[2],at:Date.now()-5e5},{i:'6',t:'deck',g:'aabbcc001122',d:'us',at:Date.now()-4e5}],unread:2,state:'open',at:Date.now()-4e5}; C.S.veil[id]={want:{friend:1},hit:{2:'yes'},open:{}}; C.S.decks['ddeeff.'+id]={g:'ddeeff',d:'us',id,by:'me',me:{deal:[],yes:[4,7,15]},hit:[4,7,15],at:Date.now()}; C.S.jar=[{i:'a',by:id,n:'Zoë',x:'You make rooms warmer.',at:Date.now()}]; C.persist(); C.bump(); return {id,k:d.k} })()"""
MEASURE = """(()=>{const W=innerWidth,H=innerHeight,o=[],P=[...document.querySelectorAll('.page')].find(e=>e.offsetWidth)||document.querySelector('#app>*'),name=e=>(e.getAttribute('aria-label')||e.innerText||e.className||e.tagName).toString().trim().slice(0,34); if(!P) return ['no page']; if(document.documentElement.scrollWidth>W+1) o.push('page wider than the screen: '+document.documentElement.scrollWidth); if(P.scrollWidth>P.clientWidth+1) o.push('content wider than the page by '+(P.scrollWidth-P.clientWidth));
 const scr=e=>{for(let x=e.parentElement;x;x=x.parentElement){const s=getComputedStyle(x);if(/(auto|scroll)/.test(s.overflowX+s.overflowY)&&x!==document.documentElement) return x} return null}; for(const e of document.querySelectorAll('button,input,textarea,h1,h2,h3,p')){const b=e.getBoundingClientRect(); if(!b.width||!b.height||getComputedStyle(e).visibility==='hidden'||e.closest('.toast,.scrollx,.scene,svg,.mesh,.pond')) continue; if((b.right>W+1.5||b.left<-1.5)&&!e.closest('[style*="position: absolute"],[style*="position:absolute"]')) o.push('sticks out: '+name(e)+' '+Math.round(b.left)+'..'+Math.round(b.right)); if(e.tagName==='BUTTON'&&b.top>H-4){const s=scr(e); if((!s||s.scrollHeight<=s.clientHeight+1)&&!e.closest('.walk')) o.push('out of reach: '+name(e))} if(e.scrollWidth>e.clientWidth+3&&/^(BUTTON|H1|H2|H3)$/.test(e.tagName)&&getComputedStyle(e).textOverflow!=='ellipsis'&&getComputedStyle(e).overflow==='hidden') o.push('text cut: '+name(e)) } return [...new Set(o)].slice(0,6)})()"""
out=[]
try:
    with sync_playwright() as p:
        b=boot(p)
        SIZES=[(393,790),(360,660)] if BIG else [(360,592),(320,533)]
        for w,h in SIZES:
            pg=page(b, errs, w=w, h=h); pg.set_default_timeout(5000); onboard(pg); ids=pg.evaluate(FILL); i,k=ids['id'],ids['k']; pg.wait_for_timeout(500)
            def look(n, wait=350, shot=True):
                global seen
                pg.wait_for_timeout(wait); r=pg.evaluate(MEASURE); seen+=1
                if r: bad.append((w,n,r)); print(f'  {w}px {n}:', r)
                if shot and w==SIZES[0][0]: f=f'/tmp/s/T-{n}.png'; pg.screenshot(path=f); out.append(f)
            def go(n, page_, args='{}', wait=350, then=None, back=1):
                pg.evaluate(f"__go('{page_}',{args})"); look(n, wait)
                if then:
                    for m,act in then:
                        try: act(); look(m, 500)
                        except Exception as e: bad.append((w,m,'could not get there')); print('  could not get to', m, str(e).split('\n')[0][:90])
                pg.evaluate("(()=>{for(let i=0;i<4;i++)if(document.querySelector('nav')===null||document.querySelector('.sheet'))window.__back()})()"); pg.wait_for_timeout(120)
            for t in ['Tonight','Play','Swarm','Letters','You']: pg.click(f'nav >> text={t}'); look(t.lower(), 600)
            pg.click('nav >> text=Swarm'); pg.click('.segs >> text=Invitations'); look('invitations'); pg.click('.segs >> text=Doors'); look('doors'); pg.click('.segs >> text=People'); pg.click('[aria-label="Filters"]'); look('filters',500); pg.evaluate('window.__back()')
            go('walk','walk','{}',700,[('walk2',lambda: pg.click('text=Pick it'))]); go('garden','garden'); go('hunt','hunt','{}',600,[('hunt2',lambda: pg.click('text=Go looking'))]); go('decks','decks',f"{{id:'{i}'}}"); go('cards','cards',f"{{d:'us',id:'{i}'}}"); go('opened','opened',f"{{k:'ddeeff.{i}'}}"); go('see','see',f"{{id:'{i}'}}"); go('both','both',f"{{id:'{i}'}}",600); go('jar','jar'); go('tosee','toSee'); go('door','door',f"{{k:'{k}'}}",800); go('tables','tables',f"{{k:'{k}'}}",900); go('inside','inside',f"{{k:'{k}'}}",500); go('plans','plans'); go('swaps','swaps'); go('give','give'); go('hand','hand',"{t:'a copy',plain:1}"); go('handdoor','hand',f"{{door:'{k}',t:'the key'}}"); go('person','person',f"{{id:'{i}'}}",600,[('wish',lambda: pg.locator('button:has-text("secret")').first.click())] if False else None); go('chat','chat',f"{{id:'{i}'}}",500,[('tools',lambda: pg.click('[aria-label="Ideas and games"]'))]); go('deck','deck','{}',900,[('answered',lambda: (pg.locator('.ans').first.click(), pg.wait_for_selector('.dock'))),('rings',lambda: pg.click('text=Who says what?'))]); go('night','night','{}',900); go('settings','settings'); go('edit','edit'); go('answers','answers'); go('notes','notes'); go('forge','forge'); go('nets','nets'); go('code','code'); go('letter','letter'); go('lights','lights','{}',600); go('camp','camp'); go('mindnew','mindnew',f"{{id:'{i}'}}"); go('scan','scan'); go('safe','safe','{}',400,[('safe2',lambda: pg.click('text=Tap to see them'))]); go('move','move'); go('return','return','{}',300,[('typing',lambda: pg.fill('textarea','Two sleepy pigeons blaim a sandy sp'))]); go('seek','seek','{ent:new Uint8Array(12)}',800); go('check','check','{}',7500); go('redo','redo','{q:+Object.keys(__K.S.me.ans)[3]}'); go('blank','blank',f"{{id:'{i}'}}",500); pg.context.close()
        b.close()
finally: srv.kill(); print(seen, 'pages measured,', len(bad), 'with something to fix; errors:', [e for e in errs if '404' not in e][:6])
from PIL import Image
for s in range(0,len(out),16):
    L=out[s:s+16]; o=Image.new('RGB',(8*248,2*(400+6)),(40,40,40))
    for n,f in enumerate(L): o.paste(Image.open(f).convert('RGB').resize((243,400)),((n%8)*248+2,(n//8)*406+3))
    o.save(f'/tmp/s/small{s//16}.jpg',quality=88)
print(len(out),'pictures')
