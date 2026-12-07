export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}

export function formatDate(value) {
  if (!value) return '—';
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
}

export function paymentStatusLabel(status) {
  return {
    paid: 'Paid',
    partially_paid: 'Partially paid',
    unpaid: 'Unpaid',
  }[status] || status || 'Unknown';
}

export function statusClass(status) {
  if (status === 'paid' || status === 'completed') return 'text-bg-success';
  if (status === 'partially_paid') return 'text-bg-warning';
  if (status === 'cancelled' || status === 'unpaid') return 'text-bg-secondary';
  return 'text-bg-light';
}
