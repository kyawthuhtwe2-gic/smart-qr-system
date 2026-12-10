import { Navigate, useOutletContext } from 'react-router-dom';
import { LoadingBlock } from '../components/common/Spinner';

/** Blocks waiter accounts from pages that are not Sales or Sales history. */
export default function AdminOnlyRoute({ children }) {
  const { role, packageLoaded } = useOutletContext();

  if (!packageLoaded) {
    return <LoadingBlock page />;
  }

  if (role === 'waiter') {
    return <Navigate to="/admin/sales" replace />;
  }

  return children;
}
