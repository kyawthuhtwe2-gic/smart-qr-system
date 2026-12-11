import { useDeferredValue, useEffect, useState } from 'react';
import { Eye, Monitor, Smartphone, Tablet } from 'lucide-react';
import { getMenuTheme } from '../../api/menuTheme';
import { DEFAULT_THEME, onMenuThemeUpdated } from '../../utils/menuTheme';
import { SAMPLE_CATEGORIES } from '../../utils/sampleMenu';
import MenuView from '../menu/MenuView';
import ScaledFrame, { VIEWPORTS } from '../common/ScaledFrame';
import '../../styles/customize.css';

const VIEWPORT_ICONS = { mobile: Smartphone, tablet: Tablet, desktop: Monitor };

/**
 * Live preview of the customer menu (mobile, tablet, desktop) with the saved menu theme.
 * Shows unsaved profile values: shop name, description, contact details and logo.
 */
export default function ProfilePreview({ name, description, address, phone, currency, logoUrl, file, removeLogo }) {
  const [theme, setTheme] = useState(DEFAULT_THEME);
  const [device, setDevice] = useState('mobile');
  const [fileUrl, setFileUrl] = useState('');

  useEffect(() => {
    let active = true;
    getMenuTheme()
      .then((loaded) => active && setTheme(loaded))
      .catch(() => {});
    // Customize saves a new theme: refresh the preview without a page reload.
    const unsubscribe = onMenuThemeUpdated((next) => active && next && setTheme(next));
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!file) {
      setFileUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setFileUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const shop = useDeferredValue({
    name: name.trim() || 'Your shop',
    description: description.trim(),
    address: address.trim(),
    phone: phone.trim(),
    currency: currency.trim().toUpperCase(),
    logo_url: fileUrl || (removeLogo ? '' : logoUrl),
  });

  const { width, height, maxScale } = VIEWPORTS.find((v) => v.value === device);

  return (
    <section className="cz-preview pf-preview" aria-label="Customer page preview">
      <div className="cz-preview-bar">
        <div className="cz-head">
          <span className="cz-head-icon" aria-hidden="true">
            <Eye size={18} />
          </span>
          <div className="min-w-0">
            <h2 className="cz-head-title">Preview</h2>
          </div>
        </div>
        <div className="cz-seg" role="group" aria-label="Preview size">
          {VIEWPORTS.map((v) => {
            const Icon = VIEWPORT_ICONS[v.value];
            return (
              <button key={v.value} type="button" aria-pressed={device === v.value} className={device === v.value ? 'active' : ''} onClick={() => setDevice(v.value)} title={v.label}>
                <Icon size={16} aria-hidden="true" />
                <span>{v.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="cz-frame-wrap">
        <ScaledFrame width={width} height={height} maxScale={maxScale} device={device}>
          <MenuView shop={shop} table={{ table_number: 'Table 01' }} categories={SAMPLE_CATEGORIES} theme={theme} preview />
        </ScaledFrame>
      </div>
    </section>
  );
}
