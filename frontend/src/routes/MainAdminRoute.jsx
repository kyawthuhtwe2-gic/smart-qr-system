import { Navigate, Outlet } from 'react-router-dom';
import { useMainAdminAuth } from '../context/MainAdminAuthContext';
import Spinner from '../components/common/Spinner';

export default function MainAdminRoute() {
  const { user, loading } = useMainAdminAuth();

  if (loading) {
    return <Spinner fullPage />;
  }
  if (!user || user.role !== 'main_admin') {
    return <Navigate to="/main-admin/login" replace />;
  }
  return <Outlet />;
}
