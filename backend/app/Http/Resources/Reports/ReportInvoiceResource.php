<?php

namespace App\Http\Resources\Reports;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ReportInvoiceResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'invoice_number' => $this->invoice_number,
            'issued_at' => $this->issued_at,
            'customer_name' => $this->customer_name_snapshot ?: 'Walk-in customer',
            'payment_status' => $this->payment_status,
            'grand_total' => $this->sale?->grand_total,
        ];
    }
}
