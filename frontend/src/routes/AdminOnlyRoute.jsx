import { Navigate, useOutletContext } from 'react-router-dom';
import { LoadingBlock } from '../components/common/Spinner';
import { rolePrefixFor } from '../utils/rolePaths';

/**
 * Role gate. Admins always pass; `roles` lists the other roles allowed on the page.
 * Assistance users fall back to Dashboard; other unauthorized roles see an access message.
 */
export default function AdminOnlyRoute({ children, roles = [] }) {
  const { role, packageLoaded } = useOutletContext();

  if (!packageLoaded) {
    return <LoadingBlock page />;
  }

  if (role !== 'admin' && !roles.includes(role)) {
    if (role === 'assistance') {
      return <Navigate to={`${rolePrefixFor(role)}/dashboard`} replace />;
    }

    return <div className="alert alert-warning m-3" role="alert">Your account does not have access to this page. Contact your shop administrator.</div>;
  }

  return children;
}
