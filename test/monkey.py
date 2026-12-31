# Somebody restless taps through everything at random and reports what looks broken. python3 test/monkey.py [seed] [seconds]
import sys, os, random; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from walk import *
SEED = int(sys.argv[1]) if len(sys.argv) > 1 else 1; SEC = int(sys.argv[2]) if len(sys.argv) > 2 else 50; PORT = os.environ.setdefault('NEKPORT', '8124'); DIST = os.environ.get('NEKDEV', '/tmp/dev'); R = random.Random(SEED); errs = []; odd = {}
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shape.py')).read(); ME = src[src.index('ME = "') + 6:src.index('"\nFOLK')]
FOLK = "(()=>{const C=window.__K,{light:L,crypto:X}=window.__lib,{synth,rng}=C.E,o=[]; for(let i=0;i<24;i++){const sk=X.newSecret(),k=[4,5,6,6,6,6,8,15,40,90,150,200][i%12],z=synth(C.engine(),rng(300+i),{share:.95}),a={}; for(const q of Object.keys(z.ans).slice(0,k)) a[q]=z.ans[q]; const r=C.gossip().addLight(L.pack({name:['Li','Maximiliana Theodora','小雨','Zoë','O','Rae~H.'][i%6]+(i>5?i:''),born:1950+i*2,seek:[['friend'],['love','friend'],['talk','make','roam'],['light']][i%4],city:i%3?151+i:null,langs:[['en'],['zh'],['de','es'],[]][i%4],line:i%3?'':'I like rain and long, long, long walks.',prompts:i%4?[]:[[1,'Tea.']],ans:a,free:i%2?512:0},sk)); o.push(r.u.id)} C.bump(); o.slice(0,5).forEach((id,i)=>{C.send(id,{t:'flash',x:'hello '+i})}); return o})()"
LOOK = "()=>{const vis=e=>{const r=e.getBoundingClientRect(); return r.width>4&&r.height>4&&r.bottom>0&&r.top<innerHeight&&r.left<innerWidth&&r.right>0&&e.offsetParent!==null}; const t=document.body.innerText, bad=[]; for(const w of ['undefined','NaN','[object','null','Infinity']) if(new RegExp('(^|[^A-Za-z])'+w.replace('[','\\\\[')).test(t)) bad.push(w+': '+(t.match(new RegExp('.{0,40}'+w.replace('[','\\\\[')+'.{0,30}'))||[''])[0]); if(/\\{\\d\\}/.test(t)) bad.push('unfilled '+t.match(/.{0,40}\\{\\d\\}.{0,20}/)[0]); if(document.documentElement.scrollWidth>innerWidth+2) bad.push('wider than the screen '+document.documentElement.scrollWidth); if(t.trim().length<3&&!document.querySelector('canvas')) bad.push('empty page'); return bad}"
srv = subprocess.Popen([sys.executable, '-m', 'http.server', PORT, '-d', DIST], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.6); trail = []; taps = 0
try:
    with sync_playwright() as p:
        b = boot(p); pg = page(b, errs, '{many:1,net:false}'); pg.add_init_script("window.open=()=>null;navigator.share=async()=>{}"); pg.evaluate(ME); pg.reload(); pg.wait_for_selector('nav'); pg.evaluate(FOLK); pg.wait_for_timeout(600); end = time.time() + SEC; stuck = 0
        while time.time() < end:
            l = pg.evaluate("()=>{const top=document.querySelector('.sheet')?[...document.querySelectorAll('.sheet')].pop():document.body; const o=[]; [...top.querySelectorAll('button,.item,.chip,[role=button],textarea,input[type=text],a[href^=\"#\"]')].forEach(e=>{const r=e.getBoundingClientRect(); if(r.width<8||r.height<8||e.disabled||e.offsetParent===null) return; const x=r.x+r.width/2,y=r.y+r.height/2; if(y<4||y>innerHeight-4||x<2||x>innerWidth-2) return; const h=document.elementFromPoint(x,y); if(!h||!(e===h||e.contains(h)||h.contains(e))) return; o.push({x,y,k:e.tagName,t:(e.innerText||e.getAttribute('aria-label')||e.placeholder||'').trim().slice(0,40).replace(/\\n/g,' ')})}); return o}")
            l = [x for x in l if not any(w in x['t'] for w in ('Leave and forget', 'Start over', 'Delete', 'Forget everything', 'Put this light out'))]; n0 = len(errs)
            if not l: stuck += 1; pg.evaluate("()=>window.__back()"); pg.wait_for_timeout(300); (stuck > 3 and pg.reload()); continue
            stuck = 0; x = R.choice(l); trail.append(x['t'] or x['k']); trail[:] = trail[-7:]; taps += 1; pg.touchscreen.tap(x['x'], x['y']); pg.wait_for_timeout(R.choice([120, 430, 700]))
            if x['k'] in ('TEXTAREA', 'INPUT'): pg.keyboard.type(R.choice(['Hello', '小雨 likes rain', 'x' * 60])); 
            if R.random() < .1: pg.evaluate("()=>window.__back()"); pg.wait_for_timeout(200)
            if R.random() < .12: pg.mouse.move(190, 500); pg.mouse.wheel(0, 500); pg.wait_for_timeout(150)
            for w in pg.evaluate(LOOK) + [e for e in errs[n0:] if '404' not in e and 'WebSocket' not in e]:
                k = w[:46]
                if k not in odd: odd[k] = (w[:220], list(trail)); pg.screenshot(path=f'/tmp/s/monkey-{SEED}-{len(odd)}.png')
        b.close()
finally: srv.kill()
print(f'seed {SEED}: {taps} taps, {len(odd)} odd'); [print('  ', v[0], '| after:', ' > '.join(v[1])) for v in odd.values()]; sys.exit(1 if odd else 0)
