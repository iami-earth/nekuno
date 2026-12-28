# Renders the launcher and notification icons from the app's own creature.
import sys, base64; from playwright.sync_api import sync_playwright; from PIL import Image, ImageFilter; import io
out = sys.argv[1]
def shot(pg, html, size, transparent=True):
    pg.set_viewport_size({'width': size, 'height': size}); pg.evaluate("h=>{document.body.innerHTML=h}", html); return pg.screenshot(omit_background=transparent)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); pg = b.new_page(); pg.set_content('<style>*{margin:0}body{background:transparent;overflow:hidden}</style>'); pg.add_script_tag(path='/tmp/b/icon.out.js')
    svg = pg.evaluate("make({sil:1.4,crw:1.1,sen:.8,abs:1.2,ten:.8,wan:.5,mer:-.3,owl:.7,tru:.6,mys:.4}, 212, 60)"); [svg := svg.replace(a, b) for a, b in [('#4A56B8','#F0476A'),('#1A1B52','#5A0D2E'),('#F5C451','#FFD166'),('#FF9C8B','#FFE9C9')]]
    fg = shot(pg, f'<div style="position:absolute;left:110px;top:92px">{svg}</div>', 432); open(out+'/ic_fg.png','wb').write(fg)
    bg = shot(pg, '<div style="width:432px;height:432px;background:linear-gradient(#0E4A4C,#0D3A32 60%,#07211F)"><div style="position:absolute;left:121px;top:105px;width:190px;height:190px;border-radius:50%;background:#FFE9B8;box-shadow:0 0 70px 26px rgba(255,233,184,.3)"></div></div>', 432, False); open(out+'/ic_bg.png','wb').write(bg)
    im = Image.open(io.BytesIO(fg)).convert('RGBA'); 
    nog = shot(pg, f'<style>.halo{{display:none}}</style><div style="position:absolute;left:110px;top:92px">{svg}</div>', 432); a = Image.open(io.BytesIO(nog)).convert('RGBA'); gl = shot(pg, f'<style>svg *{{fill:none!important;stroke:none!important}}.gl{{fill:#fff!important}}</style><div style="position:absolute;left:110px;top:92px">{svg}</div>', 432); g = Image.open(io.BytesIO(gl)).split()[3]
    al = a.split()[3].point(lambda x: 255 if x > 128 else 0); from PIL import ImageChops; mono = Image.merge('RGBA', [Image.new('L', (432,432), 255)]*3 + [ImageChops.subtract(al, g)]); mono.save(out+'/ic_mono.png')
    bb = mono.getbbox(); s = max(bb[2]-bb[0], bb[3]-bb[1]); c = Image.new('RGBA', (s, s), (255,255,255,0)); c.paste(mono.crop(bb), ((s-(bb[2]-bb[0]))//2, (s-(bb[3]-bb[1]))//2)); c.resize((96,96), Image.LANCZOS).save(out+'/ic_stat.png')
    full = Image.alpha_composite(Image.open(io.BytesIO(bg)).convert('RGBA'), im).crop((72,72,360,360)); m = Image.new('L', (288,288), 0); from PIL import ImageDraw; ImageDraw.Draw(m).ellipse((0,0,287,287), fill=255); prev = Image.new('RGB', (900,300), (60,70,90)); prev.paste(full, (6,6), m); prev.paste(full.resize((96,96), Image.LANCZOS), (320,20), m.resize((96,96))); prev.paste(full.resize((48,48), Image.LANCZOS), (440,20), m.resize((48,48))); st = Image.open(out+'/ic_stat.png'); prev.paste(st, (520,20), st); prev.paste(st.resize((40,40)), (640,20), st.resize((40,40))); prev.save('/tmp/s/icon.png'); b.close()
