import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, CalendarClock, CircleCheck, Gem, History as HistoryIcon, KeyRound, Pause, PackageCheck, Play, Plus, RefreshCw, Store, Trash2 } from 'lucide-react';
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
import StatusBadge from '../../components/common/StatusBadge';
import Spinner, { LoadingBlock } from '../../components/common/Spinner';
import AccountDialog from './AccountDialog';
import RowMenu from './RowMenu';
import { LABELS, PackageDialog, PackageHistoryPage, StatusPill, fmt } from './ShopPackage';

const DEFAULT_SORT = 'newest';
const FILTERS = [
  { key: 'search', label: 'Search', type: 'text', pinned: true, placeholder: 'Search email or shop' },
  {
    key: 'status',
    label: 'Account',
    icon: CircleCheck,
    type: 'select',
    options: [
      { value: '', label: 'All accounts' },
      { value: '1', label: 'Active' },
      { value: '0', label: 'Inactive' },
    ],
  },
  {
    key: 'package',
    label: 'Package',
    icon: Gem,
    type: 'select',
    options: [
      { value: '', label: 'All packages' },
      { value: 'gold', label: 'Gold' },
      { value: 'double_gold', label: 'Double Gold' },
    ],
  },
  {
    key: 'pstatus',
    label: 'Package status',
    icon: PackageCheck,
    type: 'select',
    options: [
      { value: '', label: 'Any package status' },
      { value: 'active', label: 'Active' },
      { value: 'suspended', label: 'Suspended' },
      { value: 'expired', label: 'Expired' },
    ],
  },
  {
    key: 'sort',
    label: 'Sort',
    icon: ArrowUpDown,
    type: 'select',
    empty: DEFAULT_SORT,
    options: [
      { value: 'newest', label: 'Newest first' },
      { value: 'oldest', label: 'Oldest first' },
      { value: 'email:asc', label: 'Email A–Z' },
      { value: 'email:desc', label: 'Email Z–A' },
      { value: 'expires:asc', label: 'Expiring soonest' },
    ],
  },
];

const FAR = Number.MAX_SAFE_INTEGER;
const expiry = (r) => (r.shop?.package_expires_at ? Date.parse(r.shop.package_expires_at) : FAR);
const packageState = (shop) => (shop?.package_status === 'suspended' ? 'suspended' : shop?.is_expired ? 'expired' : 'active');
const SORTERS = {
  newest: (a, b) => b.id - a.id,
  oldest: (a, b) => a.id - b.id,
  'email:asc': (a, b) => a.email.localeCompare(b.email),
  'email:desc': (b, a) => a.email.localeCompare(b.email),
  'expires:asc': (a, b) => expiry(a) - expiry(b),
};

const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_MAIN_ADMIN_SHOPS_PAGE_SIZE, 10) || 10;

/** Shop management: one table, one row per Shop Admin with their shop's package. */
export default function Shop() {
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
  const [toToggle, setToToggle] = useState(null);
  const [toggling, setToggling] = useState(false);
  const [toggleError, setToggleError] = useState('');
  const [accountBusy, setAccountBusy] = useState(false);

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

  const toggleActive = async (row) => {
    if (accountBusy) {
      return;
    }
    setAccountBusy(true);
    try {
      await setShopAdminActive(row.id, !row.is_active);
      toast.success(`${row.email} is now ${row.is_active ? 'inactive' : 'active'}.`);
      await load();
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setAccountBusy(false);
    }
  };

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

  const confirmToggle = async () => {
    const { shop } = toToggle;
    const suspend = shop.package_status !== 'suspended';
    setToggling(true);
    setToggleError('');
    try {
      await setPackageStatus(shop.id, suspend ? 'suspended' : 'active');
      toast.success(`Package ${suspend ? 'suspended' : 'activated'} for ${shop.name}.`);
      setToToggle(null);
      await load();
    } catch (err) {
      setToggleError(parseApiError(err).message);
    } finally {
      setToggling(false);
    }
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
  const suspending = toToggle && toToggle.shop.package_status !== 'suspended';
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
        title="Shop"
        subtitle="Shop Admin accounts and their packages. Each account gets its own shop."
        actions={
          <button type="button" className="btn btn-primary btn-ic" onClick={() => setDialog({ kind: 'account', mode: 'create' })}>
            <Plus size={17} aria-hidden="true" />
            Add shop admin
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

      <div className="card">
        {!rows && !error ? (
          <LoadingBlock />
        ) : rows && visible.length === 0 ? (
          <EmptyState
            icon={Store}
            title={filtered ? 'No matching shops' : 'No shops yet'}
            action={
              !filtered && (
                <button type="button" className="btn btn-primary btn-ic" onClick={() => setDialog({ kind: 'account', mode: 'create' })}>
                  <Plus size={16} aria-hidden="true" />
                  Add shop admin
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
                    <th>Email</th>
                    <th>Shop</th>
                    <th>Package</th>
                    <th>Expires</th>
                    <th>Package status</th>
                    <th className="col-status">Account</th>
                    <th className="col-actions text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row, index) => {
                    const shop = row.shop;
                    const suspended = shop?.package_status === 'suspended';
                    return (
                      <tr key={row.id}>
                        <td data-label="No">{(currentPage - 1) * PAGE_SIZE + index + 1}</td>
                        <td data-label="Email">
                          {shop ? (
                            <button
                              type="button"
                              className="btn btn-link p-0 border-0 text-start fw-semibold plain-link plain-link-underline"
                              title={`View package history for ${row.email}`}
                              onClick={() => setDialog({ kind: 'history', shop: { ...shop, admin_email: row.email } })}
                            >
                              {row.email}
                            </button>
                          ) : (
                            <span className="fw-semibold">{row.email}</span>
                          )}
                        </td>
                        <td data-label="Shop">{shop?.name || '-'}</td>
                        <td data-label="Package">{LABELS[shop?.package_key] || '-'}</td>
                        <td data-label="Expires">{fmt(shop?.package_expires_at)}</td>
                        <td data-label="Package status">{shop ? <StatusPill shop={shop} /> : '-'}</td>
                        <td data-label="Account">
                          <StatusBadge on={row.is_active} onClick={() => toggleActive(row)} />
                        </td>
                        <td data-label="" className="text-end text-nowrap cell-actions">
                          <div className="d-inline-flex gap-2">
                            {shop && <IconButton icon={HistoryIcon} label={`Package history for ${shop.name}`} variant="outline-primary" onClick={() => setDialog({ kind: 'history', shop: { ...shop, admin_email: row.email } })} />}
                            {shop && <IconButton icon={PackageCheck} label={`Change package of ${shop.name}`} variant="outline-primary" onClick={() => setDialog({ kind: 'package', mode: 'package', shop })} />}
                            <RowMenu
                              label={`More actions for ${row.email}`}
                              items={[
                                { label: 'Reset password', icon: KeyRound, onClick: () => setDialog({ kind: 'account', mode: 'password', row }) },
                                { label: 'Update expiration date', icon: CalendarClock, hidden: !shop, onClick: () => setDialog({ kind: 'package', mode: 'expiry', shop }) },
                                { label: 'Renew package', icon: RefreshCw, hidden: !shop, onClick: () => setDialog({ kind: 'package', mode: 'renew', shop }) },
                                {
                                  label: suspended ? 'Activate package' : 'Suspend package',
                                  icon: suspended ? Play : Pause,
                                  hidden: !shop,
                                  onClick: () => {
                                    setToggleError('');
                                    setToToggle(row);
                                  },
                                },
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

      {accountBusy && (
        <>
          <div className="modal d-block" tabIndex="-1" role="alertdialog" aria-modal="true" aria-busy="true" aria-label="Updating account status">
            <div className="modal-dialog modal-dialog-centered modal-sm">
              <div className="modal-content">
                <div className="modal-body p-4 d-flex align-items-center justify-content-center gap-3">
                  <Spinner label="Updating account status" />
                  <span>Updating account status...</span>
                </div>
              </div>
            </div>
          </div>
          <div className="modal-backdrop show" />
        </>
      )}
      {toToggle && (
        <ConfirmModal
          title={suspending ? 'Suspend package' : 'Activate package'}
          confirmLabel={suspending ? 'Suspend' : 'Activate'}
          danger={suspending}
          busy={toggling}
          error={toggleError}
          onConfirm={confirmToggle}
          onCancel={() => setToToggle(null)}
        >
          {suspending ? 'Suspend' : 'Activate'} the package of <strong>{toToggle.shop.name}</strong>?
          {suspending && <div className="text-secondary small mt-2">Double Gold features stop working until it is activated again. Gold features stay available.</div>}
        </ConfirmModal>
      )}
    </div>
  );
}
