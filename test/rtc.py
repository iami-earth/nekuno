import asyncio, subprocess, sys, json, time
from playwright.async_api import async_playwright
R = json.dumps(['ws://localhost:7001','mqtt+ws://localhost:7003/mqtt','ws://localhost:7002'])
async def main():
    rel = subprocess.Popen(['node','test/relay.mjs','run'], stdout=subprocess.PIPE); time.sleep(1); srv = subprocess.Popen([sys.executable,'-m','http.server','8123','-d','/tmp/b/web'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.6)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns'])
            pages=[]; ids=[]
            for i in range(5):
                c = await b.new_context(); pg = await c.new_page(); pg.on('console', lambda m, i=i: print('  [%d]'%i, m.text[:200]) if m.type in ('error','warning') and 'favicon' not in m.text and '404' not in m.text else None); pg.on('pageerror', lambda e: print('  pageerror', e)); await pg.goto('http://localhost:8123/harness.html'); pages.append(pg)
            t0=time.time()
            for i,pg in enumerate(pages[:4]): ids.append(await pg.evaluate(f'boot({i},{R},{i+5})'))
            st = 'JSON.stringify({peers:C.S.peers,kinds:[...C.gossip().peers.values()].map(p=>p.link.kind),people:C.S.people.size,boards:C.S.boards,awake:C.S.awake})'
            for _ in range(40):
                await asyncio.sleep(1); s=[json.loads(await pg.evaluate(st)) for pg in pages[:4]]
                if all(x['people']==3 for x in s): break
            print('4 browsers, all know each other after %.0fs'%(time.time()-t0)); [print('  ',x) for x in s]
            # message to someone who is offline (page 4 not booted yet): send to its future id is impossible, so boot, close, message, reopen
            ids.append(await pages[4].evaluate(f'boot(4,{R},44)'));
            for _ in range(30):
                await asyncio.sleep(1)
                if await pages[4].evaluate('C.S.people.size')>=1 and await pages[0].evaluate(f'C.S.people.has("{ids[4]}")'): break
            print('fifth joined and is known:', await pages[0].evaluate(f'C.S.people.has("{ids[4]}")'))
            await pages[4].evaluate('C.flush()'); await pages[4].goto('about:blank'); await asyncio.sleep(1)
            await pages[0].evaluate(f'C.send("{ids[4]}",{{t:"flash",x:"you there?"}})'); await pages[1].evaluate(f'C.send("{ids[0]}",{{t:"flash",x:"hi zero"}})'); await asyncio.sleep(3)
            print('live message received:', await pages[0].evaluate(f'JSON.stringify((C.S.chats["{ids[1]}"]||{{msgs:[]}}).msgs.map(m=>m.x))'))
            await pages[4].goto('http://localhost:8123/harness.html'); await pages[4].evaluate(f'(async()=>{{await C.start({{dbName:"db4",relays:{R}}})}})()')
            for _ in range(20):
                await asyncio.sleep(1); g = await pages[4].evaluate(f'JSON.stringify((C.S.chats["{ids[0]}"]||{{msgs:[]}}).msgs.map(m=>m.x))')
                if g!='[]': break
            print('offline message waiting on return:', g, '| identity kept:', await pages[4].evaluate('C.myId()')==ids[4])
            # hidden-IP mode: traffic only through boards
            await pages[2].evaluate('(()=>{C.S.set.hideIp=true; for(const p of C.gossip().peers.values()) p.drop(); C.connect(%s)})()'%R)
            for _ in range(40):
                await asyncio.sleep(1); k=json.loads(await pages[2].evaluate('JSON.stringify([...C.gossip().peers.values()].map(p=>p.link.kind))'))
                if k: break
            print('hide-my-IP links:', k); await b.close()
    finally: rel.kill(); srv.kill()
asyncio.run(main())
