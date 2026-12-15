import { useEffect, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, LoaderCircle } from 'lucide-react';
import { parseApiError } from '../../../../api/client';
import { getSyncSummary, syncAvailability, syncMigrate } from '../../../../api/settings';

const STEPS = [
  { id: 'migrate', label: 'Updating database tables', run: syncMigrate },
  { id: 'availability', label: 'Matching menu availability to stock', run: syncAvailability },
  { id: 'summary', label: 'Checking the result', run: getSyncSummary },
];

/** Runs the sync steps one after another and shows overall progress as a horizontal bar. */
export default function SyncDialog({ onClose, title = 'Sync database', successMessage = 'Sync complete' }) {
  const [done, setDone] = useState(0); // finished steps
  const [error, setError] = useState('');
  const [result, setResult] = useState({});
  const started = useRef(false);
  const finished = done === STEPS.length;
  const running = !finished && !error;
  const percent = Math.round((done / STEPS.length) * 100);

  useEffect(() => {
    if (started.current) {
      return;
    }
    started.current = true;
    (async () => {
      for (let i = 0; i < STEPS.length; i += 1) {
        try {
          const data = await STEPS[i].run();
          setResult((current) => ({ ...current, [STEPS[i].id]: data }));
          setDone(i + 1);
        } catch (err) {
          setError(`${STEPS[i].label} failed: ${parseApiError(err).message}`);
          return;
        }
      }
    })();
  }, []);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !running && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [running, onClose]);

  const summary = result.summary;

  return (
    <>
      <div className="modal d-block" tabIndex="-1" role="dialog" aria-modal="true" aria-labelledby="sync-title">
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title h5" id="sync-title">{title}</h2>
              <button type="button" className="btn-close" aria-label="Close" onClick={onClose} disabled={running} />
            </div>
            <div className="modal-body">
              <div className="d-flex justify-content-between small mb-1">
                <span>{finished ? successMessage : error ? 'Sync stopped' : 'Syncing…'}</span>
                <strong>{percent}%</strong>
              </div>
              <div className="progress mb-3" role="progressbar" aria-valuenow={percent} aria-valuemin="0" aria-valuemax="100" style={{ height: 12 }}>
                <div className={`progress-bar${running ? ' progress-bar-striped progress-bar-animated' : ''}${error ? ' bg-danger' : finished ? ' bg-success' : ''}`} style={{ width: `${percent}%` }} />
              </div>

              <ul className="list-unstyled mb-0">
                {STEPS.map((step, index) => (
                  <li key={step.id} className="d-flex align-items-center gap-2 py-1">
                    {index < done ? <CircleCheck size={17} className="text-success" aria-hidden="true" />
                      : index === done && running ? <LoaderCircle size={17} className="spin text-primary" aria-hidden="true" />
                        : index === done && error ? <CircleAlert size={17} className="text-danger" aria-hidden="true" />
                          : <span className="d-inline-block rounded-circle border" style={{ width: 17, height: 17 }} aria-hidden="true" />}
                    <span className={index > done ? 'text-secondary' : ''}>{step.label}</span>
                  </li>
                ))}
              </ul>

              {error && <div className="alert alert-danger py-2 mt-3 mb-0" role="alert">{error}</div>}
              {finished && summary && (
                <div className="small text-secondary mt-3">
                  {result.availability?.hidden > 0 && <div>Hid {result.availability.hidden} item(s) with no stock.</div>}
                  <div>{summary.items} items ({summary.out_of_stock} out of stock), {summary.suppliers} suppliers, {summary.purchases} purchases.</div>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-primary" onClick={onClose} disabled={running}>
                {running ? 'Working…' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="modal-backdrop show" />
    </>
  );
}
