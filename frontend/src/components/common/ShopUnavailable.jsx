import { CirclePause, ClockAlert } from 'lucide-react';
import ThemeToggle from './ThemeToggle';

const COPY = {
  suspended: { icon: CirclePause, title: 'Shop suspended', text: 'This shop has been suspended.' },
  expired: { icon: ClockAlert, title: 'Package expired', text: 'The package for this shop has expired.' },
};

/** Full-page warning for a suspended or expired shop. `audience`: 'customer' | 'staff'. */
export default function ShopUnavailable({ reason, audience = 'staff', action }) {
  const copy = COPY[reason] || COPY.suspended;
  const Icon = copy.icon;
  const help = audience === 'customer' ? 'Please ask our staff for help.' : 'Please contact the service provider to restore access.';

  return (
    <div className="pm-notice">
      <div className="pm-notice-theme">
        <ThemeToggle />
      </div>
      <div className="pm-notice-icon">
        <Icon size={30} aria-hidden="true" />
      </div>
      <h1 className="h4">{copy.title}</h1>
      <p className="text-secondary">{copy.text} {help}</p>
      {action}
    </div>
  );
}
