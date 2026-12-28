import subprocess, re, sys
jar = sys.argv[1]; o = subprocess.run(['javap', '-cp', jar, '-bootclasspath', jar, 'android.webkit.WebSettings'], capture_output=True, text=True).stdout; b = ''
for l in o.split('\n'):
    m = re.match(r'\s+public abstract (?:synchronized )?([\w.$<>]+) (\w+)\((.*?)\)', l)
    if m: t = m[1].replace('$', '.'); a = ', '.join(f'{x.strip().replace("$", ".")} a{i}' for i, x in enumerate(m[3].split(',')) if x.strip()); r = '' if t == 'void' else 'return 100;' if m[2] == 'getTextZoom' else 'return 0;' if t in ('int', 'long') else 'return false;' if t == 'boolean' else 'return null;'; b += f' public {t} {m[2]}({a}) {{ {r} }}'
open(sys.argv[2], 'w').write('package rig; public class Set0 extends android.webkit.WebSettings {' + b + ' }')
