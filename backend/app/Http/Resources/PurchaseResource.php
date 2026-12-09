<?php

namespace App\Http\Resources;

use App\Models\Purchase;
use App\Models\PurchaseItem;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Purchase */
class PurchaseResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'supplier_id' => $this->supplier_id,
            'supplier_name' => $this->whenLoaded('supplier', fn () => $this->supplier->name),
            'reference' => $this->reference,
            'purchased_at' => $this->purchased_at?->format('Y-m-d'),
            'notes' => $this->notes,
            'total_cost' => $this->total_cost,
            'items_count' => $this->whenCounted('purchaseItems'),
            'items' => $this->whenLoaded('purchaseItems', fn () => $this->purchaseItems->map(fn (PurchaseItem $line): array => [
                'id' => $line->id,
                'item_id' => $line->item_id,
                'item_name' => $line->item?->name,
                'quantity' => $line->quantity,
                'unit_cost' => $line->unit_cost,
                'line_total' => $line->line_total,
            ])->all()),
            'created_at' => $this->created_at,
        ];
    }
}
