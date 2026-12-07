<?php

namespace App\Http\Resources;

use App\Models\SaleItem;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin SaleItem */
class SaleItemResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'item_id' => $this->item_id,
            'category_id' => $this->category_id,
            'product_name' => $this->product_name_snapshot,
            'category_name' => $this->category_name_snapshot,
            'unit_price' => $this->unit_price_snapshot,
            'quantity' => $this->quantity,
            'line_total' => $this->line_total,
            'created_at' => $this->created_at,
        ];
    }
}
