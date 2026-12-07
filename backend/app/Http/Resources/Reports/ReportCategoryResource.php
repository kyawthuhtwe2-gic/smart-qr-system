<?php

namespace App\Http\Resources\Reports;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ReportCategoryResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'category_name' => $this->category_name_snapshot,
            'products_sold' => (int) $this->products_sold,
            'quantity_sold' => (int) $this->quantity_sold,
            'gross_item_sales' => $this->gross_item_sales,
            'revenue_contribution_percent' => $this->revenue_contribution_percent,
        ];
    }
}
