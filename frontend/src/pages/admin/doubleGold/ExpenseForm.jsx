import { useState } from 'react';
import expenseCategories from '../../../data/expenseCategories.json';
import { createExpense, updateExpense } from '../../../api/warehouse';
import { parseApiError } from '../../../api/client';
import { useToast } from '../../../context/ToastContext';
import Alert from '../../../components/common/Alert';
import FormDialog from '../../../components/common/FormDialog';
import FormField from '../../../components/forms/FormField';

const today = () => new Date().toISOString().slice(0, 10);

/** Add (no `expense`) or edit an expense / charge. */
export default function ExpenseForm({ expense = null, onClose, onSaved }) {
  const editing = Boolean(expense);
  const toast = useToast();
  const [form, setForm] = useState({
    type: expense?.type || 'debit',
    title: expense?.title || '',
    category: expense?.category || '',
    amount: expense?.amount || '',
    expense_date: expense?.expense_date || today(),
    notes: expense?.notes || '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});

  // The category decides the type (debit or credit). An older saved category not in the JSON keeps its own type.
  const legacy = form.category && !expenseCategories.some((c) => c.name === form.category) ? form.category : '';

  const handleChange = (e) => {
    const { name, value } = e.target;
    const picked = name === 'category' ? expenseCategories.find((c) => c.name === value) : null;
    setForm({ ...form, [name]: value, ...(picked ? { type: picked.type } : {}) });
    setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setErrors({});
    try {
      const payload = { ...form, category: form.category.trim() || null, notes: form.notes || null };
      await (editing ? updateExpense(expense.id, payload) : createExpense(payload));
      toast.success(editing ? 'Entry updated.' : 'Entry recorded.');
      onSaved();
    } catch (err) {
      const parsed = parseApiError(err);
      setErrors(parsed.errors);
      setError(Object.keys(parsed.errors).length > 0 ? '' : parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormDialog title={editing ? 'Edit entry' : 'Add expense'} submitting={submitting} onSubmit={handleSubmit} onClose={onClose}>
      {error && <Alert>{error}</Alert>}
      <FormField as="select" label="Category" name="category" value={form.category} onChange={handleChange} errors={errors}>
        <option value="">Select a category</option>
        {legacy && <option value={legacy}>{legacy}</option>}
        {[['debit', 'Debit (money out)'], ['credit', 'Credit (money in)']].map(([type, label]) => (
          <optgroup key={type} label={label}>
            {expenseCategories.filter((c) => c.type === type).map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </optgroup>
        ))}
      </FormField>
      <div className="mb-3 small">
        Type:{' '}
        <span className={`badge ${form.type === 'credit' ? 'text-bg-success' : 'text-bg-danger'}`}>
          {form.type === 'credit' ? 'Credit (money in)' : 'Debit (money out)'}
        </span>
      </div>
      <FormField label="Title" name="title" value={form.title} onChange={handleChange} errors={errors} placeholder="Rent, electricity, delivery…" required />
      <div className="row g-3">
        <div className="col-md-6">
          <FormField label="Amount" name="amount" type="number" min="0" step="0.01" value={form.amount} onChange={handleChange} errors={errors} required />
        </div>
        <div className="col-md-6">
          <FormField label="Date" name="expense_date" type="date" max={today()} value={form.expense_date} onChange={handleChange} errors={errors} required />
        </div>
      </div>
      <FormField as="textarea" label="Notes" name="notes" rows="2" value={form.notes} onChange={handleChange} errors={errors} />
    </FormDialog>
  );
}
