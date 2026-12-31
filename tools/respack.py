"""Minimal Android resource compiler: binary XML (AXML), resources.arsc, aligned APK zip.

Written from the public AOSP struct definitions (ResourceTypes.h) so the project
can be built without the Android SDK. Gradle / Android Studio work just as well.
"""
import struct, zlib

A = dict(  # android.R.attr ids, read from the API 35 platform jar
  theme=0x01010000,label=0x01010001,icon=0x01010002,name=0x01010003,permission=0x01010006,hasCode=0x0101000c,
  exported=0x01010010,process=0x01010011,authorities=0x01010018,grantUriPermissions=0x0101001b,launchMode=0x0101001d,
  configChanges=0x0101001f,mimeType=0x01010026,scheme=0x01010027,host=0x01010028,pathPattern=0x0101002c,
  windowBackground=0x01010054,windowNoTitle=0x01010056,drawable=0x01010199,minSdkVersion=0x0101020c,versionCode=0x0101021b,
  versionName=0x0101021c,windowSoftInputMode=0x0101022b,targetSdkVersion=0x01010270,maxSdkVersion=0x01010271,
  allowBackup=0x01010280,required=0x0101028e,windowActionBar=0x010102cd,hardwareAccelerated=0x010102d3,supportsRtl=0x010103af,
  colorPrimary=0x01010433,colorAccent=0x01010435,statusBarColor=0x01010451,navigationBarColor=0x01010452,
  windowLightStatusBar=0x010104e0,extractNativeLibs=0x010104ea,usesCleartextTraffic=0x010104ec,resizeableActivity=0x010104f6,
  autoVerify=0x010104ee,roundIcon=0x0101052c,screenOrientation=0x0101001e,windowLayoutInDisplayCutoutMode=0x01010586,windowSplashScreenBackground=0x0101062c,
  windowSplashScreenAnimatedIcon=0x0101062d,fullBackupContent=0x010104eb,hasFragileUserData=0x0101059a,dataExtractionRules=0x0101063e,usesPermissionFlags=0x01010644,foregroundServiceType=0x01010599,value=0x01010024)
NS = 'http://schemas.android.com/apk/res/android'
T_REF, T_STR, T_DEC, T_HEX, T_BOOL, T_ARGB, T_RGB = 0x01, 0x03, 0x10, 0x11, 0x12, 0x1c, 0x1d

class Ref(int): pass
class Hex(int): pass
class Color(int): pass

def pad4(b): return b + b'\0' * (-len(b) % 4)

def string_pool(strings, utf8):
    data, offs = b'', []
    for s in strings:
        offs.append(len(data))
        if utf8:
            raw = s.encode('utf-8'); n16 = len(s.encode('utf-16-le')) // 2
            ln = lambda n: bytes([n]) if n < 0x80 else bytes([0x80 | (n >> 8), n & 0xff])
            data += ln(n16) + ln(len(raw)) + raw + b'\0'
        else:
            raw = s.encode('utf-16-le'); n = len(raw) // 2
            data += (struct.pack('<H', n) if n < 0x8000 else struct.pack('<HH', 0x8000 | (n >> 16), n & 0xffff)) + raw + b'\0\0'
    data = pad4(data); start = 28 + 4 * len(strings)
    return struct.pack('<HHIIIIII', 0x0001, 28, start + len(data), len(strings), 0, 0x100 if utf8 else 0, start, 0) \
        + b''.join(struct.pack('<I', o) for o in offs) + data

def typed(v, idx):
    """-> (raw string index, dataType, data)"""
    if isinstance(v, bool): return 0xffffffff, T_BOOL, 0xffffffff if v else 0
    if isinstance(v, Ref): return 0xffffffff, T_REF, int(v)
    if isinstance(v, Hex): return 0xffffffff, T_HEX, int(v)
    if isinstance(v, Color): return 0xffffffff, T_ARGB, int(v)
    if isinstance(v, int): return 0xffffffff, T_DEC, v & 0xffffffff
    i = idx(v); return i, T_STR, i

def axml(root):
    """root = (tag, {attr: value}, [children]); un-prefixed attrs are written '~name'."""
    res_attrs, others = set(), []
    def walk(e):
        tag, at, ch = e
        for k in at:
            if not k.startswith('~'): res_attrs.add(k)
        for c in ch: walk(c)
    walk(root)
    pool = sorted(res_attrs, key=lambda k: A[k]); resmap = [A[k] for k in pool]
    attr_index = {k: i for i, k in enumerate(pool)}
    extra = {}
    def idx(s):
        if s not in extra: extra[s] = len(pool); pool.append(s)
        return extra[s]
    p_android, p_ns = idx('android'), idx(NS)
    body, line = b'', [1]
    def node(t, payload):
        n = struct.pack('<HHIII', t, 16, 16 + len(payload), line[0], 0xffffffff) + payload; line[0] += 1; return n
    out = [node(0x0100, struct.pack('<II', p_android, p_ns))]
    def emit(e):
        tag, at, ch = e
        keys = sorted((k for k in at if not k.startswith('~')), key=lambda k: A[k]) + [k for k in at if k.startswith('~')]
        rec = b''
        for k in keys:
            if k.startswith('~'): ns, nm = 0xffffffff, idx(k[1:])
            else: ns, nm = p_ns, attr_index[k]
            raw, t, d = typed(at[k], idx)
            rec += struct.pack('<IIIHBBI', ns, nm, raw, 8, 0, t, d)
        out.append(node(0x0102, struct.pack('<IIHHHHHH', 0xffffffff, idx(tag), 20, 20, len(keys), 0, 0, 0) + rec))
        for c in ch: emit(c)
        out.append(node(0x0103, struct.pack('<II', 0xffffffff, idx(tag))))
    emit(root)
    out.append(node(0x0101, struct.pack('<II', p_android, p_ns)))
    sp = string_pool(pool, False)
    rm = struct.pack('<HHI', 0x0180, 8, 8 + 4 * len(resmap)) + b''.join(struct.pack('<I', r) for r in resmap)
    body = sp + rm + b''.join(out)
    return struct.pack('<HHI', 0x0003, 8, 8 + len(body)) + body

def config(density=0, sdk=0):
    c = struct.pack('<I', 64) + b'\0' * 8 + struct.pack('<BBH', 0, 0, density) + b'\0' * 8 + struct.pack('<HH', sdk, 0)
    return c + b'\0' * (64 - len(c))

def arsc(package, types):
    """types = [(typeName, [(key, [(cfg, value), ...]), ...]), ...]
    value: str -> string, Color/Ref/int, or ('style', parentRef, {attr: value})"""
    gs, gi = [], {}
    def g(s):
        if s not in gi: gi[s] = len(gs); gs.append(s)
        return gi[s]
    tnames = [t for t, _ in types]; keys = []
    for _, ents in types:
        for k, _ in ents:
            if k not in keys: keys.append(k)
    ids, chunks = {}, b''
    for ti, (tname, ents) in enumerate(types, 1):
        for ei, (k, _) in enumerate(ents): ids[(tname, k)] = Ref(0x7f000000 | ti << 16 | ei)
        cfgs = []
        for _, vals in ents:
            for c, _ in vals:
                if c not in cfgs: cfgs.append(c)
        flags = []
        for _, vals in ents:
            f = 0
            for c, _ in vals:
                if c.get('density'): f |= 0x0100
                if c.get('sdk'): f |= 0x0400
            flags.append(f)
        chunks += struct.pack('<HHIBBHI', 0x0202, 16, 16 + 4 * len(ents), ti, 0, len(cfgs), len(ents)) + b''.join(struct.pack('<I', f) for f in flags)
        for c in cfgs:
            offs, data = [], b''
            for k, vals in ents:
                m = [v for cc, v in vals if cc == c]
                if not m: offs.append(0xffffffff); continue
                offs.append(len(data)); v = m[0]
                if isinstance(v, tuple):
                    _, parent, items = v
                    data += struct.pack('<HHIII', 16, 1, keys.index(k), int(parent), len(items))
                    for a in sorted(items, key=lambda x: A[x]):
                        _, t, d = typed(items[a], g); data += struct.pack('<IHBBI', A[a], 8, 0, t, d)
                else:
                    _, t, d = typed(v, g); data += struct.pack('<HHIHBBI', 8, 0, keys.index(k), 8, 0, t, d)
            hs = 20 + 64; start = hs + 4 * len(ents)
            chunks += struct.pack('<HHIBBHII', 0x0201, hs, start + len(data), ti, 0, 0, len(ents), start) + config(**c) \
                + b''.join(struct.pack('<I', o) for o in offs) + data
    ts, ks = string_pool(tnames, False), string_pool(keys, True)
    name = package.encode('utf-16-le'); name += b'\0' * (256 - len(name))
    pbody = ts + ks + chunks
    pkg = struct.pack('<HHII', 0x0200, 288, 288 + len(pbody), 0x7f) + name + struct.pack('<IIIII', 288, 0, 288 + len(ts), 0, 0) + pbody
    sp = string_pool(gs, True)
    return struct.pack('<HHII', 0x0002, 12, 12 + len(sp) + len(pkg), 1) + sp + pkg, ids

STORED = ('.arsc', '.png', '.jpg', '.webp', '.woff2', '.mp3', '.ogg', '.apk')

def write_apk(path, files):
    """files = [(name, bytes)] ; stored entries are 4-byte aligned (required for resources.arsc since API 30)."""
    out, cd = bytearray(), b''
    for name, data in files:
        nb = name.encode(); store = name.endswith(STORED)
        comp = data if store else zlib.compress(data, 9)[2:-4]
        if not store and len(comp) >= len(data): comp, store = data, True
        crc = zlib.crc32(data) & 0xffffffff; off = len(out); extra = b''
        if store:
            need = -(off + 30 + len(nb)) % 4
            extra = b'\0' * need
        meth = 0 if store else 8
        out += struct.pack('<IHHHHHIIIHH', 0x04034b50, 20, 0x0800, meth, 0, 0x5a21, crc, len(comp), len(data), len(nb), len(extra)) + nb + extra + comp
        cd += struct.pack('<IHHHHHHIIIHHHHHII', 0x02014b50, 20, 20, 0x0800, meth, 0, 0x5a21, crc, len(comp), len(data), len(nb), 0, 0, 0, 0, 0, off) + nb
    start = len(out); out += cd
    out += struct.pack('<IHHHHIIH', 0x06054b50, 0, 0, len(files), len(files), len(cd), start, 0)
    open(path, 'wb').write(out)
