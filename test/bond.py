# Secret yeses, hidden answers, secret cards and letters between real browsers, over local stand-ins for the public boards.
import asyncio, subprocess, sys, json, time
from playwright.async_api import async_playwright
R = json.dumps(['ws://localhost:7001','mqtt+ws://localhost:7003/mqtt','ws://localhost:7002'])
async def until(pg, js, s=25):
    for _ in range(s*5):
        if await pg.evaluate(js): return True
        await asyncio.sleep(.2)
    return False
async def main():
    subprocess.run(['npx','esbuild','test/harness.js','--bundle','--format=iife','--outfile=/tmp/b/web/harness.js','--log-level=warning'], check=True); subprocess.run(['cp','test/harness.html','/tmp/b/web/'])
    rel = subprocess.Popen(['node','test/relay.mjs','run'], stdout=subprocess.PIPE); srv = subprocess.Popen([sys.executable,'-m','http.server','8123','-d','/tmp/b/web'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1.2); ok = True; errs = []
    def check(name, v, extra=''):
        nonlocal ok; ok = ok and bool(v); print(('  ok  ' if v else ' FAIL ')+name, extra)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns']); P=[]; I=[]
            for i in range(4):
                c = await b.new_context(); pg = await c.new_page(); pg.on('console', lambda m, i=i: errs.append(f'[{i}] {m.text[:200]}') if m.type in ('error','warning') and '404' not in m.text else None); pg.on('pageerror', lambda e: errs.append(str(e))); await pg.goto('http://localhost:8123/harness.html'); P.append(pg)
            for i in range(3): I.append(await P[i].evaluate(f'boot({i},{R},{i+5})'))
            A,B,C,E = P; a,bb,c = I
            check('three browsers know each other', all([await until(x, 'C.S.people.size>=2') for x in P[:3]]))
            await asyncio.sleep(8) # the automatic empty comparison between connected phones
            print('   empty hands compared:', await A.evaluate('Object.values(C.S.veil).filter(v=>v.done).length'), 'found nothing:', await A.evaluate('Object.values(C.S.veil).every(v=>!Object.keys(v.hit).length)'))
            t=time.time(); await A.evaluate(f'B.wish("{bb}",{{friend:1,love:1}}); B.wish("{c}",{{love:1}})'); await asyncio.sleep(1.5); check('one-sided yes stays invisible', await B.evaluate(f'!B.mutual("{a}").length && !(C.S.chats["{a}"]||{{msgs:[]}}).msgs.length'))
            await B.evaluate(f'B.wish("{a}",{{friend:1,roam:1}})'); r = await until(A, f'B.mutual("{bb}").length'); r2 = await until(B, f'B.mutual("{a}").length'); check('both said friend, both know, nothing else shows', r and r2 and await A.evaluate(f'B.mutual("{bb}").join()')=='friend' and await B.evaluate(f'B.mutual("{a}").join()')=='friend')
            check('the third person learns nothing', await C.evaluate(f'!B.mutual("{a}").length && !Object.keys((C.S.veil["{a}"]||{{hit:{{}}}}).hit).length'))
            # hidden answers
            q1,q2,q3 = json.loads(await A.evaluate('JSON.stringify([B.HID[3],B.HID[4],B.HID[12]])'))
            for pg,x in ((A,1),(B,1),(C,1)): await pg.evaluate(f'(()=>{{C.answer({q1},2,2); C.answer({q2},{0 if pg is A else 1},2); C.answer({q3},3,2); C.setVis({q1},2); C.setVis({q2},2); C.setVis({q3},{"2" if pg is A else "1"});}})()')
            for pg in (A,B): await pg.evaluate('(()=>{for(const id in C.S.veil) C.S.veil[id].deep=0; C.fire("vis")})()')
            r = await until(A, f'B.alike("{bb}").length', 20); check('hidden answers: only the identical one that both opened to twins is found', r and await A.evaluate(f'JSON.stringify(B.alike("{bb}"))')==json.dumps([[q1,2]]).replace(' ',''), await A.evaluate(f'JSON.stringify(B.alike("{bb}"))')); check('and it is not in the public light', await B.evaluate(f'!C.S.people.get("{a}").u.ans[{q1}]'))
            # secret cards between two who know each other
            k = await A.evaluate(f'(()=>{{const k=B.table("us","{bb}"); B.played(k,[...Array(20).keys()],[1,4,7,15,19]); return k}})()'); await until(B, f'(C.S.chats["{a}"]||{{msgs:[]}}).msgs.some(m=>m.t==="deck")'); check('invitation arrives, choices do not', await B.evaluate(f'!JSON.stringify(C.S.chats).includes("yes\\":[")'))
            kb = await B.evaluate(f'(()=>{{const m=C.S.chats["{a}"].msgs.find(m=>m.t==="deck"); const k=B.invited(m.g,m.d,"{a}"); B.played(k,[2,3,4,5,6,7,8,9,10,11,12,13,15,16,17,18,20,21,22,23],[4,7,9,15,22]); return k}})()'); r = await until(A, f'C.S.decks["{k}"].hit') and await until(B, f'C.S.decks["{kb}"].hit'); check('cards: exactly the shared ones open', r and await A.evaluate(f'C.S.decks["{k}"].hit.join()')=='4,7,15' and await B.evaluate(f'C.S.decks["{kb}"].hit.join()')=='4,7,15', await A.evaluate(f'(C.S.decks["{k}"].hit||[]).join()'))
            # a link: secret cards, a letter and a door for someone who is not here yet
            code = await A.evaluate('(()=>{const g=B.linkDeck("unsaid",[...Array(20).keys()],[0,2,16],"Leo"), s=B.linkSee("You make rooms warmer.","Leo"), d=C.openDoor("Festival de la Luz"); window.DD=d; return C.giftCode(C.makeGift({note:"open me",short:true,d:{k:"unsaid",i:g},e:{i:s,x:"You make rooms warmer."},o:C.doorPart(d)}))})()'); print('   link carries', len(code), 'characters')
            I.append(await E.evaluate(f'boot(3,{R},77)')); e = I[3]; g = json.loads(await E.evaluate(f'JSON.stringify((()=>{{const g=C.readCode("https://example.org/#{code[7:]}"); window.GG=g; return {{n:g.n,d:g.d,e:g.e,o:g.o&&g.o.n,who:g.u.name,full:g.u.full}}}})())')); check('the link opens to the same things', g['n']=='open me' and g['d']['k']=='unsaid' and g['o']=='Festival de la Luz' and g['who']=='User0', g)
            await E.evaluate(f'(()=>{{C.meet(GG.l,false); C.joinDoor(GG.o); const k=B.invited(GG.d.i,GG.d.k,"{a}"); B.played(k,[0,1,2,3,4,5,6,7,8,9,10,11,14,15,16,17,18,19,20,21],[0,5,16]); B.tellBack("{a}",GG.e.i,"You notice who is missing.");}})()')
            r = await until(A, f'Object.values(C.S.decks).some(d=>d.id==="{e}"&&d.hit)'); check('cards by link: a new person played them', r and await A.evaluate(f'Object.values(C.S.decks).find(d=>d.id==="{e}").hit.join()')=='0,16')
            r = await until(A, f'(C.S.chats["{e}"]||{{msgs:[]}}).msgs.filter(m=>m.t==="see").length===2'); check('the letter came back and both open', r and await A.evaluate(f'C.S.chats["{e}"].msgs.filter(m=>m.t==="see").every(m=>B.opened("{e}",m))'))
            r = await until(A, 'C.members(DD).length===1') and await until(E, 'C.members(C.S.doors[0]).length===1'); check('both are inside the same door', r); await E.evaluate('C.post(C.S.doors[0],"Hello from inside")'); check('the wall works', await until(A, 'C.wall(DD).some(p=>p.x==="Hello from inside")')); check('the others see neither door nor wall', await B.evaluate('!C.gossip().posts.size'))
            # someone who is away
            await C.evaluate('C.flush()'); await C.goto('about:blank'); await asyncio.sleep(1.5); await B.evaluate(f'B.wish("{c}",{{talk:1}})'); await asyncio.sleep(2); await C.goto('http://localhost:8123/harness.html'); await C.evaluate(f'C.start({{dbName:"db2",relays:{R}}})'); await asyncio.sleep(3); await C.evaluate(f'B.wish("{bb}",{{talk:1,make:1}})'); r = await until(B, f'B.mutual("{c}").length') and await until(C, f'B.mutual("{bb}").length'); check('works when one of them was away', r and await C.evaluate(f'B.mutual("{bb}").join()')=='talk')
            # bouquets are allowed as a first hello, letters are not
            await C.evaluate(f'C.send("{e}",{{t:"bunch",f:[3,7,9],x:"free text from a stranger"}})'); r = await until(E, f'(C.S.chats["{c}"]||{{msgs:[]}}).msgs.length'); m = json.loads(await E.evaluate(f'JSON.stringify((C.S.chats["{c}"]||{{msgs:[{{}}]}}).msgs[0])')); check('a bouquet from a stranger arrives without words', r and m['f']==[3,7,9] and m['x']=='')
            print('   tonight:', await A.evaluate('(()=>{const p=C.tonight(); return p? p.u.name+": "+JSON.stringify(C.reasons(p).slice(0,3)):"nobody"})()')); await b.close()
    finally: rel.kill(); srv.kill(); globals()['WELL']=ok; print('ALL OK' if ok else 'SOMETHING FAILED', '| console:', errs[:6])
asyncio.run(main())
sys.exit(0 if WELL else 1)
