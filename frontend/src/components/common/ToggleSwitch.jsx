/**
 * iOS-style Active/Inactive switch. Text inside the track shows the state; `label` names it for screen readers.
 * `labels` = [on, off] overrides the text; longer text such as "Unavailable" widens the track.
 */
export default function ToggleSwitch({ on, onClick, label, title, disabled = false, labels = ['Active', 'Inactive'] }) {
  const wide = labels.some((text) => text.length > 8);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      title={title}
      disabled={disabled}
      className={`toggle-switch${on ? ' is-on' : ''}${wide ? ' toggle-switch-wide' : ''}`}
      onClick={onClick}
    >
      <span className="toggle-switch-text">{on ? labels[0] : labels[1]}</span>
      <span className="toggle-switch-knob" aria-hidden="true" />
    </button>
  );
}
