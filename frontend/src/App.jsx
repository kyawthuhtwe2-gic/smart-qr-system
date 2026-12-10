import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useOutletContext } from 'react-router-dom';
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
import Reports from './pages/admin/doubleGold/Reports';
import Suppliers from './pages/admin/doubleGold/Suppliers';
import PurchaseHistory from './pages/admin/doubleGold/PurchaseHistory';
import Expenses from './pages/admin/doubleGold/Expenses';
import Warehouse from './pages/admin/doubleGold/Warehouse';
import { LoadingBlock } from './components/common/Spinner';

const ASSISTANCE = ['assistance'];
const SALES_ROLES = ['assistance', 'staff'];
const Employees = lazy(() => import('./pages/admin/doubleGold/Employees'));

function AdminLanding() {
  const { packageKey, packageLoaded, role } = useOutletContext();

  if (!packageLoaded) {
    return <LoadingBlock page />;
  }

  return <Navigate to={packageKey === 'double_gold' && ['admin', ...SALES_ROLES].includes(role) ? '/admin/sales' : '/admin/dashboard'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/menu/:token" element={<PublicMenu />} />

      <Route element={<AuthLayout />}>
        <Route path="/admin/login" element={<Login />} />
        <Route path="/admin/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<AdminLanding />} />
          <Route path="/admin/dashboard" element={<AdminOnlyRoute roles={ASSISTANCE}><Dashboard /></AdminOnlyRoute>} />
          <Route path="/admin/categories" element={<AdminOnlyRoute roles={ASSISTANCE}><CategoryList /></AdminOnlyRoute>} />
          <Route path="/admin/items" element={<AdminOnlyRoute roles={ASSISTANCE}><ItemList /></AdminOnlyRoute>} />
          <Route path="/admin/tables" element={<AdminOnlyRoute roles={ASSISTANCE}><TableList /></AdminOnlyRoute>} />
          <Route path="/admin/customize" element={<Navigate to="/admin/settings" replace />} />
          <Route path="/admin/settings" element={<AdminOnlyRoute roles={ASSISTANCE}><Settings /></AdminOnlyRoute>} />
          <Route path="/admin/sales" element={<AdminOnlyRoute roles={SALES_ROLES}><DoubleGoldRoute><Sales /></DoubleGoldRoute></AdminOnlyRoute>} />
          <Route path="/admin/sales_history" element={<AdminOnlyRoute roles={SALES_ROLES}><DoubleGoldRoute><SalesHistory /></DoubleGoldRoute></AdminOnlyRoute>} />
          <Route path="/admin/sales_history/:saleId" element={<AdminOnlyRoute roles={SALES_ROLES}><DoubleGoldRoute><SaleDetails /></DoubleGoldRoute></AdminOnlyRoute>} />
          <Route path="/admin/invoices" element={<Navigate to="/admin/sales_history" replace />} />
          <Route path="/admin/invoices/:invoiceId" element={<Navigate to="/admin/sales_history" replace />} />
          <Route path="/admin/employees" element={<AdminOnlyRoute><DoubleGoldRoute><Suspense fallback={<LoadingBlock page />}><Employees /></Suspense></DoubleGoldRoute></AdminOnlyRoute>} />
          <Route path="/admin/suppliers" element={<AdminOnlyRoute roles={ASSISTANCE}><DoubleGoldRoute><Suppliers /></DoubleGoldRoute></AdminOnlyRoute>} />
          <Route path="/admin/expenses" element={<AdminOnlyRoute roles={ASSISTANCE}><DoubleGoldRoute><Expenses /></DoubleGoldRoute></AdminOnlyRoute>} />
          <Route path="/admin/warehouse" element={<AdminOnlyRoute roles={ASSISTANCE}><DoubleGoldRoute><Warehouse /></DoubleGoldRoute></AdminOnlyRoute>} />
          <Route path="/admin/warehouse/purchases" element={<AdminOnlyRoute roles={ASSISTANCE}><DoubleGoldRoute><PurchaseHistory /></DoubleGoldRoute></AdminOnlyRoute>} />
          <Route path="/admin/reports" element={<AdminOnlyRoute><DoubleGoldRoute><Reports /></DoubleGoldRoute></AdminOnlyRoute>} />
          <Route path="/admin/reports/*" element={<Navigate to="/admin/reports" replace />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
