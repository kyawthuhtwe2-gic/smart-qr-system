/** `nowrap` keeps the title and the actions on one row (actions shrink to icons via the caller). */
export default function PageHeader({ title, subtitle, actions, className = '', nowrap = false }) {
  return (
    <div className={`d-flex ${nowrap ? 'flex-nowrap' : 'flex-wrap'} justify-content-between align-items-center gap-3 mb-4 ${className}`.trim()}>
      <div style={{ flex: nowrap ? '1 1 0' : '1 1 20rem', minWidth: 0 }}>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className={`d-flex gap-2 flex-shrink-0${nowrap ? '' : ' flex-wrap'}`}>{actions}</div>}
    </div>
  );
}
