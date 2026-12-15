import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { parseApiError } from '../../../api/client';
import Alert from '../../../components/common/Alert';
import EmptyState from '../../../components/common/EmptyState';
import { LoadingBlock } from '../../../components/common/Spinner';
import StatusBadge from '../../../components/common/StatusBadge';

const MAX_PER_PAGE = 100; // API limit; extra pages are fetched below so the full list shows

async function fetchAll(fetch) {
  const first = await fetch({ page: 1, per_page: MAX_PER_PAGE });
  let data = first.data;
  for (let p = 2; p <= (first.meta?.last_page ?? 1); p += 1) {
    data = data.concat((await fetch({ page: p, per_page: MAX_PER_PAGE })).data);
  }
  return data;
}

/** Modal listing the records behind one dashboard stat. stat = { title, icon, fetch(params), row(item), to }. */
export default function StatDialog({ stat, onClose }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setRows(null);
    setError('');
    fetchAll(stat.fetch)
      .then((r) => active && setRows(r))
      .catch((err) => active && setError(parseApiError(err).message));
    return () => {
      active = false;
    };
  }, [stat]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.classList.add('modal-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-open');
    };
  }, [onClose]);

  const Icon = stat.icon;

  return (
    <>
      <div className="modal d-block" tabIndex="-1" role="dialog" aria-modal="true" aria-labelledby="stat-title" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title h5 card-title-ic" id="stat-title">
                <Icon size={19} className="text-primary" aria-hidden="true" />
                {stat.title}
              </h2>
              <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
            </div>
            <div className="modal-body p-0">
              {error && <Alert>{error}</Alert>}
              {!rows && !error && <LoadingBlock />}
              {rows && rows.length === 0 && (
                <EmptyState icon={Icon} title="Nothing here yet">
                  No records to show.
                </EmptyState>
              )}
              {rows && rows.length > 0 && (
                <table className="table app-table stat-table align-middle mb-0">
                  <thead>
                    <tr>
                      <th className="st-no">No</th>
                      <th style={stat.hasDetail ? { width: stat.nameWidth || '35%' } : undefined}>{stat.nameLabel || 'Name'}</th>
                      {stat.hasDetail && <th>{stat.detailLabel}</th>}
                      <th className="st-status">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((item, index) => {
                      const { name, sub, on, labels } = stat.row(item);
                      return (
                        <tr key={item.id}>
                          <td className="text-secondary">{index + 1}</td>
                          <td className="fw-semibold text-truncate" title={name}>
                            {name}
                          </td>
                          {stat.hasDetail && (
                            <td className="text-secondary small text-truncate" title={sub}>
                              {sub}
                            </td>
                          )}
                          <td>{on !== undefined && <StatusBadge on={on} labels={labels} />}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
            <div className="modal-footer justify-content-between">
              <span className="text-secondary small">{rows ? `${rows.length} total` : ''}</span>
              <Link to={stat.to} className="btn btn-primary btn-ic" onClick={onClose}>
                View all
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
      <div className="modal-backdrop show" />
    </>
  );
}
