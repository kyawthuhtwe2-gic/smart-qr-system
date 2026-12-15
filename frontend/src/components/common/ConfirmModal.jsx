import { useEffect, useRef } from 'react';
import { LoaderCircle, TriangleAlert, CircleAlert } from 'lucide-react';

export default function ConfirmModal({ title, children, confirmLabel = 'Confirm', danger = false, busy = false, error = '', onConfirm, onCancel }) {
  const cancelRef = useRef(null);
  const onCancelRef = useRef(onCancel);
  const busyRef = useRef(busy);
  onCancelRef.current = onCancel;
  busyRef.current = busy;

  // Focus Cancel once, when the dialog opens. Parents often pass a new inline onCancel on every render,
  // so depending on it here would steal focus from the form fields on each keystroke.
  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busyRef.current && onCancelRef.current();
    document.addEventListener('keydown', onKey);
    document.body.classList.add('modal-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-open');
    };
  }, []);

  const Icon = danger ? TriangleAlert : CircleAlert;

  return (
    <>
      <div className="modal d-block" tabIndex="-1" role="dialog" aria-modal="true" aria-labelledby="confirm-title" onMouseDown={(e) => e.target === e.currentTarget && !busy && onCancel()}>
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content">
            <div className="modal-header align-items-center">
              <span className={`confirm-icon ${danger ? 'danger' : 'primary'} me-3`}>
                <Icon size={22} aria-hidden="true" />
              </span>
              <h2 className="modal-title h5" id="confirm-title">
                {title}
              </h2>
              <button type="button" className="btn-close" aria-label="Close" onClick={onCancel} disabled={busy} />
            </div>
            <div className="modal-body">
              {error && (
                <div className="alert alert-danger py-2" role="alert">
                  <CircleAlert size={16} className="mt-1" aria-hidden="true" />
                  <div>{error}</div>
                </div>
              )}
              <div>{children}</div>
            </div>
            <div className="modal-footer">
              <button ref={cancelRef} type="button" className="btn btn-outline-secondary" onClick={onCancel} disabled={busy}>
                Cancel
              </button>
              <button type="button" className={`btn btn-ic ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>
                {busy && <LoaderCircle size={16} className="spin" aria-hidden="true" />}
                {busy ? 'Working...' : confirmLabel}
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="modal-backdrop show" />
    </>
  );
}
