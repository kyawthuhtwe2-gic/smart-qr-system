/** Smart QR System brand logo (frontend/public/logo.png). */
export default function MainAdminLogo({ size = 26 }) {
  return <img src="/logo.png" alt="" width={size} height={size} style={{ objectFit: 'contain' }} aria-hidden="true" />;
}
