import Link from "next/link";

export function BrandLogo({ footer = false }: { footer?: boolean }) {
  return (
    <Link className={footer ? "brand brand-footer" : "brand"} href="/" aria-label="MintOS home">
      <svg className="brand-symbol" viewBox="0 0 40 40" aria-hidden="true">
        <defs>
          <linearGradient id="mintosMark" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e60072" />
            <stop offset="1" stopColor="#ff9bc8" />
          </linearGradient>
        </defs>
        <path d="M5 31V12.5c0-5.5 6.7-8.2 10.5-4.2L20 13l4.5-4.7C28.3 4.3 35 7 35 12.5V31h-7V15.2l-8 8.1-8-8.1V31H5Z" fill="url(#mintosMark)" />
      </svg>
      <span className="brand-word"><span className="brand-mint">Mint</span><span className="brand-os">OS</span></span>
    </Link>
  );
}
