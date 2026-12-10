import { Navigate, useOutletContext } from 'react-router-dom';
import { LoadingBlock } from '../components/common/Spinner';
import { rolePrefixFor } from '../utils/rolePaths';

export default function DoubleGoldRoute({ children }) {
  const { packageKey, packageLoaded, role } = useOutletContext();

  if (!packageLoaded) {
    return <LoadingBlock page />;
  }

  if (packageKey !== 'double_gold') {
    return <Navigate to={rolePrefixFor(role)} replace />;
  }

  return children;
}
