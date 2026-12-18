<?php

namespace App\Services;

use App\Models\Item;
use App\Models\StockAdjustment;
use App\Models\StockMovement;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class StockAdjustmentService
{
    public function __construct(private readonly StockService $stock) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters): LengthAwarePaginator
    {
        $query = StockAdjustment::query()->with('adjustmentItems.item')->withCount('adjustmentItems');

        if (filled($filters['search'] ?? null)) {
            $term = '%'.addcslashes(trim($filters['search']), '%_\\').'%';
            $query->where(function ($query) use ($term): void {
                $query->whereLike('reason', $term)
                    ->orWhereHas('adjustmentItems.item', fn ($item) => $item->withTrashed()->whereLike('name', $term));
            });
        }

        if (($filters['direction'] ?? null) === 'increase') {
            $query->whereHas('adjustmentItems', fn ($lines) => $lines->where('quantity_change', '>', 0));
        } elseif (($filters['direction'] ?? null) === 'decrease') {
            $query->whereHas('adjustmentItems', fn ($lines) => $lines->where('quantity_change', '<', 0));
        }

        $query->orderBy($filters['sort_by'] ?? 'adjusted_at', $filters['sort_dir'] ?? 'desc')->orderByDesc('id');

        return $query->paginate($filters['per_page'] ?? 15);
    }

    public function find(int $adjustmentId): StockAdjustment
    {
        return StockAdjustment::query()->with('adjustmentItems.item')->findOrFail($adjustmentId);
    }

    /**
     * Records an adjustment and changes the stock of every line, in one transaction.
     *
     * @param  array<string, mixed>  $data
     * @return array{adjustment: StockAdjustment, created: bool}
     */
    public function create(array $data, ?int $userId = null): array
    {
        $existing = StockAdjustment::query()->where('idempotency_key', $data['idempotency_key'])->first();
        if ($existing) {
            return $this->existingResult($existing, $data);
        }

        try {
            return DB::transaction(function () use ($data, $userId): array {
                $ids = array_column($data['items'], 'item_id');
                $items = Item::query()->whereIn('id', $ids)->orderBy('id')->lockForUpdate()->get()->keyBy('id');
                if ($items->count() !== count($ids)) {
                    throw ValidationException::withMessages(['items' => ['One or more items no longer exist.']]);
                }

                $adjustment = StockAdjustment::query()->create([
                    'adjusted_at' => $data['adjusted_at'],
                    'reason' => $data['reason'],
                    'net_change' => $this->netChange($data),
                    'idempotency_key' => $data['idempotency_key'],
                    'created_by' => $userId,
                ]);

                foreach ($data['items'] as $row) {
                    $item = $items->get((int) $row['item_id']);
                    $before = (int) $item->stock_quantity;

                    $movement = $this->stock->change($item, StockMovement::TYPE_ADJUSTMENT, (int) $row['quantity_change'], [
                        'stock_adjustment_id' => $adjustment->id,
                        'note' => $data['reason'],
                        'created_by' => $userId,
                    ]);

                    $adjustment->adjustmentItems()->create([
                        'item_id' => $item->id,
                        'quantity_before' => $before,
                        'quantity_change' => (int) $row['quantity_change'],
                        'quantity_after' => $movement->quantity_after,
                    ]);
                }

                return ['adjustment' => $adjustment->load('adjustmentItems.item')->loadCount('adjustmentItems'), 'created' => true];
            });
        } catch (UniqueConstraintViolationException $exception) {
            $existing = StockAdjustment::query()->where('idempotency_key', $data['idempotency_key'])->first();
            if ($existing) {
                return $this->existingResult($existing, $data);
            }

            throw $exception;
        }
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function netChange(array $data): int
    {
        return (int) array_sum(array_column($data['items'], 'quantity_change'));
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array{adjustment: StockAdjustment, created: bool}
     */
    private function existingResult(StockAdjustment $existing, array $data): array
    {
        if ($existing->net_change !== $this->netChange($data)) {
            throw new ConflictHttpException('The idempotency key has already been used for a different request.');
        }

        return ['adjustment' => $existing->load('adjustmentItems.item')->loadCount('adjustmentItems'), 'created' => false];
    }
}
