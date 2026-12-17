<?php

namespace App\Http\Resources;

use App\Models\StockMovement;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin StockMovement */
class StockAdjustmentResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'item_id' => $this->item_id,
            'item_name' => $this->item?->name,
            'quantity_change' => $this->quantity_change,
            'quantity_after' => $this->quantity_after,
            'note' => $this->note,
            'created_by_name' => $this->creator?->name,
            'created_at' => $this->created_at?->format('Y-m-d H:i'),
        ];
    }
}
