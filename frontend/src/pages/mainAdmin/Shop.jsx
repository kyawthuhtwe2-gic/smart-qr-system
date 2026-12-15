import { useSearchParams } from 'react-router-dom';
import { PackageCheck, Store } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import ShopAdmins from './ShopAdmins';
import Packages from './Packages';

const TABS = [
  { id: 'admins', label: 'Shop Admins', icon: Store, subtitle: 'Create and manage Shop Admin accounts. Each account gets its own shop.', Panel: ShopAdmins },
  { id: 'packages', label: 'Packages', icon: PackageCheck, subtitle: 'Assign packages, expiry and status for each shop.', Panel: Packages },
];

/** Shop management: Shop Admins and Packages as tabs of one page (`?tab=packages`). */
export default function Shop() {
  const [searchParams, setSearchParams] = useSearchParams();
  const active = TABS.find((t) => t.id === searchParams.get('tab')) || TABS[0];

  return (
    <div>
      <PageHeader title="Shop" subtitle={active.subtitle} />
      <ul className="nav settings-tabs settings-page-tabs mb-4" role="tablist">
        {TABS.map(({ id, label, icon: Icon }) => (
          <li key={id} className="nav-item">
            <button
              type="button"
              role="tab"
              id={`tab-${id}`}
              aria-selected={active.id === id}
              aria-controls={`panel-${id}`}
              className={`nav-link btn-ic d-flex ${active.id === id ? 'active' : ''}`}
              onClick={() =>
                setSearchParams((current) => {
                  const next = new URLSearchParams(current);
                  if (id === TABS[0].id) {
                    next.delete('tab');
                  } else {
                    next.set('tab', id);
                  }
                  return next;
                }, { replace: true })
              }
            >
              <Icon size={16} aria-hidden="true" />
              <span className="settings-tab-label">{label}</span>
            </button>
          </li>
        ))}
      </ul>
      <div id={`panel-${active.id}`} role="tabpanel" aria-labelledby={`tab-${active.id}`}>
        <active.Panel />
      </div>
    </div>
  );
}
