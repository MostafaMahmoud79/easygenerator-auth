import { SITE_NAME } from '../lib/site';

/** The shield-and-keyhole mark; the same artwork as public/favicon.svg. */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="logo-gradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4f7bff" />
          <stop offset="1" stopColor="#1f45d6" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill="url(#logo-gradient)" />
      <path
        d="M32 11 49 17.5V30c0 11.2-7.2 19.4-17 22.5C22.2 49.4 15 41.2 15 30V17.5Z"
        fill="#fff"
      />
      <circle cx="32" cy="28.5" r="5.5" fill="#2f5bff" />
      <path d="M29.6 31.5h4.8l1.6 10.5h-8Z" fill="#2f5bff" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="brand">
      <LogoMark />
      <span className="brand__name">{SITE_NAME}</span>
    </span>
  );
}
