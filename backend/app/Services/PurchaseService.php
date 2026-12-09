<?php

namespace App\Services;

use App\Models\Item;
use App\Models\Purchase;
use App\Models\StockMovement;
use App\Models\Supplier;
use App\Support\Money;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class PurchaseService
{
    public function __construct(private readonly StockService $stock) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters): LengthAwarePaginator
    {
        $query = Purchase::query()->with(['supplier', 'purchaseItems.item'])->withCount('purchaseItems');

        if (filled($filters['supplier_id'] ?? null)) {
            $query->where('supplier_id', $filters['supplier_id']);
        }

        if (filled($filters['search'] ?? null)) {
            $term = '%'.addcslashes(trim($filters['search']), '%_\\').'%';
            $query->where(function ($query) use ($term): void {
                $query->where('reference', 'like', $term)
                    ->orWhereHas('supplier', fn ($supplier) => $supplier->where('name', 'like', $term));
            });
        }

        $query->orderBy($filters['sort_by'] ?? 'purchased_at', $filters['sort_dir'] ?? 'desc')->orderByDesc('id');

        return $query->paginate($filters['per_page'] ?? 15);
    }

    public function find(int $purchaseId): Purchase
    {
        return Purchase::query()->with(['supplier', 'purchaseItems.item'])->findOrFail($purchaseId);
    }

    /**
     * Records a purchase and adds every line to the item's stock, in one transaction.
     *
     * @param  array<string, mixed>  $data
     * @return array{purchase: Purchase, created: bool}
     */
    public function create(array $data, ?int $userId = null): array
    {
        $existing = Purchase::query()->where('idempotency_key', $data['idempotency_key'])->first();
        if ($existing) {
            return $this->existingResult($existing, $data);
        }

        try {
            return DB::transaction(function () use ($data, $userId): array {
                $supplier = Supplier::query()->findOrFail($data['supplier_id']);
                if (! $supplier->is_active) {
                    throw ValidationException::withMessages(['supplier_id' => ['This supplier is inactive.']]);
                }

                $ids = array_column($data['items'], 'item_id');
                $items = Item::query()->whereIn('id', $ids)->orderBy('id')->lockForUpdate()->get()->keyBy('id');
                if ($items->count() !== count($ids)) {
                    throw ValidationException::withMessages(['items' => ['One or more items no longer exist.']]);
                }

                $total = '0.00';
                $lines = [];
                foreach ($data['items'] as $row) {
                    $unitCost = Money::roundToCents((string) $row['unit_cost']);
                    $lineTotal = Money::multiplyByQuantity($unitCost, (int) $row['quantity']);
                    Money::assertWithinColumn($lineTotal, 'items');
                    $total = Money::add($total, $lineTotal);
                    $lines[] = [
                        'item_id' => (int) $row['item_id'],
                        'quantity' => (int) $row['quantity'],
                        'unit_cost' => $unitCost,
                        'line_total' => $lineTotal,
                    ];
                }
                Money::assertWithinColumn($total, 'items');

                $purchase = Purchase::query()->create([
                    'supplier_id' => $supplier->id,
                    'reference' => $data['reference'] ?? null,
                    'purchased_at' => $data['purchased_at'],
                    'notes' => $data['notes'] ?? null,
                    'total_cost' => $total,
                    'idempotency_key' => $data['idempotency_key'],
                    'created_by' => $userId,
                ]);

                foreach ($lines as $line) {
                    $purchase->purchaseItems()->create($line);
                    $this->stock->change($items->get($line['item_id']), StockMovement::TYPE_PURCHASE, $line['quantity'], [
                        'purchase_id' => $purchase->id,
                        'created_by' => $userId,
                    ]);
                }

                return ['purchase' => $purchase->load(['supplier', 'purchaseItems.item']), 'created' => true];
            });
        } catch (UniqueConstraintViolationException $exception) {
            $existing = Purchase::query()->where('idempotency_key', $data['idempotency_key'])->first();
            if ($existing) {
                return $this->existingResult($existing, $data);
            }

            throw $exception;
        }
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array{purchase: Purchase, created: bool}
     */
    private function existingResult(Purchase $existing, array $data): array
    {
        if ($existing->supplier_id !== (int) $data['supplier_id']) {
            throw new ConflictHttpException('The idempotency key has already been used for a different request.');
        }

        return ['purchase' => $existing->load(['supplier', 'purchaseItems.item']), 'created' => false];
    }
}
