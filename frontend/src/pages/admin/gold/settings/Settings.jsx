import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { Coins, IdCard, Package, Paintbrush, QrCode, Tags, Eye, LoaderCircle, MapPin, Phone, RotateCcw, Save, SlidersHorizontal, Store, Users } from 'lucide-react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { parseApiError } from '../../../../api/client';
import { getShopSettings, updateShopSettings } from '../../../../api/settings';
import { useToast } from '../../../../context/ToastContext';
import Alert from '../../../../components/common/Alert';
import { LoadingBlock } from '../../../../components/common/Spinner';
import PageHeader from '../../../../components/common/PageHeader';
import CheckField from '../../../../components/forms/CheckField';
import FormField from '../../../../components/forms/FormField';
import ImageField from '../../../../components/forms/ImageField';
import '../../../../styles/customize.css';
import ProfilePreview from '../../../../components/settings/ProfilePreview';
import { notifyBrandingUpdated } from '../../../../hooks/useBranding';
// Heavy tabs load on first visit only.
const BusinessCard = lazy(() => import('../businessCard/BusinessCard'));
const Customize = lazy(() => import('../customize/Customize'));
const PackageTab = lazy(() => import('./PackageTab'));
const CategoryList = lazy(() => import('../categories/CategoryList'));
const ItemList = lazy(() => import('../menu/ItemList'));
const TableList = lazy(() => import('../tables/TableList'));
const Employees = lazy(() => import('../../doubleGold/Employees'));

// `permissions`: the employee permissions that show the tab (admins see all).
const TABS = [
  { id: 'general', label: 'Profile', icon: Store, permissions: ['shop_settings'], subtitle: 'Shop name, logo, contact details and currency shown to customers.' },
  { id: 'categories', label: 'Categories', icon: Tags, permissions: ['categories'], subtitle: 'Group your items. Inactive categories are hidden from customers.' },
  { id: 'items', label: 'Items', icon: Package, permissions: ['items'], subtitle: 'Items, prices and availability. Changes appear to customers immediately.' },
  { id: 'tables', label: 'QR Codes', icon: QrCode, permissions: ['qr_codes'], subtitle: 'Each table, counter or shelf has its own QR code. Inactive QR codes reject scans.' },
  { id: 'package', label: 'Package', icon: Package, permissions: ['package'], subtitle: 'Your current package and available plans.' },
  { id: 'card', label: 'Business card', icon: IdCard, permissions: ['business_card'], subtitle: 'Design the business card customers see and share.' },
  { id: 'customize', label: 'Customize', icon: Paintbrush, permissions: ['customize'], subtitle: 'Colors, theme and look of the customer page.' },
  { id: 'employees', label: 'Employees', icon: Users, permissions: ['employees'], doubleGoldOnly: true, subtitle: 'Manage employees and what each one can access.' },
];


/** Shop record to form values. Used to fill the form and to detect unsaved changes. */
const toForm = (shop) => ({
  name: shop.name ?? '',
  description: shop.description || '',
  address: shop.address || '',
  phone: shop.phone || '',
  currency: shop.currency ?? '',
  tax_rate: String(shop.tax_rate ?? 0),
  is_active: Boolean(shop.is_active),
});

const EMPTY = { name: '', description: '', address: '', phone: '', currency: '', tax_rate: '0', is_active: true };

function Section({ icon: Icon, title, children }) {
  return (
    <section className="mb-4">
      <h2 className="h6 card-title-ic section-title text-secondary text-uppercase mb-3">
        <Icon size={17} className="text-primary" aria-hidden="true" />
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function Settings() {
  const toast = useToast();
  const { can, packageKey } = useOutletContext();
  const isDoubleGold = packageKey === 'double_gold';
  const tabs = TABS.filter((t) => can(t.permissions) && (!t.doubleGoldOnly || isDoubleGold));
  // View-only employees may look at Profile, Business card and Customize but not change them.
  const viewOnly = !can(['shop_settings_update']);
  const cardReadOnly = !can(['business_card_update']);
  const customizeReadOnly = !can(['customize_update']);
  const [form, setForm] = useState(EMPTY);
  const [logoUrl, setLogoUrl] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  // The tab lives in the URL (?tab=package), so a refresh or shared link keeps it.
  const requestedTab = searchParams.get('tab');
  const tab = tabs.some((t) => t.id === requestedTab) ? requestedTab : tabs[0]?.id;
  const [visited, setVisited] = useState({ [tab]: true }); // keep visited tabs mounted: no refetch or rebuild on switch
  const [saved, setSaved] = useState(null); // last saved shop; feeds the business card
  const [file, setFile] = useState(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [profileView, setProfileView] = useState('design'); // phone/tablet: switch between form and preview
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});

  const apply = (shop) => {
    if (!shop) {
      return;
    }
    setForm(toForm(shop));
    setLogoUrl(shop.logo_url || '');
    setSaved(shop);
  };

  useEffect(() => {
    let active = true;
    getShopSettings()
      .then((shop) => active && apply(shop))
      .catch((err) => active && setError(parseApiError(err).message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const dirty = useMemo(
    () => {
      if (file || removeLogo) {
        return true;
      }
      if (!saved) {
        return false;
      }
      const base = toForm(saved);
      return Object.keys(EMPTY).some((key) => form[key] !== base[key]);
    },
    [form, saved, file, removeLogo],
  );

  const handleReset = () => {
    apply(saved);
    setFile(null);
    setRemoveLogo(false);
    setErrors({});
    setError('');
  };

  // Stable handler + functional update so memoized fields skip re-rendering while typing.
  const handleChange = useCallback((e) => {
    const { name, type, checked, value } = e.target;
    setJustSaved(false);
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setErrors({});
    try {
      const shop = await updateShopSettings({
        ...form,
        ...(file ? { logo: file } : {}),
        ...(removeLogo && !file ? { remove_logo: true } : {}),
      });
      apply(shop);
      notifyBrandingUpdated(shop);
      setFile(null);
      setRemoveLogo(false);
      setJustSaved(true);
      toast.success('Settings saved. Customers now see the update.');
    } catch (err) {
      const parsed = parseApiError(err);
      setError(parsed.message);
      setErrors(parsed.errors);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <LoadingBlock page />;
  }

  return (
    <div>
      <PageHeader title="Settings" subtitle={tabs.find((t) => t.id === tab)?.subtitle} />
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
                  if (id === 'general') {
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

      {viewOnly && tab === 'general' && <Alert type="warning">View only. Ask the shop administrator to change these settings.</Alert>}

      {tabs.some((t) => t.id === 'general') && (
      <div id="panel-general" role="tabpanel" aria-labelledby="tab-general" hidden={tab !== 'general'}>
      <div className="cz-tabs" role="tablist" aria-label="Profile sections">
        <button type="button" role="tab" aria-selected={profileView === 'design'} className={profileView === 'design' ? 'active' : ''} onClick={() => setProfileView('design')}>
          <SlidersHorizontal size={16} aria-hidden="true" />
          Profile
        </button>
        <button type="button" role="tab" aria-selected={profileView === 'preview'} className={profileView === 'preview' ? 'active' : ''} onClick={() => setProfileView('preview')}>
          <Eye size={16} aria-hidden="true" />
          Preview
          {dirty && <span className="cz-dot" aria-label="Unsaved changes" />}
        </button>
      </div>

      <div className={`cz-layout cz-show-${profileView}`}>
      <form onSubmit={handleSubmit} noValidate className="card cz-panel">
        <fieldset disabled={viewOnly} className="settings-readonly" style={{ minWidth: 0 }}>
        <div className="card-body settings-form">
          {error && <Alert>{error}</Alert>}

          <Section icon={Store} title="Profile">
            <FormField label="Shop name" name="name" value={form.name} onChange={handleChange} errors={errors} maxLength={255} required />
            <FormField label="Description" name="description" as="textarea" rows={3} value={form.description} onChange={handleChange} errors={errors} maxLength={2000} />
            <ImageField
              label="Logo"
              name="logo"
              currentUrl={logoUrl}
              file={file}
              removed={removeLogo}
              onFile={(f) => {
                setFile(f);
                if (f) {
                  setRemoveLogo(false);
                }
              }}
              onRemove={() => setRemoveLogo(true)}
              errors={errors}
            />
          </Section>

          <Section icon={MapPin} title="Contact information">
            <FormField label="Address" name="address" as="textarea" rows={3} icon={MapPin} value={form.address} onChange={handleChange} errors={errors} maxLength={255} />
            <FormField label="Phone" name="phone" type="tel" icon={Phone} value={form.phone} onChange={handleChange} errors={errors} maxLength={50} />
          </Section>

          <Section icon={Coins} title="Currency and tax">
            <FormField
              label="Currency code"
              name="currency"
              value={form.currency}
              onChange={handleChange}
              errors={errors}
              maxLength={3}
              style={{ textTransform: 'uppercase', maxWidth: 160 }}
              help="3-letter ISO code, for example USD, EUR, THB or MMK."
              required
            />
            <FormField
              label="Sales tax rate (%)"
              name="tax_rate"
              type="number"
              min="0"
              max="100"
              step="1"
              value={form.tax_rate}
              onChange={handleChange}
              errors={errors}
              style={{ maxWidth: 160 }}
              help="Whole number from 0 to 100, applied to every sale."
              required
            />
          </Section>

          <Section icon={Store} title="Visibility">
            <CheckField label="Shop active" name="is_active" checked={form.is_active} onChange={handleChange} help="When off, every customer QR code shows as invalid." />
          </Section>

          {!viewOnly && (
            <>
              <div className="cz-actions">
                <button type="submit" className="btn btn-primary btn-ic" disabled={submitting || !dirty}>
                  {submitting ? <LoaderCircle size={17} className="spin" aria-hidden="true" /> : <Save size={17} aria-hidden="true" />}
                  {submitting ? 'Saving...' : 'Save'}
                </button>
                <button type="button" className="btn btn-outline-secondary btn-ic" disabled={submitting || !dirty} onClick={handleReset}>
                  <RotateCcw size={17} aria-hidden="true" />
                  Reset
                </button>
              </div>
              {(dirty || justSaved) && (
                <p className="cz-unsaved" role="status">{dirty ? 'Unsaved changes' : 'All changes saved'}</p>
              )}
            </>
          )}
        </div>
        </fieldset>
      </form>
      <ProfilePreview
        name={form.name}
        description={form.description}
        address={form.address}
        phone={form.phone}
        currency={form.currency}
        logoUrl={logoUrl}
        file={file}
        removeLogo={removeLogo}
      />
      </div>
      </div>
      )}

      {visited.card && (
        <div id="panel-card" role="tabpanel" aria-labelledby="tab-card" hidden={tab !== 'card'}>
          <Suspense fallback={<LoadingBlock />}>{saved && <BusinessCard shop={saved} readOnly={cardReadOnly} />}</Suspense>
        </div>
      )}

      {visited.customize && (
        <div id="panel-customize" role="tabpanel" aria-labelledby="tab-customize" hidden={tab !== 'customize'}>
          <Suspense fallback={<LoadingBlock />}>
            <Customize embedded readOnly={customizeReadOnly} />
          </Suspense>
        </div>
      )}

      {visited.package && (
        <div id="panel-package" role="tabpanel" aria-labelledby="tab-package" hidden={tab !== 'package'}>
          <Suspense fallback={<LoadingBlock />}>
            <PackageTab />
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
      {visited.items && (
        <div id="panel-items" role="tabpanel" aria-labelledby="tab-items" hidden={tab !== 'items'}>
          <Suspense fallback={<LoadingBlock />}>
            <ItemList key={searchParams.get('category_id') || ''} embedded />
          </Suspense>
        </div>
      )}
      {visited.tables && (
        <div id="panel-tables" role="tabpanel" aria-labelledby="tab-tables" hidden={tab !== 'tables'}>
          <Suspense fallback={<LoadingBlock />}>
            <TableList embedded />
          </Suspense>
        </div>
      )}
      {visited.employees && (
        <div id="panel-employees" role="tabpanel" aria-labelledby="tab-employees" hidden={tab !== 'employees'}>
          <Suspense fallback={<LoadingBlock />}>
            <Employees embedded />
          </Suspense>
        </div>
      )}
    </div>
  );
}
