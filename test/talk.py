# Two people and everything a conversation can do: hearts, answers to one letter, talking about something on a page, voices, and keys that are thrown away.
# python3 test/talk.py [nostr|mqtt]   With a kind of board as the argument, the second person is asleep for part of it, and only that kind of board carries things.
import sys, os; sys.path.insert(0, os.path.dirname(__file__)); from walk import *
import json, re
mode = sys.argv[1] if len(sys.argv) > 1 else ''; RELAYS = {'': ['ws://localhost:7001', 'mqtt+ws://localhost:7003/mqtt', 'ws://localhost:7002'], 'nostr': ['ws://localhost:7201'], 'mqtt': ['mqtt+ws://localhost:7101/mqtt']}[mode] # see boards.py for how to set those two up
OPTS = '{many:1,relays:' + json.dumps(RELAYS) + '}'
SEED = "(async()=>{const C=window.__K; const {synth,rng}=C.E; const z=synth(C.engine(),rng(%d),{share:.4}); for(const q in z.ans) C.S.me.ans[q]={...z.ans[q],w:Math.min(3,z.ans[q].w)}; Object.assign(C.S.me,{name:'%s',born:1994,gender:%d,wants:14,seek:['friend','love'],city:%d,langs:['en'],line:'I collect the last lines of books',prompts:[[0,'why elevators have mirrors']]}); C.S.flags.on=Date.now(); C.S.things.v=5; C.rebuild(); C.persist(); await C.flush();})()"
n, bad, errs = 0, 0, []
def ok(c, t, x=''):
    global n, bad; n += 1; bad += not c; print(('  ok   ' if c else '  FAIL ') + t, x if not c or x else '')
def until(pg, js, s=25):
    for _ in range(int(s * 5)):
        if pg.evaluate(js): return True
        pg.wait_for_timeout(200)
    return False
def touch(pg, sel, ms=600, dx=0, nth=-1):
    """A finger on something: held for a while, or pulled to the side."""
    l = pg.locator(sel); e = l.last if nth == -1 else l.nth(nth); e.scroll_into_view_if_needed(); b = e.bounding_box(); x, y = b['x'] + min(b['width'] / 2, 60), b['y'] + b['height'] / 2; c = pg.context.new_cdp_session(pg); c.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
    if dx:
        for i in range(1, 9): c.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x + dx * i / 8, 'y': y + 1}]}); pg.wait_for_timeout(18)
    else: pg.wait_for_timeout(ms)
    c.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); pg.wait_for_timeout(450); c.detach()
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8124', '-d', '/tmp/dev'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); rel = subprocess.Popen(['node', '/tmp/relays/relay.mjs', '7201'], cwd='/tmp/relays', stdout=open('/tmp/relays/nostr.log', 'w')) if mode == 'nostr' else subprocess.Popen(['mosquitto', '-c', '/tmp/relays/mosquitto.conf'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) if mode else subprocess.Popen(['node', 'test/relay.mjs', 'run'], cwd=ROOT, stdout=subprocess.DEVNULL); time.sleep(1)
try:
    with sync_playwright() as p:
        b = boot(p, args=['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream']); P = []
        for name, seed, g in (('Ana', 5, 1), ('Ben', 9, 2)): pg = page(b, errs, OPTS); pg.context.grant_permissions(['microphone']); pg.evaluate(SEED % (seed, name, g, seed)); pg.reload(); pg.wait_for_selector('nav'); P.append(pg)
        A, B = P; a, bb = [x.evaluate('window.__K.myId()') for x in P]; ok(until(A, f'window.__K.S.people.has("{bb}")', 40) and until(B, f'window.__K.S.people.has("{a}")', 40), 'they know each other')
        ok(A.evaluate(f'window.__K.S.people.get("{bb}").u.ver') == 7 and A.evaluate(f'window.__K.S.people.get("{bb}").u.key.length') == 32, "the first letter's key is in the light")
        # something on a page, as the first word
        A.evaluate(f'window.__go("person",{{id:"{bb}"}})'); A.wait_for_selector('.askable'); A.screenshot(path='/tmp/s/talk-1-page.png'); touch(A, '.paper.askable'); A.wait_for_selector('.sheet .about'); t = A.locator('.sheet').inner_text(); ok('why elevators have mirrors' in t and 'Say hello to Ben' in t, 'holding a line on a page opens a sheet with it'); A.fill('.sheet textarea', 'Tell me why!'); A.screenshot(path='/tmp/s/talk-2-say.png'); A.click('.sheet .btn.wide')
        ok(until(B, f'(window.__K.S.chats["{a}"]||{{msgs:[]}}).msgs.length'), 'it arrives'); m = B.evaluate(f'window.__K.S.chats["{a}"].msgs[0]'); ok(m['t'] == 'flash' and m['ab'][0] == 'p' and m['ab'][2] == 'why elevators have mirrors', 'with the line it is about'); B.evaluate('window.__go("chat",{id:"%s"})' % a); B.wait_for_selector('.msg .about'); ok('I think too much about' in B.locator('.msg').first.inner_text(), 'and Ben sees which one')
        # a heart is an answer
        touch(B, '.held .msg'); B.wait_for_selector('.feels'); B.screenshot(path='/tmp/s/talk-3-menu.png'); B.locator('.feels button').first.click(); B.wait_for_selector('.hearts'); ok(until(A, f'((window.__K.S.chats["{bb}"].msgs[0]||{{}}).re||{{}}).them==="💜"'), 'a heart on the first word arrives'); ok(A.evaluate(f'window.__K.S.chats["{bb}"].state') == 'open' and B.evaluate(f'window.__K.S.chats["{a}"].state') == 'open', 'and opens the conversation for both')
        A.evaluate('window.__back()'); A.evaluate('window.__go("chat",{id:"%s"})' % bb); A.wait_for_selector('.hearts'); say = lambda pg, x: (pg.locator('textarea').last.fill(x), pg.click('[aria-label="Send"]'))
        say(A, 'Thank you for the purple one'); say(A, 'What do you do on Sundays?'); ok(until(B, f'window.__K.S.chats["{a}"].msgs.length===3'), 'letters arrive'); B.wait_for_timeout(300)
        # an answer to one particular letter
        touch(B, '.held .msg', dx=110, nth=1); B.wait_for_selector('.page>.quote'); ok('Thank you for the purple one' in B.locator('.page>.quote').inner_text(), 'pulling a letter to the right quotes it'); say(B, 'It suits you'); ok(until(A, f'window.__K.S.chats["{bb}"].msgs.some(m=>m.r)'), 'the answer arrives with its quote'); A.wait_for_selector('.msg .quote'); q = A.locator('.msg .quote').last.inner_text(); ok('You' in q and 'purple one' in q, 'and names the right person', q.replace('\n', ' / '))
        A.locator('.msg .quote').last.click(); A.wait_for_timeout(300); ok(A.locator('.held.found').count() == 1, 'a tap on the quote shows the letter it came from')
        # hearts: another one, taken back
        touch(A, '.held.a .msg'); A.locator('.feels button').nth(1).click(); ok(until(B, f'window.__K.S.chats["{a}"].msgs.some(m=>m.me&&(m.re||{{}}).them==="😂")'), 'another heart'); touch(A, '.held.a .msg'); A.locator('.feels button.on').click(); ok(until(B, f'window.__K.S.chats["{a}"].msgs.every(m=>!m.me||!(m.re||{{}}).them)'), 'and taken back'); touch(A, '.held.a .msg'); A.click('[aria-label="More emoji"]'); A.fill('.sheet input', 'x'); A.fill('.sheet input', '🦔'); ok(until(B, f'window.__K.S.chats["{a}"].msgs.some(m=>m.me&&(m.re||{{}}).them==="🦔")'), 'any emoji from the keyboard'); B.wait_for_timeout(200); B.screenshot(path='/tmp/s/talk-4-chat.png')
        # voices
        if mode: ctx = B.context; B.close(); A.wait_for_timeout(1500)
        A.click('[aria-label="Record your voice"]'); A.wait_for_selector('.recbar'); A.wait_for_timeout(3300); A.screenshot(path='/tmp/s/talk-5-rec.png'); A.click('.recbar .btn'); A.wait_for_selector('.msg .voice'); v = A.evaluate(f'window.__K.S.chats["{bb}"].msgs.slice(-1)[0].v'); ok(2 <= v['d'] <= 5 and len(v['w']) == 40 and re.search('[1-9a-f]', v['w']), 'a voice is recorded', f"{v['d']} s, {len(v['i'])} pieces, kind {v['m']}")
        if mode: # the sleeper wakes up, and by then the one who spoke has gone
            A.wait_for_timeout(26000); A.evaluate('window.__K.flush()'); A.wait_for_timeout(500); A.evaluate('window.__K.sleep()'); B = ctx.new_page(); B.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)[:300])); B.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' else None); B.add_init_script(f'window.__opts={OPTS}'); B.goto('http://localhost:8124/index.html'); B.wait_for_selector('nav')
        ok(until(B, f'((window.__K.S.chats["{a}"]||{{msgs:[]}}).msgs.find(m=>m.t==="voice")||{{}}).got===1', 45), 'it arrives' + (' from the boards, while the one who spoke is asleep' if mode else '') + ' and is kept')
        if mode: B.evaluate('window.__go("chat",{id:"%s"})' % a); B.wait_for_selector('.msg .voice')
        B.click('.voice .vplay'); ok(until(B, "document.querySelector('.vplay').getAttribute('aria-label')==='Pause'", 8), 'and can be played'); B.wait_for_timeout(700); B.screenshot(path='/tmp/s/talk-6-voice.png'); ok(until(B, "document.querySelector('.vplay').getAttribute('aria-label')==='Listen'", 9), 'to the end')
        if mode: A.reload(); A.wait_for_selector('nav')
        ok(until(A, f'window.__K.S.chats["{bb}"].msgs.find(m=>m.t==="voice").got===1', 40), 'the one who spoke hears that it was fetched, and takes it off the boards'); ok(until(A, 'Object.keys(window.__K.S.flags.blobs||{}).length===0', 8), 'nothing of it stays there')
        # keys change, and a lost key is no lost letter
        for i in range(3): A.evaluate(f'window.__K.send("{bb}",{{t:"msg",x:"a{i}"}})'); ok(until(B, f'window.__K.S.chats["{a}"].msgs.some(m=>m.x==="a{i}")'), f'letter a{i}') if i == 0 else until(B, f'window.__K.S.chats["{a}"].msgs.some(m=>m.x==="a{i}")'); B.evaluate(f'window.__K.send("{a}",{{t:"msg",x:"b{i}"}})'); until(A, f'window.__K.S.chats["{bb}"].msgs.some(m=>m.x==="b{i}")')
        ok(len(set(A.evaluate(f'window.__K.S.keys.my["{bb}"].map(k=>k.p)'))) >= 3, 'every answer brings a new key')
        before = B.evaluate(f'window.__K.S.chats["{a}"].msgs.length'); B.evaluate("(()=>{const k=window.__K.S.keys; k.pre=[]; k.my={}; k.their={}; window.__K.persist('keys'); })()"); A.evaluate(f'window.__K.send("{bb}",{{t:"msg",x:"after the move"}})'); ok(until(B, f'window.__K.S.chats["{a}"].msgs.some(m=>m.x==="after the move")', 40), 'a phone that lost its keys asks once more and gets the letter'); ok(B.evaluate(f'window.__K.S.chats["{a}"].msgs.filter(m=>m.x==="after the move").length') == 1 and B.evaluate(f'window.__K.S.chats["{a}"].msgs.length') == before + 1, 'exactly once')
        full = lambda pg: pg.evaluate("(()=>{const C=window.__K, o=C.readFile(C.picture(new Uint8Array(24))).full; return [o.s.includes(C.S.keys.pre[0].s), o.c.includes('after the move'), 'keys' in JSON.parse(o.s)]})()"); ok(full(B) == [False, True, False], 'the keys are in no copy, the words are')
        # deleting
        k = B.evaluate(f'window.__K.S.chats["{a}"].msgs.length'); touch(B, '.held.b .msg'); B.click('text=Delete it here'); B.click('.sheet .btn >> text=Delete'); ok(B.evaluate(f'window.__K.S.chats["{a}"].msgs.length') == k - 1, 'one letter deleted here'); B.click('[aria-label="About this conversation"]'); B.wait_for_timeout(300); B.screenshot(path='/tmp/s/talk-7-locks.png'); B.click('text=Words in my copies'); B.click('text=Delete this conversation here'); B.click('.sheet .btn >> text=Delete'); ok(B.evaluate(f'window.__K.S.chats["{a}"].msgs.length') == 0 and B.evaluate('window.__K.S.set.talks') is False and full(B) == [False, False, False], 'the whole conversation deleted here'); A.evaluate(f'window.__K.send("{bb}",{{t:"msg",x:"still there?"}})'); ok(until(B, f'window.__K.S.chats["{a}"].msgs.length===1'), 'and they can still talk')
        ok(not [e for e in errs if 'accounts.google' not in e and '404' not in e], 'no errors', errs[:3]); b.close()
finally: srv.kill(); rel.kill()
print(f'talk {mode}: {n - bad} of {n} ok'); sys.exit(bool(bad))
