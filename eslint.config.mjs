import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import { dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const eslintConfig = [...nextCoreWebVitals, ...nextTypescript, {
  rules: {
    // TypeScript rules — برگرداندن قواعد خاموش‌شده (ممیزی ۲۷ دسامبر): warn برای دید،
    // error برای موارد ساختاری؛ lint سبز دیگر «بی‌معنا» نیست.
    "@typescript-eslint/no-explicit-any": "warn",
    "@typescript-eslint/no-unused-vars": ["warn", { args: "after-used", argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    "@typescript-eslint/no-non-null-assertion": "off",
    "@typescript-eslint/ban-ts-comment": "warn",
    "@typescript-eslint/prefer-as-const": "warn",
    "@typescript-eslint/no-unused-disable-directive": "off",

    // React rules
    "react-hooks/exhaustive-deps": "warn",
    "react-hooks/purity": "warn",
    // داده‌کاوی/فچ در useEffect الگوی عمدی این اپ است؛ setState در بدنه افکت لازمهٔ آن است
    "react-hooks/set-state-in-effect": "off",
    "react/no-unescaped-entities": "off",
    "react/display-name": "warn",
    "react/prop-types": "off",
    "react-compiler/react-compiler": "off",

    // Next.js rules
    "@next/next/no-img-element": "off", // SmartImage کنترل کامل خطا/پلیس‌هولدر دارد؛ مهاجرت به next/image در P2
    "@next/next/no-html-link-for-pages": "error",

    // General JavaScript rules
    "prefer-const": "warn",
    "no-console": "off", // لاگ ساختاریافته در lib بخشی از طراحی است
    "no-debugger": "warn",
    "no-empty": "warn",
    "no-irregular-whitespace": "warn",
    "no-case-declarations": "warn",
    "no-fallthrough": "error",
    "no-mixed-spaces-and-tabs": "error",
    "no-redeclare": "error",
    "no-unreachable": "error",
    "no-useless-escape": "error",
    "no-undef": "off", // در فایل‌های TS خود TypeScript بررسی می‌کند (قاعدهٔ رسمی eslint-config-next)
    "no-unused-vars": "off", // نسخهٔ @typescript-eslint همان قاعده بالا فعال است
  },
}, {
  ignores: ["node_modules/**", "next-service-dist/**", ".next/**", "out/**", "build/**", "next-env.d.ts", "examples/**", "skills", "upload/**", "scripts/**", "tests/**"]
}];

export default eslintConfig;
