<?php

namespace App\Http\Resources\Reports;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ReportPurchaseResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'purchased_on' => $this->purchased_at,
            'supplier_name' => $this->supplier_name,
            'reference' => $this->reference,
            'units' => (int) $this->units,
            'total_cost' => number_format((float) $this->total_cost, 2, '.', ''),
        ];
    }
}
