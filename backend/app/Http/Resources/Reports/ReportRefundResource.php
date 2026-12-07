<?php

namespace App\Http\Resources\Reports;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ReportRefundResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'sale_id' => $this->sale_id,
            'payment_id' => $this->payment_id,
            'payment_method' => $this->payment?->payment_method,
            'payment_amount' => $this->payment?->amount_applied,
            'amount' => $this->amount,
            'reason' => $this->reason,
            'processed_by_name' => $this->processedBy?->name,
            'refunded_at' => $this->refunded_at,
            'status' => 'processed',
        ];
    }
}
