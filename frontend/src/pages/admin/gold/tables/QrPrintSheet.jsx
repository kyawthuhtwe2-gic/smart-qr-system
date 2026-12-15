import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import SafeSvg from '../../../../components/common/SafeSvg';
import '../../../../styles/qrPrint.css';

/** Off-screen print layout. Shown only by @media print; prints immediately on mount. */
export default function QrPrintSheet({ data, onDone }) {
  useEffect(() => {
    const t = setTimeout(() => window.print(), 300); // let the SVG paint first
    window.addEventListener('afterprint', onDone);
    return () => {
      clearTimeout(t);
      window.removeEventListener('afterprint', onDone);
    };
  }, [onDone]);

  return createPortal(
    <div className="qp-print-root" aria-hidden="true">
      <div className="qp-card">
        <div className="fw-semibold qp-shop">{data.shop_name}</div>
        <div className="text-secondary mb-3">{data.table_number}</div>
        <div className="qr-tile">
          <SafeSvg svg={data.qr_svg} alt={`QR code for ${data.table_number}`} size={360} />
        </div>
        <div className="small text-break mt-3 qp-url">{data.menu_url}</div>
      </div>
    </div>,
    document.body,
  );
}
