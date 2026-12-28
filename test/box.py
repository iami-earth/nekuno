# Previews inside other programs run a page in a locked box: no storage, no connections, some questions throw errors. It must still start, and say so.
import sys, os, shutil, http.server, threading; from playwright.sync_api import sync_playwright
os.makedirs('/tmp/box', exist_ok=True); shutil.copy('/home/claude/cocuyo/dist/Cocuyo.html','/tmp/box/'); open('/tmp/box/frame.html','w').write('<!doctype html><style>html,body{margin:0;height:100%}iframe{border:0;width:100%;height:100%}</style><iframe sandbox="allow-scripts allow-popups" src="Cocuyo.html"></iframe>')
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory='/tmp/box',**k)
    def end_headers(s):
        if s.path.startswith('/Cocuyo'): s.send_header('Content-Security-Policy',"connect-src 'none'; worker-src 'none'")
        super().end_headers()
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8161),H); threading.Thread(target=srv.serve_forever,daemon=True).start(); errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--no-first-run','--disable-background-networking','--disable-sync']); c=b.new_context(viewport={'width':390,'height':780},device_scale_factor=1,has_touch=True); g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e)[:200])); g.goto('http://127.0.0.1:8161/frame.html'); f=g.frame_locator('iframe'); f.locator('text=Light up').wait_for(timeout=15000); g.wait_for_timeout(600); g.screenshot(path='/tmp/s/X0.png'); f.locator('text=Light up').click(); f.locator('text="1991"').click(); f.locator('text=Continue').click(); f.locator('text=Let it try').click(); g.wait_for_timeout(700)
    for i in range(6):
        f.locator('.ans:not(.sh)').first.wait_for(); f.locator('.ans').nth(i%4).click(); f.locator('.dock').wait_for()
        if i==0: f.locator('.lamps button').nth(2).click()
        f.locator('.foot3 >> text=Next').click()
    f.locator("text=It's mine").click(); f.locator('input[type=text]').first.fill('Maya'); f.locator('text=A real friend').click(); f.locator('text=English').click(); f.locator('text=Join the swarm').click(); f.locator('text=Later').click(); g.wait_for_timeout(1200); g.screenshot(path='/tmp/s/X1.png'); f.locator('nav >> text=You').click(); g.wait_for_timeout(500); g.screenshot(path='/tmp/s/X2.png'); t=f.locator('.page >> visible=true').first.inner_text(); print('says it forgets:', 'forgets you when you close' in t); f.locator('.item >> text=Settings >> visible=true').click(); f.locator('.item >> text=Check-up >> visible=true').click(); g.wait_for_timeout(7000); g.screenshot(path='/tmp/s/X4.png'); t=f.locator('.page >> visible=true').first.inner_text(); print('check-up:', 'forgets you' in t, 'No notice board answers' in t); f.locator('.top >> visible=true').first.locator('button').first.click(); g.wait_for_timeout(500); f.locator('.top >> visible=true').first.locator('button').first.click(); g.wait_for_timeout(500); f.locator('nav >> text=Swarm').click(); g.wait_for_timeout(700); g.screenshot(path='/tmp/s/X3.png'); f.locator('nav >> text=Play').click(); f.locator('text=The night walk >> visible=true').click(); g.wait_for_timeout(600); print('walk opens:', f.locator('text=Pick it >> visible=true').count()>0); b.close()
print('page errors:', errs[:5]); srv.shutdown()
