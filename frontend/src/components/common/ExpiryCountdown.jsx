import { useEffect, useState } from 'react';
import { CalendarClock } from 'lucide-react';

const pad = (n) => String(n).padStart(2, '0');

function remaining(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

/** Package expiry date with a live countdown (ticks every second). `expiresAt` is an ISO string or null. */
export default function ExpiryCountdown({ expiresAt, compact = false }) {
  const base = compact ? 'expiry-box expiry-box-side' : 'expiry-box';
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!expiresAt) {
      return undefined;
    }
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  if (!expiresAt) {
    return (
      <div className={base}>
        <span className="expiry-icon">
          <CalendarClock size={18} aria-hidden="true" />
        </span>
        <span className="expiry-date">No expiration</span>
      </div>
    );
  }

  const end = new Date(expiresAt);
  const diff = end.getTime() - now;
  const expired = diff <= 0;
  const left = remaining(diff);
  const soon = !expired && diff < 7 * 86400000;
  const date = end.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });

  const units = [
    ['d', left.days],
    ['h', pad(left.hours)],
    ['m', pad(left.minutes)],
    ['s', pad(left.seconds)],
  ];

  return (
    <div className={`${base}${expired ? ' is-expired' : soon ? ' is-soon' : ''}`}>
      <span className="expiry-icon">
        <CalendarClock size={18} aria-hidden="true" />
      </span>
      <div className="expiry-text">
        <span className="expiry-date">{expired ? `Expired ${date}` : `Expires ${date}`}</span>
        {!expired && (
          <span className="expiry-left" role="timer" aria-label="Time left">
            {units.map(([unit, value]) => (
              <span key={unit} className="expiry-chip">
                <b>{value}</b>
                {unit}
              </span>
            ))}
          </span>
        )}
      </div>
    </div>
  );
}
