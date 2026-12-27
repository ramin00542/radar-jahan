#!/usr/bin/env python3
"""Build static Vazirmatn TTF (Regular + Bold) from the variable woff2
in public/fonts so LibreOffice/fontconfig can render Persian correctly."""
import os
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

SRC = "/home/z/my-project/public/fonts/Vazirmatn-var.woff2"
OUT = "/home/z/my-project/scripts/report-gen/fonts"
os.makedirs(OUT, exist_ok=True)


def set_name(font, sub):
    full = f"Vazirmatn {sub}" if sub != "Regular" else "Vazirmatn"
    ps = "Vazirmatn-Bold" if sub == "Bold" else "Vazirmatn-Regular"
    names = {1: "Vazirmatn", 2: sub, 4: full, 6: ps, 16: "Vazirmatn", 17: sub}
    for nid, val in names.items():
        font["name"].setName(val, nid, 3, 1, 0x409)


for wght, sub in [(400, "Regular"), (700, "Bold")]:
    f = TTFont(SRC)
    instantiateVariableFont(f, {"wght": wght})
    set_name(f, sub)
    os2, head = f["OS/2"], f["head"]
    if sub == "Bold":
        os2.fsSelection = (os2.fsSelection & ~0x40) | 0x20  # clear REGULAR, set BOLD
        head.macStyle |= 1
    else:
        os2.fsSelection = (os2.fsSelection & ~0x20) | 0x40  # set REGULAR
        head.macStyle &= ~1
    f.flavor = None
    out = os.path.join(OUT, f"Vazirmatn-{sub}.ttf")
    f.save(out)
    print("saved", out, os.path.getsize(out))

CONF = os.path.join(os.path.dirname(OUT), "fonts.conf")
with open(CONF, "w") as fh:
    fh.write(
        '<?xml version="1.0"?>\n<!DOCTYPE fontconfig SYSTEM "fonts.dtd">\n'
        "<fontconfig>\n"
        '  <include ignore_missing="yes">/etc/fonts/fonts.conf</include>\n'
        f"  <dir>{OUT}</dir>\n"
        f"  <cachedir>{os.path.join(os.path.dirname(OUT), 'fccache')}</cachedir>\n"
        "</fontconfig>\n"
    )
print("wrote", CONF)
