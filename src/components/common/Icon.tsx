import type { ReactNode, SVGProps } from "react";

/**
 * مجموعهٔ آیکون‌های SVG یکدست رادار جهان — جایگزین کامل ایموجی در رابط کاربری.
 * استاندارد: viewBox 24، stroke=currentColor، ضخامت 1.7، سرهای گرد، aria-hidden.
 * ایموجی به‌عنوان آیکون روی ویندوز/لینوکس ناهم‌شکل رندر می‌شود؛ SVG هم‌یشه یکسان است.
 */
const ICONS: Record<string, ReactNode> = {
  /* --- ناوبری --- */
  radar: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4.6" opacity="0.4" />
      <path d="M12 12 17.6 6.4" />
      <circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  news: (
    <>
      <rect x="3" y="5" width="13" height="14" rx="2" />
      <path d="M16 9.5h2.5A2.5 2.5 0 0 1 21 12v5a2 2 0 0 1-2 2H4.5" />
      <path d="M6.5 9h6.5M6.5 12.5h6.5M6.5 16h4" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2.5" />
      <path d="M8 3v4M16 3v4M3 10.5h18" />
      <circle cx="12" cy="15.5" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  swap: (
    <>
      <path d="m17 4 3 3-3 3" />
      <path d="M20 7H4" />
      <path d="m7 20-3-3 3-3" />
      <path d="M4 17h16" />
    </>
  ),
  bookmark: <path d="M18.5 20.5V5A1.5 1.5 0 0 0 17 3.5H7A1.5 1.5 0 0 0 5.5 5v15.5L12 16.5Z" />,
  broadcast: (
    <>
      <circle cx="12" cy="10" r="1.8" fill="currentColor" stroke="none" />
      <path d="M8.6 6.6a5 5 0 0 0 0 6.8M15.4 6.6a5 5 0 0 1 0 6.8" />
      <path d="M5.8 3.9a9 9 0 0 0 0 12.2M18.2 3.9a9 9 0 0 1 0 12.2" />
      <path d="M12 12v8.5" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 6.5h16M4 12h16M4 17.5h16" />
      <circle cx="9.5" cy="6.5" r="1.7" fill="currentColor" stroke="none" />
      <circle cx="15" cy="12" r="1.7" fill="currentColor" stroke="none" />
      <circle cx="8" cy="17.5" r="1.7" fill="currentColor" stroke="none" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c2.8 2.6 4.2 5.6 4.2 9s-1.4 6.4-4.2 9c-2.8-2.6-4.2-5.6-4.2-9S9.2 5.6 12 3Z" />
    </>
  ),
  iranflag: (
    <>
      <rect x="3" y="5.5" width="18" height="4.3" fill="#239f40" stroke="none" />
      <rect x="3" y="9.8" width="18" height="4.4" fill="#f5f7fa" stroke="none" />
      <rect x="3" y="14.2" width="18" height="4.3" fill="#da0000" stroke="none" />
      <rect x="3" y="5.5" width="18" height="13" rx="2" opacity="0.85" />
    </>
  ),
  flag: (
    <>
      <path d="M5.5 21V4" />
      <path d="M5.5 4.5h12.5l-2.7 3.7 2.7 3.7H5.5" />
    </>
  ),

  /* --- دسته‌های خبری --- */
  shield: <path d="M12 3.5 19 6v5.5c0 4.6-3 7.6-7 9-4-1.4-7-4.4-7-9V6Z" />,
  trend: (
    <>
      <path d="m3.5 17 6-6 4 4 7-7.5" />
      <path d="M15.5 7.5h5V12.5" />
    </>
  ),
  coins: (
    <>
      <circle cx="9" cy="9" r="5.5" />
      <path d="M15.1 11.4a5.5 5.5 0 1 1-3.7 3.7" />
      <path d="M9 7v4M7 9h4" />
    </>
  ),
  sparkle: (
    <>
      <path d="m12 3.5 1.8 4.7 4.7 1.8-4.7 1.8L12 16.5l-1.8-4.7-4.7-1.8 4.7-1.8Z" />
      <path d="M18.5 15.5 19.3 17.7 21.5 18.5 19.3 19.3 18.5 21.5 17.7 19.3 15.5 18.5 17.7 17.7Z" />
    </>
  ),
  chip: (
    <>
      <rect x="7" y="7" width="10" height="10" rx="2" />
      <path d="M9 2.5V7M15 2.5V7M9 17v4.5M15 17v4.5M2.5 9H7M2.5 15H7M17 9h4.5M17 15h4.5" />
    </>
  ),
  gamepad: (
    <>
      <path d="M6.5 7h11a4.5 4.5 0 0 1 4.4 5.4l-.9 4.2a2.6 2.6 0 0 1-4.5 1.2L14.6 15h-5.2l-1.9 2.8a2.6 2.6 0 0 1-4.5-1.2l-.9-4.2A4.5 4.5 0 0 1 6.5 7Z" />
      <path d="M8 10.5v3M6.5 12h3" />
      <circle cx="15.8" cy="11" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="17.8" cy="13" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  video: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2.5" />
      <path d="M10.5 9.8v4.4l3.8-2.2Z" fill="currentColor" stroke="none" />
    </>
  ),
  flask: (
    <>
      <path d="M9.5 3h5M10.5 3v6L5.5 18a2 2 0 0 0 1.8 3h9.4a2 2 0 0 0 1.8-3l-5-9V3" />
      <path d="M7.5 15h9" />
    </>
  ),
  planet: (
    <>
      <circle cx="12" cy="12" r="5.2" />
      <ellipse cx="12" cy="12" rx="9.5" ry="3.6" transform="rotate(-22 12 12)" />
    </>
  ),
  trophy: (
    <>
      <path d="M8 4h8v5a4 4 0 0 1-8 0Z" />
      <path d="M8 5H5.5A2.5 2.5 0 0 0 8 9.5M16 5h2.5A2.5 2.5 0 0 1 16 9.5" />
      <path d="M12 13v3.5M8.5 20.5h7M10 16.5h4" />
    </>
  ),
  heart: <path d="M12 20s-7.5-4.6-7.5-9.7A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7C19.5 15.4 12 20 12 20Z" />,
  landmark: (
    <>
      <path d="m12 3 9 5H3Z" />
      <path d="M6 10.5v6M10 10.5v6M14 10.5v6M18 10.5v6" />
      <path d="M4 19.5h16" />
    </>
  ),

  /* --- کنش‌ها و وضعیت‌ها --- */
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-3.6-3.6" />
    </>
  ),
  refresh: (
    <>
      <path d="M3 12a9 9 0 0 1 15.5-6.2L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-15.5 6.2L3 16" />
      <path d="M3 21v-5h5" />
    </>
  ),
  hourglass: (
    <>
      <path d="M6 3h12M6 21h12" />
      <path d="M8 3v3.2c0 1.5 3 2.8 3 5.8s-3 4.3-3 5.8V21M16 3v3.2c0 1.5-3 2.8-3 5.8s3 4.3 3 5.8V21" />
    </>
  ),
  fire: <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5Z" />,
  link: (
    <>
      <path d="M10 14a4.5 4.5 0 0 0 6.4.4l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.7 1.7" />
      <path d="M14 10a4.5 4.5 0 0 0-6.4-.4l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.7-1.7" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M9 7V5A1.5 1.5 0 0 1 10.5 3.5h3A1.5 1.5 0 0 1 15 5v2" />
      <path d="M6.5 7l.8 12.2a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4L17.5 7" />
      <path d="M10 11v6M14 11v6" />
    </>
  ),
  external: (
    <>
      <path d="M14 4h6v6" />
      <path d="M20 4 11 13" />
      <path d="M18 13v5.5A1.5 1.5 0 0 1 16.5 20h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H11" />
    </>
  ),
  play: <path d="M7.5 5.5v13l10.5-6.5Z" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5" />
      <circle cx="12" cy="8" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  filter: <path d="M4 5h16l-6.2 7.2v6.3l-3.6-2.2v-4.1Z" />,
  grid: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
      <rect x="13" y="13" width="7" height="7" rx="1.5" />
    </>
  ),
  list: (
    <>
      <path d="M8.5 6h12M8.5 12h12M8.5 18h12" />
      <circle cx="4.5" cy="6" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="12" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="18" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  close: <path d="m6 6 12 12M18 6 6 18" />,
  "chevron-down": <path d="m6 9.5 6 6 6-6" />,
  "chevron-left": <path d="m14.5 6-6 6 6 6" />,
  "chevron-right": <path d="m9.5 6 6 6-6 6" />,
  "arrow-left": (
    <>
      <path d="M19 12H5" />
      <path d="m11 6-6 6 6 6" />
    </>
  ),
  "arrow-right": (
    <>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </>
  ),
  gift: (
    <>
      <rect x="4" y="8.5" width="16" height="4" rx="1.2" />
      <path d="M5.5 12.5v7A1.5 1.5 0 0 0 7 21h10a1.5 1.5 0 0 0 1.5-1.5v-7M12 8.5V21" />
      <path d="M12 8.5c-1.8 0-4.3-.4-4.3-2.5C7.7 4.4 9 3.6 10 4.1c1.5.7 2 2.7 2 4.4ZM12 8.5c1.8 0 4.3-.4 4.3-2.5C16.3 4.4 15 3.6 14 4.1c-1.5.7-2 2.7-2 4.4Z" />
    </>
  ),
  tag: (
    <>
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h5.3c.4 0 .78.16 1.06.44l7.2 7.2a1.5 1.5 0 0 1 0 2.12l-5.3 5.3a1.5 1.5 0 0 1-2.12 0l-7.2-7.2A1.5 1.5 0 0 1 4 10.8Z" />
      <circle cx="8.5" cy="8.5" r="1.2" />
    </>
  ),
  star: <path d="m12 4 2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4L4.2 9.7l5.4-.8Z" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  eye: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8.5" r="3.2" />
      <path d="M3.5 19.5c.6-3 2.7-5 5.5-5s4.9 2 5.5 5" />
      <circle cx="16.5" cy="9.5" r="2.6" />
      <path d="M16.2 14.6c2.2.3 3.8 1.9 4.4 4.4" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M4.9 4.9 6.7 6.7M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8" />
    </>
  ),
  moon: <path d="M20 13.5A8 8 0 1 1 10.5 4 6.5 6.5 0 0 0 20 13.5Z" />,
  crown: (
    <>
      <path d="M4 17.5 3 8l5 3 4-6 4 6 5-3-1 9.5Z" />
      <path d="M5 20.5h14" />
    </>
  ),
  city: (
    <>
      <rect x="4" y="10" width="5" height="10" rx="1" />
      <rect x="9" y="4.5" width="6" height="15.5" rx="1" />
      <rect x="15" y="12" width="5" height="8" rx="1" />
      <path d="M6.5 13.5h.01M6.5 16.5h.01M12 7.5h.01M12 10.5h.01M12 13.5h.01M17.5 15h.01M17.5 17.5h.01" />
    </>
  ),
  book: (
    <>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15.5H6.5A2.5 2.5 0 0 0 4 21Z" />
      <path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2-.6-1.2.2-2.5 1.6-2.5H17a4 4 0 0 0 4-4c0-5-4-9.5-9-9.5Z" />
      <circle cx="7.5" cy="11" r="1" fill="currentColor" stroke="none" />
      <circle cx="10" cy="7.3" r="1" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="7.3" r="1" fill="currentColor" stroke="none" />
    </>
  ),
};

export type IconName = keyof typeof ICONS;

/** نگاشت دسته‌های خبری به آیکون (src/lib/feeds.ts) */
export const CATEGORY_ICON: Record<string, IconName> = {
  world: "globe",
  war: "shield",
  economy: "trend",
  ai: "sparkle",
  tech: "chip",
  gaming: "gamepad",
  movies: "video",
  science: "flask",
  space: "planet",
  crypto: "coins",
  sports: "trophy",
  health: "heart",
  iran: "iranflag",
};

/** نگاشت نوع مناسبت به آیکون (برچسب‌ها در src/lib/occasion-categories.ts — OCC_TYPE_FA) */
export const OCC_TYPE_ICON: Record<string, IconName> = {
  holiday: "calendar",
  international: "globe",
  religious: "moon",
  festival: "star",
  weird: "sparkle",
  national: "flag",
  awareness: "heart",
  gaming: "gamepad",
};

/** نگاشت شناسهٔ تقویم به آیکون — جایگزین CALENDAR_EMOJI (بدون ایموجی، رندر یکسان روی همهٔ سیستم‌عامل‌ها) */
const CAL_ICON: Record<string, IconName> = {
  shahanshahi: "crown",
  persian: "sun",
  gregorian: "calendar",
  iso: "calendar",
  julian: "calendar",
  "islamic-umalqura": "moon",
  "islamic-civil": "moon",
  islamic: "moon",
  hebrew: "star",
  chinese: "sparkle",
  dangi: "sparkle",
  japanese: "sparkle",
  korean: "sparkle",
  indian: "sun",
  coptic: "sun",
  ethiopic: "sun",
  ethioaa: "sun",
  buddhist: "sun",
  roman: "landmark",
  mayan: "landmark",
};

export function calendarIcon(id: string): IconName {
  return CAL_ICON[id] ?? "calendar";
}

interface IconProps extends SVGProps<SVGSVGElement> {
  name: IconName;
  className?: string;
  strokeWidth?: number;
}

export default function Icon({ name, className, strokeWidth = 1.7, ...rest }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
      {...rest}
    >
      {ICONS[name]}
    </svg>
  );
}
