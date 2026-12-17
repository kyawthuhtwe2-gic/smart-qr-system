import { useEffect, useId } from 'react';
import { LoaderCircle, Save } from 'lucide-react';
import { LoadingBlock } from './Spinner';

/**
 * Modal dialog wrapping a form. Footer has Cancel + Save.
 * Escape closes it (not while submitting). Backdrop click does not, so typed data is not lost.
 */
export default function FormDialog({ title, subtitle, submitLabel = 'Save', showSubmitIcon = true, size = '', loading = false, submitting = false, onSubmit, onClose, children }) {
  const titleId = useId();

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !submitting && onClose();
    document.addEventListener('keydown', onKey);
    document.body.classList.add('modal-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-open');
    };
  }, [submitting, onClose]);

  return (
    <>
      <div className="modal d-block" tabIndex="-1" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className={`modal-dialog modal-dialog-centered modal-dialog-scrollable${size ? ` modal-${size}` : ''}`}>
          <form className="modal-content" onSubmit={onSubmit} noValidate>
            <div className="modal-header">
              <div>
                <h2 className="modal-title h5" id={titleId}>
                  {title}
                </h2>
                {subtitle && <p className="mb-0 mt-1 small text-secondary">{subtitle}</p>}
              </div>
              <button type="button" className="btn-close" aria-label="Close" onClick={onClose} disabled={submitting} />
            </div>
            <div className="modal-body">{loading ? <LoadingBlock /> : children}</div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={submitting}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary btn-ic" disabled={submitting || loading}>
                {submitting ? <LoaderCircle size={17} className="spin" aria-hidden="true" /> : showSubmitIcon && <Save size={17} aria-hidden="true" />}
                {submitting ? 'Working...' : submitLabel}
              </button>
            </div>
          </form>
        </div>
      </div>
      <div className="modal-backdrop show" />
    </>
  );
}
