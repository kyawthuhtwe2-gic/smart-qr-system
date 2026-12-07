import { Navigate, useOutletContext } from 'react-router-dom';
import { LoadingBlock } from '../components/common/Spinner';

export default function DoubleGoldRoute({ children }) {
  const { packageKey, packageLoaded } = useOutletContext();

  if (!packageLoaded) {
    return <LoadingBlock page />;
  }

  if (packageKey !== 'double_gold') {
    return <Navigate to="/admin" replace />;
  }

  return children;
}
