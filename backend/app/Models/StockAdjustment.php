<?php

namespace App\Models;

use App\Models\Concerns\BelongsToCurrentShop;
use Database\Factories\StockAdjustmentFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['shop_id', 'adjusted_at', 'reason', 'net_change', 'idempotency_key', 'created_by'])]
class StockAdjustment extends Model
{
    /** @use HasFactory<StockAdjustmentFactory> */
    use BelongsToCurrentShop, HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'adjusted_at' => 'date:Y-m-d',
            'net_change' => 'integer',
        ];
    }

    /**
     * @return HasMany<StockAdjustmentItem, $this>
     */
    public function adjustmentItems(): HasMany
    {
        return $this->hasMany(StockAdjustmentItem::class);
    }
}
