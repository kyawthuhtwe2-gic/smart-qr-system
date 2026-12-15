import { useEffect, useState } from 'react';
import { parseApiError } from '../../../../api/client';
import { getTableQr } from '../../../../api/tables';
import Alert from '../../../../components/common/Alert';
import SafeSvg from '../../../../components/common/SafeSvg';
import { LoadingBlock } from '../../../../components/common/Spinner';
import useBranding from '../../../../hooks/useBranding';

/** View-only QR preview. */
export default function QrPreviewModal({ table, onClose }) {
  const branding = useBranding();
  const [qr, setQr] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getTableQr(table.id)
      .then((d) => active && setQr(d))
      .catch((err) => active && setError(parseApiError(err).message));
    return () => {
      active = false;
    };
  }, [table.id]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.classList.add('modal-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-open');
    };
  }, [onClose]);

  return (
    <>
      <div className="modal d-block" tabIndex="-1" role="dialog" aria-modal="true" aria-labelledby="qr-modal-title" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title h5" id="qr-modal-title">
                QR Code
              </h2>
              <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
            </div>
            <div className="modal-body text-center">
              {error && <Alert>{error}</Alert>}
              {!qr && !error && <LoadingBlock />}
              {qr && (
                <>
                  {!qr.is_active && <Alert type="warning">This QR code is inactive, so customers who scan this QR code are rejected.</Alert>}
                  <div className="fw-semibold">{branding.name}</div>
                  <div className="text-secondary mb-3">{qr.table_number}</div>
                  <div className="qr-tile">
                    <SafeSvg svg={qr.qr_svg} alt={`QR code for ${qr.table_number}`} />
                  </div>
                  <a href={qr.menu_url} target="_blank" rel="noopener noreferrer" className="d-block small text-break mt-3">
                    {qr.menu_url}
                  </a>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="modal-backdrop show" />
    </>
  );
}
