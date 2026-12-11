import { memo } from 'react';
import { MapPin, Phone } from 'lucide-react';
import ThemeToggle from '../common/ThemeToggle';
import LogoImage from '../common/LogoImage';

function MenuHeader({ shop }) {
  return (
    <header className="pm-header">
      <div className="pm-theme">
        <ThemeToggle />
      </div>
      <LogoImage
        src={shop.logo_url}
        alt={`${shop.name} logo`}
        className="pm-logo"
        fallback={
          <div className="pm-logo pm-logo-fallback" aria-hidden="true">
            {shop.name.charAt(0).toUpperCase()}
          </div>
        }
      />
      <h1 className="pm-title">{shop.name}</h1>
      {shop.description && <p className="pm-subtitle">{shop.description}</p>}
      {(shop.address || shop.phone) && (
        <div className="pm-contact">
          {shop.address && (
            <span>
              <MapPin size={14} aria-hidden="true" />
              {shop.address}
            </span>
          )}
          {shop.phone && (
            <span>
              <Phone size={14} aria-hidden="true" />
              {shop.phone}
            </span>
          )}
        </div>
      )}
    </header>
  );
}

export default memo(MenuHeader);
