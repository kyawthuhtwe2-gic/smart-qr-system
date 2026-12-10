import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChartNoAxesCombined, ChevronDown, History, LayoutDashboard, LogOut, Menu, MoreHorizontal, Package, PanelLeftClose, QrCode, Search, Settings, Store, Tags, UserRound, Users, Wallet, Warehouse, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import useBranding from '../hooks/useBranding';
import ThemeToggle from '../components/common/ThemeToggle';
import IconButton from '../components/common/IconButton';
import ConfirmModal from '../components/common/ConfirmModal';
import { rolePrefixFor } from '../utils/rolePaths';

const COLLAPSE_STORAGE_KEY = 'admin:sidebar-collapsed';

const readCollapsed = () => {
  try {
    return localStorage.getItem(COLLAPSE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/categories', label: 'Categories', icon: Tags },
  { to: '/items', label: 'Items', icon: Package },
  { to: '/tables', label: 'QR Codes', icon: QrCode },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const OPERATION_LINKS = [
  { to: '/sales', label: 'Sales', icon: Store, roles: ['assistance', 'staff'] },
  { to: '/sales_history', label: 'Sales history', icon: History, roles: ['assistance', 'staff'] },
  { to: '/warehouse', label: 'Warehouse', icon: Warehouse, roles: ['assistance'] },
  { to: '/expenses', label: 'Expenses', icon: Wallet, roles: ['assistance'] },
];

const DOUBLE_GOLD_NAV = [
  { to: '/employees', label: 'Employees', icon: Users, adminOnly: true },
  { to: '/reports', label: 'Reports', icon: ChartNoAxesCombined, adminOnly: true },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const branding = useBranding();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [featureSearch, setFeatureSearch] = useState('');
  const [featureMenuOpen, setFeatureMenuOpen] = useState(false);
  const [operationsMenuOpen, setOperationsMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountPopup, setAccountPopup] = useState(null);
  const accountButtonRef = useRef(null);
  const accountPopupRef = useRef(null);
  const searchInputRef = useRef(null);
  const featureMenuRef = useRef(null);
  const operationsMenuRef = useRef(null);
  const isDoubleGold = branding.packageKey === 'double_gold';
  const role = user?.role;
  const prefix = rolePrefixFor(role);
  const isStaff = role === 'staff';
  const isAdmin = role === 'admin';
  const withPrefix = (links) => links.map(({ to, ...link }) => ({ ...link, to: `${prefix}${to}` }));
  const adminLinks = withPrefix(DOUBLE_GOLD_NAV.filter(({ adminOnly }) => !adminOnly || isAdmin));
  const operationLinks = withPrefix(OPERATION_LINKS.filter(({ roles }) => isAdmin || roles.includes(role)));
  const quickLinks = isAdmin ? [...operationLinks, ...adminLinks] : operationLinks;
  const sidebarLinks = isStaff ? [] : withPrefix(NAV);
  const featureLinks = isDoubleGold
    ? [...sidebarLinks, ...operationLinks, ...adminLinks]
    : sidebarLinks;
  const currentFeature =
    [...operationLinks, ...adminLinks].find(({ to }) => location.pathname === to || location.pathname.startsWith(`${to}/`)) ||
    { label: 'Quick', icon: MoreHorizontal };
  const isOperationsActive = operationLinks.includes(currentFeature);
  const matchingFeatures =featureSearch.trim()
    ? featureLinks.filter(({ label }) => label.toLowerCase().includes(featureSearch.trim().toLowerCase()))
    : [];

  // Close the drawer after navigating, and lock page scroll while it is open.
  useEffect(() => {
    setOpen(false);
    setFeatureSearch('');
    setSearchOpen(false);
    setFeatureMenuOpen(false);
    setOperationsMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!featureMenuOpen) {
      return undefined;
    }

    const onPointerDown = (event) => {
      if (!featureMenuRef.current?.contains(event.target)) {
        setFeatureMenuOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setFeatureMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [featureMenuOpen]);

  useEffect(() => {
    if (!operationsMenuOpen) {
      return undefined;
    }

    const onPointerDown = (event) => {
      if (!operationsMenuRef.current?.contains(event.target)) {
        setOperationsMenuOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOperationsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [operationsMenuOpen]);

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
    navigate('/admin/login', { replace: true });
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
            {branding.logoUrl ? <img src={branding.logoUrl} alt="" /> : initial}
          </button>
          <div className="brand-text">
            <div className="brand-name">{branding.name}</div>
            <div className="brand-sub">{role || 'User'}</div>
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
          {sidebarLinks.map(({ to, label, icon: Icon, end }) => (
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
        <header className={`app-topbar${isDoubleGold ? ' app-topbar-double-gold' : ' d-lg-none'}`}>
          <div className="topbar-main d-flex align-items-center gap-2 min-w-0">
            <IconButton
              icon={Menu}
              label="Open menu"
              aria-expanded={open}
              aria-controls="admin-sidebar"
              className="d-lg-none"
              onClick={() => setOpen(true)}
            />
            {(!isDoubleGold || !searchOpen) && (
              <span className={`topbar-brand${isDoubleGold ? ' d-lg-none' : ''}`}>{branding.name}</span>
            )}
          </div>
          {isDoubleGold && (
            <div className={`double-gold-feature-search${searchOpen ? ' open' : ''}`}>
              <button
                type="button"
                className="double-gold-search-leading"
                aria-label="Search"
                onClick={() => setSearchOpen(true)}
              >
                <Search size={18} aria-hidden="true" />
              </button>
              <input
                ref={searchInputRef}
                onBlur={() => !featureSearch.trim() && setSearchOpen(false)}
                type="search"
                className="form-control"
                aria-label="Search"
                aria-controls="double-gold-feature-results"
                aria-expanded={Boolean(featureSearch.trim())}
                placeholder="Search..."
                value={featureSearch}
                onChange={(event) => setFeatureSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    setFeatureSearch('');
                  }
                }}
              />
              {featureSearch.trim() && (
                <nav id="double-gold-feature-results" className="double-gold-feature-results" aria-label="Page search results">
                  {matchingFeatures.length > 0
                    ? matchingFeatures.map(({ to, label, icon: Icon }) => (
                        <NavLink
                          key={to}
                          to={to}
                          className="double-gold-feature-result"
                          onClick={() => setFeatureSearch('')}
                        >
                          <Icon size={17} aria-hidden="true" />
                          {label}
                        </NavLink>
                      ))
                    : <div className="double-gold-feature-empty" role="status">No features found</div>}
                </nav>
              )}
            </div>
          )}
          {isDoubleGold && <div id="topbar-cart-slot" className="topbar-cart-slot" />}
          {isDoubleGold && (adminLinks.length > 0 || operationLinks.length > 0) && (
            <nav className="double-gold-inline-nav" aria-label="Quick">
              {isAdmin
                ? adminLinks.map(({ to, label, icon: Icon }, index) => (
                    <Fragment key={to}>
                      {index === 0 && (
                        <div className="double-gold-operations-dropdown" ref={operationsMenuRef}>
                          <button
                            type="button"
                            className={`double-gold-top-link double-gold-operation-trigger${isOperationsActive ? ' active' : ''}`}
                            aria-label="Open sales and operations menu"
                            aria-haspopup="menu"
                            aria-expanded={operationsMenuOpen}
                            onClick={() => setOperationsMenuOpen((current) => !current)}
                          >
                            Operations
                            <ChevronDown size={16} aria-hidden="true" />
                          </button>
                          {operationsMenuOpen && (
                            <nav className="double-gold-menu-list" role="menu" aria-label="Sales and operations">
                              {operationLinks.map(({ to: operationPath, label: operationLabel, icon: OperationIcon }) => (
                                <NavLink
                                  key={operationPath}
                                  to={operationPath}
                                  role="menuitem"
                                  className="double-gold-top-link"
                                  onClick={() => setOperationsMenuOpen(false)}
                                >
                                  <OperationIcon size={18} aria-hidden="true" />
                                  {operationLabel}
                                </NavLink>
                              ))}
                            </nav>
                          )}
                        </div>
                      )}
                      <NavLink to={to} className="double-gold-top-link" aria-label={label} title={label}>
                        <Icon size={18} aria-hidden="true" />
                        <span className="double-gold-top-link-label">{label}</span>
                      </NavLink>
                    </Fragment>
                  ))
                : operationLinks.map(({ to, label, icon: Icon }) => (
                    <NavLink key={to} to={to} className="double-gold-top-link" aria-label={label} title={label}>
                      <Icon size={18} aria-hidden="true" />
                      <span className="double-gold-top-link-label">{label}</span>
                    </NavLink>
                  ))}
            </nav>
          )}
          {isDoubleGold && quickLinks.length > 0 && (
            <div className="double-gold-menu" ref={featureMenuRef}>
              <button
                type="button"
                className="btn btn-outline-secondary double-gold-menu-trigger"
                aria-label={`Quick, current: ${currentFeature.label}`}
                aria-haspopup="menu"
                aria-expanded={featureMenuOpen}
                onClick={() => setFeatureMenuOpen((current) => !current)}
              >
                <currentFeature.icon size={17} aria-hidden="true" />
                <span className="double-gold-menu-label">{currentFeature.label}</span>
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              {featureMenuOpen && (
                <nav className="double-gold-menu-list" role="menu" aria-label="Quick">
                  {quickLinks.map(({ to, label, icon: Icon }) => (
                    <NavLink
                      key={to}
                      to={to}
                      role="menuitem"
                      className="double-gold-top-link"
                      onClick={() => setFeatureMenuOpen(false)}
                    >
                      <Icon size={18} aria-hidden="true" />
                      {label}
                    </NavLink>
                  ))}
                </nav>
              )}
            </div>
          )}
        </header>

        <main className={`app-content${isDoubleGold ? ' app-content-double-gold' : ''}`}>
          <Outlet context={{ packageKey: branding.packageKey, packageLoaded: branding.loaded, role: user?.role }} />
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
