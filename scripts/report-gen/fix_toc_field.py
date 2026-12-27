#!/usr/bin/env python3
"""Fix TOC field paragraph: remove the partially-duplicated first placeholder
entry that add_toc_placeholders.py leaves inside the field-start paragraph
(after the `separate` fldChar). Keeps a valid field structure:
para0 = begin + instrText + separate ; entries ; end-para."""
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

for m in re.finditer(r"<w:p\b[^>]*>(?:(?!</w:p>).)*?</w:p>", doc, re.S):
    p = m.group(0)
    if "TOC \\h" not in p and 'TOC \\o' not in p:
        continue
    sep = p.find('<w:fldChar w:fldCharType="separate"/>')
    if sep == -1:
        continue
    run_close = "</w:r>"
    after_sep = p[sep + len('<w:fldChar w:fldCharType="separate"/>'):]
    if "<w:hyperlink" not in after_sep:
        continue  # already clean
    # drop the stray entry content after the separate run; close the run + paragraph
    fixed = p[:sep + len('<w:fldChar w:fldCharType="separate"/>')] + run_close + "</w:p>"
    doc = doc[:m.start()] + fixed + doc[m.end():]
    print("cleaned TOC field-start paragraph")
    break

items["word/document.xml"] = doc.encode("utf-8")
zout = zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED)
for n, d in items.items():
    zout.writestr(n, d)
zout.close()
shutil.move(tmp, path)
print("done")
