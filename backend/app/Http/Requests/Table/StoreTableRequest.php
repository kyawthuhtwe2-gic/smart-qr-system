<?php

namespace App\Http\Requests\Table;

use App\Support\CurrentShop;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreTableRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('table_number'))) {
            $this->merge(['table_number' => trim($this->input('table_number'))]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'table_number' => ['required', 'string', 'max:50', Rule::unique('shop_tables', 'table_number')->where('shop_id', CurrentShop::get()?->id)],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
