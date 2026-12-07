<?php

namespace App\Http\Requests\Sales;

use Illuminate\Foundation\Http\FormRequest;

abstract class IdempotentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $key = $this->header('Idempotency-Key') ?? $this->input('idempotency_key');

        if (is_string($key)) {
            $this->merge(['idempotency_key' => trim($key)]);
        }
    }

    /**
     * @return array<int, string>
     */
    protected function idempotencyKeyRules(): array
    {
        return ['required', 'string', 'max:100', 'regex:/^[A-Za-z0-9._:-]+$/'];
    }
}
