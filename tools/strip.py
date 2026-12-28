"""Removes the optional MethodParameters attribute from class files (JDK 21 adds it; older D8 releases cannot read it)."""
import struct, sys, glob
def strip(b):
    p = 8; n = struct.unpack_from('>H', b, p)[0]; p += 2; i = 1; names = {}
    while i < n:
        t = b[p]
        if t == 1: l = struct.unpack_from('>H', b, p + 1)[0]; names[i] = b[p + 3:p + 3 + l]; p += 3 + l
        else: p += {3: 5, 4: 5, 5: 9, 6: 9, 7: 3, 8: 3, 9: 5, 10: 5, 11: 5, 12: 5, 15: 4, 16: 3, 17: 5, 18: 5, 19: 3, 20: 3}[t]; i += t in (5, 6)
        i += 1
    p += 6; p += 2 + 2 * struct.unpack_from('>H', b, p)[0]; out = bytearray(b[:p])
    for _ in range(2):  # fields, methods
        c = struct.unpack_from('>H', b, p)[0]; out += b[p:p + 2]; p += 2
        for _ in range(c):
            out += b[p:p + 6]; p += 6; k = struct.unpack_from('>H', b, p)[0]; p += 2; keep = []
            for _ in range(k):
                nm, l = struct.unpack_from('>HI', b, p)
                if names.get(nm) != b'MethodParameters': keep.append(b[p:p + 6 + l])
                p += 6 + l
            out += struct.pack('>H', len(keep)) + b''.join(keep)
    return bytes(out + b[p:])
for f in glob.glob(sys.argv[1] + '/**/*.class', recursive=True): d = open(f, 'rb').read(); open(f, 'wb').write(strip(d))
