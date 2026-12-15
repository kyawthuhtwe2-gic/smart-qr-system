import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, LogOut, Menu, PackageCheck, PanelLeftClose, ShieldCheck, Store, UserRound, X } from 'lucide-react';
import { useMainAdminAuth } from '../context/MainAdminAuthContext';
import ThemeToggle from '../components/common/ThemeToggle';
import IconButton from '../components/common/IconButton';
import ConfirmModal from '../components/common/ConfirmModal';

const COLLAPSE_STORAGE_KEY = 'main-admin:sidebar-collapsed';

const readCollapsed = () => {
  try {
    return localStorage.getItem(COLLAPSE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

const NAV = [
  { to: '/main-admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/main-admin/shop-admins', label: 'Shop Admins', icon: Store },
  { to: '/main-admin/packages', label: 'Packages', icon: PackageCheck },
];

/** Same shell (sidebar, topbar, theme, logout) as the shop admin layout, with Main Admin navigation. */
export default function MainAdminLayout() {
  const { user, logout } = useMainAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.classList.toggle('sidebar-collapsed', collapsed);
    try {
      localStorage.setItem(COLLAPSE_STORAGE_KEY, collapsed ? '1' : '0');
    } catch {
      // Storage unavailable: the choice just lasts for this visit.
    }
    return () => document.body.classList.remove('sidebar-collapsed');
  }, [collapsed]);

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
    navigate('/main-admin/login', { replace: true });
  };

  const cancelLogout = useCallback(() => setConfirmLogout(false), []);

  return (
    <>
      <aside id="admin-sidebar" className={`app-sidebar${open ? ' open' : ''}`} aria-label="Primary">
        <div className="sidebar-brand">
          <button
            type="button"
            className="brand-mark brand-mark-btn"
            aria-label="Show sidebar"
            title="Show sidebar"
            aria-hidden={!collapsed}
            tabIndex={collapsed ? 0 : -1}
            onClick={() => collapsed && setCollapsed(false)}
          >
            <ShieldCheck size={20} aria-hidden="true" />
          </button>
          <div className="brand-text">
            <div className="brand-name">Smart QR System</div>
            <div className="brand-sub">Main Admin</div>
          </div>
          <IconButton icon={X} label="Close menu" variant="outline-secondary" className="sidebar-close d-lg-none" onClick={() => setOpen(false)} />
          <IconButton
            icon={PanelLeftClose}
            label="Hide sidebar"
            variant="outline-secondary"
            className="sidebar-close sidebar-collapse-btn d-none d-lg-inline-flex"
            aria-expanded={!collapsed}
            aria-controls="admin-sidebar"
            onClick={() => setCollapsed(true)}
          />
        </div>

        <nav className="sidebar-nav">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `app-nav-link${isActive ? ' active' : ''}`} title={collapsed ? label : undefined} aria-label={collapsed ? label : undefined}>
              <Icon size={19} aria-hidden="true" />
              <span className="app-nav-label">{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-theme">
            <span className="sidebar-theme-label">Theme</span>
            <span className="sidebar-theme-full"><ThemeToggle /></span>
            <span className="sidebar-theme-compact"><ThemeToggle compact /></span>
          </div>

          <div className="sidebar-user">
            <span className="user-avatar" title={collapsed ? user?.email : undefined}>
              <span className="avatar-letter" aria-hidden="true">{(user?.name || user?.email || '?').charAt(0).toUpperCase()}</span>
              <UserRound className="avatar-icon" size={19} aria-hidden="true" />
            </span>
            <div className="min-w-0 sidebar-user-text">
              <div className="user-name text-truncate">{user?.name}</div>
              <div className="user-email text-truncate" title={user?.email}>{user?.email}</div>
            </div>
          </div>

          <button type="button" className="btn btn-outline-danger btn-ic sidebar-logout" title="Log out" aria-label="Log out" onClick={() => setConfirmLogout(true)}>
            <LogOut size={19} aria-hidden="true" />
            <span className="sidebar-logout-label">Log out</span>
          </button>
        </div>
      </aside>

      {open && <div className="app-overlay d-lg-none" onClick={() => setOpen(false)} aria-hidden="true" />}

      <div className="app-main">
        <header className="app-topbar d-lg-none">
          <div className="topbar-main d-flex align-items-center gap-2 min-w-0">
            <IconButton icon={Menu} label="Open menu" aria-expanded={open} aria-controls="admin-sidebar" className="d-lg-none" onClick={() => setOpen(true)} />
            <span className="topbar-brand">Main Admin</span>
          </div>
        </header>

        <main className="app-content">
          <Outlet />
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
