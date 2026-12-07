export function buildReportParams({ period, startDate, endDate, search, page, status, paymentStatus }) {
  return {
    period,
    ...(period === 'custom' ? { start_date: startDate, end_date: endDate } : {}),
    ...(search?.trim() ? { search: search.trim() } : {}),
    ...(status ? { status } : {}),
    ...(paymentStatus ? { payment_status: paymentStatus } : {}),
    ...(page > 1 ? { page } : {}),
    per_page: 15,
  };
}
