/** iOS-style Active/Inactive switch. Text inside the track shows the state; `label` names it for screen readers. */
export default function ToggleSwitch({ on, onClick, label, title, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      title={title}
      disabled={disabled}
      className={`toggle-switch${on ? ' is-on' : ''}`}
      onClick={onClick}
    >
      <span className="toggle-switch-text">{on ? 'Active' : 'Inactive'}</span>
      <span className="toggle-switch-knob" aria-hidden="true" />
    </button>
  );
}
