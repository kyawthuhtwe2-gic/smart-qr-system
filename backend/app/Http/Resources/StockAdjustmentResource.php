<?php

namespace App\Http\Resources;

use App\Models\StockAdjustment;
use App\Models\StockAdjustmentItem;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin StockAdjustment */
class StockAdjustmentResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'adjusted_at' => $this->adjusted_at?->format('Y-m-d'),
            'reason' => $this->reason,
            'net_change' => $this->net_change,
            'items_count' => $this->whenCounted('adjustmentItems'),
            'items' => $this->whenLoaded('adjustmentItems', fn () => $this->adjustmentItems->map(fn (StockAdjustmentItem $line): array => [
                'id' => $line->id,
                'item_id' => $line->item_id,
                'item_name' => $line->item?->name,
                'quantity_before' => $line->quantity_before,
                'quantity_change' => $line->quantity_change,
                'quantity_after' => $line->quantity_after,
            ])->all()),
            'created_at' => $this->created_at,
        ];
    }
}
