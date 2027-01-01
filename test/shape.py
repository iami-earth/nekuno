# The same person looks the same on every page, somebody with few open answers is a creature like everybody else, a door is still there after a reload, and flowers go to the one you were talking to. python3 test/shape.py [folder]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from walk import *
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/s'; PORT = os.environ.setdefault('NEKPORT', '8124'); DIST = os.environ.get('NEKDEV', '/tmp/dev'); n, bad, errs = 0, 0, []
def ok(c, t, x=''):
    global n, bad; n += 1; bad += not c; print(('  ok   ' if c else '  FAIL ') + t, x if not c or x else '', flush=True)
ME = "(()=>{const C=window.__K; const {synth,rng}=C.E; const z=synth(C.engine(),rng(5),{share:.4}); for(const q in z.ans) C.S.me.ans[q]={...z.ans[q],w:Math.min(3,z.ans[q].w)}; Object.assign(C.S.me,{name:'Ana',born:1994,gender:1,wants:14,seek:['friend','love'],city:151,langs:['en'],line:'Hi'}); C.S.flags.on=Date.now(); C.S.flags.first=1; C.S.things.v=5; C.S.me.kept={3:5,7:4,9:3,12:2}; C.rebuild(); C.persist(); return C.flush()})()"
FOLK = "(()=>{const C=window.__K,{light:L,crypto:X}=window.__lib,{synth,rng}=C.E; const o={}; [['Few',4],['Eight',8],['Fifty',50],['Many',150]].forEach(([name,k],i)=>{const sk=X.newSecret(),z=synth(C.engine(),rng(60+i),{share:.9}),a={}; for(const q of Object.keys(z.ans).slice(0,k)) a[q]=z.ans[q]; const r=C.gossip().addLight(L.pack({name,born:1992,seek:['friend','love'],city:151,langs:['en'],line:'I like rain.',prompts:[],ans:a},sk)); o[name]=[r.u.id,Object.keys(r.u.ans).length]}); C.bump(); return o})()"
SIG = "(root)=>{const s=[...document.querySelectorAll(root)].filter(e=>e.offsetParent!==null).flatMap(e=>[...e.querySelectorAll('svg')]).find(s=>/^0 0 200 /.test(s.getAttribute('viewBox'))||/-?\\d+ -?\\d+ 200 220/.test(s.getAttribute('viewBox')||'')); if(!s) return null; const c=s.outerHTML.replace(/\\bb\\d+/g,'b').replace(/ (width|height|style|class)=\"[^\"]*\"/g,''); let h=0; for(const x of c) h=(h*31+x.charCodeAt(0))|0; return [h,/#FFF2D8|M100 48c34/.test(c)&&c.length<2600?'egg':'creature',c.length]}"
srv = subprocess.Popen([sys.executable, '-m', 'http.server', PORT, '-d', DIST], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.6)
try:
    with sync_playwright() as p:
        b = boot(p); pg = page(b, errs, '{many:1,net:false}'); pg.evaluate(ME); pg.reload(); pg.wait_for_selector('nav'); who = pg.evaluate(FOLK); pg.wait_for_timeout(600); print('   ', {k: v[1] for k, v in who.items()})
        home = "()=>{while(window.__back()){}}"
        for name, (id, k) in who.items():
            seen = {}; row = f".item:has-text(\"{name}\")"
            pg.evaluate(home); pg.locator('nav button').nth(1).click(); pg.wait_for_timeout(500); pg.evaluate("n=>{for(const e of document.querySelectorAll('.item')) e.removeAttribute('data-x'); const e=[...document.querySelectorAll('.item')].find(e=>e.offsetParent!==null&&e.innerText.trim().startsWith(n)&&e.querySelector('.face,.mug')); if(e) e.setAttribute('data-x',1)}", name); seen['People'] = pg.evaluate(SIG, '[data-x]')
            pg.evaluate("i=>window.__go('person',{id:i})", id); pg.wait_for_timeout(500); seen['page'] = pg.evaluate(SIG, '.page:last-of-type'); pg.screenshot(path=f'{OUT}/shape-{name}.png')
            pg.evaluate("i=>window.__K.send(i,{t:'flash',x:'hello there'})", id); pg.evaluate(home); pg.evaluate("i=>window.__go('chat',{id:i})", id); pg.wait_for_timeout(500); seen['letters'] = pg.evaluate(SIG, '.page.full')
            got = [v for v in seen.values()]; ok(all(got) and len({v[0] for v in got}) == 1 and all(v[1] == 'creature' for v in got), f'{name}, {k} open answers: one creature on every page', seen)
        # a door
        pg.evaluate(home); pg.locator('nav button').nth(1).click(); pg.click('text=Doors'); pg.click('text=Open a new door'); pg.locator('.sheet input').fill('Rear mirror club'); pg.click('text=Open it'); pg.wait_for_selector('h1:has-text("Rear mirror club")'); pg.reload(); pg.wait_for_selector('nav'); pg.wait_for_timeout(500); ok(pg.locator('.doorrow', has_text='Rear mirror club').count() == 1, 'a door is on the first page after a reload in the same second'); pg.screenshot(path=f'{OUT}/shape-door.png')
        pg.locator('.doorrow', has_text='Rear mirror club').first.click(); pg.wait_for_selector('h1:has-text("Rear mirror club")'); ok(True, 'and opens with one tap'); pg.reload(); pg.wait_for_selector('nav'); ok(pg.evaluate("window.__K.S.doors.length") == 1, 'and stays')
        # flowers for one person
        who = pg.evaluate(FOLK.replace("'Few'", "'Rosa'").replace('rng(60+i)', 'rng(80+i)')); pg.evaluate("i=>window.__go('person',{id:i})", who['Rosa'][0]); pg.click('text=Say hello to Rosa'); pg.click('text=Send flowers instead of words'); pg.wait_for_selector('h2:has-text("For Rosa?")'); ok(pg.locator('text=Who are they for?').count() == 0, 'flowers from a hello go to that person'); pg.wait_for_timeout(300); pg.screenshot(path=f'{OUT}/shape-flowers.png'); pg.click('text=Give them'); pg.wait_for_timeout(900)
        c = pg.evaluate("i=>{const c=window.__K.S.chats[i]; return c&&[c.state,c.msgs.length,c.msgs[0].t,c.msgs[0].f.length]}", who['Rosa'][0]); ok(c and c[:3] == ['sent', 1, 'bunch'], 'and are sent once', c); pg.screenshot(path=f'{OUT}/shape-after.png')
        # the year alone doesn't tell in the year somebody turns 18
        y = int(pg.evaluate('new Date().getFullYear()')) - 18
        def door(born):
            q = page(b, errs, '{many:1,net:false}'); q.wait_for_timeout(400)
            for i in range(6): q.wait_for_selector('.ten:not(.did)'); q.wait_for_timeout(60); q.locator('.ans').nth(i % 3).click(); q.wait_for_selector('.ten.did'); q.locator('.foot3 .nx').click()
            q.wait_for_selector('.reveal', timeout=20000); q.click('text=Create my profile'); q.wait_for_selector('.join'); q.locator('.join input[type=text]').first.fill('Kim'); q.locator('.join input.year').fill(str(born)); q.locator('[data-m=seek] .chip').nth(2).click(); q.locator('.endbar .btn.wide').click(); q.wait_for_timeout(700); return q
        q = door(y); ok(q.locator('text=Have you turned 18 yet?').count() == 1 and not q.evaluate('!!window.__K.S.flags.on'), 'whoever turns 18 this year is asked'); q.screenshot(path=f'{OUT}/shape-18.png'); q.click("text=Yes, I'm 18"); q.wait_for_selector('nav'); ok(True, 'yes goes in')
        q = door(y); q.click('text=Not yet'); q.wait_for_timeout(500); ok(q.locator("text=Come back when you're 18.").count() == 1 and not q.evaluate('!!window.__K.S.flags.on'), 'not yet stays outside, and nothing left the phone')
        q = door(y - 1); q.wait_for_selector('nav'); ok(q.evaluate('!!window.__K.S.flags.on'), 'everybody older just goes in')
        e = [x for x in errs if '404' not in x]; ok(not e, 'no errors', e[:3]); b.close()
finally: srv.kill()
print(f'shape: {n - bad} of {n}'); sys.exit(1 if bad else 0)
