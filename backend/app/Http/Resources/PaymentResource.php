<?php

namespace App\Http\Resources;

use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Payment */
class PaymentResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'sale_id' => $this->sale_id,
            'payment_method' => $this->payment_method,
            'amount_applied' => $this->amount_applied,
            'tendered_amount' => $this->tendered_amount,
            'change_amount' => $this->change_amount,
            'paid_at' => $this->paid_at,
        ];
    }
}
