<?php

namespace App\Services;

use App\Models\Item;
use App\Models\StockMovement;
use App\Support\CurrentShop;
use App\Support\PackageFeatures;
use Illuminate\Validation\ValidationException;

/**
 * Single place that changes Item::stock_quantity and records the matching StockMovement.
 * Callers must already hold a row lock on the item (lockForUpdate) inside a transaction.
 */
class StockService
{
    /**
     * @param  array{purchase_id?: int|null, sale_id?: int|null, stock_adjustment_id?: int|null, note?: string|null, created_by?: int|null}  $context
     */
    public function change(Item $item, string $type, int $quantityChange, array $context = []): StockMovement
    {
        $after = (int) $item->stock_quantity + $quantityChange;

        if ($after < 0) {
            throw ValidationException::withMessages([
                'items' => ["Not enough stock for [{$item->name}]. Available: {$item->stock_quantity}."],
            ]);
        }

        $before = (int) $item->stock_quantity;
        $item->forceFill(['stock_quantity' => $after]);

        // Gold keeps the menu in step with stock: empty hides the item,
        // restocking from empty shows it again. Items an admin hid by hand while
        // stock was above zero are left alone because only these two transitions act.
        if (PackageFeatures::allows(CurrentShop::packageKey(), 'warehouse')) {
            if ($after <= 0 && $before > 0) {
                $item->is_available = false;
            } elseif ($after > 0 && $before <= 0) {
                $item->is_available = true;
            }
        }

        $item->save();

        return StockMovement::query()->create([
            'item_id' => $item->id,
            'type' => $type,
            'quantity_change' => $quantityChange,
            'quantity_after' => $after,
            'purchase_id' => $context['purchase_id'] ?? null,
            'sale_id' => $context['sale_id'] ?? null,
            'stock_adjustment_id' => $context['stock_adjustment_id'] ?? null,
            'note' => $context['note'] ?? null,
            'created_by' => $context['created_by'] ?? null,
        ]);
    }

    /**
     * Hide every item with no stock. Items hidden by hand that still have stock are left alone.
     *
     * @return array{hidden: int, hidden_with_stock: int}
     */
    public function syncAvailability(): array
    {
        $hidden = Item::query()->where('stock_quantity', '<=', 0)->where('is_available', true)->update(['is_available' => false]);

        return [
            'hidden' => $hidden,
            'hidden_with_stock' => Item::query()->where('stock_quantity', '>', 0)->where('is_available', false)->count(),
        ];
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
