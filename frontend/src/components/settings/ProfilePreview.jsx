import { useEffect, useState } from 'react';
import { Eye, Monitor, Smartphone } from 'lucide-react';
import { getMenuTheme } from '../../api/menuTheme';
import { DEFAULT_THEME, menuThemeProps } from '../../utils/menuTheme';
import MenuHeader from '../menu/MenuHeader';
import '../../styles/customize.css';
import '../../styles/profile.css';

const DEVICES = [
  { value: 'mobile', label: 'Mobile', icon: Smartphone },
  { value: 'desktop', label: 'Desktop', icon: Monitor },
];

/**
 * Live preview of the customer menu header (logo, name, description, contact).
 * Shows unsaved form values, using the saved menu theme so colors and fonts match.
 */
export default function ProfilePreview({ name, description, address, phone, logoUrl, file, removeLogo }) {
  const [theme, setTheme] = useState(DEFAULT_THEME);
  const [device, setDevice] = useState('mobile');
  const [fileUrl, setFileUrl] = useState('');

  useEffect(() => {
    let active = true;
    getMenuTheme()
      .then((loaded) => active && setTheme(loaded))
      .catch(() => {});
    return () => {
      active = false;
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

  const { className, style } = menuThemeProps(theme);
  const shop = {
    name: name.trim() || 'Your shop',
    description: description.trim(),
    address: address.trim(),
    phone: phone.trim(),
    logo_url: fileUrl || (removeLogo ? '' : logoUrl),
  };

  return (
    <section className="cz-preview pf-preview" aria-label="Customer header preview">
      <div className="cz-preview-bar">
        <div className="cz-head">
          <span className="cz-head-icon" aria-hidden="true">
            <Eye size={18} />
          </span>
          <div className="min-w-0">
            <h2 className="cz-head-title">Customer preview</h2>
            <p className="cz-head-hint">Updates as you type.</p>
          </div>
        </div>
        <div className="cz-seg" role="group" aria-label="Preview size">
          {DEVICES.map(({ value, label, icon: Icon }) => (
            <button key={value} type="button" aria-pressed={device === value} className={device === value ? 'active' : ''} onClick={() => setDevice(value)} title={label}>
              <Icon size={16} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="cz-frame-wrap">
        <div className={`pf-frame pf-frame--${device}`}>
          <div className={`pm-page ${className}`} style={style}>
            <MenuHeader shop={shop} tableNumber="Table 01" />
          </div>
        </div>
      </div>
    </section>
  );
}
