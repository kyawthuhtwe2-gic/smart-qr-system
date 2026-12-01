import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, LoaderCircle, Printer } from 'lucide-react';
import { parseApiError } from '../../../api/client';
import { getShopSettings } from '../../../api/settings';
import { getTableQr, listTables } from '../../../api/tables';
import { useToast } from '../../../context/ToastContext';
import Alert from '../../../components/common/Alert';
import { LoadingBlock } from '../../../components/common/Spinner';
import PageHeader from '../../../components/common/PageHeader';
import BusinessCardPrintSheet from '../../../components/businessCard/BusinessCardPrintSheet';
import { CardBack, CardFront } from '../../../components/businessCard/BusinessCardFaces';
import { cardFilename, downloadBlob, imageToDataUri, svgElementToPng } from '../../../utils/businessCard';

export default function BusinessCard() {
  const toast = useToast();
  const frontRef = useRef(null);
  const backRef = useRef(null);

  const [shop, setShop] = useState(null);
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

  // Shop settings (single source of truth), logo and active tables.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [s, t] = await Promise.all([getShopSettings(), listTables({ status: 'active', per_page: 100 })]);
        if (!active) {
          return;
        }
        setShop(s);
        const list = (t.data || []).filter((x) => x.is_active);
        setTables(list);
        setTableId(list[0] ? String(list[0].id) : '');
        if (s?.logo_url) {
          imageToDataUri(s.logo_url)
            .then((d) => active && setLogo(d))
            .catch(() => active && setLogoWarning('Logo could not be embedded (the image server blocks cross-origin reads), so the card shows the shop initial instead.'));
        }
      } catch (err) {
        active && setError(parseApiError(err).message);
      } finally {
        active && setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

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
    <div style={{ maxWidth: 900 }}>
      <PageHeader title="Business card" subtitle="Built from your shop settings. Preview, then export print-ready PNGs (3.5 × 2 in, 300 DPI)." />
      {error && <Alert>{error}</Alert>}
      {logoWarning && <Alert type="warning">{logoWarning}</Alert>}
      {shop && !tables.length && <Alert type="warning">Add an active location (table) first. The QR on the card links to that location&apos;s menu.</Alert>}

      {shop && (
        <>
          <div className="card mb-4">
            <div className="card-body d-flex flex-wrap align-items-end gap-4">
              <div>
                <label htmlFor="bc-table" className="form-label">QR points to</label>
                <select id="bc-table" className="form-select" value={tableId} onChange={(e) => setTableId(e.target.value)} disabled={!tables.length}>
                  {!tables.length && <option value="">No active location</option>}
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
              <div className="d-flex gap-2 ms-auto">
                <button type="button" className="btn btn-primary btn-ic" disabled={!!busy} onClick={handleDownload} aria-label="Download front and back PNG" title="Download">
                  {busy === 'download' ? <LoaderCircle size={16} className="spin" aria-hidden="true" /> : <Download size={16} aria-hidden="true" />}
                </button>
                <button type="button" className="btn btn-outline-primary btn-ic" disabled={!!busy} onClick={() => handlePrint([frontRef, backRef], 'print')} aria-label="Print front and back" title="Print">
                  {busy === 'print' ? <LoaderCircle size={16} className="spin" aria-hidden="true" /> : <Printer size={16} aria-hidden="true" />}
                </button>
              </div>
            </div>
          </div>

          {[
            { side: 'Front', ref: frontRef, el: <CardFront ref={frontRef} shop={shop} logo={logo} qrSvg={qr?.qr_svg} guides={guides} /> },
            { side: 'Back', ref: backRef, el: <CardBack ref={backRef} shop={shop} logo={logo} guides={guides} /> },
          ].map(({ side, el }) => (
            <div key={side} className="mb-4">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h2 className="h6 text-secondary text-uppercase mb-0">{side}</h2>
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
