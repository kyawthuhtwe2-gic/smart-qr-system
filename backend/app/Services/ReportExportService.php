<?php

namespace App\Services;

use App\Http\Resources\Reports\ReportExpenseResource;
use App\Http\Resources\Reports\ReportInvoiceResource;
use App\Http\Resources\Reports\ReportProductResource;
use App\Http\Resources\Reports\ReportPurchaseResource;
use App\Http\Resources\Reports\ReportRefundResource;
use App\Http\Resources\Reports\ReportSaleResource;
use App\Http\Resources\Reports\ReportStockResource;
use App\Models\Shop;
use App\Support\Money;
use Carbon\CarbonImmutable;
use Dompdf\Dompdf;
use Dompdf\Options;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Str;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Component\HttpFoundation\Response;

class ReportExportService
{
    public function __construct(private readonly ReportsService $reports) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function download(Shop $shop, array $filters): Response
    {
        $report = (string) $filters['report'];
        $format = (string) $filters['format'];
        $metadata = $this->reports->effectiveFilters($filters);
        $title = Str::headline($report).' Report';
        $filename = sprintf(
            '%s-%s-to-%s.%s',
            Str::slug($report),
            $metadata['start_date'],
            $metadata['end_date'],
            $format,
        );
        $dataset = $this->dataset($shop, $filters);
        $dataset['totals'] = $this->totals($report, $dataset['rows'], $shop->currency);
        $generatedAt = CarbonImmutable::now(config('app.timezone', 'UTC'))->toDateTimeString();

        if ($format === 'pdf') {
            $options = new Options;
            $options->set('isRemoteEnabled', false);
            $options->set('isPhpEnabled', false);

            $pdf = new Dompdf($options);
            $pdf->loadHtml(view('reports.export-pdf', [
                'shopName' => $shop->name,
                'title' => $title,
                'filters' => $metadata,
                'generatedAt' => $generatedAt,
                'columns' => $dataset['columns'],
                'rows' => $dataset['rows'],
                'totals' => $dataset['totals'],
                'currency' => $shop->currency,
            ])->render(), 'UTF-8');
            $pdf->setPaper('A4', 'landscape');
            $pdf->render();

            return response($pdf->output(), 200, [
                'Content-Type' => 'application/pdf',
                'Content-Disposition' => 'attachment; filename="'.$filename.'"',
            ]);
        }

        return response()->streamDownload(function () use ($dataset, $shop, $title, $metadata, $generatedAt): void {
            $spreadsheet = new Spreadsheet;
            $sheet = $spreadsheet->getActiveSheet();
            $sheet->setTitle('Report');
            $sheet->setCellValue('A1', $shop->name);
            $sheet->setCellValue('A2', $title);
            $sheet->setCellValue('A3', sprintf('%s to %s (%s)', $metadata['start_date'], $metadata['end_date'], $metadata['timezone']));
            $sheet->setCellValue('A4', 'Generated: '.$generatedAt);

            $columnIndex = 1;
            foreach ($dataset['columns'] as $column) {
                $sheet->setCellValue([$columnIndex, 6], $column['label']);
                $columnIndex++;
            }

            foreach ($dataset['rows'] as $rowIndex => $row) {
                $columnIndex = 1;
                foreach ($dataset['columns'] as $column) {
                    $value = $row[$column['key']] ?? '';
                    $cell = [$columnIndex, $rowIndex + 7];
                    if ($column['type'] === 'number' && $value !== '') {
                        $sheet->setCellValue($cell, (float) $value);
                    } else {
                        $sheet->setCellValueExplicit($cell, (string) $value, DataType::TYPE_STRING);
                    }
                    $columnIndex++;
                }
            }

            if ($dataset['totals'] !== []) {
                $totalsTitleRow = count($dataset['rows']) + 8;
                $sheet->setCellValue('A'.$totalsTitleRow, 'Report totals');
                $sheet->setCellValue('A'.($totalsTitleRow + 1), 'Metric');
                $sheet->setCellValue('B'.($totalsTitleRow + 1), 'Value');
                foreach ($dataset['totals'] as $index => $total) {
                    $rowNumber = $totalsTitleRow + $index + 2;
                    $sheet->setCellValueExplicit('A'.$rowNumber, $total['label'], DataType::TYPE_STRING);
                    if ($total['type'] === 'number') {
                        $sheet->setCellValue('B'.$rowNumber, (float) $total['value']);
                    } else {
                        $sheet->setCellValueExplicit('B'.$rowNumber, (string) $total['value'], DataType::TYPE_STRING);
                    }
                }
                $sheet->getStyle('A'.$totalsTitleRow.':B'.($totalsTitleRow + count($dataset['totals']) + 1))
                    ->getFont()->setBold(true);
            }

            $lastColumn = $sheet->getHighestColumn();
            $sheet->mergeCells('A1:'.$lastColumn.'1');
            $sheet->mergeCells('A2:'.$lastColumn.'2');
            $sheet->getStyle('A1:A2')->getFont()->setBold(true);
            $sheet->getStyle('A1')->getFont()->setSize(16);
            $sheet->getStyle('A6:'.$lastColumn.'6')->getFont()->setBold(true);
            $sheet->getStyle('A6:'.$lastColumn.'6')->getFill()
                ->setFillType(Fill::FILL_SOLID)
                ->getStartColor()->setARGB('FFEAF0F5');
            $sheet->getStyle('A1:'.$lastColumn.'4')->getAlignment()
                ->setHorizontal(Alignment::HORIZONTAL_LEFT);

            foreach (range('A', $lastColumn) as $columnLetter) {
                $sheet->getColumnDimension($columnLetter)->setAutoSize(true);
            }

            (new Xlsx($spreadsheet))->save('php://output');
            $spreadsheet->disconnectWorksheets();
        }, $filename, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ]);
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array{columns: array<int, array{key: string, label: string, type: string}>, rows: array<int, array<string, mixed>>}
     */
    private function dataset(Shop $shop, array $filters): array
    {
        $report = $filters['report'];

        if (in_array($report, ['daily', 'weekly', 'monthly'], true)) {
            $grain = match ($report) {
                'daily' => 'day',
                'weekly' => 'day',
                default => 'month',
            };
            $periods = $this->reports->periods($shop, $filters, $grain);

            return [
                'columns' => $this->columns([
                    'period' => ['Period', 'text'],
                    'completed_sales' => ['Completed sales', 'number'],
                    'gross_sales' => ['Gross sales ('.$shop->currency.')', 'number'],
                    'total_discounts' => ['Discounts ('.$shop->currency.')', 'number'],
                    'tax_collected' => ['Tax collected ('.$shop->currency.')', 'number'],
                    'refunds' => ['Refunds ('.$shop->currency.')', 'number'],
                    'net_revenue' => ['Net revenue ('.$shop->currency.')', 'number'],
                    'cash_applied' => ['Cash applied ('.$shop->currency.')', 'number'],
                    'cash_tendered' => ['Cash tendered ('.$shop->currency.')', 'number'],
                    'change_returned' => ['Change returned ('.$shop->currency.')', 'number'],
                    'cash_refunds' => ['Cash refunds ('.$shop->currency.')', 'number'],
                    'net_cash_retained' => ['Net cash retained ('.$shop->currency.')', 'number'],
                ]),
                'rows' => $periods['data'],
            ];
        }

        if ($report === 'cash') {
            $summary = $this->reports->cash($shop, $filters)['summary'];

            return [
                'columns' => $this->columns([
                    'metric' => ['Metric', 'text'],
                    'amount' => ['Amount ('.$shop->currency.')', 'number'],
                ]),
                'rows' => [
                    ['metric' => 'Cash applied', 'amount' => $summary['cash_applied']],
                    ['metric' => 'Cash tendered', 'amount' => $summary['cash_tendered']],
                    ['metric' => 'Change returned', 'amount' => $summary['change_returned']],
                    ['metric' => 'Cash refunds', 'amount' => $summary['refunds']],
                    ['metric' => 'Net cash retained', 'amount' => $summary['net_cash_retained']],
                ],
            ];
        }

        $filters['per_page'] = 100;
        if ($report === 'sales') {
            $rows = $this->allPages(
                fn (array $pageFilters): LengthAwarePaginator => $this->reports->sales($shop, $pageFilters),
                $filters,
                fn ($record): array => (new ReportSaleResource($record))->resolve(request()),
            );

            return [
                'columns' => $this->columns([
                    'id' => ['Sale #', 'number'],
                    'status' => ['Status', 'text'],
                    'payment_status' => ['Payment status', 'text'],
                    'completed_at' => ['Completed at', 'text'],
                    'customer_name' => ['Customer', 'text'],
                    'subtotal' => ['Subtotal ('.$shop->currency.')', 'number'],
                    'discount_amount' => ['Discount ('.$shop->currency.')', 'number'],
                    'tax_amount' => ['Tax ('.$shop->currency.')', 'number'],
                    'grand_total' => ['Grand total ('.$shop->currency.')', 'number'],
                    'cash_applied' => ['Cash applied ('.$shop->currency.')', 'number'],
                    'cash_tendered' => ['Cash tendered ('.$shop->currency.')', 'number'],
                    'change_returned' => ['Change returned ('.$shop->currency.')', 'number'],
                    'refund_amount' => ['Refunds ('.$shop->currency.')', 'number'],
                ]),
                'rows' => $rows,
            ];
        }

        if ($report === 'products' || $report === 'categories') {
            $loader = $report === 'products'
                ? fn (array $pageFilters): array => $this->reports->products($shop, $pageFilters)
                : fn (array $pageFilters): array => $this->reports->categories($shop, $pageFilters);
            $rows = $this->allPages(
                fn (array $pageFilters): LengthAwarePaginator => $loader($pageFilters)['paginator'],
                $filters,
                fn ($record): array => $report === 'products'
                    ? (new ReportProductResource($record))->resolve(request())
                    : [
                        'category_name' => $record->category_name_snapshot,
                        'products_sold' => (int) $record->products_sold,
                        'quantity_sold' => (int) $record->quantity_sold,
                        'gross_item_sales' => $record->gross_item_sales,
                        'revenue_contribution_percent' => $record->revenue_contribution_percent,
                    ],
            );

            $columns = $report === 'products'
                ? [
                    'product_name' => ['Product', 'text'],
                    'category_name' => ['Category', 'text'],
                    'quantity_sold' => ['Quantity sold', 'number'],
                    'gross_item_sales' => ['Gross item sales ('.$shop->currency.')', 'number'],
                    'average_selling_price' => ['Average selling price ('.$shop->currency.')', 'number'],
                    'revenue_contribution_percent' => ['Revenue contribution (%)', 'number'],
                ]
                : [
                    'category_name' => ['Category', 'text'],
                    'products_sold' => ['Products sold', 'number'],
                    'quantity_sold' => ['Quantity sold', 'number'],
                    'gross_item_sales' => ['Gross item sales ('.$shop->currency.')', 'number'],
                    'revenue_contribution_percent' => ['Revenue contribution (%)', 'number'],
                ];

            return ['columns' => $this->columns($columns), 'rows' => $rows];
        }

        if ($report === 'invoices') {
            $result = $this->allPages(
                fn (array $pageFilters): LengthAwarePaginator => $this->reports->invoices($shop, $pageFilters)['paginator'],
                $filters,
                fn ($record): array => (new ReportInvoiceResource($record))->resolve(request()),
            );

            return [
                'columns' => $this->columns([
                    'invoice_number' => ['Invoice number', 'text'],
                    'issued_at' => ['Issue date', 'text'],
                    'customer_name' => ['Customer', 'text'],
                    'payment_status' => ['Payment status', 'text'],
                    'grand_total' => ['Total ('.$shop->currency.')', 'number'],
                ]),
                'rows' => $result,
            ];
        }

        if ($report === 'stock') {
            return [
                'columns' => $this->columns([
                    'item_name' => ['Item', 'text'],
                    'category_name' => ['Category', 'text'],
                    'stock_quantity' => ['In stock', 'number'],
                    'status' => ['Status', 'text'],
                ]),
                'rows' => $this->allPages(
                    fn (array $pageFilters): LengthAwarePaginator => $this->reports->stock($shop, $pageFilters)['paginator'],
                    $filters,
                    fn ($record): array => (new ReportStockResource($record))->resolve(request()),
                ),
            ];
        }

        if ($report === 'expenses') {
            return [
                'columns' => $this->columns([
                    'expense_date' => ['Date', 'text'],
                    'type' => ['Type', 'text'],
                    'title' => ['Title', 'text'],
                    'category' => ['Category', 'text'],
                    'amount' => ['Amount ('.$shop->currency.')', 'number'],
                ]),
                'rows' => $this->allPages(
                    fn (array $pageFilters): LengthAwarePaginator => $this->reports->expenses($shop, $pageFilters)['paginator'],
                    $filters,
                    fn ($record): array => (new ReportExpenseResource($record))->resolve(request()),
                ),
            ];
        }

        if ($report === 'profit') {
            return [
                'columns' => $this->columns([
                    'period' => ['Date', 'text'],
                    'revenue' => ['Net revenue ('.$shop->currency.')', 'number'],
                    'credits' => ['Credits ('.$shop->currency.')', 'number'],
                    'purchases' => ['Purchases ('.$shop->currency.')', 'number'],
                    'expenses' => ['Debits ('.$shop->currency.')', 'number'],
                    'profit' => ['Profit ('.$shop->currency.')', 'number'],
                ]),
                'rows' => $this->reports->profit($shop, $filters)['data'],
            ];
        }

        if ($report === 'purchases') {
            return [
                'columns' => $this->columns([
                    'id' => ['Purchase #', 'number'],
                    'purchased_on' => ['Date', 'text'],
                    'supplier_name' => ['Supplier', 'text'],
                    'reference' => ['Reference', 'text'],
                    'units' => ['Units', 'number'],
                    'total_cost' => ['Total cost ('.$shop->currency.')', 'number'],
                ]),
                'rows' => $this->allPages(
                    fn (array $pageFilters): LengthAwarePaginator => $this->reports->purchases($shop, $pageFilters)['paginator'],
                    $filters,
                    fn ($record): array => (new ReportPurchaseResource($record))->resolve(request()),
                ),
            ];
        }

        $rows = $this->allPages(
            fn (array $pageFilters): LengthAwarePaginator => $this->reports->refunds($shop, $pageFilters)['paginator'],
            $filters,
            fn ($record): array => (new ReportRefundResource($record))->resolve(request()),
        );

        return [
            'columns' => $this->columns([
                'id' => ['Refund #', 'number'],
                'sale_id' => ['Sale #', 'number'],
                'payment_id' => ['Payment #', 'number'],
                'payment_method' => ['Payment method', 'text'],
                'payment_amount' => ['Original payment ('.$shop->currency.')', 'number'],
                'amount' => ['Refund amount ('.$shop->currency.')', 'number'],
                'reason' => ['Reason', 'text'],
                'processed_by_name' => ['Processed by', 'text'],
                'refunded_at' => ['Refunded at', 'text'],
                'status' => ['Status', 'text'],
            ]),
            'rows' => $rows,
        ];
    }

    /**
     * @param  array<int, array<string, mixed>>  $rows
     * @return array<int, array{label: string, value: string, type: string}>
     */
    private function totals(string $report, array $rows, string $currency): array
    {
        $sum = static function (string $key) use ($rows): string {
            $total = '0.00';
            foreach ($rows as $row) {
                if (isset($row[$key]) && is_numeric($row[$key])) {
                    $total = Money::add($total, (string) $row[$key]);
                }
            }

            return $total;
        };
        $count = static function (string $key) use ($rows): string {
            $total = 0;
            foreach ($rows as $row) {
                $total += (int) ($row[$key] ?? 0);
            }

            return (string) $total;
        };
        $moneyTotal = static fn (string $label, string $key): array => [
            'label' => $label.' ('.$currency.')',
            'value' => $sum($key),
            'type' => 'number',
        ];
        $countTotal = static fn (string $label, string $key): array => [
            'label' => $label,
            'value' => $count($key),
            'type' => 'number',
        ];

        if ($report === 'sales') {
            return [
                ['label' => 'Sales', 'value' => (string) count($rows), 'type' => 'number'],
                $moneyTotal('Subtotal', 'subtotal'),
                $moneyTotal('Discounts', 'discount_amount'),
                $moneyTotal('Tax', 'tax_amount'),
                $moneyTotal('Grand total', 'grand_total'),
                $moneyTotal('Cash applied', 'cash_applied'),
                $moneyTotal('Cash tendered', 'cash_tendered'),
                $moneyTotal('Change returned', 'change_returned'),
                $moneyTotal('Refunds', 'refund_amount'),
            ];
        }

        if (in_array($report, ['daily', 'weekly', 'monthly'], true)) {
            return [
                $countTotal('Completed sales', 'completed_sales'),
                $moneyTotal('Gross sales', 'gross_sales'),
                $moneyTotal('Discounts', 'total_discounts'),
                $moneyTotal('Tax collected', 'tax_collected'),
                $moneyTotal('Refunds', 'refunds'),
                $moneyTotal('Net revenue', 'net_revenue'),
                $moneyTotal('Cash applied', 'cash_applied'),
                $moneyTotal('Cash tendered', 'cash_tendered'),
                $moneyTotal('Change returned', 'change_returned'),
                $moneyTotal('Cash refunds', 'cash_refunds'),
                $moneyTotal('Net cash retained', 'net_cash_retained'),
            ];
        }

        if (in_array($report, ['products', 'categories'], true)) {
            return [
                ['label' => 'Records', 'value' => (string) count($rows), 'type' => 'number'],
                $countTotal('Quantity sold', 'quantity_sold'),
                $moneyTotal('Gross item sales', 'gross_item_sales'),
            ];
        }

        if ($report === 'invoices') {
            return [
                ['label' => 'Invoices', 'value' => (string) count($rows), 'type' => 'number'],
                $moneyTotal('Invoice total', 'grand_total'),
            ];
        }

        if ($report === 'stock') {
            return [
                ['label' => 'Items', 'value' => (string) count($rows), 'type' => 'number'],
                $countTotal('Units in stock', 'stock_quantity'),
                ['label' => 'Out of stock items', 'value' => (string) count(array_filter($rows, fn (array $row): bool => (int) ($row['stock_quantity'] ?? 0) <= 0)), 'type' => 'number'],
            ];
        }

        if ($report === 'purchases') {
            return [
                ['label' => 'Purchases', 'value' => (string) count($rows), 'type' => 'number'],
                $countTotal('Units purchased', 'units'),
                $moneyTotal('Total cost', 'total_cost'),
            ];
        }

        if ($report === 'expenses') {
            return [
                ['label' => 'Expenses', 'value' => (string) count($rows), 'type' => 'number'],
                [
                    'label' => 'Total debit ('.$currency.')',
                    'value' => array_reduce($rows, fn (string $carry, array $row): string => ($row['type'] ?? '') === 'Debit' ? Money::add($carry, (string) $row['amount']) : $carry, '0.00'),
                    'type' => 'number',
                ],
                [
                    'label' => 'Total credit ('.$currency.')',
                    'value' => array_reduce($rows, fn (string $carry, array $row): string => ($row['type'] ?? '') === 'Credit' ? Money::add($carry, (string) $row['amount']) : $carry, '0.00'),
                    'type' => 'number',
                ],
            ];
        }

        if ($report === 'profit') {
            return [
                $moneyTotal('Net revenue', 'revenue'),
                $moneyTotal('Credits', 'credits'),
                $moneyTotal('Purchases', 'purchases'),
                $moneyTotal('Debits', 'expenses'),
                $moneyTotal('Profit', 'profit'),
            ];
        }

        if ($report === 'refunds') {
            return [
                ['label' => 'Refunds', 'value' => (string) count($rows), 'type' => 'number'],
                $moneyTotal('Refund amount', 'amount'),
            ];
        }

        return [];
    }

    /**
     * @param  array<string, array{string, string}>  $definitions
     * @return array<int, array{key: string, label: string, type: string}>
     */
    private function columns(array $definitions): array
    {
        $columns = [];
        foreach ($definitions as $key => [$label, $type]) {
            $columns[] = ['key' => $key, 'label' => $label, 'type' => $type];
        }

        return $columns;
    }

    /**
     * @param  callable(array<string, mixed>): LengthAwarePaginator  $fetch
     * @param  array<string, mixed>  $filters
     * @param  callable(mixed): array<string, mixed>  $map
     * @return array<int, array<string, mixed>>
     */
    private function allPages(callable $fetch, array $filters, callable $map): array
    {
        $rows = [];
        $page = 1;
        do {
            $filters['page'] = $page;
            $paginator = $fetch($filters);
            foreach ($paginator->items() as $item) {
                $rows[] = $map($item);
            }
            $page++;
        } while ($page <= $paginator->lastPage());

        return $rows;
    }
}
