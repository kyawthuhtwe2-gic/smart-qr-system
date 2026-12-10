<?php

namespace App\Services;

use App\Models\Invoice;
use App\Models\Refund;
use App\Models\Sale;
use App\Models\Shop;
use App\Support\Money;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder as EloquentBuilder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class ReportsService
{
    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function dashboard(Shop $shop, array $filters): array
    {
        $filters['period'] ??= 'today';
        $range = $this->resolveRange($filters);
        $totals = $this->salesTotals($shop, $range);
        $cash = $this->cashTotals($shop, $range);
        $refunds = $this->refundTotal($shop, $range);
        $invoices = $this->invoiceTotals($shop, $range);

        return [
            'filters' => $this->rangeMetadata($range),
            'summary' => [
                'completed_sales' => (int) $totals->completed_sales,
                'gross_sales' => $this->money($totals->gross_sales),
                'total_discounts' => $this->money($totals->total_discounts),
                'tax_collected' => $this->money($totals->tax_collected),
                'refunds' => $refunds,
                'net_revenue' => Money::subtract($this->money($totals->gross_sales), $refunds),
                'cash_applied' => $cash['cash_applied'],
                'cash_tendered' => $cash['cash_tendered'],
                'change_returned' => $cash['change_returned'],
                'cash_refunds' => $cash['refunds'],
                'net_cash_retained' => $cash['net_cash_retained'],
                'total_invoices' => (int) $invoices->total_invoices,
                'paid_invoices' => (int) $invoices->paid_invoices,
                'unpaid_invoices' => (int) $invoices->unpaid_invoices,
                'partially_paid_invoices' => (int) $invoices->partially_paid_invoices,
            ],
            'trend' => $this->periods($shop, $filters, 'day')['data'],
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function effectiveFilters(array $filters): array
    {
        return $this->rangeMetadata($this->resolveRange($filters));
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return LengthAwarePaginator<int, Sale>
     */
    public function sales(Shop $shop, array $filters): LengthAwarePaginator
    {
        $range = $this->resolveRange($filters);
        $query = $shop->sales()
            ->withSum(['payments as cash_applied' => fn (EloquentBuilder $query) => $query->where('payment_method', 'cash')], 'amount_applied')
            ->withSum(['payments as cash_tendered' => fn (EloquentBuilder $query) => $query->where('payment_method', 'cash')], 'tendered_amount')
            ->withSum(['payments as change_returned' => fn (EloquentBuilder $query) => $query->where('payment_method', 'cash')], 'change_amount')
            ->withSum('refunds', 'amount')
            ->orderByDesc('id')
            ->where('status', Sale::STATUS_COMPLETED)
            ->whereBetween('completed_at', [$range['start'], $range['end']]);

        if (filled($filters['search'] ?? null)) {
            $search = trim((string) $filters['search']);
            $query->where(function (EloquentBuilder $query) use ($search): void {
                if (ctype_digit($search)) {
                    $query->where('id', (int) $search);
                }
                $query->orWhereLike('customer_name_snapshot', '%'.addcslashes($search, '%_\\').'%');
            });
        }

        foreach (['status', 'payment_status'] as $filter) {
            if (filled($filters[$filter] ?? null)) {
                $query->where($filter, $filters[$filter]);
            }
        }

        return $query->paginate($filters['per_page'] ?? 15);
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array{paginator: LengthAwarePaginator<int, object>, summary: array<string, string>, filters: array<string, mixed>}
     */
    public function products(Shop $shop, array $filters): array
    {
        $range = $this->resolveRange($filters);
        $base = $this->eligibleSaleItems($shop, $range);
        $total = (string) (clone $base)->sum('sale_items.line_total');

        $query = (clone $base)
            ->selectRaw('sale_items.product_name_snapshot AS product_name')
            ->selectRaw('sale_items.category_name_snapshot AS category_name_snapshot')
            ->selectRaw('SUM(sale_items.quantity) AS quantity_sold')
            ->selectRaw('SUM(sale_items.line_total) AS gross_item_sales')
            ->groupBy('sale_items.product_name_snapshot', 'sale_items.category_name_snapshot');

        $sortColumn = ($filters['sort_by'] ?? 'revenue') === 'quantity' ? 'quantity_sold' : 'gross_item_sales';
        $query->orderBy($sortColumn, $filters['sort_dir'] ?? 'desc')
            ->orderBy('product_name');

        $paginator = $query->paginate($filters['per_page'] ?? 15);
        $paginator->getCollection()->transform(function (object $row) use ($total): object {
            $row->gross_item_sales = $this->money($row->gross_item_sales);
            $row->average_selling_price = $row->quantity_sold > 0
                ? Money::roundToCents(bcdiv((string) $row->gross_item_sales, (string) $row->quantity_sold, 8))
                : '0.00';
            $row->revenue_contribution_percent = $this->percentOf($row->gross_item_sales, $total);

            return $row;
        });

        return [
            'paginator' => $paginator,
            'summary' => ['gross_item_sales' => $this->money($total)],
            'filters' => $this->rangeMetadata($range),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array{paginator: LengthAwarePaginator<int, object>, summary: array<string, string>, filters: array<string, mixed>}
     */
    public function categories(Shop $shop, array $filters): array
    {
        $range = $this->resolveRange($filters);
        $base = $this->eligibleSaleItems($shop, $range);
        $total = (string) (clone $base)->sum('sale_items.line_total');

        $paginator = (clone $base)
            ->select('sale_items.category_name_snapshot')
            ->selectRaw('COUNT(DISTINCT sale_items.product_name_snapshot) AS products_sold')
            ->selectRaw('SUM(sale_items.quantity) AS quantity_sold')
            ->selectRaw('SUM(sale_items.line_total) AS gross_item_sales')
            ->groupBy('sale_items.category_name_snapshot')
            ->orderBy('gross_item_sales', $filters['sort_dir'] ?? 'desc')
            ->orderBy('sale_items.category_name_snapshot')
            ->paginate($filters['per_page'] ?? 15);

        $paginator->getCollection()->transform(function (object $row) use ($total): object {
            $row->gross_item_sales = $this->money($row->gross_item_sales);
            $row->revenue_contribution_percent = $this->percentOf($row->gross_item_sales, $total);

            return $row;
        });

        return [
            'paginator' => $paginator,
            'summary' => ['gross_item_sales' => $this->money($total)],
            'filters' => $this->rangeMetadata($range),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function cash(Shop $shop, array $filters): array
    {
        $range = $this->resolveRange($filters);
        $cash = $this->cashTotals($shop, $range);

        return [
            'filters' => $this->rangeMetadata($range),
            'summary' => [
                'cash_applied' => $cash['cash_applied'],
                'cash_tendered' => $cash['cash_tendered'],
                'change_returned' => $cash['change_returned'],
                'refunds' => $cash['refunds'],
                'net_cash_retained' => $cash['net_cash_retained'],
            ],
            'trend' => $this->periods($shop, $filters, 'day')['data'],
        ];
    }

    /**
     * Current stock levels (not date-ranged).
     *
     * @param  array<string, mixed>  $filters
     * @return array{paginator: LengthAwarePaginator<int, object>, summary: array<string, int>, filters: array<string, mixed>}
     */
    public function stock(Shop $shop, array $filters): array
    {
        $base = DB::table('items')->whereNull('items.deleted_at');
        $summary = (clone $base)
            ->selectRaw('COUNT(*) as items, COALESCE(SUM(stock_quantity), 0) as units, COALESCE(SUM(CASE WHEN stock_quantity <= 0 THEN 1 ELSE 0 END), 0) as out_of_stock')
            ->first();

        $query = (clone $base)
            ->leftJoin('categories', 'categories.id', '=', 'items.category_id')
            ->select('items.id', 'items.name as item_name', 'categories.name as category_name', 'items.stock_quantity')
            ->orderBy('items.stock_quantity')
            ->orderBy('items.name');

        if (filled($filters['search'] ?? null)) {
            $query->whereLike('items.name', '%'.addcslashes(trim((string) $filters['search']), '%_\\').'%');
        }

        return [
            'paginator' => $query->paginate($filters['per_page'] ?? 15),
            'summary' => [
                'total_items' => (int) $summary->items,
                'units_in_stock' => (int) $summary->units,
                'out_of_stock_items' => (int) $summary->out_of_stock,
            ],
            'filters' => [],
        ];
    }

    /**
     * Supplier purchases within the date range.
     *
     * @param  array<string, mixed>  $filters
     * @return array{paginator: LengthAwarePaginator<int, object>, summary: array<string, mixed>, filters: array<string, mixed>}
     */
    public function purchases(Shop $shop, array $filters): array
    {
        $range = $this->resolveRange($filters);
        $base = DB::table('purchases')
            ->whereBetween('purchases.purchased_at', [$range['start']->toDateString(), $range['end']->toDateString()]);

        $totals = (clone $base)
            ->selectRaw('COUNT(*) as purchases, COALESCE(SUM(total_cost), 0) as total_cost')
            ->first();
        $units = (clone $base)
            ->join('purchase_items', 'purchase_items.purchase_id', '=', 'purchases.id')
            ->sum('purchase_items.quantity');

        $query = (clone $base)
            ->leftJoin('suppliers', 'suppliers.id', '=', 'purchases.supplier_id')
            ->select('purchases.id', 'purchases.purchased_at', 'purchases.reference', 'purchases.total_cost', 'suppliers.name as supplier_name')
            ->selectRaw('(SELECT COALESCE(SUM(quantity), 0) FROM purchase_items WHERE purchase_items.purchase_id = purchases.id) as units')
            ->orderByDesc('purchases.purchased_at')
            ->orderByDesc('purchases.id');

        if (filled($filters['search'] ?? null)) {
            $search = '%'.addcslashes(trim((string) $filters['search']), '%_\\').'%';
            $query->where(fn ($q) => $q->whereLike('suppliers.name', $search)->orWhereLike('purchases.reference', $search));
        }

        return [
            'paginator' => $query->paginate($filters['per_page'] ?? 15),
            'summary' => [
                'purchase_count' => (int) $totals->purchases,
                'units_purchased' => (int) $units,
                'total_cost' => $this->money($totals->total_cost),
            ],
            'filters' => $this->rangeMetadata($range),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array{paginator: LengthAwarePaginator<int, Refund>, filters: array<string, mixed>}
     */
    public function refunds(Shop $shop, array $filters): array
    {
        $range = $this->resolveRange($filters);
        $query = Refund::query()
            ->whereHas('sale', fn (EloquentBuilder $query) => $query->where('shop_id', $shop->id))
            ->with(['sale:id,status', 'payment:id,payment_method,amount_applied', 'processedBy:id,name'])
            ->whereBetween('refunded_at', [$range['start'], $range['end']])
            ->orderByDesc('refunded_at');

        if (filled($filters['search'] ?? null)) {
            $search = trim((string) $filters['search']);
            $query->where(function (EloquentBuilder $query) use ($search): void {
                if (ctype_digit($search)) {
                    $query->where('id', (int) $search)
                        ->orWhere('sale_id', (int) $search)
                        ->orWhere('payment_id', (int) $search);
                }
                $query->orWhereLike('reason', '%'.addcslashes($search, '%_\\').'%');
            });
        }

        return [
            'paginator' => $query->paginate($filters['per_page'] ?? 15),
            'filters' => $this->rangeMetadata($range),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function invoices(Shop $shop, array $filters): array
    {
        $range = $this->resolveRange($filters);
        $query = Invoice::query()
            ->whereHas('sale', fn (EloquentBuilder $query) => $query->where('shop_id', $shop->id))
            ->with(['sale:id,grand_total'])
            ->whereBetween('issued_at', [$range['start']->toDateString(), $range['end']->toDateString()])
            ->orderByDesc('issued_at')
            ->orderByDesc('id');

        if (filled($filters['payment_status'] ?? null)) {
            $query->where('payment_status', $filters['payment_status']);
        }

        if (filled($filters['search'] ?? null)) {
            $search = trim((string) $filters['search']);
            $query->where(function (EloquentBuilder $query) use ($search): void {
                $query->whereLike('invoice_number', '%'.addcslashes($search, '%_\\').'%')
                    ->orWhereLike('customer_name_snapshot', '%'.addcslashes($search, '%_\\').'%');
            });
        }

        $summary = $this->invoiceTotals($shop, $range);

        return [
            'paginator' => $query->paginate($filters['per_page'] ?? 15),
            'summary' => [
                'total_invoices' => (int) $summary->total_invoices,
                'paid_invoices' => (int) $summary->paid_invoices,
                'unpaid_invoices' => (int) $summary->unpaid_invoices,
                'partially_paid_invoices' => (int) $summary->partially_paid_invoices,
            ],
            'filters' => $this->rangeMetadata($range),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array{data: array<int, array<string, mixed>>, filters: array<string, mixed>}
     */
    public function periods(Shop $shop, array $filters, string $grain): array
    {
        $range = $this->resolveRange($filters);
        $sales = $this->salesByPeriod($shop, $range, $grain);
        $cash = $this->cashByPeriod($shop, $range, $grain);
        $refunds = $this->refundsByPeriod($shop, $range, $grain);
        $cashRefunds = $this->refundsByPeriod($shop, $range, $grain, true);
        $rows = [];

        foreach ($sales as $row) {
            $key = (string) $row->bucket;
            $rows[$key] = [
                'period' => $key,
                'completed_sales' => (int) $row->completed_sales,
                'gross_sales' => $this->money($row->gross_sales),
                'total_discounts' => $this->money($row->total_discounts),
                'tax_collected' => $this->money($row->tax_collected),
                'cash_applied' => $this->money($row->cash_applied),
                'cash_tendered' => $this->money($row->cash_tendered),
                'change_returned' => $this->money($row->change_returned),
                'refunds' => '0.00',
                'cash_refunds' => '0.00',
            ];
        }

        foreach ($cash as $row) {
            $key = (string) $row->bucket;
            $rows[$key] ??= $this->emptyPeriod($key);
            $rows[$key]['cash_applied'] = $this->money($row->cash_applied);
            $rows[$key]['cash_tendered'] = $this->money($row->cash_tendered);
            $rows[$key]['change_returned'] = $this->money($row->change_returned);
        }

        foreach ($refunds as $row) {
            $key = (string) $row->bucket;
            $rows[$key] ??= $this->emptyPeriod($key);
            $rows[$key]['refunds'] = $this->money($row->refunds);
        }

        foreach ($cashRefunds as $row) {
            $key = (string) $row->bucket;
            $rows[$key] ??= $this->emptyPeriod($key);
            $rows[$key]['cash_refunds'] = $this->money($row->refunds);
        }

        ksort($rows);
        foreach ($rows as &$row) {
            $row['net_revenue'] = Money::subtract($row['gross_sales'], $row['refunds']);
            $row['net_cash_retained'] = Money::subtract($row['cash_applied'], $row['cash_refunds']);
        }
        unset($row);

        return [
            'data' => array_values($rows),
            'filters' => $this->rangeMetadata($range),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function weekly(Shop $shop, array $filters): array
    {
        $periods = $this->periods($shop, $filters, 'day');
        $topProducts = $this->products($shop, $this->rangeFilters($periods['filters'], 'quantity', 5));

        return [
            ...$periods,
            'best_selling_products' => $this->productRows($topProducts['paginator']->getCollection()),
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function monthly(Shop $shop, array $filters): array
    {
        $range = $this->resolveRange($filters);
        $periods = $this->periods($shop, $filters, 'month');
        $rangeFilters = $this->rangeFilters($periods['filters']);
        $bestProducts = $this->products($shop, [...$rangeFilters, 'sort_by' => 'quantity', 'per_page' => 5]);
        $categories = $this->categories($shop, [...$rangeFilters, 'per_page' => 100]);

        $monthEnd = $range['end'];
        $currentStart = $monthEnd->startOfMonth()->startOfDay();
        $currentRange = ['period' => 'custom', 'start' => $currentStart, 'end' => $monthEnd->endOfDay()];
        $previousEnd = $monthEnd->subMonthNoOverflow()->endOfDay();
        $previousRange = [
            'period' => 'custom',
            'start' => $previousEnd->startOfMonth()->startOfDay(),
            'end' => $previousEnd,
        ];
        $currentTotals = $this->salesTotals($shop, $currentRange);
        $previousTotals = $this->salesTotals($shop, $previousRange);
        $currentGross = $this->money($currentTotals->gross_sales);
        $previousGross = $this->money($previousTotals->gross_sales);
        $currentRefunds = $this->refundTotal($shop, $currentRange);
        $previousRefunds = $this->refundTotal($shop, $previousRange);
        $currentRevenue = Money::subtract($currentGross, $currentRefunds);
        $previousRevenue = Money::subtract($previousGross, $previousRefunds);
        $revenueChange = Money::subtract($currentRevenue, $previousRevenue);

        return [
            ...$periods,
            'comparison' => [
                'current_month' => $monthEnd->format('Y-m'),
                'previous_month' => $previousEnd->format('Y-m'),
                'current_revenue' => $currentRevenue,
                'previous_revenue' => $previousRevenue,
                'revenue_change' => $revenueChange,
                'revenue_change_percent' => bccomp($previousRevenue, '0.00', 2) === 0
                    ? null
                    : bcdiv(bcmul($revenueChange, '100', 8), $previousRevenue, 2),
                'current_completed_sales' => (int) $currentTotals->completed_sales,
                'previous_completed_sales' => (int) $previousTotals->completed_sales,
            ],
            'best_selling_products' => $this->productRows($bestProducts['paginator']->getCollection()),
            'category_performance' => $this->categoryRows($categories['paginator']->getCollection()),
            'refund_summary' => [
                'refund_count' => DB::table('refunds')
                    ->join('sales', 'sales.id', '=', 'refunds.sale_id')
                    ->where('sales.shop_id', $shop->id)
                    ->whereBetween('refunds.refunded_at', [$range['start'], $range['end']])
                    ->count(),
                'refund_amount' => $this->refundTotal($shop, $range),
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $metadata
     * @return array<string, mixed>
     */
    private function rangeFilters(array $metadata, string $sortBy = 'revenue', int $perPage = 100): array
    {
        return [
            'period' => 'custom',
            'start_date' => $metadata['start_date'],
            'end_date' => $metadata['end_date'],
            'sort_by' => $sortBy,
            'sort_dir' => 'desc',
            'per_page' => $perPage,
        ];
    }

    /**
     * @param  Collection<int, object>  $rows
     * @return array<int, array<string, mixed>>
     */
    private function productRows(Collection $rows): array
    {
        return $rows->map(fn (object $row): array => [
            'product_name' => $row->product_name,
            'category_name' => $row->category_name_snapshot,
            'quantity_sold' => (int) $row->quantity_sold,
            'gross_item_sales' => $row->gross_item_sales,
            'average_selling_price' => $row->average_selling_price,
            'revenue_contribution_percent' => $row->revenue_contribution_percent,
        ])->all();
    }

    /**
     * @param  Collection<int, object>  $rows
     * @return array<int, array<string, mixed>>
     */
    private function categoryRows(Collection $rows): array
    {
        return $rows->map(fn (object $row): array => [
            'category_name' => $row->category_name_snapshot,
            'products_sold' => (int) $row->products_sold,
            'quantity_sold' => (int) $row->quantity_sold,
            'gross_item_sales' => $row->gross_item_sales,
            'revenue_contribution_percent' => $row->revenue_contribution_percent,
        ])->all();
    }

    /**
     * @param  array{period: string, start: CarbonImmutable, end: CarbonImmutable}  $range
     */
    private function salesTotals(Shop $shop, array $range): object
    {
        $payments = DB::table('payments')
            ->select('sale_id')
            ->selectRaw('SUM(amount_applied) AS amount_applied')
            ->groupBy('sale_id');

        return DB::table('sales')
            ->leftJoinSub($payments, 'payment_totals', 'payment_totals.sale_id', '=', 'sales.id')
            ->where('sales.shop_id', $shop->id)
            ->where('sales.status', Sale::STATUS_COMPLETED)
            ->whereIn('sales.payment_status', [Sale::PAYMENT_STATUS_PAID, Sale::PAYMENT_STATUS_PARTIALLY_PAID])
            ->whereBetween('sales.completed_at', [$range['start'], $range['end']])
            ->selectRaw('COUNT(*) AS completed_sales')
            ->selectRaw('COALESCE(SUM(sales.grand_total), 0) AS gross_sales')
            ->selectRaw('COALESCE(SUM(sales.discount_amount), 0) AS total_discounts')
            ->selectRaw('COALESCE(SUM(CASE WHEN sales.grand_total > 0 THEN ROUND(sales.tax_amount * COALESCE(payment_totals.amount_applied, 0) / sales.grand_total, 2) ELSE 0 END), 0) AS tax_collected')
            ->first();
    }

    /**
     * @param  array{period: string, start: CarbonImmutable, end: CarbonImmutable}  $range
     * @return array{cash_applied: string, cash_tendered: string, change_returned: string, refunds: string, net_cash_retained: string}
     */
    private function cashTotals(Shop $shop, array $range): array
    {
        $payments = DB::table('payments')
            ->join('sales', 'sales.id', '=', 'payments.sale_id')
            ->where('sales.shop_id', $shop->id)
            ->where('sales.status', Sale::STATUS_COMPLETED)
            ->whereIn('sales.payment_status', [Sale::PAYMENT_STATUS_PAID, Sale::PAYMENT_STATUS_PARTIALLY_PAID])
            ->where('payments.payment_method', 'cash')
            ->whereBetween('payments.paid_at', [$range['start'], $range['end']])
            ->selectRaw('COALESCE(SUM(payments.amount_applied), 0) AS cash_applied')
            ->selectRaw('COALESCE(SUM(payments.tendered_amount), 0) AS cash_tendered')
            ->selectRaw('COALESCE(SUM(payments.change_amount), 0) AS change_returned')
            ->first();
        $refunds = $this->cashRefundTotal($shop, $range);

        return [
            'cash_applied' => $this->money($payments->cash_applied),
            'cash_tendered' => $this->money($payments->cash_tendered),
            'change_returned' => $this->money($payments->change_returned),
            'refunds' => $refunds,
            'net_cash_retained' => Money::subtract($this->money($payments->cash_applied), $refunds),
        ];
    }

    /**
     * @param  array{period: string, start: CarbonImmutable, end: CarbonImmutable}  $range
     */
    private function refundTotal(Shop $shop, array $range): string
    {
        $amount = DB::table('refunds')
            ->join('sales', 'sales.id', '=', 'refunds.sale_id')
            ->where('sales.shop_id', $shop->id)
            ->whereBetween('refunds.refunded_at', [$range['start'], $range['end']])
            ->sum('refunds.amount');

        return $this->money($amount);
    }

    /**
     * @param  array{period: string, start: CarbonImmutable, end: CarbonImmutable}  $range
     */
    private function invoiceTotals(Shop $shop, array $range): object
    {
        return DB::table('invoices')
            ->join('sales', 'sales.id', '=', 'invoices.sale_id')
            ->where('sales.shop_id', $shop->id)
            ->whereBetween('invoices.issued_at', [$range['start']->toDateString(), $range['end']->toDateString()])
            ->selectRaw('COUNT(*) AS total_invoices')
            ->selectRaw("SUM(CASE WHEN invoices.payment_status = 'paid' THEN 1 ELSE 0 END) AS paid_invoices")
            ->selectRaw("SUM(CASE WHEN invoices.payment_status = 'unpaid' THEN 1 ELSE 0 END) AS unpaid_invoices")
            ->selectRaw("SUM(CASE WHEN invoices.payment_status = 'partially_paid' THEN 1 ELSE 0 END) AS partially_paid_invoices")
            ->first();
    }

    /**
     * @param  array{period: string, start: CarbonImmutable, end: CarbonImmutable}  $range
     */
    private function cashRefundTotal(Shop $shop, array $range): string
    {
        $amount = DB::table('refunds')
            ->join('payments', 'payments.id', '=', 'refunds.payment_id')
            ->join('sales', 'sales.id', '=', 'refunds.sale_id')
            ->where('sales.shop_id', $shop->id)
            ->where('payments.payment_method', 'cash')
            ->whereBetween('refunds.refunded_at', [$range['start'], $range['end']])
            ->sum('refunds.amount');

        return $this->money($amount);
    }

    /**
     * @param  array{period: string, start: CarbonImmutable, end: CarbonImmutable}  $range
     */
    private function salesByPeriod(Shop $shop, array $range, string $grain): Collection
    {
        $bucket = $this->bucketExpression($grain, 'sales.completed_at');
        $payments = DB::table('payments')
            ->select('sale_id')
            ->selectRaw('SUM(amount_applied) AS amount_applied')
            ->selectRaw("SUM(CASE WHEN payment_method = 'cash' THEN amount_applied ELSE 0 END) AS cash_applied")
            ->selectRaw("SUM(CASE WHEN payment_method = 'cash' THEN tendered_amount ELSE 0 END) AS cash_tendered")
            ->selectRaw("SUM(CASE WHEN payment_method = 'cash' THEN change_amount ELSE 0 END) AS change_returned")
            ->groupBy('sale_id');

        return DB::table('sales')
            ->leftJoinSub($payments, 'payment_totals', 'payment_totals.sale_id', '=', 'sales.id')
            ->where('sales.shop_id', $shop->id)
            ->where('sales.status', Sale::STATUS_COMPLETED)
            ->whereIn('sales.payment_status', [Sale::PAYMENT_STATUS_PAID, Sale::PAYMENT_STATUS_PARTIALLY_PAID])
            ->whereBetween('sales.completed_at', [$range['start'], $range['end']])
            ->selectRaw("$bucket AS bucket")
            ->selectRaw('COUNT(*) AS completed_sales')
            ->selectRaw('COALESCE(SUM(sales.grand_total), 0) AS gross_sales')
            ->selectRaw('COALESCE(SUM(sales.discount_amount), 0) AS total_discounts')
            ->selectRaw('COALESCE(SUM(CASE WHEN sales.grand_total > 0 THEN ROUND(sales.tax_amount * COALESCE(payment_totals.amount_applied, 0) / sales.grand_total, 2) ELSE 0 END), 0) AS tax_collected')
            ->selectRaw('COALESCE(SUM(payment_totals.cash_applied), 0) AS cash_applied')
            ->selectRaw('COALESCE(SUM(payment_totals.cash_tendered), 0) AS cash_tendered')
            ->selectRaw('COALESCE(SUM(payment_totals.change_returned), 0) AS change_returned')
            ->groupByRaw($bucket)
            ->orderBy('bucket')
            ->get();
    }

    /**
     * @param  array{period: string, start: CarbonImmutable, end: CarbonImmutable}  $range
     */
    private function cashByPeriod(Shop $shop, array $range, string $grain): Collection
    {
        $bucket = $this->bucketExpression($grain, 'payments.paid_at');

        return DB::table('payments')
            ->join('sales', 'sales.id', '=', 'payments.sale_id')
            ->where('sales.shop_id', $shop->id)
            ->where('sales.status', Sale::STATUS_COMPLETED)
            ->whereIn('sales.payment_status', [Sale::PAYMENT_STATUS_PAID, Sale::PAYMENT_STATUS_PARTIALLY_PAID])
            ->where('payments.payment_method', 'cash')
            ->whereBetween('payments.paid_at', [$range['start'], $range['end']])
            ->selectRaw("$bucket AS bucket")
            ->selectRaw('COALESCE(SUM(payments.amount_applied), 0) AS cash_applied')
            ->selectRaw('COALESCE(SUM(payments.tendered_amount), 0) AS cash_tendered')
            ->selectRaw('COALESCE(SUM(payments.change_amount), 0) AS change_returned')
            ->groupByRaw($bucket)
            ->orderBy('bucket')
            ->get();
    }

    /**
     * @param  array{period: string, start: CarbonImmutable, end: CarbonImmutable}  $range
     */
    private function refundsByPeriod(Shop $shop, array $range, string $grain, bool $cashOnly = false): Collection
    {
        $bucket = $this->bucketExpression($grain, 'refunds.refunded_at');

        $query = DB::table('refunds')
            ->join('sales', 'sales.id', '=', 'refunds.sale_id')
            ->where('sales.shop_id', $shop->id)
            ->whereBetween('refunds.refunded_at', [$range['start'], $range['end']])
            ->selectRaw("$bucket AS bucket")
            ->selectRaw('COALESCE(SUM(refunds.amount), 0) AS refunds');

        if ($cashOnly) {
            $query->join('payments', 'payments.id', '=', 'refunds.payment_id')
                ->where('payments.payment_method', 'cash');
        }

        return $query->groupByRaw($bucket)
            ->orderBy('bucket')
            ->get();
    }

    private function eligibleSaleItems(Shop $shop, array $range): QueryBuilder
    {
        return DB::table('sale_items')
            ->join('sales', 'sales.id', '=', 'sale_items.sale_id')
            ->where('sales.shop_id', $shop->id)
            ->where('sales.status', Sale::STATUS_COMPLETED)
            ->whereIn('sales.payment_status', [Sale::PAYMENT_STATUS_PAID, Sale::PAYMENT_STATUS_PARTIALLY_PAID])
            ->whereBetween('sales.completed_at', [$range['start'], $range['end']]);
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array{period: string, start: CarbonImmutable, end: CarbonImmutable}
     */
    private function resolveRange(array $filters): array
    {
        $timezone = config('app.timezone', 'UTC');
        $today = CarbonImmutable::now($timezone)->startOfDay();
        $period = $filters['period'] ?? 'last_30_days';

        [$start, $end] = match ($period) {
            'today' => [$today, $today],
            'yesterday' => [$today->subDay(), $today->subDay()],
            'last_7_days' => [$today->subDays(6), $today],
            'last_30_days' => [$today->subDays(29), $today],
            'this_month' => [$today->startOfMonth(), $today],
            'previous_month' => [$today->subMonthNoOverflow()->startOfMonth(), $today->subMonthNoOverflow()->endOfMonth()],
            'custom' => [
                CarbonImmutable::createFromFormat('!Y-m-d', $filters['start_date'], $timezone),
                CarbonImmutable::createFromFormat('!Y-m-d', $filters['end_date'], $timezone),
            ],
            default => [$today->subDays(29), $today],
        };

        return [
            'period' => $period,
            'start' => $start->startOfDay(),
            'end' => $end->endOfDay(),
        ];
    }

    private function bucketExpression(string $grain, string $column): string
    {
        $driver = DB::connection()->getDriverName();

        return match ([$grain, $driver]) {
            ['day', 'sqlite'], ['day', 'mysql'], ['day', 'pgsql'] => "DATE($column)",
            ['week', 'sqlite'] => "date($column, '-' || ((CAST(strftime('%w', $column) AS integer) + 6) % 7) || ' days')",
            ['week', 'mysql'] => "DATE_SUB(DATE($column), INTERVAL WEEKDAY($column) DAY)",
            ['week', 'pgsql'] => "DATE_TRUNC('week', $column)::date",
            ['month', 'sqlite'] => "strftime('%Y-%m-01', $column)",
            ['month', 'mysql'] => "DATE_FORMAT($column, '%Y-%m-01')",
            ['month', 'pgsql'] => "DATE_TRUNC('month', $column)::date",
            default => throw new \InvalidArgumentException('Unsupported report time bucket.'),
        };
    }

    /**
     * @param  array{period: string, start: CarbonImmutable, end: CarbonImmutable}  $range
     * @return array<string, mixed>
     */
    private function rangeMetadata(array $range): array
    {
        return [
            'period' => $range['period'],
            'start_date' => $range['start']->toDateString(),
            'end_date' => $range['end']->toDateString(),
            'timezone' => config('app.timezone', 'UTC'),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function emptyPeriod(string $key): array
    {
        return [
            'period' => $key,
            'completed_sales' => 0,
            'gross_sales' => '0.00',
            'total_discounts' => '0.00',
            'tax_collected' => '0.00',
            'cash_applied' => '0.00',
            'cash_tendered' => '0.00',
            'change_returned' => '0.00',
            'refunds' => '0.00',
            'cash_refunds' => '0.00',
        ];
    }

    /**
     * Expense records within the date range.
     *
     * @param  array<string, mixed>  $filters
     * @return array{paginator: LengthAwarePaginator<int, object>, summary: array<string, mixed>, filters: array<string, mixed>}
     */
    public function expenses(Shop $shop, array $filters): array
    {
        $range = $this->resolveRange($filters);
        $base = DB::table('expenses')
            ->whereBetween('expense_date', [$range['start']->toDateString(), $range['end']->toDateString()]);

        $totals = (clone $base)
            ->selectRaw('COUNT(*) as expense_count')
            ->selectRaw("COALESCE(SUM(CASE WHEN type = 'debit' THEN amount ELSE 0 END), 0) as total_debit")
            ->selectRaw("COALESCE(SUM(CASE WHEN type = 'credit' THEN amount ELSE 0 END), 0) as total_credit")
            ->first();

        $query = (clone $base)->select('id', 'expense_date', 'type', 'title', 'category', 'amount');

        $search = filled($filters['search'] ?? null) ? trim((string) $filters['search']) : null;
        if ($search !== null) {
            $term = '%'.addcslashes($search, '%_').'%';
            $query->where(fn ($q) => $q->whereLike('title', $term)->orWhereLike('category', $term));
        }

        $rows = $query->get()->map(fn (object $row): object => (object) [
            'id' => $row->id,
            'expense_date' => $row->expense_date,
            'type' => $row->type,
            'title' => $row->title,
            'category' => $row->category,
            'amount' => $row->amount,
        ]);

        // Sales revenue (net of refunds) is an automatic daily credit.
        $salesRevenue = '0.00';
        $salesRows = collect($this->periods($shop, $filters, 'day')['data'])
            ->filter(fn (array $day): bool => bccomp($day['net_revenue'], '0.00', 2) !== 0)
            ->map(function (array $day) use (&$salesRevenue): object {
                $salesRevenue = Money::add($salesRevenue, $day['net_revenue']);

                return (object) [
                    'id' => null,
                    'expense_date' => $day['period'],
                    'type' => 'credit',
                    'title' => 'Sales revenue',
                    'category' => 'Sales (auto)',
                    'amount' => $day['net_revenue'],
                ];
            });

        if ($search === null || stripos('sales revenue sales (auto)', $search) !== false) {
            $rows = $rows->concat($salesRows);
        }

        $rows = $rows->sort(fn (object $a, object $b): int => [$b->expense_date, (int) $b->id] <=> [$a->expense_date, (int) $a->id])->values();

        $perPage = (int) ($filters['per_page'] ?? 15);
        $page = (int) ($filters['page'] ?? 1);
        $paginator = new \Illuminate\Pagination\LengthAwarePaginator(
            $rows->forPage($page, $perPage)->values(),
            $rows->count(),
            $perPage,
            $page,
        );

        return [
            'paginator' => $paginator,
            'summary' => [
                'expense_count' => (int) $totals->expense_count,
                'sales_revenue' => $salesRevenue,
                'total_debit' => $this->money($totals->total_debit),
                'total_credit' => Money::add($this->money($totals->total_credit), $salesRevenue),
            ],
            'filters' => $this->rangeMetadata($range),
        ];
    }

    /**
     * Profit = net revenue (sales minus refunds) minus stock purchases minus expenses.
     *
     * @param  array<string, mixed>  $filters
     * @return array{summary: array<string, string>, data: array<int, array<string, string>>, filters: array<string, mixed>}
     */
    public function profit(Shop $shop, array $filters): array
    {
        $range = $this->resolveRange($filters);
        $startDate = $range['start']->toDateString();
        $endDate = $range['end']->toDateString();
        $rows = [];

        foreach ($this->periods($shop, $filters, 'day')['data'] as $period) {
            $rows[$period['period']] = $this->emptyProfitRow($period['period']);
            $rows[$period['period']]['revenue'] = $period['net_revenue'];
        }

        $purchases = DB::table('purchases')
            ->whereBetween('purchased_at', [$startDate, $endDate])
            ->selectRaw('DATE(purchased_at) AS bucket, COALESCE(SUM(total_cost), 0) AS total')
            ->groupByRaw('DATE(purchased_at)')
            ->get();
        foreach ($purchases as $row) {
            $key = (string) $row->bucket;
            $rows[$key] ??= $this->emptyProfitRow($key);
            $rows[$key]['purchases'] = $this->money($row->total);
        }

        $expenses = DB::table('expenses')
            ->whereBetween('expense_date', [$startDate, $endDate])
            ->selectRaw('DATE(expense_date) AS bucket, type, COALESCE(SUM(amount), 0) AS total')
            ->groupByRaw('DATE(expense_date), type')
            ->get();
        foreach ($expenses as $row) {
            $key = (string) $row->bucket;
            $rows[$key] ??= $this->emptyProfitRow($key);
            $field = $row->type === 'credit' ? 'credits' : 'expenses';
            $rows[$key][$field] = $this->money($row->total);
        }

        ksort($rows);
        $totals = ['revenue' => '0.00', 'credits' => '0.00', 'purchases' => '0.00', 'expenses' => '0.00'];
        foreach ($rows as &$row) {
            $row['profit'] = $this->profitOf($row);
            foreach (array_keys($totals) as $field) {
                $totals[$field] = Money::add($totals[$field], $row[$field]);
            }
        }
        unset($row);

        $profit = $this->profitOf($totals);

        return [
            'summary' => [
                'revenue' => $totals['revenue'],
                'credits' => $totals['credits'],
                'purchases' => $totals['purchases'],
                'expenses' => $totals['expenses'],
                'profit' => $profit,
            ],
            'data' => array_values($rows),
            'filters' => $this->rangeMetadata($range),
        ];
    }

    /**
     * @return array<string, string>
     */
    private function emptyProfitRow(string $period): array
    {
        return ['period' => $period, 'revenue' => '0.00', 'credits' => '0.00', 'purchases' => '0.00', 'expenses' => '0.00', 'profit' => '0.00'];
    }

    /**
     * Net revenue + credits - purchases - debits.
     *
     * @param  array<string, string>  $amounts
     */
    private function profitOf(array $amounts): string
    {
        $income = Money::add($amounts['revenue'], $amounts['credits']);

        return Money::subtract(Money::subtract($income, $amounts['purchases']), $amounts['expenses']);
    }

    private function money(mixed $value): string
    {
        return Money::roundToCents((string) ($value ?? '0'));
    }

    private function percentOf(string $part, string $total): string
    {
        if (bccomp($total, '0.00', 2) <= 0) {
            return '0.00';
        }

        return bcdiv(bcmul($part, '100', 8), $total, 2);
    }
}
