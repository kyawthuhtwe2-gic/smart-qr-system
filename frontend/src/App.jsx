import { Navigate, Outlet, Route, Routes, useLocation, useOutletContext } from 'react-router-dom';
import ProtectedRoute from './routes/ProtectedRoute';
import AdminOnlyRoute from './routes/AdminOnlyRoute';
import DoubleGoldRoute from './routes/DoubleGoldRoute';
import AuthLayout from './layouts/AuthLayout';
import AdminLayout from './layouts/AdminLayout';
import Login from './pages/auth/Login';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import Dashboard from './pages/admin/gold/Dashboard';
import Goods from './pages/admin/gold/goods/Goods';
import Settings from './pages/admin/gold/settings/Settings';
import PublicMenu from './pages/public/PublicMenu';
import Sales from './pages/admin/doubleGold/Sales';
import SalesHistory from './pages/admin/doubleGold/SalesHistory';
import SaleDetails from './pages/admin/doubleGold/SaleDetails';
import Suppliers from './pages/admin/doubleGold/Suppliers';
import PurchaseHistory from './pages/admin/doubleGold/PurchaseHistory';
import PurchaseNew from './pages/admin/doubleGold/PurchaseNew';
import Expenses from './pages/admin/doubleGold/Expenses';
import Warehouse from './pages/admin/doubleGold/Warehouse';
import Reports from './pages/admin/doubleGold/Reports';
import MainAdminApp from './routes/MainAdminApp';
import { LoadingBlock } from './components/common/Spinner';
import { appendRolePath, ROLE_PREFIXES, rolePrefixFor } from './utils/rolePaths';

const DASHBOARD = ['dashboard'];
const CATEGORIES = ['categories'];
const ITEMS = ['items'];
const QR_CODES = ['qr_codes'];
const GOODS = ['categories', 'items'];
const SETTINGS = ['shop_settings', 'business_card', 'customize', 'employees', 'qr_codes', 'package'];
const PACKAGE = ['package'];
const SALES = ['sales'];
const SALES_HISTORY = ['sales_history'];
const WAREHOUSE = ['warehouse'];
const EXPENSES = ['expenses'];
const EMPLOYEES = ['employees'];
const REPORTS = ['reports'];

// Where each role lands after login: the first page it may open.
const LANDING = [
  ['sales', '/sales'],
  ['sales_history', '/sales_history'],
  ['warehouse', '/warehouse'],
  ['expenses', '/expenses'],
  ['dashboard', '/dashboard'],
  ['categories', '/goods?tab=categories'],
  ['items', '/goods?tab=items'],
  ['qr_codes', '/settings?tab=tables'],
  ['shop_settings', '/settings'],
  ['business_card', '/settings'],
  ['customize', '/settings'],
  ['employees', '/settings?tab=employees'],
  ['reports', '/reports'],
  ['package', '/settings?tab=package'],
];

function RolePrefixRoute({ prefix }) {
  const context = useOutletContext();
  const { role, packageLoaded } = context;
  const location = useLocation();

  if (!packageLoaded) {
    return <LoadingBlock page />;
  }

  const expectedPrefix = rolePrefixFor(role);
  if (expectedPrefix !== prefix) {
    return <Navigate to={`${expectedPrefix}${location.pathname.slice(prefix.length)}`} replace />;
  }

  return <Outlet context={context} />;
}

function SettingsTabRedirect({ prefix, tab }) {
  const location = useLocation();
  const search = new URLSearchParams(location.search);
  search.set('tab', tab);

  return <Navigate to={`${appendRolePath(prefix, '/settings')}?${search.toString()}`} replace />;
}

function GoodsTabRedirect({ prefix, tab }) {
  const location = useLocation();
  const search = new URLSearchParams(location.search);
  search.set('tab', tab);

  return <Navigate to={`${appendRolePath(prefix, '/goods')}?${search.toString()}`} replace />;
}

function AdminLanding({ prefix }) {
  const { packageKey, packageLoaded, role, can } = useOutletContext();

  if (!packageLoaded) {
    return <LoadingBlock page />;
  }

  if (role === 'admin') {
    return <Navigate to={appendRolePath(prefix, packageKey === 'double_gold' ? '/sales' : '/dashboard')} replace />;
  }

  const target = LANDING.find(([permission]) => can([permission]));
  if (!target) {
    return <div className="alert alert-warning m-3" role="alert">No permissions are assigned to your account yet. Contact your shop administrator.</div>;
  }

  return <Navigate to={appendRolePath(prefix, target[1])} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/menu/:token" element={<PublicMenu />} />
      <Route path="/main-admin/*" element={<MainAdminApp />} />

      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/admin/login" element={<Navigate to="/login" replace />} />
        <Route path="/admin/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AdminLayout />}>
          {Object.values(ROLE_PREFIXES).map((prefix) => (
            <Route key={prefix} path={prefix} element={<RolePrefixRoute prefix={prefix} />}>
              <Route index element={<AdminLanding prefix={prefix} />} />
              <Route path="dashboard" element={<AdminOnlyRoute permissions={DASHBOARD}><Dashboard /></AdminOnlyRoute>} />
              <Route path="goods" element={<AdminOnlyRoute permissions={GOODS}><Goods /></AdminOnlyRoute>} />
              <Route path="categories" element={<AdminOnlyRoute permissions={CATEGORIES}><GoodsTabRedirect prefix={prefix} tab="categories" /></AdminOnlyRoute>} />
              <Route path="items" element={<AdminOnlyRoute permissions={ITEMS}><GoodsTabRedirect prefix={prefix} tab="items" /></AdminOnlyRoute>} />
              <Route path="tables" element={<AdminOnlyRoute permissions={QR_CODES}><SettingsTabRedirect prefix={prefix} tab="tables" /></AdminOnlyRoute>} />
              <Route path="package" element={<AdminOnlyRoute permissions={PACKAGE}><SettingsTabRedirect prefix={prefix} tab="package" /></AdminOnlyRoute>} />
              <Route path="customize" element={<Navigate to={appendRolePath(prefix, '/settings')} replace />} />
              <Route path="settings" element={<AdminOnlyRoute permissions={SETTINGS}><Settings /></AdminOnlyRoute>} />
              <Route path="sales" element={<AdminOnlyRoute permissions={SALES}><DoubleGoldRoute><Sales /></DoubleGoldRoute></AdminOnlyRoute>} />
              <Route path="sales_history" element={<AdminOnlyRoute permissions={SALES_HISTORY}><DoubleGoldRoute><SalesHistory /></DoubleGoldRoute></AdminOnlyRoute>} />
              <Route path="sales_history/:saleId" element={<AdminOnlyRoute permissions={SALES_HISTORY}><DoubleGoldRoute><SaleDetails /></DoubleGoldRoute></AdminOnlyRoute>} />
              <Route path="invoices" element={<Navigate to={appendRolePath(prefix, '/sales_history')} replace />} />
              <Route path="invoices/:invoiceId" element={<Navigate to={appendRolePath(prefix, '/sales_history')} replace />} />
              <Route path="employees" element={<AdminOnlyRoute permissions={EMPLOYEES}><DoubleGoldRoute><SettingsTabRedirect prefix={prefix} tab="employees" /></DoubleGoldRoute></AdminOnlyRoute>} />
              <Route path="suppliers" element={<AdminOnlyRoute permissions={WAREHOUSE}><DoubleGoldRoute><Suppliers /></DoubleGoldRoute></AdminOnlyRoute>} />
              <Route path="expenses" element={<AdminOnlyRoute permissions={EXPENSES}><DoubleGoldRoute><Expenses /></DoubleGoldRoute></AdminOnlyRoute>} />
              <Route path="warehouse" element={<AdminOnlyRoute permissions={WAREHOUSE}><DoubleGoldRoute><Warehouse /></DoubleGoldRoute></AdminOnlyRoute>} />
              <Route path="warehouse/purchases" element={<AdminOnlyRoute permissions={WAREHOUSE}><DoubleGoldRoute><PurchaseHistory /></DoubleGoldRoute></AdminOnlyRoute>} />
              <Route path="warehouse/purchases/new" element={<AdminOnlyRoute permissions={WAREHOUSE}><DoubleGoldRoute><PurchaseNew /></DoubleGoldRoute></AdminOnlyRoute>} />
              <Route path="reports" element={<AdminOnlyRoute permissions={REPORTS}><DoubleGoldRoute><Reports /></DoubleGoldRoute></AdminOnlyRoute>} />
              <Route path="reports/*" element={<Navigate to={appendRolePath(prefix, '/reports')} replace />} />
              <Route path="*" element={<Navigate to={prefix} replace />} />
            </Route>
          ))}
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
