import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { QrCode, RefreshCw, TriangleAlert } from 'lucide-react';
import usePublicMenu from '../../hooks/usePublicMenu';
import Spinner from '../../components/common/Spinner';
import ThemeToggle from '../../components/common/ThemeToggle';
import ShopUnavailable from '../../components/common/ShopUnavailable';
import MenuView from '../../components/menu/MenuView';
import '../../styles/publicMenu.css';

function Notice({ icon: Icon, title, children, action }) {
  return (
    <div className="pm-notice">
      <div className="pm-notice-theme">
        <ThemeToggle />
      </div>
      <div className="pm-notice-icon">
        <Icon size={30} aria-hidden="true" />
      </div>
      <h1 className="h4">{title}</h1>
      <p className="text-secondary">{children}</p>
      {action}
    </div>
  );
}

export default function PublicMenu() {
  const { token } = useParams();
  const { status, data, retry } = usePublicMenu(token);

  useEffect(() => {
    document.title = status === 'ready' && data?.shop?.name ? `${data.shop.name} | Menu` : 'Smart QR System';
    return () => {
      document.title = 'Smart QR System';
    };
  }, [data?.shop?.name, status]);

  if (status === 'loading') {
    return <Spinner fullPage />;
  }
  if (status === 'unavailable') {
    return <ShopUnavailable reason={data.reason} audience="customer" />;
  }
  if (status === 'invalid') {
    return (
      <Notice icon={QrCode} title="QR code not valid">
        This QR code is invalid or no longer active. Please ask our staff for help.
      </Notice>
    );
  }
  if (status === 'error') {
    return (
      <Notice
        icon={TriangleAlert}
        title="Menu unavailable"
        action={
          <button type="button" className="btn btn-primary btn-ic" onClick={retry}>
            <RefreshCw size={16} aria-hidden="true" />
            Try again
          </button>
        }
      >
        We could not load this page. Check your connection and try again.
      </Notice>
    );
  }

  return <MenuView shop={data.shop} table={data.table} categories={data.categories} theme={data.theme} />;
}
