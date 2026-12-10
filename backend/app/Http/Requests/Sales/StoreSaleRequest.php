<?php

namespace App\Http\Requests\Sales;

use Illuminate\Validation\Rule;

class StoreSaleRequest extends IdempotentRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'idempotency_key' => $this->idempotencyKeyRules(),
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.item_id' => [
                'required',
                'integer',
                'distinct:strict',
                Rule::exists('items', 'id')->whereNull('deleted_at'),
            ],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:1000000'],
            'discount_type' => ['sometimes', 'in:none,fixed,percent'],
            'discount_value' => ['sometimes', 'regex:/^\d{1,8}(?:\.\d{1,4})?$/'],
            'tax_rate' => ['sometimes', 'regex:/^\d{1,3}(?:\.\d{1,4})?$/'],
            'customer_name' => ['nullable', 'string', 'max:255'],
            'customer_phone' => ['nullable', 'string', 'max:50'],
            'employee_id' => ['nullable', 'integer', Rule::exists('employees', 'id')->whereNull('deleted_at')->where('is_active', true)],
            'customer_email' => ['nullable', 'email', 'max:255'],
        ];
    }
}
