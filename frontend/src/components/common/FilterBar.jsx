import { useEffect, useRef, useState } from 'react';
import { Check, Filter, FilterX, Search, X } from 'lucide-react';

/**
 * Icon-driven filter toolbar.
 * - Filter icon opens a popup list of available filters.
 * - Choosing one shows its control (text box or select) to the right, with an X that removes that filter.
 * - A clear-all icon appears while any filter is active.
 *
 * filters: [{ key, label, type: 'text' | 'select', placeholder, options: [{ value, label }], empty = '' }]
 * `empty` is the "no filter" value (the default for that key). values: { [key]: value }.
 */
export default function FilterBar({ filters, values, onChange, onClear }) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState([]); // keys the user added; filters with a value always show
  const [focusKey, setFocusKey] = useState(null);
  const menuRef = useRef(null);
  const fieldRefs = useRef({});

  const emptyOf = (f) => f.empty ?? '';
  const isActive = (f) => shown.includes(f.key) || String(values[f.key] ?? '') !== String(emptyOf(f));
  const active = filters.filter(isActive);
  const hasValue = filters.some((f) => String(values[f.key] ?? '') !== String(emptyOf(f)));

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const onDown = (e) => !menuRef.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Focus the control that was just added.
  useEffect(() => {
    if (focusKey) {
      fieldRefs.current[focusKey]?.focus();
      setFocusKey(null);
    }
  }, [focusKey, shown]);

  const add = (f) => {
    setShown((s) => (s.includes(f.key) ? s : [...s, f.key]));
    setFocusKey(f.key);
    setOpen(false);
  };

  const remove = (f) => {
    setShown((s) => s.filter((k) => k !== f.key));
    onChange(f.key, emptyOf(f));
  };

  const clearAll = () => {
    setShown([]);
    onClear();
  };

  return (
    <div className="card toolbar-card">
      <div className="fb-row">
        <div className="fb-menu" ref={menuRef}>
          <button
            type="button"
            className={`btn btn-icon fb-trigger${open || active.length ? ' btn-primary' : ' btn-outline-secondary'}`}
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label="Filter"
            title="Filter"
            onClick={() => setOpen((o) => !o)}
          >
            <Filter size={18} aria-hidden="true" />
          </button>
          {open && (
            <div className="fb-popup" role="menu">
              {filters.map((f) => {
                const on = isActive(f);
                return (
                  <button key={f.key} type="button" role="menuitem" className="fb-item" onClick={() => add(f)}>
                    {f.type === 'text' ? <Search size={16} aria-hidden="true" /> : <Filter size={16} aria-hidden="true" />}
                    <span className="fb-item-label">{f.label}</span>
                    {on && <Check size={16} className="fb-item-check" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {active.map((f) => (
          <div key={f.key} className="input-group fb-field">
            {f.type === 'text' ? (
              <input
                ref={(el) => {
                  fieldRefs.current[f.key] = el;
                }}
                type="text"
                className="form-control"
                placeholder={f.placeholder || f.label}
                aria-label={f.label}
                value={values[f.key] ?? ''}
                onChange={(e) => onChange(f.key, e.target.value)}
              />
            ) : (
              <select
                ref={(el) => {
                  fieldRefs.current[f.key] = el;
                }}
                className="form-select"
                aria-label={f.label}
                value={values[f.key] ?? ''}
                onChange={(e) => onChange(f.key, e.target.value)}
              >
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            )}
            <button type="button" className="btn btn-outline-secondary fb-remove" aria-label={`Remove ${f.label} filter`} title="Remove filter" onClick={() => remove(f)}>
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        ))}

        {(hasValue || active.length > 0) && (
          <button type="button" className="btn btn-outline-danger btn-icon fb-clear" aria-label="Clear all filters" title="Clear all filters" onClick={clearAll}>
            <FilterX size={18} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
