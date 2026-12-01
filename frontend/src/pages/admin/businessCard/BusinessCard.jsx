import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, LoaderCircle, Printer } from 'lucide-react';
import { parseApiError } from '../../../api/client';
import { getTableQr, listTables } from '../../../api/tables';
import { useToast } from '../../../context/ToastContext';
import Alert from '../../../components/common/Alert';
import { LoadingBlock } from '../../../components/common/Spinner';
import './businessCard.css';
import BusinessCardPrintSheet from '../../../components/businessCard/BusinessCardPrintSheet';
import { CardBack, CardFront } from '../../../components/businessCard/BusinessCardFaces';
import { cardFilename, downloadBlob, imageToDataUri, svgElementToPng } from '../../../utils/businessCard';

/** Business card preview/print panel. `shop` is the saved shop settings (single source of truth). */
export default function BusinessCard({ shop }) {
  const toast = useToast();
  const frontRef = useRef(null);
  const backRef = useRef(null);

  const [logo, setLogo] = useState('');
  const [logoWarning, setLogoWarning] = useState('');
  const [tables, setTables] = useState([]);
  const [tableId, setTableId] = useState('');
  const [qr, setQr] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [guides, setGuides] = useState(true);
  const [withBleed, setWithBleed] = useState(true);
  const [busy, setBusy] = useState('');
  const [printImages, setPrintImages] = useState(null);

  const clearPrint = useCallback(() => {
    setPrintImages((imgs) => {
      imgs?.forEach((u) => URL.revokeObjectURL(u));
      return null;
    });
  }, []);

  // Active tables for the QR picker.
  useEffect(() => {
    let active = true;
    listTables({ status: 'active', per_page: 100 })
      .then((t) => {
        if (!active) {
          return;
        }
        const list = (t.data || []).filter((x) => x.is_active);
        setTables(list);
        setTableId(list[0] ? String(list[0].id) : '');
      })
      .catch((err) => active && setError(parseApiError(err).message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  // Embed the logo so PNG export is not blocked by a tainted canvas.
  const logoUrl = shop?.logo_url || '';
  useEffect(() => {
    let active = true;
    setLogo('');
    setLogoWarning('');
    if (logoUrl) {
      imageToDataUri(logoUrl)
        .then((d) => active && setLogo(d))
        .catch(() => active && setLogoWarning('Logo could not be embedded (the image server blocks cross-origin reads), so the card shows the shop initial instead.'));
    }
    return () => {
      active = false;
    };
  }, [logoUrl]);

  // Real QR for the chosen table.
  useEffect(() => {
    if (!tableId) {
      setQr(null);
      return undefined;
    }
    let active = true;
    getTableQr(tableId)
      .then((d) => active && setQr(d))
      .catch((err) => active && setError(parseApiError(err).message));
    return () => {
      active = false;
    };
  }, [tableId]);

  const handleDownload = async () => {
    setBusy('download');
    try {
      for (const [side, ref] of [['Front', frontRef], ['Back', backRef]]) {
        downloadBlob(await svgElementToPng(ref.current, { withBleed }), cardFilename(shop.name, side));
      }
      toast.success('Front and back PNGs downloaded.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy('');
    }
  };

  // Print uses the trim-size render (no bleed) so the page is exactly 3.5 x 2 in.
  const handlePrint = async (refs, key) => {
    setBusy(key);
    try {
      const blobs = await Promise.all(refs.map((r) => svgElementToPng(r.current, { withBleed: false })));
      setPrintImages(blobs.map((b) => URL.createObjectURL(b)));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy('');
    }
  };

  if (loading) {
    return <LoadingBlock />;
  }

  return (
    <div className="bc-page">
      <h2 className="h6 text-secondary text-uppercase mb-1">Business card</h2>
      <p className="page-subtitle mb-3">Built from your saved shop settings. Export print-ready PNGs (3.5 × 2 in, 300 DPI).</p>
      {error && <Alert>{error}</Alert>}
      {logoWarning && <Alert type="warning">{logoWarning}</Alert>}
      {shop && !tables.length && <Alert type="warning">Add an active QR code (table) first. The QR on the card links to that table&apos;s menu.</Alert>}

      {shop && (
        <>
          <div className="card mb-3">
            <div className="card-body d-flex flex-wrap align-items-end gap-3 gap-md-4">
              <div className="bc-field">
                <label htmlFor="bc-table" className="form-label">QR points to</label>
                <select id="bc-table" className="form-select" value={tableId} onChange={(e) => setTableId(e.target.value)} disabled={!tables.length}>
                  {!tables.length && <option value="">No active QR code</option>}
                  {tables.map((t) => (
                    <option key={t.id} value={t.id}>{t.table_number}</option>
                  ))}
                </select>
              </div>
              <div className="form-check">
                <input id="bc-guides" type="checkbox" className="form-check-input" checked={guides} onChange={(e) => setGuides(e.target.checked)} />
                <label htmlFor="bc-guides" className="form-check-label">Show trim / safe guides</label>
              </div>
              <div className="form-check">
                <input id="bc-bleed" type="checkbox" className="form-check-input" checked={withBleed} onChange={(e) => setWithBleed(e.target.checked)} />
                <label htmlFor="bc-bleed" className="form-check-label">Export with 0.125 in bleed</label>
              </div>
              <div className="d-flex gap-2 ms-md-auto">
                <button type="button" className="btn btn-outline-secondary btn-icon bc-square" disabled={!!busy} onClick={handleDownload} aria-label="Download front and back PNG" title="Download">
                  {busy === 'download' ? <LoaderCircle size={20} className="spin" aria-hidden="true" /> : <Download size={20} aria-hidden="true" />}
                </button>
                <button type="button" className="btn btn-outline-secondary btn-icon bc-square" disabled={!!busy} onClick={() => handlePrint([frontRef, backRef], 'print')} aria-label="Print front and back" title="Print">
                  {busy === 'print' ? <LoaderCircle size={20} className="spin" aria-hidden="true" /> : <Printer size={20} aria-hidden="true" />}
                </button>
              </div>
            </div>
          </div>

          {[
            { side: 'Front', ref: frontRef, el: <CardFront ref={frontRef} shop={shop} logo={logo} qrSvg={qr?.qr_svg} guides={guides} /> },
            { side: 'Back', ref: backRef, el: <CardBack ref={backRef} shop={shop} logo={logo} guides={guides} /> },
          ].map(({ side, el }) => (
            <div key={side} className="mb-3">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h3 className="small text-secondary text-uppercase mb-0">{side}</h3>
              </div>
              <div style={{ borderRadius: 8, overflow: 'hidden', boxShadow: '0 6px 24px rgba(15,23,42,.18)' }}>{el}</div>
            </div>
          ))}
          {qr && (
            <p className="small text-secondary text-break">
              QR target: <a href={qr.menu_url} target="_blank" rel="noopener noreferrer">{qr.menu_url}</a>
            </p>
          )}
        </>
      )}
      {printImages && <BusinessCardPrintSheet images={printImages} onDone={clearPrint} />}
    </div>
  );
}
