import { Navigate, Route, Routes } from 'react-router-dom';
import { MainAdminAuthProvider } from '../context/MainAdminAuthContext';
import MainAdminRoute from './MainAdminRoute';
import MainAdminLayout from '../layouts/MainAdminLayout';
import ThemeToggle from '../components/common/ThemeToggle';
import MainAdminLogo from '../components/common/MainAdminLogo';
import MainAdminLogin from '../pages/mainAdmin/MainAdminLogin';
import Account from '../pages/mainAdmin/Account';
import MainAdminDashboard from '../pages/mainAdmin/MainAdminDashboard';
import MainAdminPackage from '../pages/mainAdmin/MainAdminPackage';

function LoginShell() {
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
          <h1 className="h4 mb-0 fw-bold">Smart QR System</h1>
        </div>
        <div className="card">
          <div className="card-body p-4">
            <MainAdminLogin />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function MainAdminApp() {
  return (
    <MainAdminAuthProvider>
      <Routes>
        <Route path="login" element={<LoginShell />} />
        <Route element={<MainAdminRoute />}>
          <Route element={<MainAdminLayout />}>
            <Route index element={<MainAdminDashboard />} />
            <Route path="shops" element={<Account />} />
            <Route path="shop-admins" element={<Navigate to="/main-admin/shops" replace />} />
            <Route path="packages" element={<MainAdminPackage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/main-admin" replace />} />
      </Routes>
    </MainAdminAuthProvider>
  );
}
