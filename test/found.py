# Being found while the phone sleeps: a light, a circle of friends and a note on the wall, all read from the boards after their owners have gone.
# Runs against an independent Nostr relay and Mosquitto on this machine (see boards.py for how to set them up).
import sys, time, subprocess, json; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from walk import *
srv = subprocess.Popen([sys.executable,'-m','http.server','8124','-d','/tmp/dev'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); nos = subprocess.Popen(['node','/tmp/relays/relay.mjs','7201'], cwd='/tmp/relays', stdout=open('/tmp/relays/nostr.log','w')); mos = subprocess.Popen(['mosquitto','-c','/tmp/relays/mosquitto.conf'], stdout=open('/tmp/relays/mosq.log','w'), stderr=subprocess.STDOUT); time.sleep(1.4); errs=[]; ok=[0,0]
def check(n, v, x=''): ok[0 if v else 1]+=1; print(('  ok  ' if v else ' FAIL ')+n, x)
def soon(pg, e, ms=20000):
    for _ in range(ms//250):
        if pg.evaluate('!!('+e+')'): return True
        pg.wait_for_timeout(250)
    return False
try:
    with sync_playwright() as p:
        b=boot(p)
        for kind, url in (('nostr','ws://localhost:7201'),('mqtt','mqtt+ws://localhost:7101/mqtt')):
            o="{relays:['%s'],dbName:'x'}"%url; A=page(b,errs,opts=o)
            check(f'{kind}: before somebody says they are an adult, nothing of them goes out', A.evaluate("__K.network().hub.rooms.length===0 && __K.network().board.stands.size===0 && __K.gossip().peers.size===0"))
            onboard(A,name='Maya'); a=A.evaluate('__K.myId()'); check(f'{kind}: a new light is on the board within seconds', soon(A,"(()=>{const s=__K.network().board.stands.get('open'); return s&&s.did.size})()"))
            d=A.evaluate("(()=>{const d=__K.openDoor('Class of 2009'); __K.post(d,'Bring cake.'); return __K.doorCode(d)})()"); A.wait_for_timeout(2500); A.context.close()
            B=page(b,errs,opts=o); onboard(B,name='Leo',k=1); check(f'{kind}: somebody new finds her although she is gone', soon(B,f"__K.S.people.has('{a}')") and B.evaluate("__K.gossip().peers.size")==0, B.evaluate("[__K.real().length,__K.gossip().peers.size]"))
            check(f'{kind}: he cannot tell that she holds a door', B.evaluate(f"!__K.S.people.get('{a}').rec.doors"))
            B.evaluate("c=>{const r=__K.readCode(c); __K.joinDoor({k:r.k,n:r.n,by:r.by})}", d); check(f'{kind}: with the link he sees who is inside, and the note on the wall', soon(B,"__K.members(__K.S.doors[0]).length===1 && __K.wall(__K.S.doors[0]).some(p=>p.x==='Bring cake.')"), B.evaluate("[__K.members(__K.S.doors[0]).length,__K.wall(__K.S.doors[0]).map(p=>p.x)]"))
            # hiding again
            l=B.evaluate('__K.myId()'); B.evaluate("__K.setFound(false)"); B.wait_for_timeout(1500); C=page(b,errs,opts=o); onboard(C,name='Ines',k=2); C.wait_for_timeout(3500); peers=C.evaluate("[...__K.gossip().peers.keys()]"); B.context.close()
            D=page(b,errs,opts="{relays:['%s'],dbName:'y'}"%url); soon(D,"__K.real().length",8000); D.wait_for_timeout(2500); check(f'{kind}: who switches it off is gone from the board. A page nobody has lit up yet only reads', D.evaluate(f"__K.S.people.has('{a}') && !__K.S.people.has('{l}') && __K.gossip().peers.size===0"), D.evaluate("__K.real().map(p=>p.u.name)"))
            q=page(b,errs,opts="{relays:['%s'],dbName:'q'}"%url); onboard(q,name='Quick',k=1); soon(q,"(()=>{const s=__K.network().board.stands.get('open'); return s&&s.did.size})()"); qi=q.evaluate('__K.myId()'); q.evaluate("(async()=>{__K.setFound(false); await new Promise(f=>setTimeout(f,60)); __K.setFound(true); await new Promise(f=>setTimeout(f,900)); __K.setFound(false)})()"); q.wait_for_timeout(2500); q.context.close(); R=page(b,errs,opts="{relays:['%s'],dbName:'r'}"%url); soon(R,"__K.real().length",8000); R.wait_for_timeout(2000); check(f'{kind}: on and off within one second still ends with off', not R.evaluate(f"__K.S.people.has('{qi}')")); R.context.close()
            # a flood without work, and one with somebody else's work
            n=D.evaluate("__K.real().length"); D.evaluate("""()=>{const X=window.__lib.crypto,L=window.__lib.light,B=__K.network().board; let i=0; const f=()=>{ if(i++>60) return; const sk=X.newSecret(); B.found([B.shelves[0].x], X.topicSeal('shelf',{l:L.pack({name:'Spam'+i,born:1990,ans:{},line:'hi '+i},sk),w:new Uint8Array(8),d:Math.floor(Date.now()/864e5)})); setTimeout(f,10)}; f()}"""); D.wait_for_timeout(2500); check(f'{kind}: sixty invented lights without work are ignored', D.evaluate("!__K.real().some(p=>p.u.name.startsWith('Spam'))"))
            c=C.evaluate('__K.myId()'); C.evaluate('__K.extinguish()'); C.wait_for_timeout(3000); C.context.close(); E=page(b,errs,opts="{relays:['%s'],dbName:'z'}"%url); soon(E,"__K.real().length",8000); E.wait_for_timeout(2500); check(f'{kind}: a light that was put out is gone from the board too', E.evaluate(f"__K.S.people.has('{a}') && !__K.S.people.has('{c}')"), E.evaluate("__K.real().map(p=>p.u.name)")); E.context.close()
            D.context.close()
finally: srv.kill(); nos.kill(); mos.kill(); print(f'{ok[0]} ok, {ok[1]} failed; errors:', [e for e in errs if '404' not in e and 'WebSocket' not in e][:5])
