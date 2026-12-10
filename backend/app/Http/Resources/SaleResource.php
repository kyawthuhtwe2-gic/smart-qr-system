<?php

namespace App\Http\Resources;

use App\Models\Sale;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Sale */
class SaleResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'shop_id' => $this->shop_id,
            'status' => $this->status,
            'payment_status' => $this->payment_status,
            'subtotal' => $this->subtotal,
            'discount_type' => $this->discount_type,
            'discount_value' => $this->discount_value,
            'discount_amount' => $this->discount_amount,
            'tax_rate' => $this->tax_rate,
            'tax_amount' => $this->tax_amount,
            'grand_total' => $this->grand_total,
            'cash_applied' => $this->cash_applied ?? '0.00',
            'cash_tendered' => $this->cash_tendered ?? '0.00',
            'change_returned' => $this->change_returned ?? '0.00',
            'refund_amount' => $this->refunds_sum_amount ?? '0.00',
            'customer_name' => $this->customer_name_snapshot,
            'customer_phone' => $this->customer_phone_snapshot,
            'customer_email' => $this->customer_email_snapshot,
            'employee_id' => $this->employee_id,
            'employee_name' => $this->employee_name_snapshot,
            'completed_at' => $this->completed_at,
            'invoice' => $this->whenLoaded('invoice', fn () => $this->invoice
                ? ['id' => $this->invoice->id, 'invoice_number' => $this->invoice->invoice_number]
                : null),
            'items' => SaleItemResource::collection($this->whenLoaded('saleItems')),
            'payments' => PaymentResource::collection($this->whenLoaded('payments')),
            'created_at' => $this->created_at,
        ];
    }
}
