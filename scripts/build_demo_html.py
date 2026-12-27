#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ساخت radar-jahan-demo.html — دموی تک‌فایلی «رادار جهان» ساخته‌شده از خود سایت واقعی:
  - CSS واقعی کامپایل‌شدهٔ پروژه (چانک production)
  - DOM واقعی رندرشدهٔ داشبورد (SSR)
  - دادهٔ واقعی از APIهای زندهٔ خود سایت (اخبار، منابع، تقویم، مناسبت‌ها)
تب‌های دیگر (اخبار/تقویم/تبدیل/نشان‌ها/منابع) با همان کلاس‌های واقعی ساخته می‌شوند.
خروجی: /home/z/my-project/download/radar-jahan-demo.html
"""
import json
import re
import urllib.request
from datetime import datetime, timezone, timedelta

BASE = "http://localhost:3000"
SNAPSHOT = "/tmp/local.html"
CSS_PATH = "/home/z/my-project/.zscripts/real.css"
OUT = "/home/z/my-project/download/radar-jahan-demo.html"

TABS = ["dashboard", "news", "calendar", "converter", "bookmarks", "sources"]
TAB_LABELS = {"dashboard": "رادار", "news": "اخبار", "calendar": "تقویم",
              "converter": "تبدیل تاریخ", "bookmarks": "نشان‌شده‌ها", "sources": "منابع"}

FA_WEEK = {5: "شنبه", 6: "یکشنبه", 0: "دوشنبه", 1: "سه‌شنبه", 2: "چهارشنبه", 3: "پنجشنبه", 4: "جمعه"}
FA_MONTH_G = {1: "ژانویه", 2: "فوریه", 3: "مارس", 4: "آوریل", 5: "مه", 6: "ژوئن",
              7: "جولای", 8: "اوت", 9: "سپتامبر", 10: "اکتبر", 11: "نوامبر", 12: "دسامبر"}
FA_MONTH_J = {1: "فروردین", 2: "اردیبهشت", 3: "خرداد", 4: "تیر", 5: "مرداد", 6: "شهریور",
              7: "مهر", 8: "آبان", 9: "آذر", 10: "دی", 11: "بهمن", 12: "اسفند"}


def fa_num(x):
    return str(x).translate(str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹"))


def fetch_json(path, fallback=None):
    try:
        with urllib.request.urlopen(BASE + path, timeout=10) as r:
            return json.loads(r.read().decode("utf-8"))
    except Exception as e:
        print(f"  ! fetch {path} failed: {e}")
        return fallback


# ---------- تبدیل جلالی: از API واقعی خود سایت ----------
def conv_jalali(jy, jm, jd):
    return fetch_json(f"/api/calendar/convert?jalali={jy}-{jm}-{jd}")


# ---------- بارگذاری مقدمات ----------
print("1) snapshot + css …")
html = open(SNAPSHOT, encoding="utf-8").read()
body = html[html.find("<body"):]
body = body[body.find(">") + 1:]
body = body[: body.rfind("</body>")]
body = re.sub(r"<script[^>]*>.*?</script>", "", body, flags=re.S)
body = body.replace('<div hidden=""><!--$--><!--/$--></div>', "")

css = open(CSS_PATH, encoding="utf-8").read()

print("2) live data …")
news = fetch_json("/api/news?limit=12") or {}
srcs = fetch_json("/api/sources") or {}
cal = fetch_json("/api/calendar/month?y=1405&m=10") or {}
occ = fetch_json("/api/occasions/month?y=1404&m=10") or {}

news_items = (news.get("items") or [])[:12]
categories = srcs.get("categories") or []
grid = (cal.get("grid") or {})
cells = grid.get("cells") or []
occ_days = occ.get("days") or []
occ_map = cal.get("occasions") or {}

now = datetime.now(timezone.utc)

CAT_FA = {c.get("id"): {"label": c.get("label", c.get("id")), "emoji": c.get("emoji", "📰")} for c in categories}
CAT_FA.setdefault("world", {"label": "جهان", "emoji": "🌍"})
CAT_FA.setdefault("economy", {"label": "اقتصاد", "emoji": "📈"})

print(f"  news={len(news_items)} cats={len(categories)} cells={len(cells)} occdays={len(occ_days)}")


def rel_time(iso):
    try:
        t = datetime.fromisoformat(iso.replace("Z", "+00:00"))
        m = int((now - t).total_seconds() // 60)
        if m < 1:
            return "همین حالا"
        if m < 60:
            return f"{fa_num(m)} دقیقه پیش"
        h = m // 60
        if h < 24:
            return f"{fa_num(h)} ساعت پیش"
        return f"{fa_num(h // 24)} روز پیش"
    except Exception:
        return ""


def esc(s):
    s = "" if s is None else str(s)
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


# ---------- ۳) جداسازی بخش‌های snapshot ----------
i_hdr, i_ftr = body.find("<header"), body.find("<footer")
header_html = body[i_hdr:body.find("</header>") + len("</header>")]

# داک موبایل
d = body.find('ناوبری پایین موبایل')
dock_s = body.rfind("<nav", 0, d)
dock_e = body.find("</nav>", d) + len("</nav>")
dock_html = body[dock_s:dock_e]

footer_html = body[i_ftr:body.find("</footer>") + len("</footer>")]

# محتوای اصلی: بین پایان header تا آغاز footer
content = body[body.find("</header>") + len("</header>"):i_ftr].strip()
w_open_e = content.find(">", content.find('class="fade-up mx-auto'))
wrapper_open = content[: w_open_e + 1]
inner = content[w_open_e + 1:]
if inner.rstrip().endswith("</main></div>"):
    inner = inner.rstrip()[: -len("</div>")]

# تزریق data-tab — تگ‌به‌تگ و مستقل از ترتیب اتریبیوت‌ها
def inject_data_tabs(block, markers):
	"""روی تگ‌های <button …> می‌رود و اگر کلاس شامل یکی از markers بود data-tab تزریق می‌کند."""
	global _tab_idx
	out, pos = [], 0
	while True:
		b = block.find("<button", pos)
		if b < 0:
			out.append(block[pos:])
			break
		e = block.find(">", b)
		tag = block[b:e + 1]
		if any(m in tag for m in markers) and "data-tab" not in tag:
			t = TABS[_tab_idx] if _tab_idx < len(TABS) else None
			_tab_idx += 1
			if t:
				tag = tag[:-1] + f' data-tab="{t}">'
		out.append(block[pos:b] + tag)
		pos = e + 1
	return "".join(out)


_tab_idx = 0
nav_s = header_html.find('ناوبری اصلی')
nav_s = header_html.rfind("<nav", 0, nav_s)
nav_e = header_html.find("</nav>", nav_s)
nav_block = header_html[nav_s:nav_e]
nav_block = inject_data_tabs(nav_block, ["tab rounded-full"])
header_html = header_html[:nav_s] + nav_block + header_html[nav_e:]

# تزریق data-tab در داک موبایل
_tab_idx = 0
dock_html = inject_data_tabs(dock_html, ["flex min-w-0 flex-1"])

# دکمهٔ لوگو
header_html = re.sub(
	r'<button([^>]*aria-label="رادار جهان[^"]*"[^>]*)>',
	lambda m: f'<button{m.group(1)} data-tab="dashboard">' if "data-tab" not in m.group(1) else m.group(0),
	header_html,
	1,
)

# wrap بخش داشبورد
inner = inner.replace("<main ", '<section id="tab-dashboard" class="tabsec"><main ', 1)
inner = inner[: inner.rfind("</main>") + len("</main>")] + "</section>"

print("3) ساخت تب‌های دیگر …")

# ---------- تب اخبار ----------
cat_chips = ['<button class="chip chip-on">همه</button>']
for c in categories[:9]:
    cat_chips.append(f'<button class="chip"><span>{c.get("emoji","📰")}</span>{c["label"]}</button>')

news_li = []
for it in news_items:
    cat = CAT_FA.get(it.get("category", ""), {"label": "خبر", "emoji": "📰"})
    news_li.append(f'''<li class="flex items-start gap-2.5 rounded-lg bg-panel2/60 px-3 py-2 transition hover:bg-panel2">
  <span class="icon-tile h-9 w-9 text-[15px]">{cat["emoji"]}</span>
  <div class="min-w-0 flex-1">
    <p class="line-clamp-2 text-[13.5px] font-semibold leading-6 text-ink">{esc(it.get("title",""))}</p>
    <div class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink3">
      <span class="font-medium text-ink2">{esc(it.get("source",""))}</span><span aria-hidden="true">•</span>
      <span class="tnum">{rel_time(it.get("publishedAt",""))}</span>
      <span class="chip">{cat["label"]}</span>
      <span class="chip">{"فارسی" if it.get("language")=="fa" else "English"}</span>
    </div>
  </div>
  <button aria-label="نشان کردن" class="modal-close h-8 w-8 shrink-0"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" class="h-4 w-4"><path d="M6 3h12v18l-6-4-6 4z" stroke-linejoin="round"/></svg></button>
</li>''')

news_section = f'''
<section id="tab-news" class="tabsec" hidden>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center gap-3">
      <h1 class="text-[22px] font-black tracking-tight text-white sm:text-[26px]">اخبار زنده</h1>
      <div class="flex items-center gap-1.5">
        <button class="chip chip-on">جدیدترین</button><button class="chip">مهم‌ترین</button><button class="chip">بر اساس منبع</button>
      </div>
      <div class="ms-auto flex w-full items-center gap-2 sm:w-72">
        <input class="input w-full" placeholder="جست‌وجو در تیتر اخبار…" aria-label="جست‌وجو" />
        <button class="btn btn-primary btn-sm shrink-0">جست‌وجو</button>
      </div>
    </div>
    <div class="hscroll">{''.join(cat_chips)}</div>
    <section class="panel fade-up p-4 sm:p-5">
      <div class="mb-3 flex items-center justify-between gap-3">
        <h2 class="section-title"><span aria-hidden="true">📡</span> جریان خبری — {fa_num(len(news_items))} تیتر آخر</h2>
        <span class="text-[11px] text-ink3">به‌روزرسانی خودکار هر ۱۰ دقیقه</span>
      </div>
      <ul class="space-y-1.5">{''.join(news_li)}</ul>
      <div class="divider-h mt-4 pt-3 text-center">
        <button class="btn btn-ghost btn-sm">نمایش اخبار بیشتر</button>
      </div>
    </section>
  </div>
</section>'''

# ---------- تب تقویم ----------
today_iso = cal.get("today") or "2026-12-24"
today_cell = next((c for c in cells if c.get("isToday")), None)
occ_by_iso = {}
for day in occ_days:
    for o in day.get("occasions", []) or []:
        occ_by_iso.setdefault(day.get("iso"), []).append(o)

occ_map = occ_map or {}
weekday_headers = ["ش", "ی", "د", "س", "چ", "پ", "ج"]
cell_html = []
for c in cells:
    iso = c.get("iso")
    in_m = c.get("inMonth")
    wd = datetime.fromisoformat(iso).weekday()  # Mon=0..Sun=6
    col = {0: 2, 1: 3, 2: 4, 3: 5, 4: 6, 5: 0, 6: 1}[wd]  # Sat=0
    is_fri = wd == 4
    occl = occ_map.get(iso) or occ_by_iso.get(iso) or []
    holiday = is_fri and any(x.get("type") == "religious" for x in occl)
    dot = '<span class="mx-auto mt-0.5 block h-1 w-1 rounded-full bg-amber-400"></span>' if occl else '<span class="mx-auto mt-0.5 block h-1 w-1 rounded-full bg-transparent"></span>'
    cls = "text-ink3/50" if not in_m else ("text-red-400" if holiday else "text-ink")
    if c.get("isToday"):
        cls = "rounded-xl bg-emerald-400/15 font-bold text-emerald-300 shadow-[inset_0_0_0_1px_rgba(52,211,153,0.35)]"
    cell_html.append(
        f'<div class="flex min-h-[44px] flex-col items-center justify-center rounded-xl px-1 py-1 text-[13px] tnum {cls}">{fa_num(c.get("day"))}{dot}</div>')

mn = esc(grid.get("monthName") or "دی")
mn_disp = mn if any(ch.isdigit() for ch in mn) else f"{mn} {fa_num(grid.get('year') or 1405)}"
today_occ = occ_map.get(today_iso) or occ_by_iso.get(today_iso) or []
today_occ_li = "".join(
    f'''<li class="rounded-lg bg-panel2/60 px-3 py-2">
  <p class="text-[13px] font-semibold leading-6 text-ink">{x.get("emoji","•")} {esc(x.get("title",""))}</p>
  <p class="mt-0.5 text-[11px] text-ink3">{esc(x.get("sourceRef",""))}</p>
</li>''' for x in today_occ[:6]) or '<li class="rounded-lg bg-panel2/60 px-3 py-2 text-[12px] text-ink3">مناسبت ویژه‌ای ثبت نشده است.</li>'

# سامانه‌های تقویمی امروز — از دادهٔ واقعی occasions
sys_rows = ""
for day in occ_days:
    if day.get("iso") == today_iso:
        dt = day.get("dates", {})
        sys_rows = f'''
  <div class="flex items-center justify-between gap-2 rounded-lg bg-panel2/60 px-3 py-2 text-[13px]"><span class="text-ink2">هجری شمسی</span><b class="tnum">{esc(dt.get("jalali",""))}</b></div>
  <div class="flex items-center justify-between gap-2 rounded-lg bg-panel2/60 px-3 py-2 text-[13px]"><span class="text-ink2">میلادی</span><b class="tnum">{esc(dt.get("gregorian",""))}</b></div>
  <div class="flex items-center justify-between gap-2 rounded-lg bg-panel2/60 px-3 py-2 text-[13px]"><span class="text-ink2">هجری قمری</span><b class="tnum">{esc(dt.get("hijri",""))}</b></div>
  <div class="flex items-center justify-between gap-2 rounded-lg bg-panel2/60 px-3 py-2 text-[13px]"><span class="text-ink2">شاهنشاهی</span><b class="tnum">{esc(dt.get("shahanshahi",""))}</b></div>'''
        break
if not sys_rows:
    sys_rows = '<div class="rounded-lg bg-panel2/60 px-3 py-2 text-[12px] text-ink3">دادهٔ تقویم‌ها در دسترس نیست.</div>'

# روز هفتهٔ امروز به فارسی
tw = FA_WEEK[datetime.fromisoformat(today_iso).weekday()]
tdt = datetime.fromisoformat(today_iso)

calendar_section = f'''
<section id="tab-calendar" class="tabsec" hidden>
  <div class="space-y-4">
    <div class="panel-strong fade-up relative overflow-hidden p-5 sm:p-7">
      <div class="aurora-field"></div>
      <div class="relative flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="text-xs font-semibold text-ink2">امروز — {tw}</p>
          <p class="gold-text mt-1 text-[34px] font-black leading-tight sm:text-[42px]">{fa_num((today_cell or {}).get("day", 3))} {mn_disp}</p>
          <p class="mt-1.5 text-[13px] text-ink2">هم‌زمان در تقویم‌های دیگر جهان</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <button class="chip chip-on">شمسی — تقویم اصلی</button>
          <button class="chip">قمری</button>
          <button class="chip">میلادی</button>
          <button class="chip">شاهنشاهی</button>
        </div>
      </div>
    </div>
    <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_335px]">
      <section class="panel fade-up d1 p-4 sm:p-5">
        <div class="mb-3 flex items-center justify-between gap-3">
          <button class="btn btn-ghost btn-sm" aria-label="ماه قبل">‹</button>
          <h2 class="section-title"><span aria-hidden="true">🗓️</span> {mn_disp}</h2>
          <button class="btn btn-ghost btn-sm" aria-label="ماه بعد">›</button>
        </div>
        <div class="grid grid-cols-7 gap-1">
          {''.join(f'<div class="pb-1 text-center text-[11px] font-bold text-ink3">{w}</div>' for w in weekday_headers)}
          {''.join(cell_html)}
        </div>
        <div class="divider-h mt-3 flex flex-wrap gap-x-4 gap-y-1 pt-3 text-[11px] text-ink3">
          <span class="flex items-center gap-1.5"><span class="h-1.5 w-1.5 rounded-full bg-amber-400"></span> دارای مناسبت</span>
          <span class="flex items-center gap-1.5"><span class="h-1.5 w-1.5 rounded-full bg-red-400"></span> تعطیل رسمی</span>
          <span class="flex items-center gap-1.5"><span class="h-1.5 w-1.5 rounded-full bg-emerald-400"></span> امروز</span>
        </div>
      </section>
      <aside class="space-y-4">
        <div class="panel fade-up d2 p-4">
          <h2 class="section-title mb-3"><span aria-hidden="true">✨</span> مناسبت‌های امروز</h2>
          <ul class="space-y-1.5">{today_occ_li}</ul>
        </div>
        <div class="panel fade-up d3 p-4">
          <h2 class="section-title mb-3"><span aria-hidden="true">🌐</span> امروز در سامانه‌های تقویمی</h2>
          <div class="space-y-1.5">{sys_rows}</div>
        </div>
      </aside>
    </div>
  </div>
</section>'''

# ---------- تب تبدیل تاریخ ----------
samples = []
for jy, jm, jd in [(1405, 10, 3), (1405, 7, 1), (1405, 1, 1), (1404, 12, 29)]:
    r = conv_jalali(jy, jm, jd) or {}
    g = r.get("gregorian") or {}
    if not g:
        continue
    wd = r.get("weekdayFa") or FA_WEEK[datetime(g["y"], g["m"], g["d"]).weekday()]
    samples.append(f'''<div class="flex items-center justify-between gap-2 rounded-lg bg-panel2/60 px-3 py-2 text-[13px]">
  <span class="tnum text-ink2">{fa_num(jd)} {FA_MONTH_J[jm]} {fa_num(jy)}</span>
  <span aria-hidden="true" class="text-ink3">⟵</span>
  <b class="tnum">{fa_num(g["d"])} {FA_MONTH_G[g["m"]]} {fa_num(g["y"])}</b>
  <span class="chip">{wd}</span>
</div>''')

converter_section = f'''
<section id="tab-converter" class="tabsec" hidden>
  <div class="space-y-4">
    <div class="grid gap-4 lg:grid-cols-2">
      <section class="panel fade-up p-4 sm:p-5">
        <h2 class="section-title mb-4"><span aria-hidden="true">🔁</span> شمسی ⟵ میلادی</h2>
        <div class="grid grid-cols-3 gap-2">
          <label class="text-[11px] text-ink2">روز<input class="input tnum mt-1 w-full" value="۳" /></label>
          <label class="text-[11px] text-ink2">ماه<input class="input mt-1 w-full" value="دی" /></label>
          <label class="text-[11px] text-ink2">سال<input class="input tnum mt-1 w-full" value="۱۴۰۵" /></label>
        </div>
        <button class="btn btn-primary mt-3 w-full">تبدیل کن</button>
        <div class="panel-strong mt-3 p-4 text-center">
          <p class="text-[11px] text-ink2">نتیجه</p>
          <p class="tnum mt-1 text-[22px] font-black text-white">۲۴ دسامبر ۲۰۲۶</p>
          <p class="mt-1 text-[12px] text-ink2">پنجشنبه · برابر با ۳ دی ۱۴۰۵</p>
        </div>
      </section>
      <section class="panel fade-up d1 p-4 sm:p-5">
        <h2 class="section-title mb-4"><span aria-hidden="true">🔁</span> میلادی ⟵ شمسی</h2>
        <label class="text-[11px] text-ink2">انتخاب تاریخ میلادی<input type="date" value="2026-12-24" class="input tnum mt-1 w-full" /></label>
        <button class="btn btn-primary mt-3 w-full">تبدیل کن</button>
        <div class="panel-strong mt-3 p-4 text-center">
          <p class="text-[11px] text-ink2">نتیجه</p>
          <p class="tnum mt-1 text-[22px] font-black text-white">۳ دی ۱۴۰۵</p>
          <p class="mt-1 text-[12px] text-ink2">پنجشنبه · ۱۵ رجب ۱۴۴۸</p>
        </div>
      </section>
    </div>
    <section class="panel fade-up d2 p-4 sm:p-5">
      <h2 class="section-title mb-3"><span aria-hidden="true">📋</span> تبدیل‌های نمونه</h2>
      <div class="space-y-1.5">{''.join(samples)}</div>
    </section>
  </div>
</section>'''

# ---------- تب نشان‌شده‌ها ----------
bm_items = "".join(f'''<li class="flex items-start gap-2.5 rounded-lg bg-panel2/60 px-3 py-2 transition hover:bg-panel2">
  <span class="icon-tile h-9 w-9 text-[15px]">{CAT_FA.get(it.get("category", ""), {"emoji": "📰"})["emoji"]}</span>
  <div class="min-w-0 flex-1">
    <p class="line-clamp-2 text-[13.5px] font-semibold leading-6 text-ink">{esc(it.get("title",""))}</p>
    <div class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink3">
      <span class="font-medium text-ink2">{esc(it.get("source",""))}</span><span aria-hidden="true">•</span>
      <span class="tnum">{rel_time(it.get("publishedAt",""))}</span>
    </div>
  </div>
  <button aria-label="حذف نشان" class="modal-close h-8 w-8 shrink-0"><svg viewBox="0 0 24 24" fill="currentColor" class="h-4 w-4 text-amber-300"><path d="M6 3h12v18l-6-4-6 4z"/></svg></button>
</li>''' for it in news_items[:2])

bookmarks_section = f'''
<section id="tab-bookmarks" class="tabsec" hidden>
  <section class="panel fade-up p-4 sm:p-5">
    <div class="mb-3 flex items-center justify-between gap-3">
      <h2 class="section-title"><span aria-hidden="true">🔖</span> نشان‌شده‌ها</h2>
      <span class="chip">۲ مورد</span>
    </div>
    <ul class="space-y-1.5">{bm_items}</ul>
    <div class="divider-h mt-4 pt-3">
      <div class="empty-box">
        <p class="text-[13px] font-semibold">برای نشان‌کردن خبر، آیکون نشان را بزنید</p>
        <p class="mt-1 text-[11.5px]">نمونه‌های بالا فقط برای نمایش طراحی هستند — نشان‌ها در مرورگر شما ذخیره می‌شوند.</p>
      </div>
    </div>
  </section>
</section>'''

# ---------- تب منابع ----------
cat_sections = []
for c in categories[:5]:
    feeds = c.get("feeds") or []
    ok_n = sum(1 for f in feeds if f.get("lastStatus") == "ok")
    chips = "".join(f'''<span class="chip"><span class="h-1.5 w-1.5 rounded-full {'bg-emerald-400' if f.get('lastStatus')=='ok' else 'bg-red-400'}"></span>{esc(f.get("name",""))}<b class="tnum text-ink3">{fa_num(f.get("lastCount",0))}</b></span>''' for f in feeds)
    cat_sections.append(f'''<section class="panel fade-up p-4 sm:p-5">
  <div class="mb-3 flex items-center justify-between gap-3">
    <h2 class="section-title"><span aria-hidden="true">{c.get("emoji","📰")}</span> {esc(c.get("label",""))}</h2>
    <span class="text-[11px] text-ink3">{fa_num(ok_n)} از {fa_num(len(feeds))} منبع سالم</span>
  </div>
  <div class="flex flex-wrap gap-1.5">{chips}</div>
</section>''')

sources_section = f'''
<section id="tab-sources" class="tabsec" hidden>
  <div class="space-y-4">
    <div class="grid grid-cols-3 gap-3">
      <div class="panel fade-up p-4 text-center"><p class="text-[11px] text-ink2">کل منابع</p><p class="tnum mt-1 text-[24px] font-black text-white">{fa_num(srcs.get("total",0))}</p></div>
      <div class="panel fade-up d1 p-4 text-center"><p class="text-[11px] text-ink2">سالم</p><p class="tnum mt-1 text-[24px] font-black text-emerald-300">{fa_num(srcs.get("okCount",0))}</p></div>
      <div class="panel fade-up d2 p-4 text-center"><p class="text-[11px] text-ink2">دسته‌ها</p><p class="tnum mt-1 text-[24px] font-black text-white">{fa_num(len(categories))}</p></div>
    </div>
    {''.join(cat_sections)}
    <div class="empty-box"><p class="text-[12px]">۵ دستهٔ اول در دمو نمایش داده شده — در سایت واقعی همهٔ {fa_num(len(categories))} دسته و {fa_num(srcs.get("total",0))} منبع موجود است.</p></div>
  </div>
</section>'''

# ---------- مودال تنظیمات ----------
settings_modal = '''
<div id="settings-modal" class="fixed inset-0 z-50 hidden" role="dialog" aria-modal="true" aria-label="تنظیمات">
  <div class="absolute inset-0 bg-black/60 backdrop-blur-sm" data-close-settings></div>
  <div class="modal-surface absolute inset-x-4 top-1/2 mx-auto max-w-md -translate-y-1/2 rounded-2xl p-5 sm:inset-x-auto sm:left-1/2 sm:right-auto sm:-translate-x-1/2">
    <div class="mb-4 flex items-center justify-between gap-3">
      <h2 class="section-title"><span aria-hidden="true">⚙️</span> تنظیمات</h2>
      <button class="modal-close" data-close-settings aria-label="بستن"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-4 w-4"><path d="M6 6l12 12M18 6L6 18" stroke-linecap="round"/></svg></button>
    </div>
    <div class="space-y-4">
      <div>
        <p class="mb-1.5 text-[12px] font-bold text-ink2">تقویم اصلی</p>
        <div class="flex flex-wrap gap-1.5">
          <button class="chip chip-on">شمسی</button><button class="chip">قمری</button><button class="chip">میلادی</button><button class="chip">شاهنشاهی</button>
        </div>
      </div>
      <div>
        <p class="mb-1.5 text-[12px] font-bold text-ink2">حالت نمایش</p>
        <div class="flex flex-wrap gap-1.5"><button class="chip chip-on">استاندارد</button><button class="chip">فشرده</button></div>
      </div>
      <div>
        <p class="mb-1.5 text-[12px] font-bold text-ink2">حالت گیمر</p>
        <div class="flex flex-wrap gap-1.5"><button class="chip chip-on">خاموش</button><button class="chip">روشن</button></div>
      </div>
      <div>
        <p class="mb-1.5 text-[12px] font-bold text-ink2">دامنهٔ زبان اخبار</p>
        <div class="flex flex-wrap gap-1.5"><button class="chip chip-on">فقط فارسی</button><button class="chip">همهٔ زبان‌ها</button></div>
      </div>
    </div>
    <button class="btn btn-primary mt-5 w-full">ذخیرهٔ تنظیمات</button>
  </div>
</div>'''

# ---------- اسمبل ----------
print("4) اسمبل نهایی …")
demo_css = '''
/* --- افزوده‌های دمو (فقط این فایل) --- */
.tabsec[hidden]{display:none}
'''

script = '''
(function(){
  var TABS=["dashboard","news","calendar","converter","bookmarks","sources"];
  function setTab(t){
    if(TABS.indexOf(t)<0)return;
    TABS.forEach(function(x){
      var s=document.getElementById('tab-'+x); if(s) s.hidden=(x!==t);
    });
    document.querySelectorAll('[data-tab]').forEach(function(b){
      var on=b.getAttribute('data-tab')===t;
      if(b.classList.contains('tab')){
        b.classList.toggle('tab-on',on);
        if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
      }
      if(b.closest('.glass-dock')){
        var wrap=b.querySelector('span');
        b.classList.toggle('bg-emerald-400/12',on);
        b.classList.toggle('font-bold',on);
        b.classList.toggle('text-emerald-300',on);
        var ico=b.querySelector('span');
        var bar=b.querySelector('span.h-0\\\\.5');
        if(ico){ico.classList.toggle('bg-emerald-400/15',on);ico.classList.toggle('text-emerald-300',on);}
        if(bar){bar.classList.toggle('bg-emerald-400',on);bar.classList.toggle('bg-transparent',!on);}
      }
    });
    window.scrollTo({top:0,behavior:'smooth'});
  }
  document.querySelectorAll('[data-tab]').forEach(function(b){
    b.addEventListener('click',function(){setTab(b.getAttribute('data-tab'));});
  });
  // تنظیمات
  var modal=document.getElementById('settings-modal');
  var sbtn=document.querySelector('button[aria-label^="تنظیمات"]');
  if(sbtn&&modal){
    sbtn.addEventListener('click',function(){modal.classList.remove('hidden');});
    modal.querySelectorAll('[data-close-settings]').forEach(function(x){
      x.addEventListener('click',function(){modal.classList.add('hidden');});
    });
    document.addEventListener('keydown',function(e){if(e.key==='Escape')modal.classList.add('hidden');});
  }
  // چیپ‌های دمو: فقط ظاهری
  document.querySelectorAll('.chip').forEach(function(ch){
    ch.addEventListener('click',function(ev){
      var box=ch.parentElement;
      if(!box)return;
      var group=ch.closest('[id^="settings-modal"]')||ch.closest('.hscroll')||ch.closest('.flex');
      box.querySelectorAll(':scope > .chip').forEach(function(c){c.classList.remove('chip-on');});
      ch.classList.add('chip-on');
    });
  });
  // ساعت زندهٔ تهران — همان ویجت واقعی هیرو که SSR به‌صورت --:--:-- می‌فرستد
  var clk=document.querySelector('#tab-dashboard .panel-strong aside .tnum');
  if(clk){
    function tick(){
      try{
        clk.textContent=new Intl.DateTimeFormat('fa-IR',{timeZone:'Asia/Tehran',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date());
      }catch(e){clk.textContent=new Date().toLocaleTimeString('fa-IR');}
    }
    tick(); setInterval(tick,1000);
  }
})();'''

final = f'''<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>رادار جهان — نسخهٔ دمو (طراحی واقعی سایت)</title>
<meta name="description" content="دموی تک‌فایلی طراحی سایت رادار جهان — ساخته‌شده از CSS و DOM واقعی نسخهٔ production با دادهٔ دمو" />
<!--
  ═══════════════════════════════════════════════════════════════
  رادار جهان — نسخهٔ دمو برای هوش مصنوعی طراحی
  • CSS این فایل، همان CSS کامپایل‌شدهٔ نسخهٔ production سایت است (چانک واقعی)
  • تب «رادار» (داشبورد) همان DOM رندرشدهٔ واقعی سایت است (SSR snapshot)
  • داده‌ها از APIهای واقعی سایت گرفته شده‌اند و در زمان ساخت، زنده بوده‌اند
  • تب‌های اخبار/تقویم/تبدیل تاریخ/نشان‌شده‌ها/منابع با همان کلاس‌های واقعی ساخته شده‌اند
  • مودال تنظیمات نما (demo) است
  طراحی v4 «کنسول آرام» — تم تیرهٔ شفق سبز/فیروزه‌ای، فونت وزیرمتن
  ═══════════════════════════════════════════════════════════════
-->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/Vazirmatn-font-face.css" />
<style>
{css}
{demo_css}
</style>
</head>
<body class="antialiased">
{header_html}
<div class="fade-up mx-auto w-full max-w-7xl px-4 pb-28 pt-5 sm:px-6 md:pb-16">{inner}
{news_section}
{calendar_section}
{converter_section}
{bookmarks_section}
{sources_section}
</div>
{footer_html}
{dock_html}
{settings_modal}
<script>{script}</script>
</body>
</html>'''

with open(OUT, "w", encoding="utf-8") as f:
    f.write(final)
print(f"OK — written {len(final)/1024:.0f} KB -> {OUT}")
