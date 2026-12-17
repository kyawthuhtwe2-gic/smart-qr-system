import { Suspense, lazy, useState } from 'react';
import { Package, Tags } from 'lucide-react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import PageHeader from '../../../../components/common/PageHeader';
import { LoadingBlock } from '../../../../components/common/Spinner';

const CategoryList = lazy(() => import('../categories/CategoryList'));
const ItemList = lazy(() => import('../menu/ItemList'));

// `permissions`: the employee permissions that show the tab (admins see all).
const TABS = [
  { id: 'items', label: 'Items', icon: Package, permissions: ['items'], subtitle: 'Items, prices and availability. Changes appear to customers immediately.' },
  { id: 'categories', label: 'Categories', icon: Tags, permissions: ['categories'], subtitle: 'Group your items. Inactive categories are hidden from customers.' },
];

export default function Goods() {
  const { can } = useOutletContext();
  const tabs = TABS.filter((t) => can(t.permissions));
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const tab = tabs.some((t) => t.id === requestedTab) ? requestedTab : tabs[0]?.id;
  const [visited, setVisited] = useState({ [tab]: true }); // keep visited tabs mounted

  return (
    <div>
      <PageHeader title="Goods" subtitle={tabs.find((t) => t.id === tab)?.subtitle} />
      <ul className="nav settings-tabs settings-page-tabs mb-4" role="tablist">
        {tabs.map(({ id, label, icon: Icon }) => (
          <li key={id} className="nav-item">
            <button
              type="button"
              role="tab"
              id={`tab-${id}`}
              aria-selected={tab === id}
              aria-controls={`panel-${id}`}
              aria-label={label}
              title={label}
              className={`nav-link btn-ic d-flex ${tab === id ? 'active' : ''}`}
              onClick={() => {
                setSearchParams((current) => {
                  const next = new URLSearchParams(current);
                  next.delete('new');
                  next.delete('category_id');
                  if (id === tabs[0].id) {
                    next.delete('tab');
                  } else {
                    next.set('tab', id);
                  }
                  return next;
                }, { replace: true });
                setVisited((v) => (v[id] ? v : { ...v, [id]: true }));
              }}
            >
              <Icon size={16} aria-hidden="true" />
              <span className="settings-tab-label">{label}</span>
            </button>
          </li>
        ))}
      </ul>


      {visited.items && (
        <div id="panel-items" role="tabpanel" aria-labelledby="tab-items" hidden={tab !== 'items'}>
          <Suspense fallback={<LoadingBlock />}>
            <ItemList key={searchParams.get('category_id') || ''} embedded />
          </Suspense>
        </div>
      )}
      
      {visited.categories && (
        <div id="panel-categories" role="tabpanel" aria-labelledby="tab-categories" hidden={tab !== 'categories'}>
          <Suspense fallback={<LoadingBlock />}>
            <CategoryList embedded />
          </Suspense>
        </div>
      )}
      
    </div>
  );
}
