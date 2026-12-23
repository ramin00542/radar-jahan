/**
 * لوگوی «رادار جهان» — نشان رادار + کرهٔ زمین
 * نسخهٔ درون‌خطی همین لوگو در /logo.svg است (فاوآیکون)؛
 * پرتو این نسخه با keyframes مشترک radar-spin می‌چرخد و
 * تحت prefers-reduced-motion از طریق کلاس logo-sweep خاموش می‌شود.
 */
export default function Logo({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 96"
      className={className}
      role="img"
      aria-label="لوگوی رادار جهان"
    >
      <defs>
        <radialGradient id="logo-bg" cx="0.5" cy="0.38" r="0.85">
          <stop offset="0" stopColor="#13233f" />
          <stop offset="1" stopColor="#04060b" />
        </radialGradient>
        <linearGradient id="logo-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#34d399" />
          <stop offset="0.55" stopColor="#22d3ee" />
          <stop offset="1" stopColor="#059669" />
        </linearGradient>
        <linearGradient id="logo-sweep-grad" gradientUnits="userSpaceOnUse" x1="86.64" y1="37.65" x2="50" y2="26">
          <stop offset="0" stopColor="#34d399" stopOpacity="0.55" />
          <stop offset="1" stopColor="#34d399" stopOpacity="0" />
        </linearGradient>
        <clipPath id="logo-inner">
          <circle cx="48" cy="48" r="40" />
        </clipPath>
      </defs>

      {/* بدنه نشان */}
      <circle cx="48" cy="48" r="46" fill="url(#logo-bg)" />
      <circle cx="48" cy="48" r="44.5" fill="none" stroke="url(#logo-ring)" strokeWidth="3" />

      {/* شبکهٔ کرهٔ زمین (جهان) */}
      <g clipPath="url(#logo-inner)" stroke="#34d399" fill="none" opacity="0.26" strokeWidth="1.1">
        <circle cx="48" cy="48" r="34" />
        <ellipse cx="48" cy="48" rx="22" ry="34" />
        <ellipse cx="48" cy="48" rx="9" ry="34" />
        <ellipse cx="48" cy="48" rx="34" ry="22" />
        <ellipse cx="48" cy="48" rx="34" ry="9" />
      </g>

      {/* حلقه‌های رادار */}
      <g stroke="#34d399" fill="none" opacity="0.5" strokeWidth="1.2">
        <circle cx="48" cy="48" r="12" />
        <circle cx="48" cy="48" r="24" />
      </g>

      {/* تیک‌های جهات اصلی */}
      <g stroke="#5eead4" strokeWidth="2" strokeLinecap="round" opacity="0.85">
        <line x1="48" y1="8" x2="48" y2="14" />
        <line x1="48" y1="82" x2="48" y2="88" />
        <line x1="8" y1="48" x2="14" y2="48" />
        <line x1="82" y1="48" x2="88" y2="48" />
      </g>

      {/* پرتو چرخان رادار */}
      <g clipPath="url(#logo-inner)">
        <g className="logo-sweep">
          <path d="M48 48 L48 8 A40 40 0 0 1 86.64 37.65 Z" fill="url(#logo-sweep-grad)" />
          <line x1="48" y1="48" x2="86.64" y2="37.65" stroke="#6ee7b7" strokeWidth="2.4" strokeLinecap="round" opacity="0.9" />
        </g>
      </g>

      {/* سیگنال‌ها */}
      <circle cx="63" cy="30" r="6" fill="#34d399" opacity="0.22" />
      <circle cx="63" cy="30" r="3.1" fill="#34d399" />
      <circle cx="31" cy="61" r="4.6" fill="#22d3ee" opacity="0.2" />
      <circle cx="31" cy="61" r="2.3" fill="#22d3ee" />

      {/* مرکز */}
      <circle cx="48" cy="48" r="6.5" fill="none" stroke="#34d399" strokeWidth="1.2" opacity="0.5" />
      <circle cx="48" cy="48" r="3.2" fill="#a7f3d0" />
    </svg>
  );
}
