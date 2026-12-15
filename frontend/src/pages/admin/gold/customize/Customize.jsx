import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Check, Eye, LoaderCircle, Paintbrush, Palette, Monitor, RotateCcw, Save, SlidersHorizontal, Smartphone, Tablet } from 'lucide-react';
import { parseApiError } from '../../../../api/client';
import { getMenuTheme, updateMenuTheme } from '../../../../api/menuTheme';
import { getShopSettings } from '../../../../api/settings';
import { useToast } from '../../../../context/ToastContext';
import Alert from '../../../../components/common/Alert';
import PageHeader from '../../../../components/common/PageHeader';
import { LoadingBlock } from '../../../../components/common/Spinner';
import FormField from '../../../../components/forms/FormField';
import MenuView from '../../../../components/menu/MenuView';
import { SAMPLE_CATEGORIES } from '../../../../utils/sampleMenu';
import ScaledFrame, { VIEWPORTS } from '../../../../components/common/ScaledFrame';
import { CARD_STYLES, DEFAULT_THEME, DESIGNS, FONTS, notifyMenuThemeUpdated } from '../../../../utils/menuTheme';
import '../../../../styles/customize.css';

const VIEWPORT_ICONS = { mobile: Smartphone, tablet: Tablet, desktop: Monitor };

function SectionHead({ icon: Icon, title, hint, standard = false }) {
  return (
    <div className={`cz-head${standard ? ' cz-head-standard' : ''}`}>
      {standard ? (
        <h2 className="h6 card-title-ic text-secondary text-uppercase mb-0">
          <Icon size={17} className="text-primary" aria-hidden="true" />
          {title}
        </h2>
      ) : (
        <>
          <span className="cz-head-icon" aria-hidden="true">
            <Icon size={18} />
          </span>
          <div className="min-w-0">
            <h2 className="cz-head-title">{title}</h2>
            {hint && <p className="cz-head-hint">{hint}</p>}
          </div>
        </>
      )}
    </div>
  );
}

function ColorField({ label, name, value, onChange, errors }) {
  return (
    <div className="mb-3">
      <label htmlFor={name} className="form-label">
        {label}
      </label>
      <div className="cz-color">
        <input type="color" id={`${name}-picker`} className="form-control form-control-color" value={value} onChange={(e) => onChange(name, e.target.value)} aria-label={`${label} picker`} />
        <input type="text" id={name} className={`form-control${errors[name] ? ' is-invalid' : ''}`} value={value} maxLength={7} onChange={(e) => onChange(name, e.target.value)} />
      </div>
      {errors[name]?.[0] && <div className="invalid-feedback d-block">{errors[name][0]}</div>}
    </div>
  );
}

export default function Customize({ embedded = false, readOnly = false }) {
  const toast = useToast();
  const [saved, setSaved] = useState(DEFAULT_THEME);
  const [theme, setTheme] = useState(DEFAULT_THEME);
  const [shopInfo, setShopInfo] = useState(null);
  const [viewport, setViewport] = useState('mobile');
  const [tab, setTab] = useState('design');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const previewTheme = useDeferredValue(theme);

  useEffect(() => {
    let active = true;
    Promise.all([getMenuTheme(), getShopSettings().catch(() => null)])
      .then(([loaded, shop]) => {
        if (!active) {
          return;
        }
        setSaved(loaded);
        setTheme(loaded);
        setShopInfo(shop);
      })
      .catch((err) => active && setError(parseApiError(err).message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const dirty = useMemo(() => Object.keys(DEFAULT_THEME).some((key) => theme[key] !== saved[key]), [theme, saved]);

  const set = (name, value) => setTheme((cur) => ({ ...cur, [name]: value }));

  const handleSelect = (e) => set(e.target.name, e.target.value);

  const handleSave = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setErrors({});
    try {
      const result = await updateMenuTheme(theme);
      setSaved(result);
      notifyMenuThemeUpdated(result);
      setTheme(result);
      toast.success('Menu design saved. Customers now see it.');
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

  const { width, height, maxScale } = VIEWPORTS.find((v) => v.value === viewport);
  const shop = {
    name: shopInfo?.name || 'Your shop',
    logo_url: shopInfo?.logo_url || '',
    description: shopInfo?.description || '',
    address: shopInfo?.address || '',
    phone: shopInfo?.phone || '',
    currency: shopInfo?.currency || '',
  };

  return (
    <div>
      {!embedded && <PageHeader title="Customize" subtitle="Choose how customers see your menu after scanning the QR code." />}
      {error && <Alert>{error}</Alert>}

      <div className="cz-tabs" role="tablist" aria-label="Customize sections">
        <button type="button" role="tab" aria-selected={tab === 'design'} className={tab === 'design' ? 'active' : ''} onClick={() => setTab('design')}>
          <SlidersHorizontal size={16} aria-hidden="true" />
          Customize
        </button>
        <button type="button" role="tab" aria-selected={tab === 'preview'} className={tab === 'preview' ? 'active' : ''} onClick={() => setTab('preview')}>
          <Eye size={16} aria-hidden="true" />
          Preview
          {dirty && <span className="cz-dot" aria-label="Unsaved changes" />}
        </button>
      </div>

      <div className={`cz-layout cz-show-${tab}`}>
        <form onSubmit={handleSave} noValidate className="card cz-panel">
          <fieldset disabled={readOnly} className="settings-readonly">
          <div className="card-body p-4">
            <SectionHead icon={Paintbrush} title="Customize" standard />
            <div className="cz-designs" role="radiogroup" aria-label="Menu design">
              {DESIGNS.map((design) => {
                const selected = theme.design === design.value;
                return (
                  <button key={design.value} type="button" role="radio" aria-checked={selected} className={`cz-design${selected ? ' selected' : ''}`} onClick={() => set('design', design.value)}>
                    <span className="cz-design-text">
                      <strong>{design.label}</strong>
                      <small>{design.text}</small>
                    </span>
                    {selected && <Check size={18} className="cz-check" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
            {errors.design?.[0] && <div className="invalid-feedback d-block mb-3">{errors.design[0]}</div>}

            <div className="cz-divider" />
            <SectionHead icon={Palette} title="Appearance" hint="Colors, font and card style." />
            <ColorField label="Primary color" name="primary_color" value={theme.primary_color} onChange={set} errors={errors} />
            <ColorField label="Background color" name="background_color" value={theme.background_color} onChange={set} errors={errors} />
            <FormField label="Font style" name="font" as="select" value={theme.font} onChange={handleSelect} errors={errors}>
              {FONTS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </FormField>
            <FormField label="Card appearance" name="card_style" as="select" value={theme.card_style} onChange={handleSelect} errors={errors}>
              {CARD_STYLES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </FormField>
            <div className="cz-actions">
              <button type="submit" className="btn btn-primary btn-ic" disabled={submitting || !dirty}>
                {submitting ? <LoaderCircle size={17} className="spin" aria-hidden="true" /> : <Save size={17} aria-hidden="true" />}
                {submitting ? 'Saving...' : 'Save'}
              </button>
              <button type="button" className="btn btn-outline-secondary btn-ic" disabled={submitting || !dirty} onClick={() => setTheme(saved)}>
                <RotateCcw size={17} aria-hidden="true" />
                Reset
              </button>
            </div>
            {dirty && <p className="cz-unsaved" role="status">Unsaved changes</p>}
          </div>
          </fieldset>
        </form>

        <section className="cz-preview" aria-label="Preview">
          <div className="cz-preview-bar">
            <SectionHead icon={Eye} title="Preview" />
            <div className="cz-seg" role="group" aria-label="Preview size">
              {VIEWPORTS.map((v) => {
                const Icon = VIEWPORT_ICONS[v.value];
                return (
                  <button key={v.value} type="button" aria-pressed={viewport === v.value} className={viewport === v.value ? 'active' : ''} onClick={() => setViewport(v.value)} title={v.label}>
                    <Icon size={16} aria-hidden="true" />
                    <span>{v.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="cz-frame-wrap">
            <ScaledFrame width={width} height={height} maxScale={maxScale} device={viewport}>
              <MenuView shop={shop} table={{ table_number: 'Table 01' }} categories={SAMPLE_CATEGORIES} theme={previewTheme} preview />
            </ScaledFrame>
          </div>
        </section>
      </div>
    </div>
  );
}
