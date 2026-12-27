#!/usr/bin/env python3
"""Audit charts + exact LOC stats for radar-jahan audit report.
Outputs:
  scripts/report-gen/audit-charts/loc_by_module.png
  scripts/report-gen/audit-charts/top_files.png
  scripts/report-gen/audit-stats.json   (modules + per-file LOC map)
"""
import json, os
import matplotlib
matplotlib.use("Agg")
import matplotlib.font_manager as fm
import matplotlib.pyplot as plt
from matplotlib.font_manager import FontProperties

ROOT = "/home/z/my-project"
OUT = os.path.join(ROOT, "scripts/report-gen/audit-charts")
os.makedirs(OUT, exist_ok=True)

# Persian-capable font: Vazirmatn (project-bundled)
FA_REG = os.path.join(ROOT, "scripts/report-gen/fonts/Vazirmatn-Regular.ttf")
FA_BOLD = os.path.join(ROOT, "scripts/report-gen/fonts/Vazirmatn-Bold.ttf")
fm.fontManager.addfont(FA_REG)
fm.fontManager.addfont(FA_BOLD)
plt.rcParams["font.family"] = "Vazirmatn"
plt.rcParams["axes.unicode_minus"] = False
FA = FontProperties(fname=FA_REG)

import arabic_reshaper
from bidi.algorithm import get_display
def fa(t):
    return get_display(arabic_reshaper.reshape(t))

PRIMARY = "#1B6B7A"      # DM-1 table accent (matches report tables)
GRID = "#E0E0E0"
TEXT = "#333333"

CODE_EXT = {".ts", ".tsx", ".css", ".py", ".sh", ".mjs", ".js"}
MD_EXT = {".md"}
SKIP_DIRS = {"node_modules", ".next", ".git", "download", "upload", "skills"}

def loc_of(path):
    try:
        with open(path, "rb") as f:
            return sum(1 for _ in f)
    except Exception:
        return 0

files = {}
for dirpath, dirnames, filenames in os.walk(ROOT):
    dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS and not d.startswith(".git")]
    for name in filenames:
        ext = os.path.splitext(name)[1].lower()
        p = os.path.join(dirpath, name)
        rel = os.path.relpath(p, ROOT)
        if (ext in CODE_EXT or ext in MD_EXT) and "report-gen" not in rel:
            files[rel] = loc_of(p)

def folder_sum(prefix, exts=None):
    tot = 0
    for rel, n in files.items():
        if rel.startswith(prefix):
            tot += n
    return tot

lib = sum(n for r, n in files.items() if r.startswith("src/lib/"))
comp = sum(n for r, n in files.items() if r.startswith("src/components/"))
api = sum(n for r, n in files.items() if r.startswith("src/app/api/"))
app_core = sum(n for r, n in files.items() if r.startswith("src/app/") and not r.startswith("src/app/api/")
               and r != "src/instrumentation.ts")
instr = files.get("src/instrumentation.ts", 0)
scripts_top = sum(n for r, n in files.items() if r.startswith("scripts/") and "/report-gen/" not in r)
zscripts = sum(n for r, n in files.items() if r.startswith(".zscripts/"))
docs = sum(n for r, n in files.items() if r.startswith("docs/") and r.endswith(".md"))
root_docs = files.get("README.md", 0) + files.get("AGENTS.md", 0)
src_total = sum(n for r, n in files.items() if r.startswith("src/"))
all_total = sum(files.values())

modules = [
    (fa("کتابخانهٔ دامنه src/lib"), lib),
    (fa("کامپوننت‌های رابط src/components"), comp),
    (fa("مسیرهای API (۲۰ مسیر)"), api),
    (fa("ورودی و استایل src/app"), app_core + instr),
    (fa("ابزار و تست scripts"), scripts_top),
    (fa("زیرساخت .zscripts"), zscripts),
    (fa("مستندات docs"), docs + root_docs),
]

# ── Chart 1: LOC by module (horizontal, Persian labels) ──
fig, ax = plt.subplots(figsize=(10, 6))
labels = [m[0] for m in modules][::-1]
vals = [m[1] for m in modules][::-1]
bars = ax.barh(labels, vals, color=PRIMARY, height=0.62, edgecolor="white")
for b, v in zip(bars, vals):
    ax.text(b.get_width() + max(vals) * 0.012, b.get_y() + b.get_height() / 2,
            f"{v:,}", va="center", ha="left", fontsize=11, fontproperties=FA, color=TEXT)
ax.set_title(fa("توزیع حجم کد پروژهٔ «رادار جهان» بر اساس ماژول (خط)"),
             fontproperties=FontProperties(fname=FA_BOLD), fontsize=14, pad=14, color=TEXT)
ax.set_xlabel(fa("تعداد خط"), fontproperties=FA, fontsize=11, color=TEXT)
ax.tick_params(axis="y", labelsize=12)
for t in ax.get_yticklabels():
    t.set_fontproperties(FA)
for t in ax.get_xticklabels():
    t.set_fontproperties(FA)
ax.spines[["top", "right"]].set_visible(False)
ax.grid(axis="x", alpha=0.3, color=GRID)
ax.set_xlim(0, max(vals) * 1.14)
fig.tight_layout()
c1 = os.path.join(OUT, "loc_by_module.png")
fig.savefig(c1, dpi=200, facecolor="white")
plt.close(fig)

# ── Chart 2: top-12 largest files ──
top = sorted(files.items(), key=lambda kv: -kv[1])[:12]
fig, ax = plt.subplots(figsize=(10, 6.5))
tnames = [os.path.basename(r) for r, _ in top][::-1]
tvals = [v for _, v in top][::-1]
bars = ax.barh(tnames, tvals, color="#2E7F8F", height=0.62, edgecolor="white")
for b, v in zip(bars, tvals):
    ax.text(b.get_width() + max(tvals) * 0.012, b.get_y() + b.get_height() / 2,
            f"{v:,}", va="center", ha="left", fontsize=10.5, color=TEXT)
ax.set_title(fa("۱۲ فایل پرحجم سورس (خط) — کاندیداهای تقسیم به زیرماژول"),
             fontproperties=FontProperties(fname=FA_BOLD), fontsize=14, pad=14, color=TEXT)
ax.set_xlabel(fa("تعداد خط"), fontproperties=FA, fontsize=11, color=TEXT)
for t in ax.get_yticklabels():
    t.set_fontsize(10.5)
    t.set_fontfamily("DejaVu Sans")
ax.spines[["top", "right"]].set_visible(False)
ax.grid(axis="x", alpha=0.3, color=GRID)
ax.set_xlim(0, max(tvals) * 1.14)
fig.tight_layout()
c2 = os.path.join(OUT, "top_files.png")
fig.savefig(c2, dpi=200, facecolor="white")
plt.close(fig)

stats = {
    "modules": {
        "lib": lib, "components": comp, "api": api, "appCore": app_core + instr,
        "scriptsTop": scripts_top, "zscripts": zscripts, "docs": docs + root_docs,
        "srcTotal": src_total, "allTotal": all_total,
    },
    "files": dict(sorted(files.items())),
}
with open(os.path.join(ROOT, "scripts/report-gen/audit-stats.json"), "w") as f:
    json.dump(stats, f, ensure_ascii=False, indent=1)

print("src total:", src_total, "| all code+docs:", all_total)
print("modules:", {k: v for k, v in stats["modules"].items()})
print("chart1:", c1, os.path.getsize(c1), "bytes")
print("chart2:", c2, os.path.getsize(c2), "bytes")

# blank-check both PNGs
from PIL import Image
for c in (c1, c2):
    im = Image.open(c).convert("L")
    h = im.histogram()
    nonwhite = 1 - h[255] / sum(h)
    print(os.path.basename(c), im.size, "non-white ratio:", round(nonwhite, 3))
