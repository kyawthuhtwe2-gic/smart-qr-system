<?php

namespace App\Services;

use App\Models\Item;
use App\Models\StockMovement;
use Illuminate\Validation\ValidationException;

/**
 * Single place that changes Item::stock_quantity and records the matching StockMovement.
 * Callers must already hold a row lock on the item (lockForUpdate) inside a transaction.
 */
class StockService
{
    /**
     * @param  array{purchase_id?: int|null, sale_id?: int|null, note?: string|null, created_by?: int|null}  $context
     */
    public function change(Item $item, string $type, int $quantityChange, array $context = []): StockMovement
    {
        $after = (int) $item->stock_quantity + $quantityChange;

        if ($after < 0) {
            throw ValidationException::withMessages([
                'items' => ["Not enough stock for [{$item->name}]. Available: {$item->stock_quantity}."],
            ]);
        }

        $item->forceFill(['stock_quantity' => $after])->save();

        return StockMovement::query()->create([
            'item_id' => $item->id,
            'type' => $type,
            'quantity_change' => $quantityChange,
            'quantity_after' => $after,
            'purchase_id' => $context['purchase_id'] ?? null,
            'sale_id' => $context['sale_id'] ?? null,
            'note' => $context['note'] ?? null,
            'created_by' => $context['created_by'] ?? null,
        ]);
    }

    public function assertInStock(Item $item, int $quantity): void
    {
        if ((int) $item->stock_quantity < $quantity) {
            throw ValidationException::withMessages([
                'items' => ["Not enough stock for [{$item->name}]. Available: {$item->stock_quantity}."],
            ]);
        }
    }
}
