<?php

namespace App\Services;

use App\Models\Category;
use App\Models\Employee;
use App\Models\Item;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\Shop;
use App\Models\StockMovement;
use App\Models\User;
use App\Support\Money;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class SalesService
{
    public function __construct(private readonly StockService $stock) {}

    /**
     * @param  array<string, mixed>  $data
     * @return array{sale: Sale, created: bool}
     */
    public function create(Shop $shop, array $data, ?User $seller = null): array
    {
        if ($seller?->isEmployee()) {
            $data['employee_id'] = $seller->employee?->id;
        }

        $existing = Sale::query()->where('idempotency_key', $data['idempotency_key'])->first();
        if ($existing) {
            return $this->existingSaleResult($existing, $shop, $data);
        }

        try {
            return DB::transaction(function () use ($shop, $data): array {
                $shop = Shop::query()->lockForUpdate()->findOrFail($shop->id);
                $existing = Sale::query()->where('idempotency_key', $data['idempotency_key'])->lockForUpdate()->first();
                if ($existing) {
                    return $this->existingSaleResult($existing, $shop, $data);
                }

                $employee = filled($data['employee_id'] ?? null) ? Employee::query()->find($data['employee_id']) : null;

                $ids = array_column($data['items'], 'item_id');
                $items = Item::query()
                    ->whereIn('id', $ids)
                    ->orderBy('id')
                    ->lockForUpdate()
                    ->get()
                    ->keyBy('id');

                if ($items->count() !== count($ids)) {
                    throw ValidationException::withMessages(['items' => ['One or more products are no longer available.']]);
                }

                $lines = [];
                foreach ($data['items'] as $requestedItem) {
                    /** @var Item $item */
                    $item = $items->get($requestedItem['item_id']);
                    $this->assertAvailable($item);
                    $lines[] = [
                        'item' => $item,
                        'quantity' => (int) $requestedItem['quantity'],
                        'unit_price' => (string) $item->price,
                    ];
                }

                $discountType = $data['discount_type'] ?? 'none';
                $discountValue = Money::normalizeRate((string) ($data['discount_value'] ?? '0'));
                $taxRate = Money::normalizeRate((string) ($data['tax_rate'] ?? $this->defaultTaxRate()));
                $totals = $this->calculateTotals($lines, $discountType, $discountValue, $taxRate);
                $sale = Sale::query()->create([
                    'shop_id' => $shop->id,
                    'idempotency_key' => $data['idempotency_key'],
                    'request_hash' => $this->requestHash($data),
                    'status' => Sale::STATUS_COMPLETED,
                    'payment_status' => bccomp($totals['grand_total'], '0.00', 2) === 0
                        ? Sale::PAYMENT_STATUS_PAID
                        : Sale::PAYMENT_STATUS_UNPAID,
                    'subtotal' => $totals['subtotal'],
                    'discount_type' => $discountType,
                    'discount_value' => $discountValue,
                    'discount_amount' => $totals['discount_amount'],
                    'tax_rate' => $taxRate,
                    'tax_amount' => $totals['tax_amount'],
                    'grand_total' => $totals['grand_total'],
                    'customer_name_snapshot' => $data['customer_name'] ?? null,
                    'customer_phone_snapshot' => $data['customer_phone'] ?? null,
                    'customer_email_snapshot' => $data['customer_email'] ?? null,
                    'employee_id' => $employee?->id,
                    'employee_name_snapshot' => $employee?->name,
                    'completed_at' => now(),
                ]);

                foreach ($lines as $line) {
                    $item = $line['item'];
                    $sale->saleItems()->create([
                        'item_id' => $item->id,
                        'category_id' => $item->category_id,
                        'product_name_snapshot' => $item->name,
                        'category_name_snapshot' => Category::withTrashed()->find($item->category_id)?->name,
                        'unit_price_snapshot' => $line['unit_price'],
                        'quantity' => $line['quantity'],
                        'line_total' => Money::multiplyByQuantity($line['unit_price'], $line['quantity']),
                    ]);
                    $this->stock->change($item, StockMovement::TYPE_SALE, -$line['quantity'], ['sale_id' => $sale->id]);
                }

                return ['sale' => $sale->load(['saleItems', 'payments']), 'created' => true];
            });
        } catch (UniqueConstraintViolationException $exception) {
            $existing = Sale::query()->where('idempotency_key', $data['idempotency_key'])->first();
            if ($existing) {
                return $this->existingSaleResult($existing, $shop, $data);
            }

            throw $exception;
        }
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array{sale: Sale, created: bool}
     */
    public function addItem(Shop $shop, Sale $sale, array $data): array
    {
        $existing = SaleItem::query()->where('idempotency_key', $data['idempotency_key'])->first();
        if ($existing) {
            return $this->existingItemResult($existing, $shop, $sale, $data);
        }

        try {
            return DB::transaction(function () use ($shop, $sale, $data): array {
                $sale = $shop->sales()->lockForUpdate()->findOrFail($sale->id);
                $existing = SaleItem::query()->where('idempotency_key', $data['idempotency_key'])->lockForUpdate()->first();
                if ($existing) {
                    return $this->existingItemResult($existing, $shop, $sale, $data);
                }

                if ($sale->payments()->exists() || $sale->invoice()->exists()) {
                    throw new ConflictHttpException('Items cannot be added after a payment or invoice has been recorded.');
                }

                $item = Item::query()->lockForUpdate()->findOrFail($data['item_id']);
                $this->assertAvailable($item);

                $lines = $sale->saleItems()->get()->map(fn (SaleItem $saleItem): array => [
                    'item' => null,
                    'quantity' => (int) $saleItem->quantity,
                    'unit_price' => (string) $saleItem->unit_price_snapshot,
                ])->all();
                $lines[] = [
                    'item' => $item,
                    'quantity' => (int) $data['quantity'],
                    'unit_price' => (string) $item->price,
                ];

                $totals = $this->calculateTotals(
                    $lines,
                    $sale->discount_type,
                    (string) $sale->discount_value,
                    (string) $sale->tax_rate,
                );

                $sale->saleItems()->create([
                    'item_id' => $item->id,
                    'category_id' => $item->category_id,
                    'idempotency_key' => $data['idempotency_key'],
                    'product_name_snapshot' => $item->name,
                    'category_name_snapshot' => Category::withTrashed()->find($item->category_id)?->name,
                    'unit_price_snapshot' => $item->price,
                    'quantity' => (int) $data['quantity'],
                    'line_total' => Money::multiplyByQuantity((string) $item->price, (int) $data['quantity']),
                ]);
                $this->stock->change($item, StockMovement::TYPE_SALE, -(int) $data['quantity'], ['sale_id' => $sale->id]);

                $sale->update([
                    'subtotal' => $totals['subtotal'],
                    'discount_amount' => $totals['discount_amount'],
                    'tax_amount' => $totals['tax_amount'],
                    'grand_total' => $totals['grand_total'],
                    'payment_status' => bccomp($totals['grand_total'], '0.00', 2) === 0
                        ? Sale::PAYMENT_STATUS_PAID
                        : Sale::PAYMENT_STATUS_UNPAID,
                ]);

                return ['sale' => $sale->load(['saleItems', 'payments']), 'created' => true];
            });
        } catch (UniqueConstraintViolationException $exception) {
            $existing = SaleItem::query()->where('idempotency_key', $data['idempotency_key'])->first();
            if ($existing) {
                return $this->existingItemResult($existing, $shop, $sale, $data);
            }

            throw $exception;
        }
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(Shop $shop, array $filters, ?User $viewer = null): LengthAwarePaginator
    {
        $query = $shop->sales()->with(['saleItems', 'payments', 'invoice']);

        if ($viewer?->seesOwnSalesOnly()) {
            $query->where('employee_id', $viewer->employee?->id);
        }

        if (filled($filters['search'] ?? null)) {
            $search = trim($filters['search']);
            $query->where(function ($query) use ($search): void {
                if (ctype_digit($search)) {
                    $query->where('id', (int) $search);
                }
                $query->orWhereLike('customer_name_snapshot', '%'.addcslashes($search, '%_\\').'%')
                    ->orWhereLike('employee_name_snapshot', '%'.addcslashes($search, '%_\\').'%')
                    ->orWhereHas('invoice', fn ($invoice) => $invoice->whereLike('invoice_number', '%'.addcslashes($search, '%_\\').'%'));
            });
        }

        foreach (['status', 'payment_status', 'employee_id'] as $filter) {
            if (filled($filters[$filter] ?? null)) {
                $query->where($filter, $filters[$filter]);
            }
        }

        $query->orderBy($filters['sort_by'] ?? 'id', $filters['sort_dir'] ?? 'desc');

        if (($filters['sort_by'] ?? 'id') !== 'id') {
            $query->orderByDesc('id');
        }

        return $query->paginate($filters['per_page'] ?? 15);
    }

    public function find(Shop $shop, int $saleId, ?User $viewer = null): Sale
    {
        return $shop->sales()
            ->when($viewer?->seesOwnSalesOnly(), fn ($query) => $query->where('employee_id', $viewer->employee?->id))
            ->with(['saleItems', 'payments', 'invoice'])
            ->withSum(['payments as cash_applied' => fn ($query) => $query->where('payment_method', 'cash')], 'amount_applied')
            ->withSum(['payments as cash_tendered' => fn ($query) => $query->where('payment_method', 'cash')], 'tendered_amount')
            ->withSum(['payments as change_returned' => fn ($query) => $query->where('payment_method', 'cash')], 'change_amount')
            ->withSum('refunds', 'amount')
            ->findOrFail($saleId);
    }

    /**
     * @param  array<int, array{item: ?Item, quantity: int, unit_price: string}>  $lines
     * @return array{subtotal: string, discount_amount: string, tax_amount: string, grand_total: string}
     */
    private function calculateTotals(array $lines, string $discountType, string $discountValue, string $taxRate): array
    {
        $subtotal = '0.00';
        foreach ($lines as $line) {
            $lineTotal = Money::multiplyByQuantity($line['unit_price'], $line['quantity']);
            Money::assertWithinColumn($lineTotal, 'items');
            $subtotal = Money::add($subtotal, $lineTotal);
            Money::assertWithinColumn($subtotal, 'items');
        }

        if (! in_array($discountType, ['none', 'fixed', 'percent'], true)) {
            throw ValidationException::withMessages(['discount_type' => ['The selected discount type is invalid.']]);
        }

        if (bccomp($taxRate, '0', 4) < 0 || bccomp($taxRate, '100', 4) > 0) {
            throw ValidationException::withMessages(['tax_rate' => ['The tax rate must be between 0 and 100 percent.']]);
        }

        $discountAmount = match ($discountType) {
            'fixed' => Money::roundToCents($discountValue),
            'percent' => bccomp($discountValue, '100', 4) <= 0
                ? Money::percent($subtotal, $discountValue)
                : throw ValidationException::withMessages(['discount_value' => ['Percentage discounts cannot exceed 100.']]),
            default => '0.00',
        };

        if ($discountType === 'none' && bccomp($discountValue, '0', 4) !== 0) {
            throw ValidationException::withMessages(['discount_value' => ['A discount value requires a discount type.']]);
        }

        if (bccomp($discountAmount, $subtotal, 2) > 0) {
            throw ValidationException::withMessages(['discount_value' => ['The discount cannot exceed the subtotal.']]);
        }

        $taxable = Money::subtract($subtotal, $discountAmount);
        $taxAmount = Money::percent($taxable, $taxRate);
        $grandTotal = Money::add($taxable, $taxAmount);
        Money::assertWithinColumn($grandTotal, 'grand_total');

        return [
            'subtotal' => $subtotal,
            'discount_amount' => $discountAmount,
            'tax_amount' => $taxAmount,
            'grand_total' => $grandTotal,
        ];
    }

    private function assertAvailable(Item $item): void
    {
        if (! $item->is_available) {
            throw ValidationException::withMessages([
                'item_id' => ["Product [{$item->name}] is not currently available."],
            ]);
        }
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array{sale: Sale, created: bool}
     */
    private function existingSaleResult(Sale $existing, Shop $shop, array $data): array
    {
        if ($existing->shop_id !== $shop->id || ! $this->matchesSaleRequest($existing, $data)) {
            throw new ConflictHttpException('The idempotency key has already been used for a different request.');
        }

        return ['sale' => $existing->load(['saleItems', 'payments']), 'created' => false];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function matchesSaleRequest(Sale $sale, array $data): bool
    {
        if ($sale->request_hash !== null) {
            return hash_equals($sale->request_hash, $this->requestHash($data));
        }

        $existingItems = $sale->saleItems()
            ->get(['item_id', 'quantity'])
            ->map(fn (SaleItem $item): string => $item->item_id.':'.$item->quantity)
            ->sort()
            ->values()
            ->all();
        $requestedItems = collect($data['items'])
            ->map(fn (array $item): string => $item['item_id'].':'.$item['quantity'])
            ->sort()
            ->values()
            ->all();

        return $existingItems === $requestedItems
            && $sale->discount_type === ($data['discount_type'] ?? 'none')
            && bccomp((string) $sale->discount_value, (string) ($data['discount_value'] ?? '0'), 4) === 0
            && $sale->customer_name_snapshot === ($data['customer_name'] ?? null)
            && $sale->customer_phone_snapshot === ($data['customer_phone'] ?? null)
            && $sale->customer_email_snapshot === ($data['customer_email'] ?? null)
            && $sale->employee_id === (filled($data['employee_id'] ?? null) ? (int) $data['employee_id'] : null);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function requestHash(array $data): string
    {
        $items = collect($data['items'])
            ->map(fn (array $item): array => [
                'item_id' => (int) $item['item_id'],
                'quantity' => (int) $item['quantity'],
            ])
            ->sortBy('item_id')
            ->values()
            ->all();

        $request = [
            'items' => $items,
            'discount_type' => $data['discount_type'] ?? 'none',
            'discount_value' => Money::normalizeRate((string) ($data['discount_value'] ?? '0')),
            'customer_name' => $data['customer_name'] ?? null,
            'customer_phone' => $data['customer_phone'] ?? null,
            'customer_email' => $data['customer_email'] ?? null,
            'employee_id' => filled($data['employee_id'] ?? null) ? (int) $data['employee_id'] : null,
        ];
        $taxRate = Money::normalizeRate((string) ($data['tax_rate'] ?? $this->defaultTaxRate()));
        if (bccomp($taxRate, $this->defaultTaxRate(), 4) !== 0) {
            $request['tax_rate'] = $taxRate;
        }

        return hash('sha256', json_encode($request, JSON_THROW_ON_ERROR));
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array{sale: Sale, created: bool}
     */
    private function existingItemResult(SaleItem $existing, Shop $shop, Sale $sale, array $data): array
    {
        if (
            $existing->sale_id !== $sale->id
            || $sale->shop_id !== $shop->id
            || $existing->item_id !== (int) $data['item_id']
            || $existing->quantity !== (int) $data['quantity']
        ) {
            throw new ConflictHttpException('The idempotency key has already been used for a different request.');
        }

        return ['sale' => $sale->load(['saleItems', 'payments']), 'created' => false];
    }

    /**
     * Default whole-number sales tax percentage from SHOP_TAX_RATE.
     */
    public function defaultTaxRate(): string
    {
        $configuredRate = config('shop.tax_rate', 0);
        if (! (is_int($configuredRate) || (is_string($configuredRate) && preg_match('/^\d+$/D', $configuredRate)))) {
            throw ValidationException::withMessages([
                'tax_rate' => ['The default tax rate must be a whole number between 0 and 100.'],
            ]);
        }

        $taxRate = (int) $configuredRate;
        if ($taxRate > 100) {
            throw ValidationException::withMessages([
                'tax_rate' => ['The default tax rate must be a whole number between 0 and 100.'],
            ]);
        }

        return (string) $taxRate;
    }
}
