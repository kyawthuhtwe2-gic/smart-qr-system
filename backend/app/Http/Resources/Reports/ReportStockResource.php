<?php

namespace App\Http\Resources\Reports;

use App\Models\Item;
use App\Services\ImageService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ReportStockResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $quantity = (int) $this->stock_quantity;
        $lowStockThreshold = (int) ($this->low_stock_threshold ?? Item::LOW_STOCK_THRESHOLD);

        return [
            'id' => $this->id,
            'item_name' => $this->item_name,
            'image_url' => app(ImageService::class)->url($this->image_path),
            'category_name' => $this->category_name,
            'price' => $this->price,
            'last_supplier' => $this->last_supplier,
            'last_unit_cost' => $this->last_unit_cost,
            'last_restocked_at' => $this->last_restocked_at,
            'stock_quantity' => $quantity,
            'status' => $quantity <= 0
                ? 'out_of_stock'
                : ($quantity <= $lowStockThreshold ? 'low_stock' : 'in_stock'),
        ];
    }
}
