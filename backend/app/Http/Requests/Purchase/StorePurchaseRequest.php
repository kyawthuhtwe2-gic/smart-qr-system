<?php

namespace App\Http\Requests\Purchase;

use App\Http\Requests\Sales\IdempotentRequest;
use App\Support\CurrentShop;
use Illuminate\Validation\Rule;

class StorePurchaseRequest extends IdempotentRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'idempotency_key' => $this->idempotencyKeyRules(),
            'supplier_id' => ['required', 'integer', Rule::exists('suppliers', 'id')->whereNull('deleted_at')->where('shop_id', CurrentShop::get()?->id)],
            'reference' => ['nullable', 'string', 'max:100'],
            'purchased_at' => ['required', 'date_format:Y-m-d', 'before_or_equal:today'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.item_id' => ['required', 'integer', 'distinct:strict', Rule::exists('items', 'id')->whereNull('deleted_at')->where('shop_id', CurrentShop::get()?->id)],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:1000000'],
            'items.*.unit_cost' => ['required', 'regex:/^\d{1,10}(?:\.\d{1,2})?$/'],
        ];
    }
}
