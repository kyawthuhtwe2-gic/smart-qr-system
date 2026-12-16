import { memo } from 'react';
import { ChevronDown, MapPin, Phone } from 'lucide-react';
import ThemeToggle from '../common/ThemeToggle';
import LogoImage from '../common/LogoImage';

function MenuHeader({ shop }) {
  return (
    <header className="pm-header">
      <div className="pm-theme">
        <ThemeToggle />
      </div>
      <div className="pm-logo-ring">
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
      </div>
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
      <button
        type="button"
        className="pm-cta"
        onClick={(event) => event.currentTarget.closest('.pm-root')?.querySelector('.pm-sticky')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
      >
        View menu
        <ChevronDown size={18} aria-hidden="true" />
      </button>
    </header>
  );
}

export default memo(MenuHeader);
