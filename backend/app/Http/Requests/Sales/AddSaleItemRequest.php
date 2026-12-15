<?php

namespace App\Http\Requests\Sales;

use App\Support\CurrentShop;
use Illuminate\Validation\Rule;

class AddSaleItemRequest extends IdempotentRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'idempotency_key' => $this->idempotencyKeyRules(),
            'item_id' => ['required', 'integer', Rule::exists('items', 'id')->whereNull('deleted_at')->where('shop_id', CurrentShop::get()?->id)],
            'quantity' => ['required', 'integer', 'min:1', 'max:1000000'],
        ];
    }
}
