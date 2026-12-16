import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, CalendarClock, CircleCheck, CircleX, Clock, Crown, Gem, History as HistoryIcon, KeyRound, Pencil, PackageCheck, Pause, Play, Plus, RefreshCw, Trash2, Users } from 'lucide-react';
import { deleteShopAdmin, listShopAdmins, setPackageStatus, setShopAdminActive } from '../../api/mainAdmin';
import { parseApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import useDebounce from '../../hooks/useDebounce';
import Alert from '../../components/common/Alert';
import ConfirmModal from '../../components/common/ConfirmModal';
import EmptyState from '../../components/common/EmptyState';
import FilterBar from '../../components/common/FilterBar';
import IconButton from '../../components/common/IconButton';
import PageHeader from '../../components/common/PageHeader';
import Pagination from '../../components/common/Pagination';
import ToggleSwitch from '../../components/common/ToggleSwitch';
import { LoadingBlock } from '../../components/common/Spinner';
import AccountDialog from './AccountDialog';
import RowMenu from './RowMenu';
import { LABELS, PackageDialog, PackageHistoryPage, fmt } from './ShopPackage';

const DEFAULT_SORT = 'newest';
const FILTERS = [
  { key: 'search', label: 'Search', type: 'text', pinned: true, placeholder: 'Search name or email' },
  {
    key: 'package',
    label: 'Package plan',
    icon: Gem,
    type: 'select',
    options: [
      { value: '', label: 'Any plan' },
      { value: 'gold', label: 'Gold' },
      { value: 'double_gold', label: 'Double Gold' },
    ],
  },
  {
    key: 'pstatus',
    label: 'Subscription',
    icon: PackageCheck,
    type: 'select',
    options: [
      { value: '', label: 'Any subscription' },
      { value: 'active', label: 'Active' },
      { value: 'suspended', label: 'Suspended' },
      { value: 'expired', label: 'Expired' },
    ],
  },
  {
    key: 'status',
    label: 'Account status',
    icon: CircleCheck,
    type: 'select',
    options: [
      { value: '', label: 'Any account status' },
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
      { value: 'newest', label: 'Newest first' },
      { value: 'oldest', label: 'Oldest first' },
      { value: 'name:asc', label: 'Name A–Z' },
      { value: 'name:desc', label: 'Name Z–A' },
      { value: 'expires:asc', label: 'Expiring soonest' },
      { value: 'expires:desc', label: 'Expiring latest' },
    ],
  },
];

const FAR = Number.MAX_SAFE_INTEGER;
const expiry = (r) => (r.shop?.package_expires_at ? Date.parse(r.shop.package_expires_at) : FAR);
const packageState = (shop) => (shop?.package_status === 'suspended' ? 'suspended' : shop?.is_expired ? 'expired' : 'active');
const EXPIRING_DAYS = 14;
const WARNINGS = {
  expired: { label: 'Expired', badge: 'app-badge-danger', icon: CircleX },
  suspended: { label: 'Suspended', badge: 'app-badge-danger', icon: CircleX },
  expiring: { label: 'Expiring soon', badge: 'app-badge-warning', icon: Clock },
};
/** Same priority as the dashboard: expired, then suspended, then expiring soon. */
const warningKind = (shop) => {
  if (!shop) return null;
  if (shop.is_expired) return 'expired';
  if (shop.package_status === 'suspended') return 'suspended';
  const at = shop.package_expires_at ? Date.parse(shop.package_expires_at) : null;
  return at !== null && at - Date.now() <= EXPIRING_DAYS * 86400000 ? 'expiring' : null;
};
const SORTERS = {
  newest: (a, b) => b.id - a.id,
  oldest: (a, b) => a.id - b.id,
  'name:asc': (a, b) => (a.name || '').localeCompare(b.name || ''),
  'name:desc': (b, a) => (a.name || '').localeCompare(b.name || ''),
  'expires:asc': (a, b) => expiry(a) - expiry(b),
  'expires:desc': (a, b) => expiry(b) - expiry(a),
};

const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_MAIN_ADMIN_SHOPS_PAGE_SIZE, 10) || 10;

/** Shop management: one table, one row per Shop Admin with their shop's package. */
export default function Account() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [pkg, setPkg] = useState('');
  const [pstatus, setPstatus] = useState('');
  const [sort, setSort] = useState(DEFAULT_SORT);
  const [page, setPage] = useState(1);
  const debounced = useDebounce(search);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null); // account: { kind: 'account', mode, row } | package: { kind: 'package', mode, shop } | history
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [pending, setPending] = useState(() => new Set());

  const load = useCallback(async () => {
    try {
      setRows(await listShopAdmins(debounced.trim()));
      setError('');
    } catch (err) {
      setError(parseApiError(err).message);
    }
  }, [debounced]);

  useEffect(() => {
    load();
  }, [load]);

  const closeDialog = useCallback(() => setDialog(null), []);
  const handleSaved = () => {
    setDialog(null);
    load();
  };

  const markPending = (key, on) =>
    setPending((current) => {
      const next = new Set(current);
      if (on) {
        next.add(key);
      } else {
        next.delete(key);
      }
      return next;
    });

  /** Flip the switch immediately, call the API in the background, roll back if it fails. */
  const optimistic = async (key, patchRow, request, successMessage) => {
    if (pending.has(key)) {
      return;
    }
    const snapshot = rows;
    markPending(key, true);
    setRows((current) => current && current.map(patchRow));
    try {
      await request();
      toast.success(successMessage);
      load();
    } catch (err) {
      setRows(snapshot);
      toast.error(parseApiError(err).message);
    } finally {
      markPending(key, false);
    }
  };

  const toggleActive = (row) =>
    optimistic(
      `account:${row.id}`,
      (r) => (r.id === row.id ? { ...r, is_active: !row.is_active } : r),
      () => setShopAdminActive(row.id, !row.is_active),
      `${row.email} is now ${row.is_active ? 'inactive' : 'active'}.`,
    );

  const confirmDelete = async () => {
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteShopAdmin(toDelete.id);
      toast.success(`${toDelete.email} deleted.`);
      setToDelete(null);
      await load();
    } catch (err) {
      setDeleteError(parseApiError(err).message);
    } finally {
      setDeleting(false);
    }
  };

  const togglePackage = (shop) => {
    const suspend = shop.package_status !== 'suspended';
    return optimistic(
      `package:${shop.id}`,
      (r) => (r.shop?.id === shop.id ? { ...r, shop: { ...r.shop, package_status: suspend ? 'suspended' : 'active' } } : r),
      () => setPackageStatus(shop.id, suspend ? 'suspended' : 'active'),
      `Package ${suspend ? 'suspended' : 'activated'} for ${shop.name}.`,
    );
  };

  const visible = useMemo(
    () =>
      (rows || [])
        .filter((r) => status === '' || String(Number(r.is_active)) === status)
        .filter((r) => pkg === '' || r.shop?.package_key === pkg)
        .filter((r) => pstatus === '' || packageState(r.shop) === pstatus)
        .sort(SORTERS[sort]),
    [rows, status, pkg, pstatus, sort],
  );
  const filtered = Boolean(debounced.trim() || status !== '' || pkg !== '' || pstatus !== '');
  const lastPage = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, lastPage);
  const pageRows = visible.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const pageMeta = { current_page: currentPage, last_page: lastPage, total: visible.length };

  if (dialog?.kind === 'history') {
    return <PackageHistoryPage shop={dialog.shop} onBack={closeDialog} />;
  }

  return (
    <div>
      <PageHeader
        title="Account"
        subtitle="Shop Admin accounts and their packages. Each account gets its own shop."
        actions={
          <button type="button" className="btn btn-primary btn-ic" aria-label="Add account" title="Add account" onClick={() => setDialog({ kind: 'account', mode: 'create' })}>
            <Plus size={17} aria-hidden="true" />
            <span className="d-none d-sm-inline">Add account</span>
          </button>
        }
      />

      <FilterBar
        filters={FILTERS}
        values={{ search, status, package: pkg, pstatus, sort }}
        onChange={(key, v) => {
          ({ search: setSearch, status: setStatus, package: setPkg, pstatus: setPstatus, sort: setSort })[key](v);
          setPage(1);
        }}
      />

      {error && <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={load}>Retry</button>}>{error}</Alert>}

      <div className={`sync-status${pending.size ? ' is-active' : ''}`} role="status" aria-live="polite">
        <span className="sync-status-label">{pending.size ? `Saving ${pending.size > 1 ? `${pending.size} changes` : 'change'}...` : ''}</span>
        <div className="sync-bar" role="progressbar" aria-label="Saving changes" aria-hidden={!pending.size} />
      </div>

      <div className="card">
        {!rows && !error ? (
          <LoadingBlock />
        ) : rows && visible.length === 0 ? (
          <EmptyState
            icon={Users}
            title={filtered ? 'No matching accounts' : 'No accounts yet'}
            action={
              !filtered && (
                <button type="button" className="btn btn-primary btn-ic" onClick={() => setDialog({ kind: 'account', mode: 'create' })}>
                  <Plus size={16} aria-hidden="true" />
                  Add account
                </button>
              )
            }
          >
            {filtered ? 'Try a different search or filter.' : 'Create the first Shop Admin to give a shop access.'}
          </EmptyState>
        ) : (
          rows && (
            <div className="table-responsive">
              <table className="table app-table responsive-table align-middle mb-0">
                <thead>
                  <tr>
                    <th className="col-no">No</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Expires</th>
                    <th>Warning</th>
                    <th className="col-status">Account</th>
                    <th className="col-actions text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row, index) => {
                    const shop = row.shop;
                    return (
                      <tr key={row.id}>
                        <td data-label="No">{(currentPage - 1) * PAGE_SIZE + index + 1}</td>
                        <td data-label="Name">
                          {shop ? (
                            <button
                              type="button"
                              className="btn btn-link p-0 border-0 text-start fw-semibold plain-link plain-link-underline"
                              title={`View package history for ${row.name || row.email}`}
                              onClick={() => setDialog({ kind: 'history', shop: { ...shop, admin_email: row.email } })}
                            >
                              {row.name || '-'}
                            </button>
                          ) : (
                            <span className="fw-semibold">{row.name || '-'}</span>
                          )}
                        </td>
                        <td data-label="Email">{row.email}</td>
                        <td data-label="Phone">{row.phone || '-'}</td>
                        <td data-label="Expires">{fmt(shop?.package_expires_at)}</td>
                        <td data-label="Warning">
                          {(() => {
                            const warn = WARNINGS[warningKind(shop)];
                            if (!warn) {
                              return <span className="text-secondary">-</span>;
                            }
                            const WarnIcon = warn.icon;
                            return (
                              <span className={`app-badge ${warn.badge}`}>
                                <WarnIcon size={14} aria-hidden="true" />
                                {warn.label}
                              </span>
                            );
                          })()}
                        </td>
                        <td data-label="Account">
                          <ToggleSwitch on={row.is_active} label={`Account ${row.email}`} title={row.is_active ? 'Click to deactivate account' : 'Click to activate account'} disabled={pending.has(`account:${row.id}`)} onClick={() => toggleActive(row)} />
                        </td>
                        <td data-label="" className="text-end text-nowrap cell-actions">
                          <div className="d-inline-flex gap-2">
                            {shop?.package_key && (
                              <span className={`app-badge align-self-center ${shop.package_key === 'double_gold' ? 'app-badge-primary' : 'app-badge-warning'}`} title={LABELS[shop.package_key]} aria-label={LABELS[shop.package_key]}>
                                {shop.package_key === 'double_gold' ? <Gem size={16} aria-hidden="true" /> : <Crown size={16} aria-hidden="true" />}
                              </span>
                            )}
                            {shop && <IconButton icon={HistoryIcon} label={`Package history for ${shop.name}`} variant="outline-primary" onClick={() => setDialog({ kind: 'history', shop: { ...shop, admin_email: row.email } })} />}
                            {shop && <IconButton icon={RefreshCw} label={`Renew package for ${shop.name}`} variant="outline-primary" onClick={() => setDialog({ kind: 'package', mode: 'renew', shop })} />}
                            {shop && <IconButton icon={PackageCheck} label={`Change package of ${shop.name}`} variant="outline-primary" onClick={() => setDialog({ kind: 'package', mode: 'package', shop })} />}
                            <RowMenu
                              label={`More actions for ${row.email}`}
                              items={[
                                { label: 'Reset password', icon: KeyRound, onClick: () => setDialog({ kind: 'account', mode: 'password', row }) },
                                { label: 'Update expiration date', icon: CalendarClock, hidden: !shop, onClick: () => setDialog({ kind: 'package', mode: 'expiry', shop }) },
                                {
                                  label: shop?.package_status === 'suspended' ? 'Activate package' : 'Suspend package',
                                  icon: shop?.package_status === 'suspended' ? Play : Pause,
                                  hidden: !shop,
                                  onClick: () => togglePackage(shop),
                                },
                                { label: 'Edit', icon: Pencil, onClick: () => setDialog({ kind: 'account', mode: 'edit', row }) },
                                {
                                  label: 'Delete',
                                  icon: Trash2,
                                  danger: true,
                                  onClick: () => {
                                    setDeleteError('');
                                    setToDelete(row);
                                  },
                                },
                              ]}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>
      <Pagination meta={pageMeta} onPage={setPage} />

      {dialog?.kind === 'account' && <AccountDialog mode={dialog.mode} row={dialog.row} onClose={closeDialog} onSaved={handleSaved} />}
      {dialog?.kind === 'package' && <PackageDialog mode={dialog.mode} shop={dialog.shop} onClose={closeDialog} onSaved={handleSaved} />}
      {toDelete && (
        <ConfirmModal title="Delete shop admin" confirmLabel="Delete" danger busy={deleting} error={deleteError} onConfirm={confirmDelete} onCancel={() => setToDelete(null)}>
          Delete <strong>{toDelete.email}</strong> and their shop?
          <div className="text-secondary small mt-2">This cannot be undone. A shop with sales records cannot be deleted; deactivate the account instead.</div>
        </ConfirmModal>
      )}

    </div>
  );
}
