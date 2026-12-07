<?php

namespace App\Http\Requests\Sales;

use App\Models\Payment;

class StorePaymentRequest extends IdempotentRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'idempotency_key' => $this->idempotencyKeyRules(),
            'payment_method' => ['required', 'in:'.implode(',', [
                Payment::METHOD_CASH,
                Payment::METHOD_CARD,
                Payment::METHOD_MOBILE,
            ])],
            'amount' => ['required_unless:payment_method,cash', 'prohibited_if:payment_method,cash', 'regex:/^\d{1,10}(?:\.\d{1,2})?$/', 'gt:0'],
            'tendered_amount' => ['required_if:payment_method,cash', 'prohibited_unless:payment_method,cash', 'regex:/^\d{1,10}(?:\.\d{1,2})?$/', 'gt:0'],
        ];
    }
}
