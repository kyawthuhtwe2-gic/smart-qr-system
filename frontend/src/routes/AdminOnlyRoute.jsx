import { Navigate, useOutletContext } from 'react-router-dom';
import { LoadingBlock } from '../components/common/Spinner';

/**
 * Role gate. Admins always pass; `roles` lists the other roles allowed on the page
 * (assistance users for shop pages, none for admin-only pages). Everyone else lands on Sales.
 */
export default function AdminOnlyRoute({ children, roles = [] }) {
  const { role, packageLoaded } = useOutletContext();

  if (!packageLoaded) {
    return <LoadingBlock page />;
  }

  if (role !== 'admin' && !roles.includes(role)) {
    return <Navigate to="/admin/sales" replace />;
  }

  return children;
}
