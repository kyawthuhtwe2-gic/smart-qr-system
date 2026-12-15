/** Main Admin mark: a crown over a QR glyph. Uses currentColor, so it follows the brand-mark text colour. */
export default function MainAdminLogo({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M6 12 4.5 5.5 10 9l6-5 6 5 5.5-3.5L26 12z" />
      <rect x="5" y="16" width="8" height="8" rx="1.5" />
      <rect x="19" y="16" width="8" height="8" rx="1.5" />
      <path d="M5 28h8M19 28h2M25 28h2M23 20v4" />
    </svg>
  );
}
