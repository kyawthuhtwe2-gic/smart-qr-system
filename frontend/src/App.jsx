import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './routes/ProtectedRoute';
import AuthLayout from './layouts/AuthLayout';
import AdminLayout from './layouts/AdminLayout';
import Login from './pages/auth/Login';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import Dashboard from './pages/admin/Dashboard';
import CategoryList from './pages/admin/categories/CategoryList';
import CategoryForm from './pages/admin/categories/CategoryForm';
import ItemList from './pages/admin/menu/ItemList';
import ItemForm from './pages/admin/menu/ItemForm';
import TableList from './pages/admin/tables/TableList';
import TableForm from './pages/admin/tables/TableForm';
import Settings from './pages/admin/settings/Settings';
import Customize from './pages/admin/customize/Customize';
import BusinessCard from './pages/admin/businessCard/BusinessCard';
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
          <Route path="/admin/categories/new" element={<CategoryForm />} />
          <Route path="/admin/categories/:id/edit" element={<CategoryForm />} />
          <Route path="/admin/items" element={<ItemList />} />
          <Route path="/admin/items/new" element={<ItemForm />} />
          <Route path="/admin/items/:id/edit" element={<ItemForm />} />
          <Route path="/admin/tables" element={<TableList />} />
          <Route path="/admin/tables/new" element={<TableForm />} />
          <Route path="/admin/tables/:id/edit" element={<TableForm />} />
          <Route path="/admin/customize" element={<Customize />} />
          <Route path="/admin/settings" element={<Settings />} />
          <Route path="/admin/business-card" element={<BusinessCard />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
