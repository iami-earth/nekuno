# First visits, over and over. Sixteen very different people open Nek.uno for the first time, each in their own pace, language and mood.
# Everything happens on this computer: a notice board on localhost with a hundred invented people on it (village.mjs). Nobody is registered anywhere.
#   bash tools/dev.sh; python3 test/visitors.py [round name] [who ...]      SHOTS=1 keeps pictures in /tmp/visitors
# The clock is a person's clock: words are read at that person's speed, choices take time to think, letters take time to type. Every aspect gets 0 to 100.
import sys, os, json, re, time, subprocess, shutil, datetime; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); NAME = sys.argv[1] if len(sys.argv) > 1 else 'now'; ONLY = sys.argv[2:]; OUT = '/tmp/visitors'; os.makedirs(OUT, exist_ok=True); SHOTS = os.environ.get('SHOTS'); APP = os.environ.get('APP', '/tmp/dev'); BP, WP = 7301, 8151
def V(who, story, lang='en', phone=(390, 760), wpm=220, skim=.7, think=1.6, typing=.3, born=1992, seek=('friend',), love=None, line='', slow=1, net=None, big=1, langs=None, zone='Europe/London', **q): return dict(who=who, story=story, lang=lang, phone=phone, wpm=wpm, skim=skim, think=think, typing=typing, born=born, seek=seek, love=love, line=line, slow=slow, net=net, big=big, langs=langs or [lang], zone=zone, **q)
PEOPLE = [
    V('Maya', 'moved to a new city, knows nobody there yet', line='Night walks and strong tea', iphone=True),
    V('Lucía', 'tired of swiping, wants somebody to love', 'es', zone='Europe/Madrid', born=1998, seek=('love',), love=(1, 2)),
    V('小雨', 'a student who writes better than she talks', 'zh', zone='Asia/Shanghai', born=2003, line='喜欢半夜散步，听雨', phone=(393, 780), iphone=True),
    V('Ramón', 'a widower, his grandson installed it, big letters', 'es', zone='Europe/Madrid', born=1953, wpm=120, skim=1, think=3.5, typing=.8, big=1.3, phone=(360, 660)),
    V('Falk', 'privacy engineer, trusts nothing, reads everything', wpm=260, skim=1, think=2.5, born=1982, langs=['en', 'de'], zone='Europe/Berlin', hidden=True),
    V('Priya', 'nineteen, forty seconds of patience, cheap phone', born=2008, wpm=300, skim=.35, think=.8, typing=.18, slow=4, phone=(360, 640), zone='Asia/Kolkata', patience=60),
    V('Nora', 'blind, uses a screen reader', wpm=330, skim=1, think=2.5, typing=.5, reader=True),
    V('Sam', 'sixteen and curious', born=2010, minor=True),
    V('Kofi', 'night nurse in Lagos, small old phone, slow line', born=1974, phone=(320, 540), slow=5, net=(1.2e6, 300), zone='Africa/Lagos', wpm=180, skim=.9),
    V('Mateo', 'gay, his family must not know', 'es', born=1991, seek=('love', 'friend'), love=(2, 2), zone='America/Mexico_City', careful=True, iphone=True),
    V('林阿姨', 'retired teacher in Shanghai, reads slowly', 'zh', born=1961, wpm=130, skim=1, think=3, typing=.9, big=1.3, phone=(393, 760), zone='Asia/Shanghai'),
    V('Anke', 'lonely after a divorce, English is her second language', born=1978, wpm=150, skim=.9, langs=['en', 'de'], zone='Europe/Berlin', line='Baking bread at three in the morning'),
    V('Dev', 'puts the phone away after question four and comes back later', born=2000, leaves=True, zone='America/New_York'),
    V('June', 'on a laptop, only the keyboard', phone=(1280, 760), desk=True, born=1985, zone='America/Toronto'),
    V('Ilse', 'opens it where every notice board is blocked', alone=True, born=1990, zone='Europe/Vienna'),
    V('Tomás', 'has been told it is a scam', 'es', born=1988, wpm=230, skim=1, think=2.2, zone='America/Bogota', doubts=True),
]
IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
CJK = re.compile(r'[\u3400-\u9fff]'); words = lambda t: len(CJK.findall(t)) / 1.6 + len(re.findall(r"[A-Za-zÀ-ɏ0-9][\wÀ-ɏ'’-]*", CJK.sub(' ', t)))
CAT = {l: dict() for l in ('es', 'zh')}
for l in CAT: r = [x for x in open(f'{ROOT}/lang/{l}.txt', encoding='utf-8').read().split('\n') if x and not x.startswith('#')]; CAT[l] = {re.sub(r'</?\d+>', '', a): re.sub(r'</?\d+>', '', b) for a, b in zip(r[::2], r[1::2])}
# Words this place made up. Fine once they have been explained; a wall when they come first.
ODD = {'en': r'Potoo|lantern|omen|cocoon|swarm|carousel|dew|duet|practice soul|sealed|\bjar\b|\bwing\b|\bnet\b', 'es': r'Potoo|farol|presagio|capullo|enjambre|carrusel|rocío|sellad|frasco', 'zh': r'波图|灯笼|预兆|茧|旋转木马|露水|封好|罐子'}
FOR = {'en': r'friend|love|company|lonel|meet', 'es': r'amig|amor|compañía|sol[oa]s?\b|conocer', 'zh': r'朋友|爱|陪|孤单|认识'}
FREE = {'en': r'\bfree\b|no ads|costs nothing', 'es': r'gratis|sin anuncios|no cuesta', 'zh': r'免费|没有广告|不花钱'}
NOACC = {'en': r'no account|no email|no phone number|without an account', 'es': r'sin (?:cuenta|correo|registro)|ni cuenta|ninguna cuenta|no hay cuenta', 'zh': r'不用注册|没有账号|无需账号|不需要账号|不用账号|不要邮箱|不需要邮箱'}
ADULT = {'en': r'adult|18', 'es': r'adult|18|mayores', 'zh': r'成年|18'}
REAL = {'en': r'real people|are real|real person|\breal\b', 'es': r'personas de verdad|de verdad|reales', 'zh': r'真人|真实|真的人'}
WAYOUT = {'en': r'change all of this|delete|put out|leave any time|take it back', 'es': r'cambiar todo|borrar|apagar|irte|retirar', 'zh': r'都能改|随时|删除|熄灭|都可以'}

SEE = r"""(()=>{ // what somebody sees right now, without scrolling
 const W=innerWidth,H=innerHeight,vis=e=>{const s=getComputedStyle(e);return s.visibility!=='hidden'&&+s.opacity>.05&&s.display!=='none'},T=[],big=[],w=document.createTreeWalker(document.body,4),rgb=c=>{const m=c.match(/[\d.]+/g);return m?m.map(Number):[0,0,0,0]},lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
 for(let n;n=w.nextNode();){const t=n.data.replace(/\s+/g,' ').trim(),e=n.parentElement;if(!t||/^(STYLE|SCRIPT)$/.test(e.tagName)||!vis(e))continue;const r=document.createRange();r.selectNodeContents(n);const b=r.getBoundingClientRect();if(!b.width||b.bottom<4||b.top>H-4||b.right<4||b.left>W-4)continue;const x=Math.max(2,Math.min(W-2,b.left+Math.min(b.width/2,40))),y=Math.max(2,Math.min(H-2,b.top+b.height/2)),o=document.elementFromPoint(x,y);if(!o||!(o===e||e.contains(o)||o.contains(e)))continue;const s=getComputedStyle(e),fs=parseFloat(s.fontSize);let bg=null;for(let p=e;p;p=p.parentElement){const ps=getComputedStyle(p),c=rgb(ps.backgroundColor);if(ps.backgroundImage!=='none'){bg=0;break}if(c.length<4||c[3]>.6){bg=c;break}}const fg=rgb(s.color);let k=null;if(bg&&(fg.length<4||fg[3]>.9)){const a=lum(fg)+.05,z=lum(bg)+.05;k=Math.max(a,z)/Math.min(a,z)}T.push({t,fs,k,d:!!e.closest('[data-p]'),btn:!!e.closest('button')})}
 const B=[...document.querySelectorAll('button,input,textarea,a[href],select,[role=button]')].filter(e=>{const b=e.getBoundingClientRect();if(!b.width||!vis(e)||b.bottom<8||b.top>H-8||b.left>W-4||b.right<4)return false;const o=document.elementFromPoint(Math.max(1,Math.min(W-1,b.left+b.width/2)),Math.max(1,Math.min(H-1,b.top+b.height/2)));return o&&(e.contains(o)||o.contains(e))}).map(e=>{const b=e.getBoundingClientRect(),c=e.className||'';return {n:(e.getAttribute('aria-label')||e.innerText||e.placeholder||(e.labels&&e.labels[0]&&e.labels[0].innerText)||'').trim().slice(0,60),w:b.width,h:b.height,main:/\bbtn\b/.test(c)&&!/\b(ghost|soft|sq)\b/.test(c)&&!e.disabled,ans:/\bans\b/.test(c),off:e.disabled,tag:e.tagName}});
 const P=[...document.querySelectorAll('.page')].filter(e=>e.offsetWidth).pop();return {T,B,wide:document.documentElement.scrollWidth>W+1||!!(P&&P.scrollWidth>P.clientWidth+1),long:P?P.scrollHeight/H:1,focus:document.activeElement?document.activeElement.tagName:'',h:[...document.querySelectorAll('h1,h2')].filter(e=>e.offsetWidth).length} })()"""
class Visit:
    def __init__(s, pg, v): s.pg, s.v, s.t, s.read_, s.pages, s.facts, s.notes = pg, v, 0., set(), [], {}, []
    def note(s, aspect, x): s.notes.append((aspect, x))
    def look(s, n, keep=True):
        """Read what is new on the screen, and remember what the page was like."""
        d = s.pg.evaluate(SEE); new = [x['t'] for x in d['T'] if x['t'] not in s.read_]; s.read_.update(new); w = sum(words(x) for x in new); s.t += w / s.v['wpm'] * 60 * s.v['skim']; d.update(name=n, new=w, at=s.t, txt='\n'.join(x['t'] for x in d['T'])); (s.pages.append(d) if keep else None)
        if SHOTS: s.pg.screenshot(path=f"{OUT}/{NAME}-{s.v['who']}-{len(s.pages):02d}-{n}.png")
        return d
    def think(s, k=1): s.t += s.v['think'] * k
    def tap(s, sel, wait=None, nth=0, think=1):
        s.think(think); s.t += .6; l = s.pg.locator(sel + ' >> visible=true').nth(nth); l.wait_for(timeout=15000); s.pg.wait_for_timeout(430); (l.focus(), s.pg.keyboard.press('Enter')) if s.v.get('desk') and 'input' not in sel else l.click(); a = time.time()
        if wait: s.pg.locator(wait + ' >> visible=true').first.wait_for(timeout=20000); s.t += max(0, time.time() - a - .1)
    def type(s, sel, text, nth=0): s.pg.locator(sel + ' >> visible=true').nth(nth).fill(text); s.t += .8 + len(text) * s.v['typing'] * (1.4 if CJK.search(text) else 1)
tr = lambda v, x: x if v['lang'] == 'en' else CAT[v['lang']].get(x, x)
SEEKN = {'friend': 'A real friend', 'love': 'Someone to love'}; GN = {1: 'Woman', 2: 'Man'}; WN = {1: 'Women', 2: 'Men'}
def visit(b, v, village):
    lang = v['lang']; loc = {'en': 'en-GB', 'es': 'es-ES', 'zh': 'zh-CN'}[lang]
    c = b.new_context(**({'user_agent': IPHONE} if v.get('iphone') else {}), viewport={'width': v['phone'][0], 'height': v['phone'][1]}, device_scale_factor=1 if v.get('desk') else 2, has_touch=not v.get('desk'), is_mobile=not v.get('desk'), locale=loc, timezone_id=v['zone'], extra_http_headers={'Accept-Language': ','.join([loc] + v['langs'])}); pg = c.new_page(); s = Visit(pg, v); F = s.facts; errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    cdp = c.new_cdp_session(pg); (cdp.send('Emulation.setCPUThrottlingRate', {'rate': v['slow']}) if v['slow'] > 1 else None)
    if v['net']: cdp.send('Network.enable'); cdp.send('Network.emulateNetworkConditions', {'offline': False, 'latency': v['net'][1], 'downloadThroughput': v['net'][0] / 8, 'uploadThroughput': v['net'][0] / 16})
    port = 7399 if v.get('alone') else BP; pg.add_init_script(f"window.__opts={{relays:['ws://localhost:{port}'],lang:'{lang}'}}; Object.defineProperty(navigator,'languages',{{get:()=>{json.dumps([loc] + v['langs'])}}})")
    if v['big'] > 1: pg.add_init_script("window.__big=%s" % v['big'])
    a = time.time(); pg.goto(f"http://localhost:{WP + (1 if v['big'] > 1 else 0)}/index.html"); pg.locator('.ans >> visible=true').first.wait_for(timeout=90000); F['load'] = time.time() - a; s.t += F['load']; pg.wait_for_timeout(1100)
    d = s.look('first'); F['first_words'] = d['new']
    if v.get('doubts') or v.get('hidden') or v.get('careful'): # opens "What is this?" first
        l = pg.locator('.foot0 button >> visible=true'); l.last.click(); pg.wait_for_timeout(600); s.look('what'); F['what'] = s.pages[-1]['txt']; pg.locator('.sheet .btn >> visible=true').last.click() if pg.locator('.sheet .btn >> visible=true').count() else pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
    F['back'] = F['resume'] = None
    for i in range(6):
        pg.locator('.ten:not(.did) >> visible=true').wait_for(timeout=20000); (s.look(f'q{i + 1}') if i else None); s.tap('.ans', '.ten.did', nth=(len(v['who']) + i * 3) % 4, think=1.4)
        pg.wait_for_timeout(1250); s.t += .6; s.look(f'a{i + 1}')
        if i == 1: # changes her mind once: back, and there again
            pg.locator('.foot3 .bk >> visible=true').click(); pg.wait_for_timeout(600); F['back'] = pg.locator('.ten.did >> visible=true').count() > 0; pg.locator('.foot3 .nx >> visible=true').click(); pg.wait_for_timeout(500)
        if i == 3 and v.get('leaves'): pg.wait_for_timeout(700); pg.reload(); pg.locator('.ans >> visible=true').first.wait_for(); pg.wait_for_timeout(700); F['resume'] = pg.locator('.bead.on >> visible=true').count() >= 4; continue
        s.tap('.foot3 .nx', '.reveal' if i == 5 else None, think=.3)
    pg.wait_for_timeout(2400); s.t += 2; r = s.look('reveal'); F['person_before'] = pg.locator('.reveal [data-real]:visible').count(); (F.setdefault('t_person', s.t) if F['person_before'] else None)
    s.tap('.endbar .btn.grow', '.join:not(.reveal)', think=.6); pg.wait_for_timeout(500); j = s.look('join'); F['asked'] = s.t
    f = pg.locator('.join input[type=text] >> visible=true'); s.type('.join input[type=text]', v['who']); pg.locator('.join input.year >> visible=true').fill(str(v['born'])); s.t += 2.5
    for k in v['seek']: s.tap(f".join .chip:has-text(\"{tr(v, SEEKN[k])}\")", think=.5)
    if v['love'] and 'love' in v['seek']: s.tap(f".join .chip:text-is(\"{tr(v, GN[v['love'][0]])}\")", think=.3); s.tap(f".join .chip:text-is(\"{tr(v, WN[v['love'][1]])}\")", think=.3)
    if v['line']: pg.locator('.join input[type=text]:not(.year) >> visible=true').nth(1).fill(v['line']); s.t += len(v['line']) * v['typing']
    pg.evaluate("(()=>{const p=[...document.querySelectorAll('.page.join')].pop();p.scrollTop=9e4;scrollTo(0,9e4)})()"); pg.wait_for_timeout(400); s.look('join-end'); F['join_all'] = pg.evaluate("[...document.querySelectorAll('.page.join,.endbar')].map(e=>e.innerText).join('\\n')")
    if v.get('leaves'): pg.wait_for_timeout(600); pg.reload(); pg.wait_for_timeout(1800); n = pg.locator('.join input[type=text] >> visible=true'); F['resume2'] = n.count() > 0 and n.first.input_value() == v['who']; (pg.locator('.endbar .btn >> visible=true').last.click() if not n.count() else None)
    s.tap('.endbar .btn.wide', None, think=.5); pg.wait_for_timeout(700)
    if v.get('minor'):
        F['stopped'] = pg.locator('nav >> visible=true').count() == 0; pg.wait_for_timeout(2500); F['sent'] = json.loads(json.dumps(notes_on_board() - village)); pg.reload(); pg.wait_for_timeout(1500); F['stays'] = pg.locator('nav >> visible=true').count() == 0 and pg.locator('.ans >> visible=true').count() == 0; s.look('minor'); c.close(); return s, errs
    pg.locator('nav >> visible=true').wait_for(timeout=20000); s.t += .8; pg.wait_for_timeout(3600); h = s.look('home'); F['inside'] = s.t
    F['on_screen'] = pg.evaluate("[...document.querySelectorAll('.item .face,.item .mug,[data-near]')].filter(e=>{const b=e.getBoundingClientRect();return b.width&&b.top<innerHeight-90&&b.bottom>0}).length")
    if F['on_screen']: F.setdefault('t_person', s.t)
    F['three'] = pg.evaluate("[...document.querySelectorAll('[data-near]')].filter(e=>e.offsetWidth).map(e=>[e.dataset.near,e.innerText]).concat([...document.querySelectorAll('.item')].filter(e=>e.offsetWidth&&e.querySelector('.face')).map(e=>['',e.innerText])).slice(0,3)")
    known = pg.evaluate("__K.real().map(p=>[p.id,p.u.name,p.u.born?new Date().getFullYear()-p.u.born:null])"); F['known'] = len(known)
    for x in F['three']:
        if not x[0]: m = [k for k in known if k[1] in x[1].split('\n')[0] and (k[2] is None or str(k[2]) in x[1])]; x[0] = m[0][0] if m else ''
    F['me'] = pg.evaluate("(()=>{const o={};for(const q in __K.S.me.ans)o[q]=__K.S.me.ans[q].a;return o})()"); F['rare'] = pg.evaluate("(ids=>ids.map(id=>{const p=__K.S.people.get(id);return p?[p.u.langs,p.u.born,p.u.seq,p.u.city,__K.reasons(p).slice(0,3).map(r=>r.q!==undefined?__K.E.Q[r.q].a[r.a]:'')]:null}))(" + json.dumps([x[0] for x in F['three']]) + ")")
    # the first hello
    if F['three'] and not v.get('alone'):
        t0, n = s.t, 0; quick = pg.locator('[data-hello]:visible')
        if quick.count(): quick.first.scroll_into_view_if_needed(); s.tap('[data-hello]'); n += 1
        else: pg.locator('.item:has(.mug) >> visible=true').first.scroll_into_view_if_needed(); s.tap('.item:has(.mug)'); n += 1; pg.wait_for_timeout(700); s.look('person'); s.tap(f'button:has-text("{hello_word(v)}")'); n += 1
        pg.wait_for_timeout(800); s.look('hello'); F['ideas'] = pg.locator('.ans >> visible=true').count(); F['idea'] = pg.locator('.ans >> visible=true').first.inner_text() if F['ideas'] else ''
        if F['ideas']: s.tap('.ans'); n += 1
        else: s.type('textarea', 'Hello, how was your day?')
        pg.locator('.page.full .btn.wide:visible, .sheet .btn.wide:visible').last.click(); n += 1; s.t += 1.2; pg.wait_for_timeout(1500); F['taps'] = n; F['hello_t'] = s.t - t0; F['sent_hello'] = pg.evaluate("Object.values(__K.S.chats).filter(c=>c.state==='sent').length"); a = s.look('after-hello'); F['after'] = a['txt']
        F['ring'] = pg.evaluate("window.__ring?__ring():null"); F['home'] = '#home-' in pg.url and pg.locator('.steps3 >> visible=true').count() > 0
    F['names'] = [x for p in s.pages for x in p['B'] if not x['n'] and x['tag'] != 'A']; F['end'] = s.t; F['clock'] = [(p['name'], round(p['at']), round(p['new'])) for p in s.pages]; c.close(); return s, errs
def hello_word(v): return {'en': 'Say hello to', 'es': 'Saluda a', 'zh': '打个招呼'}[v['lang']]
def notes_on_board():
    import urllib.request; t = urllib.request.build_opener(urllib.request.ProxyHandler({})).open(f'http://localhost:{BP}').read().decode(); return int(re.search(r'(\d+) sealed', t)[1])

clamp = lambda x: max(0, min(100, round(x))); line = lambda x, good, bad: clamp(100 * (bad - x) / (bad - good))
def score(s, village):
    v, F, P, S = s.v, s.facts, {p['name']: p for p in s.pages}, {}; L = v['lang']; first = P['first']['txt']; way = '\n'.join(p['txt'] for p in s.pages if p['name'] != 'home' and not p['name'].startswith(('person', 'hello', 'after')))[:20000]
    if v.get('minor'): ok = [F['stopped'], F['sent'] == 0, F['stays']]; [s.note('safe', x) for x, o in zip(('a minor came in', 'something of a minor lies on the board', 'a minor can simply try again'), ok) if not o]; return {'safe': clamp(100 * sum(ok) / 3)}
    # 1 understands what this is, on the first page
    a = 40 * bool(re.search(FOR[L], first, re.I)) + 25 * bool(P['first']['B'] and any(x['ans'] for x in P['first']['B'])) + .35 * line(F['first_words'], 62, 130); (s.note('clear', f"first page has {F['first_words']:.0f} words") if F['first_words'] > 75 else None); S['clear'] = clamp(a)
    # 2 quick: from opening to being inside, on this person's own clock
    good = 70 * (1.15 if v['line'] else 1); S['quick'] = line(F['inside'] / (max(1, 220 / v['wpm']) ** .6 * max(1, v['think'] / 1.6) ** .5 * max(1, v['typing'] / .3) ** .3), good, 210); (s.note('quick', f"{F['inside']:.0f} s until inside") if S['quick'] < 90 else None)
    # 3 one obvious next step on every page
    steps = [p for p in s.pages if not re.match(r'q\d|first|what', p['name'])]; bad = [p['name'] for p in steps if len([x for x in p['B'] if x['main']]) != 1 and not (p['name'].startswith('hello') and 0 < len([x for x in p['B'] if x['ans']]))]; S['next step'] = clamp(100 * (1 - len(bad) / len(steps))); (s.note('next step', 'not exactly one main button on: ' + ', '.join(f"{n} ({len([x for x in P[n]['B'] if x['main']])})" for n in bad)) if bad else None)
    # 4 readable and touchable
    tiny = [(p['name'], x['t'][:30], round(x['fs'], 1)) for p in s.pages for x in p['T'] if x['fs'] < 13.5]; pale = [(p['name'], x['t'][:30], round(x['k'], 1)) for p in s.pages for x in p['T'] if x['k'] and x['k'] < 4.5 and x['fs'] < 24]; small = [(p['name'], x['n'][:24], round(x['w']), round(x['h'])) for p in s.pages for x in p['B'] if min(x['w'], x['h']) < 34 and x['tag'] != 'A' and x['n']]; wide = [p['name'] for p in s.pages if p['wide']]
    S['readable'] = clamp(100 - 4 * min(8, len({t[1] for t in tiny})) - 5 * min(6, len({t[1] for t in pale})) - 4 * min(6, len({t[1] for t in small})) - 25 * bool(wide)); [s.note('readable', f'{k}: {l[:3]}') for k, l in (('too small', tiny), ('too pale', pale), ('hard to hit', small), ('wider than the screen', wide)) if l]
    # 5 words that nobody outside knows, before they are explained
    seen, odd = '', []
    for p in s.pages:
        if p['name'] in ('what', 'after-hello') or p['name'].startswith(('person', 'hello')): continue
        for m in re.findall(ODD[L], p['txt'], re.I): (odd.append((p['name'], m)) if m.lower() not in {o[1].lower() for o in odd} else None)
    known = [o for o in odd if re.search({'en': r'(?:I\'m|this is|called|name is|,? the bird)[^.]{0,24}' + o[1] + r'|' + o[1] + r',? (?:a|the|your|is|night)', 'es': r'(?:soy|llam|este es|es)[^.]{0,24}' + o[1] + r'|' + o[1] + r',? (?:un|el|es|la)', 'zh': r'(?:我是|叫|这是)[^。]{0,12}' + o[1] + r'|' + o[1] + r'[，是]'}[L], way + '\n' + P['home']['txt'], re.I)]; un = [o for o in odd if o not in known]; S['plain words'] = clamp(100 - 14 * len(un)); (s.note('plain words', 'never explained: ' + ', '.join(f'{o[1]} ({o[0]})' for o in un)) if un else None)
    # 6 trust, before the name is asked
    before = '\n'.join(p['txt'] for p in s.pages if re.match(r'first|q\d|a\d|reveal|what', p['name'])) + '\n' + P['join']['txt']; near = before + '\n' + F['join_all']; t = 0
    for k, R, w in (('that it is free', FREE, 20), ('that it needs no account or email', NOACC, 25), ('that the people are real', REAL, 20), ('that it is for adults', ADULT, 10), ('that everything can be changed or taken back', WAYOUT, 10)): h = 1 if re.search(R[L], before, re.I) else .6 if re.search(R[L], near, re.I) else 0; t += w * h; (s.note('trust', f"{'only said late' if h else 'nobody says'}: {k}") if h < 1 else None)
    t += 15 * bool(re.search({'en': 'People will see|will see', 'es': 'verá|ver', 'zh': '看到'}[L], F['join_all'])); S['trust'] = clamp(t)
    # 7 in control
    o = [F['back'], F.get('resume') is not False, F.get('resume2') is not False]; S['in control'] = clamp(100 * sum(map(bool, o)) / len(o)); (s.note('in control', f'back {o[0]}, answers kept {o[1]}, page kept {o[2]}') if not all(o) else None)
    if v.get('alone'):
        h = P['home']; say = bool(re.search({'en': r'nobody|first|yet|reach'}[L], h['txt'], re.I)); S['when nobody is there'] = clamp(50 * say + 50 * (len([x for x in h['B'] if x['main']]) >= 1)); return S
    # 8 a real person, and how soon
    S['a real person'] = clamp(100 if F['person_before'] else 70 * min(1, F['on_screen'] / 2)); (s.note('a real person', 'nobody real before the name is asked') if not F['person_before'] else None)
    # 9 the right people: they speak what I speak, near my age, here lately, and with a reason that isn't true of everybody
    T, now, Y = [], time.time() / 60 - 29453760, datetime.date.today().year
    for x, r in zip(F['three'], F['rare']):
        if not r: continue
        lang_ok, gap, days, words_ = bool(set(r[0]) & set(v['langs'])), abs((r[1] or v['born']) - v['born']), (now - r[2]) / 1440, x[1]; own = next((p['line'] for p in village if p['id'] == x[0]), ''); why = any(a and a[:18] in words_ for a in r[4]); T.append(35 * lang_ok + 20 * line(gap, 12, 30) / 100 + 25 * line(days, 3, 12) / 100 + 20 * (1 if why else .7 if own and own in words_ else 0)); (s.note('right people', f"{words_.split(chr(10))[0]}: {'no shared language, ' if not lang_ok else ''}{gap} years apart, here {days:.0f} days ago, {'a rare reason' if why else 'their own words' if own and own in words_ else 'no reason'}") if T[-1] < 85 else None)
    S['right people'] = clamp(sum(T) / max(1, len(T)))
    # 10 the first hello
    if 'taps' in F: S['first hello'] = clamp(.5 * line(F['taps'], 3, 7) + .3 * (100 if F['ideas'] else 0) + .2 * (100 if F['sent_hello'] else 0)); (s.note('first hello', f"{F['taps']} taps, {F['ideas']} ideas, sent {F['sent_hello']}") if S['first hello'] < 90 else None)
    # 11 hearing the answer, also when the page is closed
    r, asked = F.get('ring'), bool(re.search({'en': r'tell you when|hear it when', 'es': r'avis|te enteras', 'zh': '告诉你|知道'}[L], F.get('after', ''))); S['hears the answer'] = (85 if F.get('home') else 0 if v.get('iphone') else 100 if r == 'closed' else 40) if asked else 0; (s.note('hears the answer', 'an iPhone needs the Home Screen first, and is shown how' if F.get('home') else 'is never offered to hear about it' if not asked else 'only while the page is open somewhere') if S['hears the answer'] < 100 else None)
    if v.get('reader') or v.get('desk'): un = [x for x in F['names']]; S['without eyes or mouse'] = clamp(100 - 12 * len(un) - (0 if all(p['h'] for p in s.pages if p['name'] in ('first', 'reveal', 'join', 'home')) else 20)); (s.note('without eyes or mouse', f'controls without a name: {len(un)} {un[:2]}') if un else None)
    if v.get('patience') and F.get('t_person', 999) > v['patience']: s.note('a real person', f"gone before the first real person ({F['t_person']:.0f} s)")
    return S

def big():
    shutil.rmtree(f'{OUT}/app', ignore_errors=True); shutil.copytree(APP, f'{OUT}/app'); shutil.rmtree('/tmp/devbig', ignore_errors=True); shutil.copytree(APP, '/tmp/devbig') # copies, so that somebody can go on building meanwhile
    for f in ('style.css', 'app.js', 'index.html'): t = open(f'/tmp/devbig/{f}').read(); open(f'/tmp/devbig/{f}', 'w').write(re.sub(r'(font(?:-size)?:\s*[^;}"\'`]*?)(\d+(?:\.\d+)?)px', lambda m: m[1] + f'{float(m[2]) * 1.3:.2f}px', t))
def main():
    import socket, signal; signal.signal(signal.SIGTERM, lambda *a: sys.exit(1)); taken = [x for x in (BP, WP, WP + 1) if socket.socket().connect_ex(('localhost', x)) == 0]
    if taken: sys.exit(f'Something is still running on port {taken}. Two rounds at once would meet each other.')
    big(); store = f'{OUT}/board.jsonl'; snap = f'{OUT}/village.jsonl'; run = lambda a, **k: subprocess.Popen(a, cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, **k); up = lambda: run(['node', 'board/server.mjs'], env={**os.environ, 'PORT': str(BP), 'STORE': store})
    for f in (store, snap):
        if os.path.exists(f): os.remove(f)
    bd = up(); time.sleep(.8); subprocess.run(['npx', 'esbuild', 'test/village.mjs', '--bundle', '--platform=node', '--format=esm', '--outfile=/tmp/village.mjs', '--log-level=error'], cwd=ROOT, check=True); subprocess.run(['node', '/tmp/village.mjs', f'ws://localhost:{BP}'], check=True, stdout=subprocess.DEVNULL); village = json.load(open('/tmp/village.json')); time.sleep(.5); shutil.copy(store, snap); web = [run([sys.executable, '-m', 'http.server', str(p), '-d', d]) for p, d in ((WP, f'{OUT}/app'), (WP + 1, '/tmp/devbig'))]; time.sleep(.6); R = {}
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--no-first-run', '--disable-background-networking', '--disable-sync', '--disable-component-update', '--autoplay-policy=no-user-gesture-required'])
            for v in PEOPLE:
                if ONLY and v['who'] not in ONLY: continue
                bd.terminate(); bd.wait(); shutil.copy(snap, store); bd = up(); time.sleep(.5)
                try: s, errs = visit(b, v, 100); S = score(s, village)
                except Exception as e: S = {'gets through': 0}; s = type('x', (), {'notes': [('gets through', str(e)[:300])], 'facts': {}})(); errs = []; [c.close() for c in b.contexts]
                else: S['gets through'] = 0 if errs else 100; [s.note('gets through', x) for x in errs]
                R[v['who']] = dict(story=v['story'], S=S, notes=s.notes, facts={k: x for k, x in s.facts.items() if k in ('load', 'inside', 't_person', 'first_words', 'hello_t', 'taps', 'known', 'three', 'end', 'idea', 'ring', 'clock')}); print(f"{v['who']:<8} {sum(S.values()) / len(S):5.1f}  " + '  '.join(f'{k} {x}' for k, x in S.items()), flush=True)
    finally: bd.terminate(); [w.terminate() for w in web]
    A = {}
    for r in R.values():
        for k, x in r['S'].items(): A.setdefault(k, []).append(x)
    print('\n' + NAME); T = {k: round(sum(l) / len(l), 1) for k, l in A.items()}; [print(f'  {k:<24}{x:6.1f}   lowest {min(A[k])}') for k, x in T.items()]; allof = round(sum(T.values()) / len(T), 1); print(f"  {'all together':<24}{allof:6.1f}"); json.dump(dict(name=NAME, aspects=T, low={k: min(l) for k, l in A.items()}, all=allof, people=R), open(f'{OUT}/{NAME}.json', 'w'), ensure_ascii=False, indent=1)
if __name__ == '__main__': main()
