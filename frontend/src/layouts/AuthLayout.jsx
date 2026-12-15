import { Outlet } from 'react-router-dom';
import ThemeToggle from '../components/common/ThemeToggle';
import MainAdminLogo from '../components/common/MainAdminLogo';
import usePublicBranding from '../hooks/usePublicBranding';

export default function AuthLayout() {
  const branding = usePublicBranding();

  return (
    <div className="auth-wrap">
      <div className="auth-theme">
        <ThemeToggle />
      </div>
      <div style={{ width: '100%', maxWidth: 420 }}>
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden="true">
            <MainAdminLogo size={32} />
          </span>
          <h1 className="h4 mb-0 fw-bold">{branding?.name || 'Smart QR System'}</h1>
        </div>
        <div className="card">
          <div className="card-body p-4">
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  );
}
