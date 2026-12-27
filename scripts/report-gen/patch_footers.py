#!/usr/bin/env python3
"""Post-process the generated docx (WPS compatibility, per docx skill toc.md):
1. Remove empty <w:pgNumType/> (cover section).
2. Patch footer PAGE fields with explicit \\* ROMAN / \\* arabic switches,
   matching each section's pgNumType fmt via footerReference -> rels."""
import re
import shutil
import sys
import zipfile

path = sys.argv[1]
tmp = path + ".tmp"

zin = zipfile.ZipFile(path)
items = {n: zin.read(n) for n in zin.namelist()}
zin.close()

doc = items["word/document.xml"].decode("utf-8")
doc = doc.replace("<w:pgNumType/>", "")

rels = items["word/_rels/document.xml.rels"].decode("utf-8")
rid2target = {}
for rel in re.finditer(r"<Relationship\b[^>]*/?>", rels):
    tag = rel.group(0)
    rid = re.search(r'Id="([^"]+)"', tag)
    tgt = re.search(r'Target="([^"]+)"', tag)
    if rid and tgt:
        rid2target[rid.group(1)] = tgt.group(1)

patched = []
for m in re.finditer(r"<w:sectPr\b[^>]*>.*?</w:sectPr>", doc, re.S):
    block = m.group(0)
    fmt = re.search(r'<w:pgNumType[^>]*w:fmt="([^"]+)"', block)
    if not fmt:
        continue
    switch = "ROMAN" if "roman" in fmt.group(1).lower() else "arabic"
    for fr in re.finditer(r"<w:footerReference\b[^>]*/>", block):
        tag = fr.group(0)
        if 'w:type="default"' not in tag:
            continue
        rid = re.search(r'r:id="([^"]+)"', tag)
        if not rid:
            continue
        fname = "word/" + rid2target.get(rid.group(1), "").lstrip("/")
        if fname not in items:
            continue
        fx = items[fname].decode("utf-8")
        fx2 = re.sub(
            r"(<w:instrText[^>]*>)([^<]*\bPAGE\b[^<]*)(</w:instrText>)",
            lambda mm, s=switch: mm.group(1) + f" PAGE \\* {s} \\* MERGEFORMAT " + mm.group(3),
            fx,
        )
        fx2 = re.sub(
            r'(<w:fldSimple[^>]*w:instr=")\s*PAGE\s*(")',
            lambda mm, s=switch: mm.group(1) + f" PAGE \\* {s} \\* MERGEFORMAT " + mm.group(2),
            fx2,
        )
        if fx2 != fx:
            items[fname] = fx2.encode("utf-8")
            patched.append((fname, switch))

items["word/document.xml"] = doc.encode("utf-8")

zout = zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED)
for n, d in items.items():
    zout.writestr(n, d)
zout.close()
shutil.move(tmp, path)
print("patched footers:", patched or "none found")
