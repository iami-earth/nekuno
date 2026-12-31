# Who gets to see whose internet address. Two people who don't know each other meet through the boards; once both have written, their phones connect directly. python3 test/direct.py
import sys, os; sys.path.insert(0, os.path.dirname(__file__)); from walk import *
RELAYS = ['ws://localhost:7001', 'mqtt+ws://localhost:7003/mqtt', 'ws://localhost:7002']; OPTS = '{many:1,relays:' + json.dumps(RELAYS) + '}'; n, bad, errs = 0, 0, []
SEED = "(async()=>{const C=window.__K; const {synth,rng}=C.E; const z=synth(C.engine(),rng(%d),{share:.4}); for(const q in z.ans) C.S.me.ans[q]=z.ans[q]; Object.assign(C.S.me,{name:'%s',born:1994,gender:1,wants:14,seek:['friend'],city:3,langs:['en']}); C.S.flags.on=Date.now(); C.S.things.v=5; C.rebuild(); C.persist(); await C.flush()})()"
def ok(c, t, x=''):
    global n, bad; n += 1; bad += not c; print(('  ok   ' if c else '  FAIL ') + t, x if not c or x else '', flush=True)
def until(pg, js, s=25):
    for _ in range(int(s * 5)):
        if pg.evaluate(js): return True
        pg.wait_for_timeout(200)
    return False
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8124', '-d', '/tmp/dev'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); rel = subprocess.Popen(['node', 'test/relay.mjs', 'run'], cwd=ROOT, stdout=subprocess.DEVNULL); time.sleep(1)
try:
    with sync_playwright() as p:
        b = boot(p); P = []; COUNT = "(()=>{const R=window.RTCPeerConnection; window.__pc=0; window.RTCPeerConnection=function(...a){window.__pc++; return new R(...a)}})()"
        for name, seed in (('Ana', 5), ('Ben', 9)): pg = page(b, errs, OPTS); pg.add_init_script(COUNT); pg.evaluate(SEED % (seed, name)); pg.reload(); pg.wait_for_selector('nav'); P.append(pg)
        A, B = P; a, bb = [x.evaluate('window.__K.myId()') for x in P]; kind = lambda pg, o: pg.evaluate(f'(()=>{{const p=window.__K.gossip().peers.get("{o}"); return p&&p.link.kind}})()'); up = lambda pg, o, k, s=30: until(pg, f'(()=>{{const p=window.__K.gossip().peers.get("{o}"); return !!p&&p.link.kind==="{k}"}})()', s)
        ok(up(A, bb, 'relay') and up(B, a, 'relay'), 'strangers reach each other through the boards'); ok(until(A, f'window.__K.S.people.has("{bb}")') and until(B, f'window.__K.S.people.has("{a}")'), 'and learn about each other'); ok(A.evaluate('window.__pc') + B.evaluate('window.__pc') == 0, 'without a single direct connection being tried')
        A.evaluate(f'window.__K.send("{bb}",{{t:"flash",x:"Hi Ben"}})'); ok(until(B, f'!!window.__K.S.chats["{a}"]'), 'a hello arrives'); B.evaluate(f'window.__K.send("{a}",{{t:"msg",x:"Hi Ana"}})'); ok(until(A, f'window.__K.S.chats["{bb}"].state==="open"'), 'and an answer')
        t = time.time()
        ok(up(A, bb, 'rtc', 45) and up(B, a, 'rtc', 45), 'and in that same conversation their phones connect directly', f'{kind(A, bb)}, {time.time() - t:.1f} s'); t = time.time(); A.evaluate(f'window.__K.send("{bb}",{{t:"msg",x:"quick"}})'); ok(until(B, f'window.__K.S.chats["{a}"].msgs.some(m=>m.x==="quick")', 5), 'and letters are quick', f'{time.time() - t:.2f} s')
        A.evaluate("(()=>{window.__K.S.set.direct='none'; window.__pc=0; window.__K.connect(window.__opts.relays)})()"); [x.evaluate(f'(()=>{{const p=window.__K.gossip().peers.get("{o}"); p&&p.drop()}})()') for x, o in ((A, bb), (B, a))]; ok(up(A, bb, 'relay', 45), '"Nobody" goes back to the boards'); ok(A.evaluate('window.__pc') == 0, 'and shows the address to nobody'); t = time.time(); B.evaluate(f'window.__K.send("{a}",{{t:"msg",x:"still"}})'); ok(until(A, f'window.__K.S.chats["{bb}"].msgs.some(m=>m.x==="still")', 12), 'letters still arrive', f'{time.time() - t:.2f} s')
        e = [x for x in errs if '404' not in x]; ok(not e, 'no errors', e[:3]); b.close()
finally: rel.kill(); srv.kill()
print(f'direct: {n - bad} of {n}'); sys.exit(1 if bad else 0)
