// محاسبهٔ دقیق داده‌های نمایشی برای فایل دموی طراحی — جلالی/قمری/زوداک/فاز ماه/روز سال
import * as A from "astronomy-engine";

const date = new Date("2026-12-24T12:00:00+03:30"); // ظهر ۲۴ دسامبر ۲۰۲۶ به وقت تهران

const jalali = new Intl.DateTimeFormat("fa-u-ca-persian-nu-latn", { dateStyle: "long" }).format(date);
const weekdayFa = new Intl.DateTimeFormat("fa-IR", { weekday: "long" }).format(date);
const hijri = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { dateStyle: "long" }).format(date);
const hijriShort = new Intl.DateTimeFormat("fa-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "long", year: "numeric" }).format(date);
const gregorianFa = new Intl.DateTimeFormat("fa-u-ca-gregory-nu-latn", { dateStyle: "long" }).format(date);
const weekdayFirstDey = new Intl.DateTimeFormat("fa-IR", { weekday: "long" }).format(new Date("2026-12-22T12:00:00+03:30"));

// فاز ماه با astronomy-engine — phase_fraction = کسر روشنایی دیسک (کالیبره‌شده: 0=ماه نو، ~1=ماه کامل)
const illum = A.Illumination(A.Body.Moon, date);
const illumPct = illum.phase_fraction * 100;
let moonName = "ماه نو";
if (illumPct < 6) moonName = "ماه نو";
else if (illumPct < 48) moonName = "هلال فزاینده";
else if (illumPct < 56) moonName = "تربیع";
else if (illumPct < 94) moonName = "هلال کاهنده";
else moonName = "ماه کامل (شب چهارده)";

const start = Date.UTC(2026, 0, 1);
const dayOfYear = Math.floor((date.getTime() - start) / 86400000) + 1;
const weekNumber = Math.ceil((dayOfYear + new Date(Date.UTC(2026, 0, 1)).getUTCDay()) / 7);

console.log(JSON.stringify({
  jalali, weekdayFa, hijri, hijriShort, gregorianFa, weekdayFirstDey,
  moonPhaseDeg: Math.round(illum.phase_angle), moonIllumPct: Math.round(illumPct),
  moonName, dayOfYear, weekNumber,
}, null, 2));
