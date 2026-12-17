import { useCallback, useEffect, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { ArrowUpDown, Check, CircleCheck, Copy, Download, ExternalLink, LoaderCircle, Pencil, Plus, Printer, QrCode, Trash2 } from 'lucide-react';
import { parseApiError } from '../../../../api/client';
import { deleteTable, downloadTableQr, getTablePrintData, listTables, setTableActive } from '../../../../api/tables';
import { qrFilename } from '../../../../utils/qr';
import QrPreviewModal from './QrPreviewModal';
import QrPrintSheet from './QrPrintSheet';
import TableForm from './TableForm';
import { useToast } from '../../../../context/ToastContext';
import useDebounce from '../../../../hooks/useDebounce';
import Alert from '../../../../components/common/Alert';
import ConfirmModal from '../../../../components/common/ConfirmModal';
import EmptyState from '../../../../components/common/EmptyState';
import IconButton from '../../../../components/common/IconButton';
import { LoadingBlock } from '../../../../components/common/Spinner';
import PageHeader from '../../../../components/common/PageHeader';
import Pagination from '../../../../components/common/Pagination';
import FilterBar from '../../../../components/common/FilterBar';
import ToggleSwitch from '../../../../components/common/ToggleSwitch';
import RowMenu from '../../../mainAdmin/RowMenu';

const DEFAULT_SORT = 'table_number:asc';

const FILTERS = [
  { key: 'search', label: 'QR code name', type: 'text', pinned: true, placeholder: 'Search QR code name' },
  {
    key: 'status',
    label: 'Status',
    icon: CircleCheck,
    type: 'select',
    options: [
      { value: '', label: 'All statuses' },
      { value: '1', label: 'Active' },
      { value: '0', label: 'Inactive' },
    ],
  },
  {
    key: 'sort',
    label: 'Sort by',
    icon: ArrowUpDown,
    type: 'select',
    empty: DEFAULT_SORT,
    options: [
      { value: 'table_number:asc', label: 'Name A–Z' },
      { value: 'table_number:desc', label: 'Name Z–A' },
      { value: 'created_at:desc', label: 'Newest first' },
      { value: 'created_at:asc', label: 'Oldest first' },
    ],
  },
];

const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_TABLES_PAGE_SIZE, 10) || 6;

export default function TableList({ embedded = false }) {
  const toast = useToast();
  const permissions = useOutletContext();
  const canInsert = permissions?.can(['qr_codes_insert']);
  const canUpdate = permissions?.can(['qr_codes_update']);
  const canDelete = permissions?.can(['qr_codes_delete']);
  const [searchParams, setSearchParams] = useSearchParams();
  // null = closed, 'new' = add dialog, otherwise the id being edited. `?new=1` (dashboard shortcut) opens add.
  const [dialog, setDialog] = useState(searchParams.get('new') && canInsert ? 'new' : null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState(DEFAULT_SORT);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ data: [], meta: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pendingIds, setPendingIds] = useState(() => new Set());
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [preview, setPreview] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);
  const [printData, setPrintData] = useState(null);
  const [printingId, setPrintingId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const debouncedSearch = useDebounce(search);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sort_by, sort_dir] = sort.split(':');
      const params = { page, per_page: PAGE_SIZE, sort_by, sort_dir };
      if (debouncedSearch.trim()) {
        params.search = debouncedSearch.trim();
      }
      if (status !== '') {
        params.is_active = status;
      }
      setResult(await listTables(params));
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, status, sort]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (searchParams.get('new')) {
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const closeDialog = useCallback(() => setDialog(null), []);
  const handleSaved = () => {
    setDialog(null);
    load();
  };

  /** Flip the switch immediately, call the API in the background, roll back if it fails. */
  const toggleActive = async (table) => {
    if (pendingIds.has(table.id)) {
      return;
    }
    const snapshot = result;
    const nextActive = !table.is_active;
    setPendingIds((current) => new Set(current).add(table.id));
    setResult((current) => ({ ...current, data: current.data.map((t) => (t.id === table.id ? { ...t, is_active: nextActive } : t)) }));
    try {
      await setTableActive(table.id, nextActive);
      toast.success(`${table.table_number} ${nextActive ? 'activated' : 'deactivated'}.`);
      load();
    } catch (err) {
      setResult(snapshot);
      toast.error(parseApiError(err).message);
    } finally {
      setPendingIds((current) => {
        const next = new Set(current);
        next.delete(table.id);
        return next;
      });
    }
  };

  const copyLink = async (table) => {
    try {
      await navigator.clipboard.writeText(table.menu_url);
      setCopiedId(table.id);
      toast.success('Link copied.');
      setTimeout(() => setCopiedId((cur) => (cur === table.id ? null : cur)), 1500);
    } catch {
      toast.error('Could not copy the link.');
    }
  };

  const print = async (table) => {
    setPrintingId(table.id);
    try {
      setPrintData(await getTablePrintData(table.id));
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setPrintingId(null);
    }
  };

  const clearPrint = useCallback(() => setPrintData(null), []);

  const download = async (table) => {
    setDownloadingId(table.id);
    try {
      await downloadTableQr(table.id, qrFilename(table.table_number, table.id));
      toast.success(`QR code for ${table.table_number} downloaded.`);
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setDownloadingId(null);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteTable(toDelete.id);
      toast.success(`${toDelete.table_number} deleted.`);
      setToDelete(null);
      if (result.data.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await load();
      }
    } catch (err) {
      setDeleteError(parseApiError(err).message);
    } finally {
      setDeleting(false);
    }
  };

  const filtered = Boolean(debouncedSearch.trim() || status !== '');

  return (
    <div>
      <PageHeader
        embedded={embedded}
        title="QR Codes"
        subtitle="Each table, counter or shelf has its own QR code. Inactive QR codes reject scans."
        actions={
          canInsert && (
            <button type="button" className="btn btn-primary btn-ic" aria-label="Add QR code" title="Add QR code" onClick={() => setDialog('new')}>
              <Plus size={17} aria-hidden="true" />
              <span className="d-none d-sm-inline">Add QR code</span>
            </button>
          )
        }
      />

      <FilterBar
        filters={FILTERS}
        values={{ search, status, sort }}
        onChange={(key, v) => {
          ({ search: setSearch, status: setStatus, sort: setSort })[key](v);
          setPage(1);
        }}
      />

      {error && <Alert>{error}</Alert>}

      <div className={`sync-status${pendingIds.size ? ' is-active' : ''}`} role="status" aria-live="polite">
        <span className="sync-status-label">{pendingIds.size ? `Saving ${pendingIds.size > 1 ? `${pendingIds.size} changes` : 'change'}...` : ''}</span>
        <div className="sync-bar" role="progressbar" aria-label="Saving changes" aria-hidden={!pendingIds.size} />
      </div>

      <div className="card">
        {loading ? (
          <LoadingBlock />
        ) : result.data.length === 0 ? (
          <EmptyState
            icon={QrCode}
            title={filtered ? 'No matching tables' : 'No tables yet'}
            action={
              !filtered && canInsert && (
                <button type="button" className="btn btn-primary btn-ic" onClick={() => setDialog('new')}>
                  <Plus size={16} aria-hidden="true" />
                  Add QR code
                </button>
              )
            }
          >
            {filtered ? 'Try a different search or status filter.' : 'Add a QR code for a table, counter or shelf.'}
          </EmptyState>
        ) : (
          <div className="table-responsive">
            <table className="table app-table responsive-table align-middle mb-0">
              <thead>
                <tr>
                  <th className="col-no">No</th>
                  <th>QR Code</th>
                  <th className="col-status">Status</th>
                  <th className="col-actions text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((table, index) => (
                  <tr key={table.id}>
                    <td data-label="No">{(page - 1) * PAGE_SIZE + index + 1}</td>
                    <td data-label="Table">
                      <button
                        type="button"
                        className="btn btn-link p-0 border-0 text-start fw-semibold plain-link plain-link-underline"
                        title={`View QR for ${table.table_number}`}
                        onClick={() => setPreview(table)}
                      >
                        {table.table_number}
                      </button>
                    </td>
                    <td data-label="Status">
                      <ToggleSwitch
                        on={table.is_active}
                        label={`QR code ${table.table_number}`}
                        title={table.is_active ? 'Click to deactivate. Inactive QR codes reject scans.' : 'Click to activate'}
                        disabled={!canUpdate || pendingIds.has(table.id)}
                        onClick={() => toggleActive(table)}
                      />
                    </td>
                    <td data-label="" className="text-end text-nowrap cell-actions">
                      <div className="d-inline-flex gap-2">
                        <a
                          href={table.menu_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-outline-primary btn-sm btn-icon"
                          aria-label={`Open menu link for ${table.table_number}`}
                          title={`Open menu link for ${table.table_number}`}
                        >
                          <ExternalLink size={17} aria-hidden="true" />
                        </a>
                        <IconButton
                          icon={copiedId === table.id ? Check : Copy}
                          label={`Copy menu link for ${table.table_number}`}
                          variant="outline-primary"
                          onClick={() => copyLink(table)}
                        />
                        <IconButton
                          icon={printingId === table.id ? LoaderCircle : Printer}
                          label={`Print QR for ${table.table_number}`}
                          variant="outline-primary"
                          disabled={printingId === table.id}
                          onClick={() => print(table)}
                        />
                        <RowMenu
                          label={`More details for ${table.table_number}`}
                          items={[
                            { label: 'Download PNG', icon: Download, onClick: () => download(table) },
                            { label: 'Edit', icon: Pencil, hidden: !canUpdate, onClick: () => setDialog(table.id) },
                            {
                              label: 'Delete',
                              icon: Trash2,
                              danger: true,
                              hidden: !canDelete,
                              onClick: () => {
                                setDeleteError('');
                                setToDelete(table);
                              },
                            },
                          ]}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pagination meta={result.meta} onPage={setPage} />

      {dialog && <TableForm id={dialog === 'new' ? null : dialog} onClose={closeDialog} onSaved={handleSaved} />}
      {preview && <QrPreviewModal table={preview} onClose={() => setPreview(null)} />}
      {printData && <QrPrintSheet data={printData} onDone={clearPrint} />}

      {toDelete && (
        <ConfirmModal title="Delete table" confirmLabel="Delete" danger busy={deleting} error={deleteError} onConfirm={confirmDelete} onCancel={() => setToDelete(null)}>
          Delete <strong>{toDelete.table_number}</strong>? Its printed QR code will stop working.
        </ConfirmModal>
      )}
    </div>
  );
}
