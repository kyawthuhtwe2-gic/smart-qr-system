import { useEffect, useRef, useState } from 'react';
import { Check, Filter, FilterX, Search, X } from 'lucide-react';

/**
 * Filter toolbar: [search box] [filter icon] [added filters] [clear-all icon].
 * - `pinned` filters (the search text box) are always visible; their X clears the text.
 * - The filter icon opens a popup of the other filters. Choosing one shows its control with an X that removes it.
 * - The clear-all icon appears while any filter is added or has a value.
 *
 * filters: [{ key, label, type: 'text' | 'select', pinned, placeholder, options: [{ value, label }], empty = '' }]
 * `empty` is the "no filter" value for that key. values: { [key]: value }.
 */
export default function FilterBar({ filters, values, onChange, onClear }) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState([]); // optional filters the user added
  const [focusKey, setFocusKey] = useState(null);
  const menuRef = useRef(null);
  const fieldRefs = useRef({});

  const emptyOf = (f) => f.empty ?? '';
  const hasValueOf = (f) => String(values[f.key] ?? '') !== String(emptyOf(f));
  const pinned = filters.filter((f) => f.pinned);
  const optional = filters.filter((f) => !f.pinned);
  const added = optional.filter((f) => shown.includes(f.key) || hasValueOf(f));
  const anyActive = filters.some(hasValueOf) || shown.length > 0;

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

  const control = (f) => {
    const ref = (el) => {
      fieldRefs.current[f.key] = el;
    };
    if (f.type === 'text') {
      return (
        <input
          ref={ref}
          type="text"
          className="form-control"
          placeholder={f.placeholder || f.label}
          aria-label={f.label}
          value={values[f.key] ?? ''}
          onChange={(e) => onChange(f.key, e.target.value)}
        />
      );
    }
    return (
      <select ref={ref} className="form-select" aria-label={f.label} value={values[f.key] ?? ''} onChange={(e) => onChange(f.key, e.target.value)}>
        {f.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  };

  const removeButton = (f) => (
    <button type="button" className="btn btn-outline-secondary fb-remove" aria-label={`Remove ${f.label} filter`} title="Remove filter" onClick={() => remove(f)}>
      <X size={16} aria-hidden="true" />
    </button>
  );

  return (
    <div className="card toolbar-card">
      <div className="fb-row">
        {pinned.map((f) => (
          <div key={f.key} className="input-group fb-field fb-search">
            <span className="input-group-text fb-search-icon">
              <Search size={16} aria-hidden="true" />
            </span>
            {control(f)}
            {hasValueOf(f) && removeButton(f)}
          </div>
        ))}

        {optional.length > 0 && (
          <div className="fb-menu" ref={menuRef}>
            <button
              type="button"
              className={`btn btn-icon fb-trigger${open || added.length ? ' btn-primary' : ' btn-outline-secondary'}`}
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
                {optional.map((f) => (
                  <button key={f.key} type="button" role="menuitem" className="fb-item" onClick={() => add(f)}>
                    <Filter size={16} aria-hidden="true" />
                    <span className="fb-item-label">{f.label}</span>
                    {added.includes(f) && <Check size={16} className="fb-item-check" aria-hidden="true" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {added.map((f) => (
          <div key={f.key} className="input-group fb-field">
            {control(f)}
            {removeButton(f)}
          </div>
        ))}

        {anyActive && (
          <button type="button" className="btn btn-outline-danger btn-icon fb-clear" aria-label="Clear all filters" title="Clear all filters" onClick={clearAll}>
            <FilterX size={18} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
