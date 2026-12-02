import { memo, useCallback, useDeferredValue, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Eye, IdCard, LoaderCircle, Palette, Printer, RotateCcw, Save } from 'lucide-react';
import { parseApiError } from '../../../api/client';
import { getShopLogoBlob } from '../../../api/settings';
import { getTableQr, listTables } from '../../../api/tables';
import { useToast } from '../../../context/ToastContext';
import Alert from '../../../components/common/Alert';
import { LoadingBlock } from '../../../components/common/Spinner';
import './businessCard.css';
import BusinessCardPrintSheet from '../../../components/businessCard/BusinessCardPrintSheet';
import { CardBack, CardFront } from '../../../components/businessCard/BusinessCardFaces';
import { DEFAULT_THEME, blobToDataUri, cardFilename, downloadBlob, imageToDataUri, svgElementToPng } from '../../../utils/businessCard';

/** Business card preview/print panel. `shop` is the saved Settings (single source of truth). */
const THEME_KEY = 'businessCard:theme';
const QR_TABLE_KEY = 'businessCard:qrTable';
const HEX = /^#[0-9a-f]{6}$/i;

function loadSavedTableId() {
  try {
    return localStorage.getItem(QR_TABLE_KEY) || '';
  } catch {
    return '';
  }
}

/** Saved colors from this browser, validated; falls back to defaults. */
function loadTheme() {
  try {
    const saved = JSON.parse(localStorage.getItem(THEME_KEY));
    const ok = ['front', 'back'].every((k) => HEX.test(saved?.[k]?.bg) && HEX.test(saved?.[k]?.text));
    return ok ? saved : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

const sameTheme = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Label + color picker + editable hex input. Hex commits only when valid (#rrggbb). */
function ColorField({ id, label, ariaLabel, value, onChange }) {
  const [draft, setDraft] = useState(value);

  // Keep the text in sync when the value changes elsewhere (picker, reset).
  useEffect(() => setDraft(value), [value]);

  const handleText = (e) => {
    let v = e.target.value.trim();
    if (v && !v.startsWith('#')) {
      v = `#${v}`;
    }
    setDraft(v);
    if (HEX.test(v)) {
      onChange({ target: { value: v.toLowerCase() } });
    }
  };

  const invalid = !HEX.test(draft);

  return (
    <div className="bc-color-field">
      <label htmlFor={id} className="form-label">{label}</label>
      <div className="bc-color">
        <input type="color" className="form-control form-control-color" value={value} onChange={onChange} aria-label={`${ariaLabel} picker`} />
        <input
          type="text"
          id={id}
          className={`form-control${invalid ? ' is-invalid' : ''}`}
          value={draft}
          maxLength={7}
          spellCheck={false}
          onChange={handleText}
          onBlur={() => setDraft(value)}
        />
      </div>
    </div>
  );
}

function BusinessCard({ shop }) {
  const toast = useToast();
  const frontRef = useRef(null);
  const backRef = useRef(null);

  const [activeSide, setActiveSide] = useState('Front');
  const [logo, setLogo] = useState('');
  const [logoWarning, setLogoWarning] = useState('');
  const [tables, setTables] = useState([]);
  const [tableId, setTableId] = useState('');
  const [savedTableId, setSavedTableId] = useState(loadSavedTableId);
  const initialSavedTableId = useRef(savedTableId);
  const [qr, setQr] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const guides = false; // trim/safe guides are no longer shown
  const withBleed = true; // PNG download keeps the 0.125 in bleed
  const [savedTheme, setSavedTheme] = useState(loadTheme); // last saved colors
  const [theme, setTheme] = useState(savedTheme); // colors being edited
  const [busy, setBusy] = useState('');
  const [printImages, setPrintImages] = useState(null);

  const clearPrint = useCallback(() => {
    setPrintImages((imgs) => {
      imgs?.forEach((u) => URL.revokeObjectURL(u));
      return null;
    });
  }, []);

  // Save the edited colors (this browser only).
  const handleSaveColors = () => {
    try {
      localStorage.setItem(THEME_KEY, JSON.stringify(theme));
      setSavedTheme(theme);
      toast.success('Card colors saved.');
    } catch {
      toast.error('Could not save: browser storage is blocked.');
    }
  };

  const handleSaveTable = () => {
    try {
      localStorage.setItem(QR_TABLE_KEY, tableId);
      setSavedTableId(tableId);
      toast.success('QR target saved.');
    } catch {
      toast.error('Could not save: browser storage is blocked.');
    }
  };

  // Reset: back to the default colors. Save afterwards to keep them.
  const handleResetColors = () => setTheme(DEFAULT_THEME);

  // Dragging a color picker fires many changes; render the cards at lower priority.
  const cardTheme = useDeferredValue(theme);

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
        setTableId((current) => (
          list.some((x) => String(x.id) === current)
            ? current
            : list.some((x) => String(x.id) === initialSavedTableId.current)
              ? initialSavedTableId.current
              : list[0] ? String(list[0].id) : ''
        ));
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
      getShopLogoBlob()
        .then(blobToDataUri)
        .catch(() => imageToDataUri(logoUrl)) // fall back to a direct fetch
        .then((d) => active && setLogo(d))
        .catch(() => active && setLogoWarning('Logo could not be embedded (it could not be read from the server), so the card shows the shop initial instead.'));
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

  const setColor = (side, key) => (e) => setTheme((t) => ({ ...t, [side]: { ...t[side], [key]: e.target.value } }));
  const dirty = !sameTheme(theme, savedTheme);
  const isDefault = sameTheme(theme, DEFAULT_THEME);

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
    return <LoadingBlock page />;
  }

  return (
    <div className="bc-page">
      {error && <Alert>{error}</Alert>}
      {logoWarning && <Alert type="warning">{logoWarning}</Alert>}
      {shop && !tables.length && <Alert type="warning">Add an active QR code (table) first. The QR on the card links to that table&apos;s menu.</Alert>}

      {shop && (
        <div className="bc-layout">
          <div className="card bc-controls">
            <div className="card-body settings-form">
              <div className="bc-head">
                <h2 className="h6 card-title-ic text-secondary text-uppercase mb-0">
                  <IdCard size={17} className="text-primary" aria-hidden="true" />
                  Business card
                </h2>
              </div>

              <div className="bc-section">
                <label htmlFor="bc-table" className="form-label">QR points to</label>
                <select id="bc-table" className="form-select" value={tableId} onChange={(e) => setTableId(e.target.value)} disabled={!tables.length}>
                  {!tables.length && <option value="">No active QR code</option>}
                  {tables.map((t) => (
                    <option key={t.id} value={t.id}>{t.table_number}</option>
                  ))}
                </select>
                <button type="button" className="btn btn-primary btn-ic mt-2" onClick={handleSaveTable} disabled={!tableId || tableId === savedTableId}>
                  <Save size={16} aria-hidden="true" />
                  Save
                </button>
              </div>

              <div className="bc-section">
                <div className="bc-divider" />
                <div className="bc-appearance-head">
                  <span className="bc-appearance-icon" aria-hidden="true">
                    <Palette size={18} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="bc-appearance-title">Appearance</h2>
                    <p className="bc-appearance-hint">Colors for the front and back of the card.</p>
                  </div>
                </div>
                {[['front', 'Front'], ['back', 'Back']].map(([side, label]) => (
                  <div key={side} className="bc-color-group">
                    <h3 className="bc-side">{label}</h3>
                    <div className="bc-color-fields">
                      {[['text', 'Primary color'], ['bg', 'Background color']].map(([key, name]) => (
                      <ColorField key={key} id={`bc-${side}-${key}`} label={name} ariaLabel={`${label} ${name.toLowerCase()}`} value={theme[side][key]} onChange={setColor(side, key)} />
                      ))}
                    </div>
                  </div>
                ))}
                <div className="bc-color-actions">
                  <button type="button" className="btn btn-primary btn-ic" onClick={handleSaveColors} disabled={!dirty}>
                    <Save size={16} aria-hidden="true" />
                    Save
                  </button>
                  <button type="button" className="btn btn-outline-secondary btn-ic" onClick={handleResetColors} disabled={isDefault}>
                    <RotateCcw size={16} aria-hidden="true" />
                    Reset
                  </button>
                </div>
                {dirty && <p className="bc-unsaved" role="status">Unsaved changes</p>}
              </div>
            </div>
          </div>

          <div className="bc-cards card">
            <div className="card-body bc-preview-body">
              <div className="bc-preview-header">
                <h2 className="h6 card-title-ic bc-preview-title mb-0">
                  <Eye size={17} className="text-primary" aria-hidden="true" />
                  Preview
                </h2>
                <div className="bc-actions">
                  <button type="button" className="btn btn-outline-secondary btn-icon bc-square" disabled={!!busy} onClick={handleDownload} aria-label="Download front and back PNG" title="Download">
                    {busy === 'download' ? <LoaderCircle size={18} className="spin" aria-hidden="true" /> : <Download size={18} aria-hidden="true" />}
                  </button>
                  <button type="button" className="btn btn-outline-secondary btn-icon bc-square" disabled={!!busy} onClick={() => handlePrint([frontRef, backRef], 'print')} aria-label="Print front and back" title="Print">
                    {busy === 'print' ? <LoaderCircle size={18} className="spin" aria-hidden="true" /> : <Printer size={18} aria-hidden="true" />}
                  </button>
                </div>
              </div>
              {[
                { side: 'Front', el: <CardBack ref={frontRef} shop={shop} logo={logo} guides={guides} colors={cardTheme.front} /> },
                { side: 'Back', el: <CardFront ref={backRef} shop={shop} qrSvg={qr?.qr_svg} guides={guides} colors={cardTheme.back} /> },
              ].map(({ side, el }) => (
                <div key={side} className="mb-3 bc-card-item" hidden={activeSide !== side}>
                  <div className="d-flex justify-content-center align-items-center mb-2">
                    <h3 className="small text-secondary text-uppercase mb-0" aria-live="polite">{side}</h3>
                  </div>
                  <div className="bc-slide">
                    <button type="button" className="btn btn-outline-secondary btn-icon bc-arrow" onClick={() => setActiveSide(side === 'Front' ? 'Back' : 'Front')} aria-label={`Show ${side === 'Front' ? 'back' : 'front'} card`} title={side === 'Front' ? 'Show back' : 'Show front'}>
                      <ChevronLeft size={22} aria-hidden="true" />
                    </button>
                    <div className="bc-face">{el}</div>
                    <button type="button" className="btn btn-outline-secondary btn-icon bc-arrow" onClick={() => setActiveSide(side === 'Front' ? 'Back' : 'Front')} aria-label={`Show ${side === 'Front' ? 'back' : 'front'} card`} title={side === 'Front' ? 'Show back' : 'Show front'}>
                      <ChevronRight size={22} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
              {qr && (
                <p className="small text-secondary text-break bc-target">
                  QR target: <a href={qr.menu_url} target="_blank" rel="noopener noreferrer">{qr.menu_url}</a>
                </p>
              )}
            </div>
          </div>
        </div>
      )}
      {printImages && <BusinessCardPrintSheet images={printImages} onDone={clearPrint} />}
    </div>
  );
}

// Memoized: typing in the shop form must not re-render the card.
export default memo(BusinessCard);
