import { useEffect, useRef, useState } from 'react';
import { Check, Filter, FilterX, Search, X } from 'lucide-react';

/**
 * Filter toolbar: [search box] [Status icon] [Category icon] ... [Clear].
 * - `pinned` text filters are always visible as an input box; their X clears the text.
 * - Every select filter is its own icon + label button. Clicking it opens a list of choices.
 *   Picking a non-empty choice highlights the button and shows the choice; clearable filters also get an X.
 * - Clear appears while any icon (select) filter has a value and resets only those; the search box is not affected.
 * - Optional children render alongside the controls; use `clearable: false` for required select filters.
 *
 * filters: [{ key, label, icon, type: 'text' | 'select', pinned, placeholder, multiple, clearable, disabled, options: [{ value, label }], empty = '' }]
 * `empty` is the "no filter" value for that key. values: { [key]: value }.
 */
export default function FilterBar({ filters, values, onChange, children }) {
  const [openKey, setOpenKey] = useState(null);
  const barRef = useRef(null);

  const emptyOf = (f) => f.empty ?? '';
  const hasValueOf = (f) => {
    if (f.multiple) {
      return Array.isArray(values[f.key]) && values[f.key].length > 0;
    }
    return String(values[f.key] ?? '') !== String(emptyOf(f));
  };
  const texts = filters.filter((f) => f.type === 'text');
  const selects = filters.filter((f) => f.type !== 'text');
  const activeSelects = selects.filter((filter) => filter.clearable !== false && hasValueOf(filter));

  useEffect(() => {
    if (!openKey) {
      return undefined;
    }
    const onDown = (e) => !barRef.current?.contains(e.target) && setOpenKey(null);
    const onKey = (e) => e.key === 'Escape' && setOpenKey(null);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [openKey]);

  const choose = (f, value) => {
    if (f.multiple) {
      if (Array.isArray(value) || String(value) === String(emptyOf(f))) {
        onChange(f.key, emptyOf(f));
        setOpenKey(null);
        return;
      }

      const selectedValues = Array.isArray(values[f.key]) ? values[f.key] : [];
      const alreadySelected = selectedValues.some((selected) => String(selected) === String(value));
      onChange(f.key, alreadySelected
        ? selectedValues.filter((selected) => String(selected) !== String(value))
        : [...selectedValues, value]);
      return;
    }
    onChange(f.key, value);
    setOpenKey(null);
  };

  return (
    <div className="card toolbar-card">
      <div className="fb-row" ref={barRef}>
        {texts.map((f) => (
          <div key={f.key} className="input-group fb-field fb-search">
            <span className="input-group-text fb-search-icon">
              <Search size={16} aria-hidden="true" />
            </span>
            <input
              type="text"
              className="form-control"
              placeholder={f.placeholder || f.label}
              aria-label={f.label}
              value={values[f.key] ?? ''}
              disabled={f.disabled}
              onChange={(e) => onChange(f.key, e.target.value)}
            />
            {hasValueOf(f) && (
              <button type="button" className="btn btn-outline-secondary fb-remove" aria-label={`Clear ${f.label}`} title="Clear" disabled={f.disabled} onClick={() => onChange(f.key, emptyOf(f))}>
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>
        ))}

        {selects.map((f) => {
          const Icon = f.icon || Filter;
          const active = hasValueOf(f);
          const open = openKey === f.key;
          const current = f.options.find((o) => String(o.value) === String(values[f.key] ?? ''));
          const selectedValues = Array.isArray(values[f.key]) ? values[f.key].map(String) : [];
          return (
            <div key={f.key} className="fb-menu">
              <div className="btn-group fb-group">
                <button
                  type="button"
                  className={`btn btn-ic fb-trigger${active || open ? ' btn-primary' : ' btn-outline-secondary'}`}
                  aria-haspopup="menu"
                  aria-expanded={open}
                  disabled={f.disabled}
                  onClick={() => setOpenKey(open ? null : f.key)}
                >
                  <Icon size={17} aria-hidden="true" />
                  {f.multiple && active ? `${f.label} (${selectedValues.length})` : active && current ? current.label : f.label}
                </button>
                {active && f.clearable !== false && (
                  <button type="button" className="btn btn-primary fb-remove" aria-label={`Remove ${f.label} filter`} title="Remove filter" disabled={f.disabled} onClick={() => choose(f, emptyOf(f))}>
                    <X size={16} aria-hidden="true" />
                  </button>
                )}
              </div>
              {open && (
                <div className="fb-popup" role="menu" aria-label={f.label}>
                  {f.options.map((o) => {
                    const selected = f.multiple
                      ? selectedValues.length === 0
                        ? String(o.value) === String(emptyOf(f))
                        : selectedValues.includes(String(o.value))
                      : String(o.value) === String(values[f.key] ?? '');
                    return (
                      <button
                        key={o.value}
                        type="button"
                        role={f.multiple ? 'menuitemcheckbox' : 'menuitemradio'}
                        aria-checked={selected}
                        className={`fb-item${selected ? ' selected' : ''}`}
                        onClick={() => choose(f, o.value)}
                      >
                        <span className="fb-item-label">{o.label}</span>
                        {selected && <Check size={16} className="fb-item-check" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {activeSelects.length > 0 && (
          <button type="button" className="btn btn-outline-danger btn-ic fb-clear" disabled={activeSelects.every((f) => f.disabled)} onClick={() => activeSelects.forEach((f) => onChange(f.key, emptyOf(f)))}>
            <FilterX size={17} aria-hidden="true" />
            Clear
          </button>
        )}
        {children}
      </div>
    </div>
  );
}
