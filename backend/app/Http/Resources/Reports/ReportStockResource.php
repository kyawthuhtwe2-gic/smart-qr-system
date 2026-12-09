<?php

namespace App\Http\Resources\Reports;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ReportStockResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'item_name' => $this->item_name,
            'category_name' => $this->category_name,
            'stock_quantity' => (int) $this->stock_quantity,
            'status' => $this->stock_quantity > 0 ? 'in_stock' : 'out_of_stock',
        ];
    }
}
