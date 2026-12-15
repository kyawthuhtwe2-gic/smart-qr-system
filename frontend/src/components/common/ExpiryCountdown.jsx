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
export default function ExpiryCountdown({ expiresAt }) {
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
      <div className="expiry-box">
        <CalendarClock size={16} aria-hidden="true" />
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

  return (
    <div className={`expiry-box${expired ? ' is-expired' : soon ? ' is-soon' : ''}`}>
      <CalendarClock size={16} aria-hidden="true" />
      <div className="expiry-text">
        <span className="expiry-date">{expired ? `Expired on ${date}` : `Expires ${date}`}</span>
        {!expired && (
          <span className="expiry-left" role="timer" aria-label="Time left">
            {left.days}d {pad(left.hours)}h {pad(left.minutes)}m {pad(left.seconds)}s left
          </span>
        )}
      </div>
    </div>
  );
}
