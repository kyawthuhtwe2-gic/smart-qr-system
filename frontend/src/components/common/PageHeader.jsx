export default function PageHeader({ title, subtitle, actions, className = '' }) {
  return (
    <div className={`d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4 ${className}`.trim()}>
      <div style={{ flex: "1 1 20rem", minWidth: 0 }}>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="d-flex flex-wrap gap-2 flex-shrink-0">{actions}</div>}
    </div>
  );
}
