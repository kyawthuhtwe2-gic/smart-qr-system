import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const OPTIONS = [
  { mode: 'light', label: 'Light mode', Icon: Sun },
  { mode: 'system', label: 'System theme', Icon: Monitor },
  { mode: 'dark', label: 'Dark mode', Icon: Moon },
];

/** Three-way switch: Light / System / Dark. `compact` is a single icon button that cycles them. */
export default function ThemeToggle({ compact = false }) {
  const { mode, setMode } = useTheme();
  const index = Math.max(0, OPTIONS.findIndex((o) => o.mode === mode));

  if (compact) {
    const next = OPTIONS[(index + 1) % OPTIONS.length];
    const { Icon, label } = OPTIONS[index];
    return (
      <button type="button" className="theme-cycle" title={`${label} (click for ${next.label})`} aria-label={`${label}. Switch to ${next.label}`} onClick={() => setMode(next.mode)}>
        <Icon size={18} aria-hidden="true" />
      </button>
    );
  }

  const onKeyDown = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') {
      return;
    }
    e.preventDefault();
    const step = e.key === 'ArrowRight' ? 1 : -1;
    setMode(OPTIONS[(index + step + OPTIONS.length) % OPTIONS.length].mode);
  };

  return (
    <div className="theme-toggle" role="radiogroup" aria-label="Color theme" onKeyDown={onKeyDown}>
      <span className="theme-toggle-thumb" style={{ '--i': index }} aria-hidden="true" />
      {OPTIONS.map(({ mode: value, label, Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={mode === value}
          aria-label={label}
          title={label}
          tabIndex={mode === value ? 0 : -1}
          onClick={() => setMode(value)}
        >
          <Icon size={16} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
