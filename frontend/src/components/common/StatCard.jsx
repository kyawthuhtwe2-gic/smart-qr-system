export default function StatCard({ label, value, icon: Icon, tone = 'primary', onClick }) {
  const body = (
    <div className="card-body">
      <span className={`stat-icon tone-${tone}`}>
        <Icon size={22} aria-hidden="true" />
      </span>
      <div className="stat-text">
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button type="button" className="card stat-card stat-card-btn h-100 w-100 text-start" onClick={onClick} aria-label={`View ${label}`}>
        {body}
      </button>
    );
  }
  return <div className="card stat-card h-100">{body}</div>;
}
