import { useOutletContext } from 'react-router-dom';
import useNewParam from '../../../hooks/useNewParam';
import { useCallback, useEffect, useState } from 'react';
import { ArrowUpDown, Pencil, Plus, Scale, Tags, Trash2, Wallet } from 'lucide-react';
import expenseCategories from '../../../data/expenseCategories.json';
import { deleteExpense, listExpenseCategories, listExpenses } from '../../../api/warehouse';
import { parseApiError } from '../../../api/client';
import { useToast } from '../../../context/ToastContext';
import useCurrency from '../../../hooks/useCurrency';
import useDebounce from '../../../hooks/useDebounce';
import { formatPrice } from '../../../utils/format';
import Alert from '../../../components/common/Alert';
import ConfirmModal from '../../../components/common/ConfirmModal';
import EmptyState from '../../../components/common/EmptyState';
import FilterBar from '../../../components/common/FilterBar';
import IconButton from '../../../components/common/IconButton';
import PageHeader from '../../../components/common/PageHeader';
import Pagination from '../../../components/common/Pagination';
import { LoadingBlock } from '../../../components/common/Spinner';
import ExpenseForm from './ExpenseForm';
import '../../../styles/history.css';

const DEFAULT_SORT = 'expense_date:desc';
const SORTS = [
  { value: 'expense_date:desc', label: 'Newest first' },
  { value: 'expense_date:asc', label: 'Oldest first' },
  { value: 'amount:desc', label: 'Amount high–low' },
  { value: 'amount:asc', label: 'Amount low–high' },
];
const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_WAREHOUSE_PAGE_SIZE, 10) || 10;

export default function Expenses() {
  const toast = useToast();
  const permissions = useOutletContext();
  const canInsert = permissions?.can(['expenses_insert']);
  const canUpdate = permissions?.can(['expenses_update']);
  const canDelete = permissions?.can(['expenses_delete']);
  const currency = useCurrency();
  // null = closed, 'new' = add dialog, otherwise the expense being edited.
  const openNew = useNewParam(canInsert);
  const [dialog, setDialog] = useState(openNew ? 'new' : null);
  const [filters, setFilters] = useState({ search: '', type: '', category: '', sort: DEFAULT_SORT });
  const [page, setPage] = useState(1);
  const [categories, setCategories] = useState([]);
  const [result, setResult] = useState({ data: [], meta: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const debouncedSearch = useDebounce(filters.search);
  const { type, category, sort } = filters;

  const loadCategories = useCallback(() => {
    // Filter list = predefined JSON categories plus any older custom ones already saved.
    const predefined = expenseCategories.map((c) => c.name);
    listExpenseCategories()
      .then((saved) => setCategories([...new Set([...predefined, ...saved])].sort()))
      .catch(() => setCategories(predefined.sort()));
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sort_by, sort_dir] = sort.split(':');
      const params = { page, per_page: PAGE_SIZE, sort_by, sort_dir };
      if (debouncedSearch.trim()) {
        params.search = debouncedSearch.trim();
      }
      if (type) {
        params.type = type;
      }
      if (category) {
        params.category = category;
      }
      setResult(await listExpenses(params));
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, type, category, sort]);

  useEffect(() => {
    load();
  }, [load]);

  const closeDialog = useCallback(() => setDialog(null), []);
  const handleSaved = () => {
    setDialog(null);
    loadCategories();
    load();
  };

  const confirmDelete = async () => {
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteExpense(toDelete.id);
      toast.success('Expense deleted.');
      setToDelete(null);
      loadCategories();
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

  const filtered = Boolean(debouncedSearch.trim() || type || category);

  return (
    <div className="dg-page">
      <PageHeader
        title="Expenses"
        subtitle="Record debits and credits. They feed the profit report."
        actions={
          canInsert && (
            <button type="button" className="btn btn-primary btn-ic" aria-label="Add expense" title="Add expense" onClick={() => setDialog('new')}>
              <Plus size={17} aria-hidden="true" />
              <span className="d-none d-sm-inline">Add expense</span>
            </button>
          )
        }
      />

      <FilterBar
        filters={[
          { key: 'search', label: 'Search', type: 'text', pinned: true, placeholder: 'Search category' },
          {
            key: 'type',
            label: 'Type',
            icon: Scale,
            type: 'select',
            options: [
              { value: '', label: 'Debit & credit' },
              { value: 'debit', label: 'Debit' },
              { value: 'credit', label: 'Credit' },
            ],
          },
          {
            key: 'category',
            label: 'Category',
            icon: Tags,
            type: 'select',
            options: [{ value: '', label: 'All categories' }, ...categories.map((c) => ({ value: c, label: c }))],
          },
          { key: 'sort', label: 'Sort by', icon: ArrowUpDown, type: 'select', empty: DEFAULT_SORT, options: SORTS },
        ]}
        values={filters}
        onChange={(key, v) => {
          setFilters((f) => ({ ...f, [key]: v }));
          setPage(1);
        }}
      />

      {error && <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={load}>Retry</button>}>{error}</Alert>}

      <div className="card">
        {loading ? (
          <LoadingBlock />
        ) : result.data.length === 0 ? (
          <EmptyState icon={Wallet} title={filtered ? 'No matching expenses' : 'No expenses yet'}>
            {filtered ? 'Try changing or clearing the filters.' : 'Record debits (rent, bills) and credits (other income) to see real profit in Reports.'}
          </EmptyState>
        ) : (
          <div className="table-responsive">
            <table className="table app-table responsive-table align-middle mb-0">
              <thead>
                <tr>
                  <th className="col-no">No</th>
                  <th>Date</th>
                  <th>Category</th>
                  <th className="text-end">Debit</th>
                  <th className="text-end">Credit</th>
                  <th>Note</th>
                  <th className="col-actions text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((expense, index) => (
                  <tr key={expense.id}>
                    <td data-label="No">{(page - 1) * PAGE_SIZE + index + 1}</td>
                    <td data-label="Date">{expense.expense_date}</td>
                    <td data-label="Category"><span className="fw-semibold">{expense.category || '—'}</span></td>
                    <td data-label="Debit" className="text-end">{expense.type === 'debit' ? formatPrice(expense.amount, currency) : '—'}</td>
                    <td data-label="Credit" className="text-end">{expense.type === 'credit' ? formatPrice(expense.amount, currency) : '—'}</td>
                    <td data-label="Note">{expense.notes || '—'}</td>
                    <td data-label="" className="text-end text-nowrap cell-actions">
                      <div className="d-inline-flex gap-2">
                        {canUpdate && <IconButton icon={Pencil} label={`Edit ${expense.category}`} onClick={() => setDialog(expense)} variant="outline-primary" />}
                        {canDelete && <IconButton
                          icon={Trash2}
                          label={`Delete ${expense.category}`}
                          variant="outline-danger"
                          onClick={() => {
                            setDeleteError('');
                            setToDelete(expense);
                          }}
                        />}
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

      {dialog && <ExpenseForm expense={dialog === 'new' ? null : dialog} onClose={closeDialog} onSaved={handleSaved} />}

      {toDelete && (
        <ConfirmModal title="Delete entry" confirmLabel="Delete" danger busy={deleting} error={deleteError} onConfirm={confirmDelete} onCancel={() => setToDelete(null)}>
          Delete <strong>{toDelete.category}</strong> ({formatPrice(toDelete.amount, currency)})?
        </ConfirmModal>
      )}
    </div>
  );
}
