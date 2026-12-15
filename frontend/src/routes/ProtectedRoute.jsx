import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Spinner from '../components/common/Spinner';
import ShopUnavailable from '../components/common/ShopUnavailable';
import '../styles/publicMenu.css';

export default function ProtectedRoute() {
  const { user, loading, blocked, logout } = useAuth();
  const location = useLocation();

  if (loading) {
    return <Spinner fullPage />;
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  if (blocked) {
    return (
      <ShopUnavailable
        reason={blocked}
        action={<button type="button" className="btn btn-outline-secondary" onClick={logout}>Log out</button>}
      />
    );
  }
  return <Outlet />;
}
