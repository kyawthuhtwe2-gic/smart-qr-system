import { MapPin, Phone } from 'lucide-react';
import ThemeToggle from '../common/ThemeToggle';

export default function MenuHeader({ Management, tableNumber }) {
  return (
    <header className="pm-header">
      <div className="pm-theme">
        <ThemeToggle />
      </div>
      {Management.logo_url ? (
        <img src={Management.logo_url} alt={`${Management.name} logo`} className="pm-logo" />
      ) : (
        <div className="pm-logo pm-logo-fallback" aria-hidden="true">
          {Management.name.charAt(0).toUpperCase()}
        </div>
      )}
      <h1 className="pm-title">{Management.name}</h1>
      {Management.description && <p className="pm-subtitle">{Management.description}</p>}
      <span className="pm-table-badge">{tableNumber}</span>
      {(Management.address || Management.phone) && (
        <div className="pm-contact">
          {Management.address && (
            <span>
              <MapPin size={14} aria-hidden="true" />
              {Management.address}
            </span>
          )}
          {Management.phone && (
            <span>
              <Phone size={14} aria-hidden="true" />
              {Management.phone}
            </span>
          )}
        </div>
      )}
    </header>
  );
}
