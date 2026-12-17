import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Boxes, ChartNoAxesCombined, LayoutDashboard, LogOut, Menu, Package, PanelLeftClose, Settings, Store, UserRound, Wallet, Warehouse, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import useBranding from '../hooks/useBranding';
import ThemeToggle from '../components/common/ThemeToggle';
import IconButton from '../components/common/IconButton';
import LogoImage from '../components/common/LogoImage';
import ConfirmModal from '../components/common/ConfirmModal';
import { rolePrefixFor } from '../utils/rolePaths';
import { hasAnyPermission } from '../utils/permissions';

const COLLAPSE_STORAGE_KEY = 'admin:sidebar-collapsed';

const readCollapsed = () => {
  try {
    return localStorage.getItem(COLLAPSE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

// Sidebar order. `goldOnly` links show only on the Gold package.
const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true, permissions: ['dashboard'] },
  { to: '/sales', label: 'Sales', icon: Store, permissions: ['sales'], goldOnly: true },
  { to: '/goods', label: 'Goods', icon: Boxes, permissions: ['categories', 'items'] },
  { to: '/warehouse', label: 'Warehouse', icon: Warehouse, permissions: ['warehouse'], goldOnly: true },
  { to: '/expenses', label: 'Expenses', icon: Wallet, permissions: ['expenses'], goldOnly: true },
  { to: '/reports', label: 'Reports', icon: ChartNoAxesCombined, permissions: ['reports'], goldOnly: true },
  { to: '/package', label: 'Package', icon: Package, permissions: ['package'] },
  { to: '/settings', label: 'Settings', icon: Settings, permissions: ['shop_settings', 'business_card', 'customize', 'employees', 'qr_codes'] },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const branding = useBranding();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [packageClock, setPackageClock] = useState(Date.now());
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [accountPopup, setAccountPopup] = useState(null);
  const accountButtonRef = useRef(null);
  const accountPopupRef = useRef(null);
  const isGold = branding.packageKey === 'gold';
  const role = user?.role;
  const expiresAt = branding.expiresAt ? Date.parse(branding.expiresAt) : NaN;
  const packageExpired = Number.isFinite(expiresAt) && expiresAt <= packageClock;
  const prefix = rolePrefixFor(role);
  const withPrefix = (links) => links.map(({ to, ...link }) => ({ ...link, to: `${prefix}${to}` }));
  const sidebarLinks = withPrefix(NAV.filter(({ permissions, goldOnly }) => (!goldOnly || isGold) && hasAnyPermission(user, permissions)));
  const can = (keys) => {
    const writePermission = keys.some((key) => ['_insert', '_update', '_delete'].some((suffix) => key.endsWith(suffix)));
    return !(packageExpired && writePermission) && hasAnyPermission(user, keys);
  };

  useEffect(() => {
    if (!Number.isFinite(expiresAt) || expiresAt <= packageClock) {
      return undefined;
    }
    const timer = window.setTimeout(() => setPackageClock(Date.now()), Math.min(expiresAt - packageClock, 2147483647));
    return () => window.clearTimeout(timer);
  }, [expiresAt, packageClock]);

  // Close the drawer after navigating, and lock page scroll while it is open.
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  // Collapsed rail: the account avatar opens a popup with the full account details.
  useEffect(() => {
    if (!collapsed) {
      setAccountPopup(null);
    }
  }, [collapsed]);

  useEffect(() => {
    if (!accountPopup) {
      return undefined;
    }
    const close = () => setAccountPopup(null);
    const onDown = (e) => {
      if (!accountPopupRef.current?.contains(e.target) && !accountButtonRef.current?.contains(e.target)) {
        close();
      }
    };
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', close);
    };
  }, [accountPopup]);

  const toggleAccountPopup = () => {
    if (accountPopup) {
      setAccountPopup(null);
      return;
    }
    const rect = accountButtonRef.current?.getBoundingClientRect();
    if (rect) {
      setAccountPopup({ left: rect.right + 10, bottom: Math.max(8, window.innerHeight - rect.bottom) });
    }
  };

  // Desktop-only: the CSS for `sidebar-collapsed` lives inside a min-width: 992px query. Collapsed = narrow rail with just the small logo.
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
    navigate('/login', { replace: true });
  };

  const cancelLogout = useCallback(() => setConfirmLogout(false), []);

  const initial = branding.name.charAt(0).toUpperCase();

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
            {branding.loaded ? <LogoImage src={branding.logoUrl} fallback={initial} /> : <span className="sidebar-skel sidebar-skel-logo" />}
          </button>
          <div className="brand-text">
            {branding.loaded ? <div className="brand-name">{branding.name}</div> : <span className="sidebar-skel sidebar-skel-name" />}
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

        <nav className="sidebar-nav" aria-busy={!branding.loaded}>
          {!branding.loaded && [0, 1, 2, 3, 4, 5, 6].map((i) => <span key={i} className="sidebar-skel sidebar-skel-link" />)}
          {branding.loaded && sidebarLinks.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `app-nav-link${isActive || (to === `${prefix}/warehouse` && location.pathname.startsWith(`${prefix}/suppliers`)) ? ' active' : ''}`} title={collapsed ? label : undefined} aria-label={collapsed ? label : undefined}>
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
            <button
              type="button"
              ref={accountButtonRef}
              className="user-avatar user-avatar-btn"
              aria-label="Account details"
              title={collapsed ? 'Account details' : undefined}
              aria-haspopup="dialog"
              aria-expanded={Boolean(accountPopup)}
              tabIndex={collapsed ? 0 : -1}
              onClick={() => collapsed && toggleAccountPopup()}
            >
              <span className="avatar-letter" aria-hidden="true">{(user?.name || user?.email || '?').charAt(0).toUpperCase()}</span>
              <UserRound className="avatar-icon" size={19} aria-hidden="true" />
            </button>
            <div className="min-w-0 sidebar-user-text">
              <div className="user-name text-truncate">{user?.name}</div>
              <div className="user-email text-truncate" title={user?.email}>
                {user?.email}
              </div>
            </div>
          </div>

          <button type="button" className="btn btn-outline-danger btn-ic sidebar-logout" title="Log out" aria-label="Log out" onClick={() => setConfirmLogout(true)}>
            <LogOut size={19} aria-hidden="true" />
            <span className="sidebar-logout-label">Log out</span>
          </button>
        </div>
      </aside>

      {accountPopup && collapsed && createPortal(
        <div
          ref={accountPopupRef}
          className="account-popup"
          role="dialog"
          aria-label="Account details"
          style={{ left: accountPopup.left, bottom: accountPopup.bottom }}
        >
          <span className="user-avatar account-popup-avatar" aria-hidden="true">
            {(user?.name || user?.email || '?').charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <div className="account-popup-name">{user?.name}</div>
            <div className="account-popup-email">{user?.email}</div>
          </div>
        </div>,
        document.body,
      )}

      {open && <div className="app-overlay d-lg-none" onClick={() => setOpen(false)} aria-hidden="true" />}

      <div className="app-main">
        <header className={`app-topbar d-lg-none${isGold ? ' app-topbar-gold' : ''}`}>
          <div className="topbar-main d-flex align-items-center gap-2 min-w-0">
            <IconButton
              icon={Menu}
              label="Open menu"
              aria-expanded={open}
              aria-controls="admin-sidebar"
              className="d-lg-none"
              onClick={() => setOpen(true)}
            />
            <span className="topbar-brand">{branding.name}</span>
          </div>
          {isGold && <div id="topbar-cart-slot" className="topbar-cart-slot" />}
        </header>

        <main className={`app-content${isGold ? ' app-content-gold' : ''}`}>
          {packageExpired && (
            <div className="alert alert-warning" role="status">
              The package has expired. Existing data is available in read-only mode; creating, updating, and deleting are disabled.
            </div>
          )}
          <Outlet context={{ packageKey: branding.packageKey, packageLoaded: branding.loaded, packageExpired, expiresAt: branding.expiresAt, role: user?.role, can }} />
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
