import Link from "next/link";

export function BrandLogo({ footer = false }: { footer?: boolean }) {
  return (
    <Link className={footer ? "brand footer-brand" : "brand"} href="/" aria-label="MintOS home">
      <svg className="brand-symbol" viewBox="0 0 40 40" aria-hidden="true" fill="none">
        <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 31V10L13 18L20 10L27 18L35 10V31" />
          <path d="M5 10L13 5L20 10L27 5L35 10M13 18V31M27 18V31" opacity=".72"/>
          <path d="M13 31L20 25L27 31" opacity=".72"/>
        </g>
        <g fill="#ff354b" stroke="#ff8791" strokeWidth="1">
          <circle cx="5" cy="10" r="2.2"/><circle cx="13" cy="5" r="2.2"/>
          <circle cx="20" cy="10" r="2.2"/><circle cx="27" cy="5" r="2.2"/>
          <circle cx="35" cy="10" r="2.2"/><circle cx="13" cy="18" r="2.2"/>
          <circle cx="27" cy="18" r="2.2"/><circle cx="5" cy="31" r="2.2"/>
          <circle cx="13" cy="31" r="2.2"/><circle cx="27" cy="31" r="2.2"/>
          <circle cx="35" cy="31" r="2.2"/>
        </g>
      </svg>
      <span className="brand-word"><span className="brand-mint">Mint</span><span className="brand-os">OS</span></span>
    </Link>
  );
}
