# The text box and the phone's keyboard. Safari never resizes the page: it shrinks the part you can see and slides the rest away.
# This test plays Safari: it swaps the browser's visualViewport for one that behaves the same way, and looks where the text box ends up.
import sys, os; sys.path.insert(0, os.path.dirname(__file__)); from walk import *; import subprocess, time
FAKE = """(()=>{const v=new EventTarget(); Object.assign(v,{height:innerHeight,width:innerWidth,offsetTop:0,offsetLeft:0,pageTop:0,pageLeft:0,scale:1}); Object.defineProperty(window,'visualViewport',{value:v,configurable:true});
 window.__kb=async(h,pan,steps=3)=>{ v.height=innerHeight-h; v.dispatchEvent(new Event('resize')); for(let i=1;i<=steps;i++){ v.offsetTop=v.pageTop=Math.round(pan*i/steps); v.dispatchEvent(new Event('scroll')); await new Promise(r=>setTimeout(r,40)); } };
 window.__box=s=>{const e=[...document.querySelectorAll(s)].filter(x=>x.offsetWidth).pop(), r=e.getBoundingClientRect(); return {top:Math.round(r.top-v.offsetTop), bottom:Math.round(r.bottom-v.offsetTop), seen:v.height}; };})()"""
bad = 0
def ok(c, t):
    global bad; print(('ok   ' if c else 'FAIL ') + t); bad += not c
SEED = "(async()=>{const C=window.__K; const {synth,rng}=C.E; const z=synth(C.engine(),rng(5),{share:.35}); for(const q in z.ans) C.S.me.ans[q]={...z.ans[q],w:1}; C.S.me.name='Mira'; C.S.me.born=1994; C.S.me.wants=14; C.S.me.seek=['friend']; C.S.me.langs=['en']; C.S.flags.on=Date.now(); C.rebuild(); C.persist(); await C.flush();})()"
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8124', '-d', '/tmp/dev'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.6)
UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); cx = b.new_context(viewport={'width': 390, 'height': 750}, user_agent=UA, has_touch=True, is_mobile=True, device_scale_factor=2); cx.add_init_script(FAKE + ";window.__opts={net:false,many:1}"); pg = cx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:8124/'); pg.wait_for_function('window.__K'); pg.evaluate(SEED); pg.reload(); pg.wait_for_selector('nav')
        def friend():
            return pg.evaluate("(()=>{const C=window.__K; window.__make(7,C.S.me.ans); const q=C.real()[0]; const c=C.chat(q.id); c.state='open'; c.later=1; for(let i=0;i<30;i++) c.msgs.push({i:'m'+i,t:'msg',x:'Line number '+i,at:Date.now()-60000*(40-i),me:i%2}); c.at=Date.now(); return q.id;})()")
        i = friend(); pg.evaluate("i=>window.__go('chat',{id:i})", i); time.sleep(.6)
        for round_ in (1, 2, 3):
            pg.locator('textarea:visible').last.tap(); time.sleep(.15); pg.evaluate("window.__kb(400,310)"); time.sleep(.5); r = pg.evaluate("window.__box('textarea')")
            ok(r['seen'] - 40 <= r['bottom'] <= r['seen'], f'the text box sits right on the keyboard, time {round_}: ends at {r["bottom"]} of {r["seen"]}')
            last = pg.evaluate("window.__box('.msg')"); ok(last['bottom'] <= r['top'] + 4 and last['bottom'] > r['top'] - 60, f'the newest letter is right above it: {last["bottom"]} above {r["top"]}')
            if round_ == 1: pg.screenshot(path='/tmp/s/keys-chat.png')
            pg.evaluate("document.activeElement.blur()"); pg.evaluate("window.__kb(0,round===3?24:0)".replace('round', str(round_))); time.sleep(.6); h = pg.evaluate("[document.querySelector('#app').getBoundingClientRect().bottom, innerHeight, document.documentElement.className]"); ok(abs(h[0] - h[1]) < 2 and 'typing' not in h[2], f'and everything is back in place afterwards: {h}')
        # the second time the height is known, so there is room before the keyboard arrives
        pg.locator('textarea:visible').last.tap(); time.sleep(.12); r = pg.evaluate("window.__box('textarea')"); ok(r['bottom'] <= 750 - 400, f'room is made before the keyboard comes: {r}'); time.sleep(1.1); r = pg.evaluate("window.__box('textarea')"); ok(r['bottom'] > 650, f'no keyboard after all (a real one is plugged in): the box goes back down: {r}'); pg.evaluate("document.activeElement.blur()"); time.sleep(.5)
        pg.evaluate("window.__back()"); time.sleep(.3); pg.evaluate("window.__go('letter')"); time.sleep(.5); a = pg.locator('textarea:visible').last; a.tap(); time.sleep(.1); pg.evaluate("window.__kb(400,120)"); time.sleep(.5); r = pg.evaluate("window.__box('textarea')"); ok(r['top'] < 260 and r['top'] >= 0, f'a long letter: its first line can be seen while typing: {r}'); pg.evaluate("document.activeElement.blur()"); pg.evaluate("window.__kb(0,0)"); time.sleep(.5); pg.evaluate("window.__back()")
        ok(not errs, f'no errors {errs[:2]}'); cx.close()
        # an installed app on an iPhone, as iOS starts it: the first view is 59 points too short
        for style, top in (('older icon', 59), ('new icon', 0)):
            cx = b.new_context(viewport={'width': 390, 'height': 844}, user_agent=UA, has_touch=True, is_mobile=True, device_scale_factor=2); cx.add_init_script("Object.defineProperty(navigator,'standalone',{value:true});const mm=window.matchMedia.bind(window);window.matchMedia=q=>/display-mode/.test(q)?{matches:/standalone/.test(q),addEventListener(){},addListener(){}}:mm(q);window.__opts={net:false,many:1}"); pg = cx.new_page()
            pg.route('**/style.css', lambda r: r.fulfill(content_type='text/css', body=open('/tmp/dev/style.css', encoding='utf-8').read().replace('@media (display-mode: standalone), (display-mode: fullscreen)', '@media all').replace(', 0px)', ',0px)').replace('env(safe-area-inset-top,0px)', f'{top}px').replace('env(safe-area-inset-bottom,0px)', '34px')))
            pg.goto('http://localhost:8124/'); pg.wait_for_function('window.__K'); pg.evaluate(SEED); pg.reload(); pg.wait_for_selector('nav'); time.sleep(1.8); n = pg.evaluate("[document.querySelector('nav').getBoundingClientRect().bottom, innerHeight, getComputedStyle(document.documentElement).height, getComputedStyle(document.documentElement).backgroundColor, document.querySelector('.edge').offsetHeight]"); ok(abs(n[0] - n[1]) < 2 and n[4] == (0 if top else 12), f'{style}: the bar at the bottom ends where the glass ends {n}'); pg.screenshot(path=f'/tmp/s/keys-app{top}.png'); cx.close()
        b.close()
finally: srv.kill()
print('keys:', 'all good' if not bad else f'{bad} problems'); sys.exit(bool(bad))
