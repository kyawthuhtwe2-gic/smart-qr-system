import { Navigate, Outlet, Route, Routes, useLocation, useOutletContext } from 'react-router-dom';
import ProtectedRoute from './routes/ProtectedRoute';
import AdminOnlyRoute from './routes/AdminOnlyRoute';
import DoubleGoldRoute from './routes/DoubleGoldRoute';
import AuthLayout from './layouts/AuthLayout';
import AdminLayout from './layouts/AdminLayout';
import Login from './pages/auth/Login';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import Dashboard from './pages/admin/Dashboard';
import CategoryList from './pages/admin/categories/CategoryList';
import ItemList from './pages/admin/menu/ItemList';
import TableList from './pages/admin/tables/TableList';
import Settings from './pages/admin/settings/Settings';
import PublicMenu from './pages/public/PublicMenu';
import Sales from './pages/admin/doubleGold/Sales';
import SalesHistory from './pages/admin/doubleGold/SalesHistory';
import SaleDetails from './pages/admin/doubleGold/SaleDetails';
import Suppliers from './pages/admin/doubleGold/Suppliers';
import PurchaseHistory from './pages/admin/doubleGold/PurchaseHistory';
import Expenses from './pages/admin/doubleGold/Expenses';
import Warehouse from './pages/admin/doubleGold/Warehouse';
import { LoadingBlock } from './components/common/Spinner';
import { appendRolePath, ROLE_PREFIXES, rolePrefixFor } from './utils/rolePaths';

const ASSISTANCE = ['assistance'];
const SALES_ROLES = ['assistance', 'staff'];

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

function AdminLanding({ prefix }) {
  const { packageKey, packageLoaded, role } = useOutletContext();

  if (!packageLoaded) {
    return <LoadingBlock page />;
  }

  return <Navigate to={appendRolePath(prefix, packageKey === 'double_gold' && ['admin', ...SALES_ROLES].includes(role) ? '/sales' : '/dashboard')} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/menu/:token" element={<PublicMenu />} />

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
              <Route path="dashboard" element={<AdminOnlyRoute roles={ASSISTANCE}><Dashboard /></AdminOnlyRoute>} />
              <Route path="categories" element={<AdminOnlyRoute roles={ASSISTANCE}><CategoryList /></AdminOnlyRoute>} />
              <Route path="items" element={<AdminOnlyRoute roles={ASSISTANCE}><ItemList /></AdminOnlyRoute>} />
              <Route path="tables" element={<AdminOnlyRoute roles={ASSISTANCE}><TableList /></AdminOnlyRoute>} />
              <Route path="customize" element={<Navigate to={appendRolePath(prefix, '/settings')} replace />} />
              <Route path="settings" element={<AdminOnlyRoute roles={ASSISTANCE}><Settings /></AdminOnlyRoute>} />
              <Route path="sales" element={<AdminOnlyRoute roles={SALES_ROLES}><DoubleGoldRoute><Sales /></DoubleGoldRoute></AdminOnlyRoute>} />
              <Route path="sales_history" element={<AdminOnlyRoute roles={SALES_ROLES}><DoubleGoldRoute><SalesHistory /></DoubleGoldRoute></AdminOnlyRoute>} />
              <Route path="sales_history/:saleId" element={<AdminOnlyRoute roles={SALES_ROLES}><DoubleGoldRoute><SaleDetails /></DoubleGoldRoute></AdminOnlyRoute>} />
              <Route path="invoices" element={<Navigate to={appendRolePath(prefix, '/sales_history')} replace />} />
              <Route path="invoices/:invoiceId" element={<Navigate to={appendRolePath(prefix, '/sales_history')} replace />} />
              <Route path="employees" element={<AdminOnlyRoute><DoubleGoldRoute><SettingsTabRedirect prefix={prefix} tab="employees" /></DoubleGoldRoute></AdminOnlyRoute>} />
              <Route path="suppliers" element={<AdminOnlyRoute roles={ASSISTANCE}><DoubleGoldRoute><Suppliers /></DoubleGoldRoute></AdminOnlyRoute>} />
              <Route path="expenses" element={<AdminOnlyRoute roles={ASSISTANCE}><DoubleGoldRoute><Expenses /></DoubleGoldRoute></AdminOnlyRoute>} />
              <Route path="warehouse" element={<AdminOnlyRoute roles={ASSISTANCE}><DoubleGoldRoute><Warehouse /></DoubleGoldRoute></AdminOnlyRoute>} />
              <Route path="warehouse/purchases" element={<AdminOnlyRoute roles={ASSISTANCE}><DoubleGoldRoute><PurchaseHistory /></DoubleGoldRoute></AdminOnlyRoute>} />
              <Route path="reports" element={<AdminOnlyRoute><DoubleGoldRoute><SettingsTabRedirect prefix={prefix} tab="reports" /></DoubleGoldRoute></AdminOnlyRoute>} />
              <Route path="reports/*" element={<AdminOnlyRoute><DoubleGoldRoute><SettingsTabRedirect prefix={prefix} tab="reports" /></DoubleGoldRoute></AdminOnlyRoute>} />
              <Route path="*" element={<Navigate to={prefix} replace />} />
            </Route>
          ))}
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
