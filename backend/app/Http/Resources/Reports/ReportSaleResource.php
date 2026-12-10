<?php

namespace App\Http\Resources\Reports;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ReportSaleResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'status' => $this->status,
            'payment_status' => $this->payment_status,
            'completed_at' => $this->completed_at,
            'customer_name' => $this->customer_name_snapshot,
            'employee_name' => $this->employee_name_snapshot,
            'subtotal' => $this->subtotal,
            'discount_amount' => $this->discount_amount,
            'tax_amount' => $this->tax_amount,
            'grand_total' => $this->grand_total,
            'cash_applied' => $this->cash_applied ?? '0.00',
            'cash_tendered' => $this->cash_tendered ?? '0.00',
            'change_returned' => $this->change_returned ?? '0.00',
            'refund_amount' => $this->refunds_sum_amount ?? '0.00',
        ];
    }
}
