<?php

namespace App\Http\Requests\Waiter;

use App\Models\Waiter;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreWaiterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var Waiter|null $waiter */
        $waiter = $this->route('waiter');
        $creating = $waiter === null;
        $hasLogin = $waiter?->user_id !== null;
        $passwordRequired = $creating || (filled($this->input('email')) && ! $hasLogin);

        return [
            'name' => ['required', 'string', 'max:255', Rule::unique('waiters', 'name')->whereNull('deleted_at')->ignore($waiter)],
            'phone' => ['nullable', 'string', 'max:50'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'is_active' => ['sometimes', 'boolean'],
            'email' => [$creating ? 'required' : 'nullable', 'email', 'max:255', Rule::unique('users', 'email')->ignore($waiter?->user_id)],
            'password' => [$passwordRequired ? 'required' : 'nullable', 'string', 'min:8', 'max:255'],
        ];
    }
}
