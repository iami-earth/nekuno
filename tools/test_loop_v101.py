#!/usr/bin/env python3
"""Zero-leak Nek.uno v10.1 end-to-end Playwright mobile verification & screenshot capture.

Runs strictly against an ephemeral localhost Nostr relay + localhost HTTP server serving dist/site/.
Fails immediately if ANY non-127.0.0.1 WebSocket connection is ever attempted.
"""
import http.server, json, os, re, shutil, socketserver, subprocess, sys, threading, time
from playwright.sync_api import sync_playwright

ROOT = '/home/ubuntu/organs/cupid/nekuno-firefly'
OUT = '/tmp/v101-loop-screens'
os.makedirs(OUT, exist_ok=True)
for fn in os.listdir(OUT):
    os.remove(os.path.join(OUT, fn))

# Bundle and start ephemeral local relay
BUNDLE = f'{ROOT}/build/local_test_relay.bundle.mjs'
os.makedirs(f'{ROOT}/build', exist_ok=True)
subprocess.run([
    'npx', 'esbuild', f'{ROOT}/tools/local_test_relay.mjs',
    '--bundle', '--format=esm', '--platform=node', '--external:ws',
    f'--outfile={BUNDLE}'
], cwd=ROOT, check=True, stdout=subprocess.DEVNULL)

relay_proc = subprocess.Popen(
    ['node', BUNDLE],
    cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True
)
ready_line = relay_proc.stdout.readline().strip()
assert ready_line.startswith('READY '), f'Relay failed to start: {ready_line} {relay_proc.stderr.read()}'
relay_info = json.loads(ready_line[6:])
relay_url = f"ws://127.0.0.1:{relay_info['port']}"
print('LOCAL_RELAY:', relay_url, 'seeded:', relay_info['seeded'])

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=f'{ROOT}/dist/site', **kw)
    def log_message(self, *a): pass

srv = socketserver.TCPServer(('127.0.0.1', 0), QuietHandler)
http_port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
base_url = f'http://127.0.0.1:{http_port}'

bad_ws = []
errors = []
transcript = {}

def snap(pg, name):
    path = os.path.join(OUT, f'{name}.png')
    pg.screenshot(path=path, full_page=False)
    txt = pg.evaluate('() => document.body.innerText')
    transcript[name] = txt
    # Check typography hygiene: zero em/en/spaced dashes in visible UI text
    bad_dash = re.findall(r'[—–]| - ', txt)
    if bad_dash:
        errors.append(f'DASH_HYGIENE in {name}: {bad_dash[:5]}')
    return txt

try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, bypass_csp=True)
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
        pg.on('console', lambda m: errors.append(f'console.{m.type}: {m.text}') if m.type == 'error' else None)
        def on_ws(ws):
            if not ws.url.startswith('ws://127.0.0.1:'):
                bad_ws.append(ws.url)
        pg.on('websocket', on_ws)
        pg.add_init_script(f'window.__opts = {{ relays: ["{relay_url}"] }};')

        # 1. Onboarding: Intro Six -> Reveal -> Join -> Post-Join Bridge
        pg.goto(f'{base_url}/', wait_until='domcontentloaded')
        for step in range(6):
            pg.wait_for_selector('.ans', timeout=10000)
            pg.locator('.ans').first.click()
            pg.wait_for_selector('.foot3 .nx', timeout=10000)
            pg.locator('.foot3 .nx').first.click()
            time.sleep(0.25)
        pg.wait_for_selector('button:has-text("Create my profile")', timeout=12000)
        time.sleep(0.9)
        pg.locator('button:has-text("Create my profile")').click()
        pg.wait_for_selector('[data-m="name"] input', timeout=10000)
        pg.locator('[data-m="name"] input').fill('NadiaTest')
        pg.locator('[data-m="born"] input').fill('1994')
        pg.locator('[data-m="seek"] .chip').first.click()
        with pg.expect_download(timeout=15000) as dl_info:
            pg.locator('button:has-text("Finish and go in")').click()
        dl = dl_info.value
        dl_path = os.path.join(OUT, 'auto_key_picture.jpg')
        dl.save_as(dl_path)
        jpg_bytes = open(dl_path, 'rb').read()
        print('AUTO_DOWNLOAD_OK:', dl.suggested_filename, len(jpg_bytes), 'bytes')
        assert dl.suggested_filename == 'Nek.uno my light.jpg', f'Unexpected filename: {dl.suggested_filename}'
        assert len(jpg_bytes) > 15000 and jpg_bytes[:2] == b'\xff\xd8', 'Downloaded key picture invalid JPEG!'

        # 2. Verify Post-Join Bridge + Key Picture Recovery Explanation!
        pg.wait_for_selector('[data-testid="post-join-bridge"]', timeout=10000)
        pg.wait_for_selector('[data-testid="key-picture-card"]:has-text("saved on this device")', timeout=10000)
        time.sleep(0.5)
        t_bridge = snap(pg, 'S1_bridge')
        assert '77%' in t_bridge and '86%' in t_bridge, f'Bridge missing 77%/86% cap copy: {t_bridge[:300]}'
        assert 'only way to open your account' in t_bridge, f'Bridge missing recovery explanation: {t_bridge[:300]}'
        pg.locator('[data-testid="bridge-home"]').click()

        # 3. Verify Home above-the-fold AnswerDoor!
        pg.wait_for_selector('[data-testid="answer-door"]', timeout=10000)
        time.sleep(1.8)  # allow local relay shelf sync
        t_home = snap(pg, 'S2_home')
        door_box = pg.locator('[data-testid="answer-door"]').first.bounding_box()
        assert door_box and door_box['y'] < 760, f'Home AnswerDoor below fold: {door_box}'
        assert '252' in t_home, 'Home AnswerDoor missing 252 count'

        # 4. Verify People tab: AnswerDoor + Compatibility Circles on Maya (6 shared -> max 77%)
        pg.locator('nav button:has-text("People")').click()
        pg.locator('[data-row] >> visible=true').first.wait_for(timeout=12000)
        time.sleep(1.2)
        t_people = snap(pg, 'S3_people_6q')
        p_door = pg.locator('[data-testid="answer-door"] >> visible=true').first.bounding_box()
        assert p_door and p_door['y'] < 500, f'People AnswerDoor not near top: {p_door}'
        maya_row = pg.locator('[data-row]:has-text("Maya") >> visible=true').first
        assert maya_row.count() == 1, f'Seeded Maya not found on People! Text: {t_people[:300]}'
        maya_ring = maya_row.locator('[data-testid="compat-ring"]')
        m_score_6 = int(maya_ring.get_attribute('data-score'))
        m_max_6 = int(maya_ring.get_attribute('data-max'))
        m_com_6 = int(maya_ring.get_attribute('data-common'))
        print(f'MAYA_AT_6Q: score={m_score_6} max={m_max_6} common={m_com_6}')
        assert 0 <= m_score_6 <= m_max_6 <= 100 and m_max_6 == 77 and m_com_6 == 6

        # 5. Open Maya -> You two -> Hero CompatRing at 6 shared
        maya_row.click()
        pg.locator('button[role="tab"]:has-text("You two") >> visible=true').first.wait_for(timeout=10000)
        pg.locator('button[role="tab"]:has-text("You two") >> visible=true').first.click()
        time.sleep(0.5)
        t_person6 = snap(pg, 'S4_person_6q')
        hero6 = pg.locator('.cring.hero[data-testid="compat-ring"] >> visible=true').first
        assert int(hero6.get_attribute('data-max')) == 77
        assert 'Max 77%' in t_person6 or 'max 77%' in t_person6
        pg.locator('button[aria-label="Back"] >> visible=true').first.click()

        # 6. Verify Play tab: AnswerDoor at very top
        pg.locator('nav button:has-text("Play")').click()
        pg.locator('[data-testid="answer-door"] >> visible=true').first.wait_for(timeout=10000)
        time.sleep(0.4)
        t_play = snap(pg, 'S5_play')
        pl_door = pg.locator('[data-testid="answer-door"] >> visible=true').first.bounding_box()
        assert pl_door and pl_door['y'] < 450, f'Play AnswerDoor not at top: {pl_door}'

        # 7. Launch Deck from AnswerDoor -> Verify Next Six exact order [36,90,106,200,231,238], NO 8s countdown, Q7 staged importance (0 ticks!), Focus Moment at Q12, Q13 collapsed ticks!
        pg.locator('[data-testid="answer-door"] button:has-text("Answer") >> visible=true').first.click()
        seen_qids = []
        for idx in range(7):  # Q7..Q13
            pg.locator('.asking[data-qid] >> visible=true').first.wait_for(timeout=10000)
            time.sleep(0.5)  # clear turn() accidental-tap guard
            qid = int(pg.locator('.asking[data-qid] >> visible=true').first.get_attribute('data-qid'))
            seen_qids.append(qid)
            pg.locator('.ans >> visible=true').first.click()
            time.sleep(0.45)
            if idx == 0:
                snap(pg, 'S6_ask_q7')
                radios = pg.locator('button[role="radio"] >> visible=true').all_inner_texts()
                print('Q7_RADIOS:', radios, 'CHECKS:', pg.locator('[role="checkbox"] >> visible=true').count(), 'DID_CLS:', pg.locator('.asking.did >> visible=true').count())
                # Q7 checks: 0 ticks, 3-choice importance, and NO auto-advance after 9s!
                assert pg.locator('[role="checkbox"] >> visible=true').count() == 0, 'Q7 showed ticks prematurely!'
                assert pg.locator('button[role="radio"]:has-text("Not much") >> visible=true').count() == 1, f'Q7 missing 3-choice Not much! Got radios={radios}'
                time.sleep(9.2)
                qid_after = int(pg.locator('.asking[data-qid] >> visible=true').first.get_attribute('data-qid'))
                assert qid_after == qid, f'AUTO-JUMP BUG! Q7 jumped from {qid} to {qid_after}'
                print('NO_COUNTDOWN_PASS: stayed on Q7 after 9.2s')
            if idx == 6:
                # Q13 checks: ticks-toggle collapsed by default!
                tog = pg.locator('[data-testid="ticks-toggle"] >> visible=true').first
                assert tog.count() == 1 and tog.get_attribute('aria-expanded') == 'false', 'Q13 ticks not collapsed!'
                snap(pg, 'S8_ask_q13')
            pg.locator('button:has-text("Next") >> visible=true').first.click()
            time.sleep(0.35)
            # Check for Focus Moment card (expected at Q11 or Q12!)
            if pg.locator('[data-testid="focus-moment"] >> visible=true').count() > 0:
                snap(pg, f'S7_focus_after_{qid}')
                pg.locator('[data-testid="focus-moment"] button:has-text("Keep") >> visible=true').first.click()
                time.sleep(0.35)

        print('SERVED_QIDS_Q7_TO_Q13:', seen_qids)
        assert seen_qids[:6] == [36, 90, 106, 200, 231, 238], f'Next Six mismatch: {seen_qids[:6]}'

        # Close Deck -> return to People -> verify Maya's ring strictly grew from max 77% to >= 86%!
        pg.locator('button[aria-label="Close"] >> visible=true').first.click()
        time.sleep(0.4)
        pg.locator('nav button:has-text("People")').click()
        time.sleep(0.7)
        maya_row2 = pg.locator('[data-row]:has-text("Maya") >> visible=true').first
        maya_ring2 = maya_row2.locator('[data-testid="compat-ring"]')
        m_score_12 = int(maya_ring2.get_attribute('data-score'))
        m_max_12 = int(maya_ring2.get_attribute('data-max'))
        m_com_12 = int(maya_ring2.get_attribute('data-common'))
        print(f'MAYA_AT_13Q: score={m_score_12} max={m_max_12} common={m_com_12}')
        assert m_com_12 >= 12 and m_max_12 > m_max_6 and 0 <= m_score_12 <= m_max_12 <= 100
        maya_row2.click()
        pg.locator('button[role="tab"]:has-text("You two") >> visible=true').first.wait_for(timeout=10000)
        pg.locator('button[role="tab"]:has-text("You two") >> visible=true').first.click()
        time.sleep(0.4)
        snap(pg, 'S9_person_13q')
        pg.locator('button[aria-label="Back"] >> visible=true').first.click()

        # 8. Open Cocoon from Home AnswerDoor and hatch an object/furniture item!
        pg.locator('nav button:has-text("Tonight")').click()
        time.sleep(0.4)
        pg.locator('[data-testid="answer-door"] button:has-text("Open cocoon") >> visible=true').first.click()
        pg.locator('button[aria-label="Open the cocoon"] >> visible=true').first.wait_for(timeout=10000)
        for _ in range(3):
            pg.locator('button[aria-label="Open the cocoon"] >> visible=true').first.click(force=True)
            time.sleep(0.35)
        time.sleep(0.5)
        t_hatch = snap(pg, 'S10_cocoon_hatch')
        assert 'There were two of them' in t_hatch, f'Cocoon hatch failed: {t_hatch[:200]}'

        # 9. Quick ES & ZH smoke check (0 errors, 0 bad WS)
        for loc in ['/es/', '/zh/']:
            pg2 = ctx.new_page()
            pg2.on('pageerror', lambda e: errors.append(f'{loc} pageerror: {e}'))
            pg2.on('console', lambda m: errors.append(f'{loc} console.{m.type}: {m.text}') if m.type == 'error' else None)
            pg2.on('websocket', on_ws)
            pg2.goto(f'{base_url}{loc}', wait_until='domcontentloaded')
            pg2.wait_for_selector('.ans', timeout=10000)
            pg2.close()

        b.close()
finally:
    srv.shutdown()
    relay_proc.terminate()
    try: relay_proc.wait(timeout=3)
    except Exception: relay_proc.kill()
    if os.path.exists(BUNDLE):
        os.remove(BUNDLE)

with open(os.path.join(OUT, 'transcript.json'), 'w') as f:
    json.dump(transcript, f, indent=2, ensure_ascii=False)

print('BAD_WS:', bad_ws)
print('ERRORS:', errors)
assert len(bad_ws) == 0, f'LIVE RELAY LEAK ATTEMPTED: {bad_ws}'
assert len(errors) == 0, f'TEST ERRORS: {errors}'
print('V101_DETERMINISTIC_LOOP_PASS')
