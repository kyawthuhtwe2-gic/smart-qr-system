import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './routes/ProtectedRoute';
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
          <Route path="/admin" element={<Dashboard />} />
          <Route path="/admin/categories" element={<CategoryList />} />
          <Route path="/admin/items" element={<ItemList />} />
          <Route path="/admin/tables" element={<TableList />} />
          <Route path="/admin/customize" element={<Navigate to="/admin/settings" replace />} />
          <Route path="/admin/settings" element={<Settings />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
