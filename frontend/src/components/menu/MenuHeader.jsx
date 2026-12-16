import { memo } from 'react';
import { ChevronDown, MapPin, Phone } from 'lucide-react';
import ThemeToggle from '../common/ThemeToggle';
import LogoImage from '../common/LogoImage';

/**
 * Scroll to the search/category bar. Inside the scaled Customize preview frame, scroll only that
 * frame (never the admin page) and convert the on-screen distance back to unscaled frame pixels.
 */
function scrollToMenu(button) {
  const target = button.closest('.pm-root')?.querySelector('.pm-sticky');
  if (!target) {
    return;
  }
  const frame = button.closest('.cz-frame');
  if (!frame) {
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  const frameRect = frame.getBoundingClientRect();
  const scale = frameRect.height / frame.offsetHeight || 1;
  const offset = (target.getBoundingClientRect().top - frameRect.top) / scale;
  frame.scrollTo({ top: frame.scrollTop + offset, behavior: 'smooth' });
}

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
        onClick={(event) => scrollToMenu(event.currentTarget)}
      >
        View menu
        <ChevronDown size={18} aria-hidden="true" />
      </button>
    </header>
  );
}

export default memo(MenuHeader);
