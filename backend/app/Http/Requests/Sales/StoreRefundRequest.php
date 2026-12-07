<?php

namespace App\Http\Requests\Sales;

class StoreRefundRequest extends IdempotentRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'idempotency_key' => $this->idempotencyKeyRules(),
            'payment_id' => ['required', 'integer'],
            'amount' => ['required', 'regex:/^\d{1,10}(?:\.\d{1,2})?$/', 'gt:0'],
            'reason' => ['required', 'string', 'max:1000'],
        ];
    }
}
