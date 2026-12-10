import { useOutletContext } from 'react-router-dom';
import { LoadingBlock } from '../components/common/Spinner';

/**
 * Permission gate. Admins always pass; `permissions` lists the employee permissions that
 * unlock the page (any one is enough). With none listed the page is admin only.
 */
export default function AdminOnlyRoute({ children, permissions = [] }) {
  const { can, packageLoaded } = useOutletContext();

  if (!packageLoaded) {
    return <LoadingBlock page />;
  }

  if (!can(permissions)) {
    return <div className="alert alert-warning m-3" role="alert">Your account does not have access to this page. Contact your shop administrator.</div>;
  }

  return children;
}
