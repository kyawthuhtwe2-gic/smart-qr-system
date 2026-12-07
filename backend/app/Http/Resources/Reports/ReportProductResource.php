<?php

namespace App\Http\Resources\Reports;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ReportProductResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'product_name' => $this->product_name,
            'category_name' => $this->category_name_snapshot,
            'quantity_sold' => (int) $this->quantity_sold,
            'gross_item_sales' => $this->gross_item_sales,
            'average_selling_price' => $this->average_selling_price,
            'revenue_contribution_percent' => $this->revenue_contribution_percent,
        ];
    }
}
