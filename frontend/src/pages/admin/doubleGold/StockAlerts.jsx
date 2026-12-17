import { useCallback, useEffect, useState } from 'react';
import { Boxes, ChevronRight, Image as ImageIcon } from 'lucide-react';
import LogoImage from '../../../components/common/LogoImage';
import { Link } from 'react-router-dom';
import { getReport } from '../../../api/reports';
import { parseApiError } from '../../../api/client';
import Alert from '../../../components/common/Alert';
import Pagination from '../../../components/common/Pagination';
import useRolePath from '../../../hooks/useRolePath';
import '../../../styles/reports.css';

const PAGE_SIZE = 10;

const VARIANTS = {
  out_of_stock: { title: 'Out of stock', empty: 'No items are out of stock.', badge: 'app-badge-danger' },
  low_stock: { title: 'Low stock (5 or fewer)', empty: 'No items are low on stock.', badge: 'app-badge-warning' },
};

/** Dashboard tab listing items that are out of stock or running low. */
export default function StockAlerts({ status, onTotal }) {
  const rolePath = useRolePath();
  const variant = VARIANTS[status];
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ loading: true, error: '', rows: [], meta: null });

  const load = useCallback(async (signal) => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const response = await getReport('stock', { stock_status: status, page, per_page: PAGE_SIZE }, signal);
      if (!signal.aborted) {
        setState({ loading: false, error: '', rows: Array.isArray(response.data) ? response.data : [], meta: response.meta || null });
        if (response.meta?.total !== undefined) onTotal?.(status, Number(response.meta.total));
      }
    } catch (err) {
      if (!signal.aborted) setState((s) => ({ ...s, loading: false, error: parseApiError(err).message }));
    }
  }, [status, page, onTotal]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const { loading, error, rows, meta } = state;

  return (
    <div className="dg-page reports-page">
      {error && <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={() => load(new AbortController().signal)}>Retry</button>}>{error}</Alert>}
      {!error && (
        <>
          <section className="card dash-card mb-3" aria-label={variant.title} aria-busy={loading}>
            <div className="card-header dash-card-head">
              <span className="dash-card-icon"><Boxes size={18} aria-hidden="true" /></span>
              <h2 className="dash-card-title">{variant.title}</h2>
              <Link to={rolePath('/warehouse')} className="dash-view-all">
                View all
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            </div>
            {loading && rows.length === 0 ? (
              <div className="p-3 d-flex flex-column gap-2" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => <span key={i} className="sidebar-skel sidebar-skel-link" />)}
              </div>
            ) : rows.length > 0 ? (
              <div className="table-responsive">
                <table className="table app-table item-table align-middle mb-0">
                  <thead>
                    <tr>
                      <th className="col-thumb"><span className="visually-hidden">Image</span></th>
                      <th>Name</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((item) => (
                      <tr key={item.id}>
                        <td data-label="">
                          <LogoImage
                            src={item.image_url}
                            className="thumb"
                            fallback={<span className="thumb" aria-hidden="true"><ImageIcon size={20} /></span>}
                          />
                        </td>
                        <td data-label="Name"><span className="item-name" title={item.item_name}>{item.item_name}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-secondary small p-3 mb-0">{variant.empty}</p>
            )}
          </section>
          {meta?.last_page > 1 && (
            <div className="mb-4">
              <Pagination meta={meta} onPage={setPage} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
