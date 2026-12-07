import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { History, LayoutDashboard, LogOut, Menu, Package, QrCode, ReceiptText, Settings, ShoppingCart, Tags, ChartNoAxesCombined, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import useBranding from '../hooks/useBranding';
import ThemeToggle from '../components/common/ThemeToggle';
import IconButton from '../components/common/IconButton';
import ConfirmModal from '../components/common/ConfirmModal';

const NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/categories', label: 'Categories', icon: Tags },
  { to: '/admin/items', label: 'Items', icon: Package },
  { to: '/admin/tables', label: 'QR Codes', icon: QrCode },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

const DOUBLE_GOLD_NAV = [
  { to: '/admin/pos', label: 'Sales / POS', icon: ShoppingCart },
  { to: '/admin/sales', label: 'Sales history', icon: History },
  { to: '/admin/invoices', label: 'Invoices', icon: ReceiptText },
  { to: '/admin/reports', label: 'Reports', icon: ChartNoAxesCombined },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const branding = useBranding();
  const [open, setOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Close the drawer after navigating, and lock page scroll while it is open.
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.classList.toggle('nav-open', open);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('nav-open');
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
      setConfirmLogout(false);
    }
    navigate('/admin/login', { replace: true });
  };

  const cancelLogout = useCallback(() => setConfirmLogout(false), []);

  const initial = branding.name.charAt(0).toUpperCase();

  return (
    <>
      <aside id="admin-sidebar" className={`app-sidebar${open ? ' open' : ''}`} aria-label="Primary">
        <div className="sidebar-brand">
          <span className="brand-mark" aria-hidden="true">
            {branding.logoUrl ? <img src={branding.logoUrl} alt="" /> : initial}
          </span>
          <div className="brand-text">
            <div className="brand-name">{branding.name}</div>
            <div className="brand-sub">Manager</div>
          </div>
          <IconButton icon={X} label="Close menu" variant="outline-secondary" className="sidebar-close d-lg-none" onClick={() => setOpen(false)} />
        </div>

        <nav className="sidebar-nav">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className="app-nav-link">
              <Icon size={19} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-theme">
            <span className="sidebar-theme-label">Theme</span>
            <ThemeToggle />
          </div>

          <div className="sidebar-user">
            <span className="user-avatar" aria-hidden="true">
              {(user?.name || user?.email || '?').charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <div className="user-name text-truncate">{user?.name}</div>
              <div className="user-email text-truncate" title={user?.email}>
                {user?.email}
              </div>
            </div>
          </div>

          <button type="button" className="btn btn-outline-danger btn-ic sidebar-logout" onClick={() => setConfirmLogout(true)}>
            <LogOut size={17} aria-hidden="true" />
            Log out
          </button>
        </div>
      </aside>

      {open && <div className="app-overlay d-lg-none" onClick={() => setOpen(false)} aria-hidden="true" />}

      <div className="app-main">
        <header className={`app-topbar${branding.packageKey === 'double_gold' ? ' app-topbar-double-gold' : ' d-lg-none'}`}>
          <div className="topbar-main d-flex align-items-center gap-2 min-w-0">
            <IconButton
              icon={Menu}
              label="Open menu"
              aria-expanded={open}
              aria-controls="admin-sidebar"
              className="d-lg-none"
              onClick={() => setOpen(true)}
            />
            {branding.packageKey !== 'double_gold' && (
              <span className="topbar-brand">{branding.name}</span>
            )}
          </div>
          {branding.packageKey === 'double_gold' && (
            <nav className="double-gold-top-nav" aria-label="Sales navigation">
              {DOUBLE_GOLD_NAV.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} className="double-gold-top-link">
                  <Icon size={18} aria-hidden="true" />
                  {label}
                </NavLink>
              ))}
            </nav>
          )}
        </header>

        <main className="app-content">
          <Outlet context={{ packageKey: branding.packageKey, packageLoaded: branding.loaded }} />
        </main>
      </div>

      {confirmLogout && (
        <ConfirmModal title="Log out" confirmLabel="Log out" busy={loggingOut} onConfirm={handleLogout} onCancel={cancelLogout}>
          Are you sure you want to log out?
        </ConfirmModal>
      )}
    </>
  );
}
