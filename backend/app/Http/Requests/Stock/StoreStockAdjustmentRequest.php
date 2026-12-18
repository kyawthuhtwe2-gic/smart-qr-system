<?php

namespace App\Http\Requests\Stock;

use App\Http\Requests\Sales\IdempotentRequest;
use App\Support\CurrentShop;
use Illuminate\Validation\Rule;

class StoreStockAdjustmentRequest extends IdempotentRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'idempotency_key' => $this->idempotencyKeyRules(),
            'adjusted_at' => ['required', 'date_format:Y-m-d', 'before_or_equal:today'],
            'reason' => ['required', 'string', 'max:500'],
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.item_id' => ['required', 'integer', 'distinct:strict', Rule::exists('items', 'id')->whereNull('deleted_at')->where('shop_id', CurrentShop::get()?->id)],
            'items.*.quantity_change' => ['required', 'integer', 'not_in:0', 'between:-1000000,1000000'],
        ];
    }
}
