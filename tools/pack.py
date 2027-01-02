"""Assembles the unsigned APK. usage: pack.py res <outdir>   |   pack.py apk <classes.dex> <out.apk>"""
import sys, os, io; sys.path.insert(0, os.path.dirname(__file__)); from respack import *; from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); PKG = 'app.nekuno'; VERSION = (28, '10.1.0'); D = {'density': 640}
def webp(n, **k): b = io.BytesIO(); Image.open(f'{ROOT}/native/res/{n}.png').save(b, 'WEBP', **k); return b.getvalue()
night = Color(0xff07211f)
table, ids = arsc(PKG, [
  ('color', [('night', [({}, night)])]),
  ('drawable', [('ic_fg', [(D, 'res/ic_fg.webp')]), ('ic_bg', [(D, 'res/ic_bg.webp')]), ('ic_mono', [(D, 'res/ic_mono.webp')]), ('ic_stat', [(D, 'res/ic_stat.png')])]),
  ('mipmap', [('ic_launcher', [({'density': 0xfffe, 'sdk': 26}, 'res/ic_launcher.xml')])]),
  ('xml', [('backup', [({}, 'res/backup_none.xml'), ({'sdk': 28}, 'res/backup_sealed.xml')]), ('moving', [({}, 'res/moving.xml')])]),
  ('style', [('Night', [({}, ('style', Ref(0x0103022e), {'windowBackground': Ref(0x7f010000), 'statusBarColor': Color(0), 'navigationBarColor': Color(0), 'colorAccent': Color(0xffffb52e), 'windowSplashScreenBackground': night, 'windowLayoutInDisplayCutoutMode': 1}))])])])
if sys.argv[1] == 'res':
    out = os.path.join(sys.argv[2], 'app/nekuno'); os.makedirs(out, exist_ok=True); groups = {}
    for (t, k), v in ids.items(): groups.setdefault(t, []).append(f'public static final int {k} = 0x{int(v):08x};')
    open(out + '/R.java', 'w').write('package app.nekuno;\nfinal class R {\n' + ''.join(f'  static final class {t} {{ {" ".join(l)} }}\n' for t, l in groups.items()) + '}\n'); sys.exit()
P = 'android.permission.'; perm = lambda n, **k: ('uses-permission', {'name': P + n, **k}, []); feat = lambda n: ('uses-feature', {'name': n, 'required': False}, [])
manifest = axml(('manifest', {'versionCode': VERSION[0], 'versionName': VERSION[1], '~package': PKG}, [
  ('uses-sdk', {'minSdkVersion': 26, 'targetSdkVersion': 35}, []),
  *[perm(n) for n in ('INTERNET', 'ACCESS_NETWORK_STATE', 'ACCESS_WIFI_STATE', 'CHANGE_WIFI_MULTICAST_STATE', 'VIBRATE', 'CAMERA', 'RECORD_AUDIO', 'MODIFY_AUDIO_SETTINGS', 'POST_NOTIFICATIONS', 'RECEIVE_BOOT_COMPLETED',
    # The open line for letters (Ear.java), only for whoever chooses it, and a newer version of this app, fetched and put in place with one tap (Fresh.java).
    'FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_SPECIAL_USE', 'WAKE_LOCK', 'REQUEST_IGNORE_BATTERY_OPTIMIZATIONS', 'REQUEST_INSTALL_PACKAGES', 'UPDATE_PACKAGES_WITHOUT_USER_ACTION')],
  *[feat(n) for n in ('android.hardware.camera', 'android.hardware.camera.autofocus', 'android.hardware.camera.flash', 'android.hardware.microphone', 'android.hardware.wifi', 'android.hardware.touchscreen')],
  ('application', {'label': 'Nek.uno', 'icon': ids[('mipmap', 'ic_launcher')], 'roundIcon': ids[('mipmap', 'ic_launcher')], 'theme': ids[('style', 'Night')], 'allowBackup': True, 'fullBackupContent': ids[('xml', 'backup')], 'dataExtractionRules': ids[('xml', 'moving')], 'hasFragileUserData': True, 'hardwareAccelerated': True, 'supportsRtl': False, 'extractNativeLibs': False}, [
    ('activity', {'name': PKG + '.MainActivity', 'exported': True, 'launchMode': 2, 'screenOrientation': 1, 'windowSoftInputMode': Hex(0x10), 'configChanges': Hex(0x40007ff4)}, [
      ('intent-filter', {}, [('action', {'name': 'android.intent.action.MAIN'}, []), ('category', {'name': 'android.intent.category.LAUNCHER'}, [])]),
      ('intent-filter', {}, [('action', {'name': 'android.intent.action.VIEW'}, []), ('category', {'name': 'android.intent.category.DEFAULT'}, []), ('category', {'name': 'android.intent.category.BROWSABLE'}, []), ('data', {'scheme': 'nekuno'}, []), ('data', {'scheme': 'cocuyo'}, [])]),
      # Links to the website open here, once the site vouches for this app (web/.well-known/assetlinks.json).
      ('intent-filter', {'autoVerify': True}, [('action', {'name': 'android.intent.action.VIEW'}, []), ('category', {'name': 'android.intent.category.DEFAULT'}, []), ('category', {'name': 'android.intent.category.BROWSABLE'}, []), ('data', {'scheme': 'https'}, []), ('data', {'host': 'nek.uno'}, [])])]),
    ('service', {'name': PKG + '.MailJob', 'permission': P + 'BIND_JOB_SERVICE', 'exported': False}, []),
    ('service', {'name': PKG + '.Ear', 'exported': False, 'foregroundServiceType': Hex(0x40000000)}, [('property', {'name': 'android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE', 'value': 'Keeps one connection to a notice board open, chosen by the owner, so that sealed letters ring at once without any push service.'}, [])]),
    ('receiver', {'name': PKG + '.Wake', 'exported': False}, [('intent-filter', {}, [('action', {'name': 'android.intent.action.BOOT_COMPLETED'}, []), ('action', {'name': 'android.intent.action.MY_PACKAGE_REPLACED'}, [])])]),
    ('provider', {'name': PKG + '.ShareProvider', 'authorities': PKG + '.share', 'exported': False, 'grantUriPermissions': True}, [])])]))
icon = axml(('adaptive-icon', {}, [(t, {'drawable': ids[('drawable', d)]}, []) for t, d in (('background', 'ic_bg'), ('foreground', 'ic_fg'), ('monochrome', 'ic_mono'))]))
# What Android's own backup may take: one small file, and only where the backup is locked with the person's screen lock. Phones from before that (Android 8) back up nothing.
KEEP = [('include', {'~domain': 'file', '~path': 'keep/'}, [])]
rules = [('res/backup_none.xml', axml(('full-backup-content', {}, [('exclude', {'~domain': 'root', '~path': '.'}, [])]))),
  ('res/backup_sealed.xml', axml(('full-backup-content', {}, [('include', {'~domain': 'file', '~path': 'keep/', '~requireFlags': 'clientSideEncryption'}, []), ('include', {'~domain': 'file', '~path': 'keep/', '~requireFlags': 'deviceToDeviceTransfer'}, [])]))),
  ('res/moving.xml', axml(('data-extraction-rules', {}, [('cloud-backup', {'~disableIfNoEncryptionCapabilities': 'true'}, KEEP), ('device-transfer', {}, KEEP)])))]
files = [*rules, ('AndroidManifest.xml', manifest), ('classes.dex', open(sys.argv[2], 'rb').read()), ('resources.arsc', table), ('res/ic_launcher.xml', icon), ('res/ic_fg.webp', webp('ic_fg', lossless=True)), ('res/ic_bg.webp', webp('ic_bg', quality=88)), ('res/ic_mono.webp', webp('ic_mono', lossless=True)), ('res/ic_stat.png', open(ROOT + '/native/res/ic_stat.png', 'rb').read())]
for base, _, names in sorted(os.walk(ROOT + '/www')):
    for n in sorted(names): f = os.path.join(base, n); files.append(('assets/www/' + os.path.relpath(f, ROOT + '/www').replace(os.sep, '/'), open(f, 'rb').read()))
write_apk(sys.argv[3], files); print('unsigned', os.path.getsize(sys.argv[3]), 'bytes,', len(files), 'files')
