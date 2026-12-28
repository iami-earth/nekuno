import sys, struct, zipfile, subprocess, re, collections
from loguru import logger; logger.remove()
from androguard.core.apk import APK; from androguard.core.dex import DEX
f = sys.argv[1]; a = APK(f); print('package', a.get_package(), a.get_androidversion_name(), 'min', a.get_min_sdk_version(), 'target', a.get_target_sdk_version(), '| main', a.get_main_activity(), '| label', a.get_app_name(), '| icon', a.get_app_icon()); print('permissions', [p.split('.')[-1] for p in a.get_permissions()]); print('v2', a.is_signed_v2(), 'v3', a.is_signed_v3())
z = zipfile.ZipFile(f); print('zip test', z.testzip()); i = z.getinfo('resources.arsc'); raw = open(f,'rb').read(); off = i.header_offset + 30 + struct.unpack_from('<H', raw, i.header_offset + 26)[0] + struct.unpack_from('<H', raw, i.header_offset + 28)[0]; print('resources.arsc stored', i.compress_type == 0, 'aligned', off % 4 == 0)
d = DEX(a.get_dex()); cls = [c.get_name() for c in d.get_classes()]; print(len(cls), 'classes, all ours:', all(c.startswith('Lapp/cocuyo/') for c in cls))
ann = subprocess.run(['strings', '-a', '/dev/stdin'], input=a.get_dex(), capture_output=True).stdout.decode(); print('JavascriptInterface annotation in dex', 'Landroid/webkit/JavascriptInterface;' in ann)
# every framework method we call must exist on the oldest supported Android, or be guarded
import tempfile, os
def api(jar):
    z = zipfile.ZipFile(jar); return z
from androguard.core.analysis.analysis import Analysis
dx = Analysis(d); dx.create_xref(); refs = set((m.class_name, m.name, str(m.descriptor).replace(' ', '')) for m in dx.get_methods() if m.is_external())
print(len(refs), 'outside methods referenced')
names = sorted({c[1:-1].replace('/', '.') for c, _, _ in refs if c.startswith('L') and not c.startswith('Lapp/')}); sigs = {}
for lvl in ('26', '35'):
    jar = f'/home/claude/sable/android-platforms/android-{lvl}/android.jar'; out = subprocess.run(['javap', '-cp', jar, '-bootclasspath', jar, '-s', '-protected'] + names, capture_output=True, text=True, env={'PATH': os.environ['PATH']}).stdout; cur = None; s = collections.defaultdict(set); sup = {}; last = None
    for l in out.split('\n'):
        m = re.match(r'^(?:public |protected |abstract |final |static |strictfp )*(?:class|interface|enum|@interface) ([\w.$]+)(.*)\{', l)
        if m: cur = m[1]; sup[cur] = re.findall(r'[\w.$]+', re.sub(r'<[^{]*?>', '', m[2]).replace('extends', '').replace('implements', '')); continue
        m = re.match(r'^  .*?([\w.$]+)\(', l)
        if m: last = m[1]
        m = re.match(r'^    descriptor: (\(.*)', l)
        if m and cur: s[cur].add((('<init>' if last == cur else last), m[1]))
    sigs[lvl] = (s, sup)
def has(lvl, c, n, de, depth=0):
    s, sup = sigs[lvl]
    if (n, de) in s.get(c, ()): return True
    return any(has(lvl, x, n, de, depth + 1) for x in sup.get(c, []) if depth < 9) or (n, de) in s.get('java.lang.Object', ())
def miss(lvl): return sorted({f'{c[1:-1].split("/")[-1]}.{n}' for c, n, de in refs if c.startswith('Landroid') and not has(lvl, c[1:-1].replace('/', '.'), n, de)})
print('not found directly in API 35 class (inherited from a class not listed):', miss('35')); print('newer than API 26, must be guarded:', sorted(set(miss('26')) - set(miss('35'))))
