<?php

namespace App\Http\Requests\Settings;

use Illuminate\Foundation\Http\FormRequest;

class ActivatePackageRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        if (is_string($this->input('product_key'))) {
            $this->merge(['product_key' => trim($this->input('product_key'))]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'product_key' => ['required', 'string', 'max:255'],
        ];
    }
}
