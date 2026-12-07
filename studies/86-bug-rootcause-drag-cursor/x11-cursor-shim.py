#!/usr/bin/env python3
# Linux stand-in for the PowerShell helper of cursor-probe.mjs: XTest drives the real X pointer, XFixes reads the shown cursor.
import ctypes, sys, hashlib
x11 = ctypes.CDLL('libX11.so.6'); xt = ctypes.CDLL('libXtst.so.6'); xf = ctypes.CDLL('libXfixes.so.3')
x11.XOpenDisplay.restype=ctypes.c_void_p
xt.XTestFakeMotionEvent.argtypes=[ctypes.c_void_p,ctypes.c_int,ctypes.c_int,ctypes.c_int,ctypes.c_ulong]
xt.XTestFakeButtonEvent.argtypes=[ctypes.c_void_p,ctypes.c_uint,ctypes.c_int,ctypes.c_ulong]
xt.XTestFakeKeyEvent.argtypes=[ctypes.c_void_p,ctypes.c_uint,ctypes.c_int,ctypes.c_ulong]
x11.XKeysymToKeycode.argtypes=[ctypes.c_void_p,ctypes.c_ulong]
class Img(ctypes.Structure):
    _fields_=[('x',ctypes.c_short),('y',ctypes.c_short),('width',ctypes.c_ushort),('height',ctypes.c_ushort),('xhot',ctypes.c_ushort),('yhot',ctypes.c_ushort),('serial',ctypes.c_ulong),('pixels',ctypes.POINTER(ctypes.c_ulong)),('atom',ctypes.c_ulong),('name',ctypes.c_char_p)]
xf.XFixesGetCursorImage.restype=ctypes.POINTER(Img); xf.XFixesGetCursorImage.argtypes=[ctypes.c_void_p]
d=x11.XOpenDisplay(None)
def out(s): sys.stdout.write(s+'\n'); sys.stdout.flush()
for line in sys.stdin:
    a=line.split()
    if not a or a[0] in ('Add-Type','[P]::SetProcessDPIAware()','while'): pass
    if not a: continue
    c=a[0]
    if c=='cur':
        i=xf.XFixesGetCursorImage(d).contents; n=i.width*i.height
        out(hashlib.md5(bytes((i.pixels[k]&0xffffffff)%256 for k in range(n))).hexdigest()[:8])
    elif c=='move': xt.XTestFakeMotionEvent(d,-1,int(a[1]),int(a[2]),0); x11.XFlush(d); out('ok')
    elif c=='down': xt.XTestFakeButtonEvent(d,1,1,0); x11.XFlush(d); out('ok')
    elif c=='up': xt.XTestFakeButtonEvent(d,1,0,0); x11.XFlush(d); out('ok')
    elif c in ('ctrldown','ctrlup'): xt.XTestFakeKeyEvent(d,x11.XKeysymToKeycode(d,0xffe3),1 if c=='ctrldown' else 0,0); x11.XFlush(d); out('ok')
    elif c=='arrow': out('883b4b3b')
    elif c=='metrics': out('1600 1000')
