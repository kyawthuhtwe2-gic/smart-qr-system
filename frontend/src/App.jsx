import { Navigate, Route, Routes, useOutletContext } from 'react-router-dom';
import ProtectedRoute from './routes/ProtectedRoute';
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

function AdminLanding() {
  const { packageKey, packageLoaded } = useOutletContext();

  if (!packageLoaded) {
    return <LoadingBlock page />;
  }

  return <Navigate to={packageKey === 'double_gold' ? '/admin/sales' : '/admin/dashboard'} replace />;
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
          <Route path="/admin/dashboard" element={<Dashboard />} />
          <Route path="/admin/categories" element={<CategoryList />} />
          <Route path="/admin/items" element={<ItemList />} />
          <Route path="/admin/tables" element={<TableList />} />
          <Route path="/admin/customize" element={<Navigate to="/admin/settings" replace />} />
          <Route path="/admin/settings" element={<Settings />} />
          <Route path="/admin/sales" element={<DoubleGoldRoute><Sales /></DoubleGoldRoute>} />
          <Route path="/admin/sales_history" element={<DoubleGoldRoute><SalesHistory /></DoubleGoldRoute>} />
          <Route path="/admin/sales_history/:saleId" element={<DoubleGoldRoute><SaleDetails /></DoubleGoldRoute>} />
          <Route path="/admin/invoices" element={<Navigate to="/admin/sales_history" replace />} />
          <Route path="/admin/invoices/:invoiceId" element={<Navigate to="/admin/sales_history" replace />} />
          <Route path="/admin/suppliers" element={<DoubleGoldRoute><Suppliers /></DoubleGoldRoute>} />
          <Route path="/admin/expenses" element={<DoubleGoldRoute><Expenses /></DoubleGoldRoute>} />
          <Route path="/admin/warehouse" element={<DoubleGoldRoute><Warehouse /></DoubleGoldRoute>} />
          <Route path="/admin/warehouse/purchases" element={<DoubleGoldRoute><PurchaseHistory /></DoubleGoldRoute>} />
          <Route path="/admin/reports" element={<DoubleGoldRoute><Reports /></DoubleGoldRoute>} />
          <Route path="/admin/reports/*" element={<Navigate to="/admin/reports" replace />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
